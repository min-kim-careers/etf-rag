# ETF RAG

Ask plain-English questions about ASX-listed ETFs and get answers grounded in real fund data, not LLM guesswork.

**[Try the live demo](https://etf-rag.kibon-dev.workers.dev)** (Australia only). No sign-up needed.

<table>
  <tr>
    <td width="75%"><img src="screenshots/desktop.png" alt="Start page in dark mode, with example questions and the month of the ASX data"></td>
    <td width="25%"><img src="screenshots/phone.png" alt="The same page on a phone"></td>
  </tr>
</table>

> "Low-cost global ETFs under 0.2% MER"
> "Something like VAS but with a higher yield"
> "Which Asian ETFs have the most FUM?"

## Why

Comparing ETFs on the ASX means trawling through a monthly spreadsheet of 400+ funds. General-purpose chatbots answer these questions confidently, but often with stale or invented numbers. ETF RAG looks funds up in an ASX monthly report, and the page shows which month the data is from.

## How it works

```
Browser ─▶ Cloudflare Worker (SvelteKit) ─▶ Agent loop (Gemini 3.5 Flash-Lite)
           Turnstile + daily limits                │
                                 ┌─────────────────┴─────────────────┐
                       get_products_by_filter            get_products_by_semantics
                       (SQL: region, MER, FUM…)      (Workers AI embedding + cosine search)
                                 └──────────── D1 database ──────────┘
                                                   ▲
                         ASX monthly report ─▶ Python export (Pandas, bge-m3)
```

- **Hybrid retrieval.** Hard criteria ("under 0.2% MER", "Asia") become exact SQL filters. Fuzzy intent ("something like VAS") goes to vector search. The agent picks the right tool, or both.
- **Embeddings that tell funds apart.** Fund names are near-identical across providers, so numeric fields (returns, MER, FUM, yield) are combined with the metadata before embedding.
- **Safe to leave public.** Every message needs a Turnstile pass. Each visitor gets 10 messages a day and the whole site gets 200, counted in single SQL statements so parallel requests can't pass the limit.
- **Untrusted output.** Model answers are rendered without raw HTML, images or unsafe links.

## Key design decisions

| Decision | Why | Trade-off |
| --- | --- | --- |
| Region is classified by keyword at ingestion, not by the LLM | It's deterministic, free and testable, while an LLM mislabels tickers like `VAS` or `NDQ` | Funds with unusual names need new keywords |
| SQL for structured filters, vectors for the rest | Vector search is poor at exact numeric limits like "MER < 0.2%" | The agent has to choose the right tool, which takes careful tool descriptions |
| Vector search runs inside the Worker | With 426 funds, comparing them all is exact, and needs no vector database | It would need a vector index at a much larger scale |
| Agent loop calls Gemini directly, with no framework | The free Workers plan allows 10 ms of CPU time per request | Retries and tracing would have to be added by hand |
| Australian visitors only | It keeps bots and overseas traffic off the free limits | The page can't be a static file, as those load before the country check |

## Stack

SvelteKit · TypeScript · Tailwind · shadcn-svelte · Cloudflare Workers, D1, Workers AI and Turnstile · Gemini · Python · Pandas

## Running it

You need Node, pnpm, Docker, and your own Cloudflare account and Gemini key. Create a D1 database and a Turnstile widget, then put their IDs in `web/wrangler.jsonc` and `web/src/lib/constants/app-data.ts`.

```sh
# 1. Turn the ASX report in api/app/data/latest.xlsx into SQL
docker build -t etf-ingest api
docker run --rm -v "$PWD/web/d1:/out" \
  -e EMBEDDING_URL="https://api.cloudflare.com/client/v4/accounts/<account-id>/ai/v1/embeddings" \
  -e EMBEDDING_MODEL="@cf/baai/bge-m3" \
  -e EMBEDDING_API_KEY="<workers-ai-token>" \
  etf-ingest

# 2. Load it into D1
cd web && pnpm install
pnpm wrangler d1 execute etf-rag --remote --file d1/schema.sql
pnpm db:seed

# 3. Deploy, then add the secrets
pnpm run deploy
pnpm wrangler secret put GEMINI_API_KEY
pnpm wrangler secret put TURNSTILE_SECRET_KEY
```

To update the data, replace `latest.xlsx` with a newer report and repeat step 1, then run `pnpm db:seed`.

## What I'd improve next

- An evaluation set of questions with expected funds, to measure retrieval accuracy
- Loading each new ASX report automatically
- Using the LLM as a fallback region classifier when no keyword matches
