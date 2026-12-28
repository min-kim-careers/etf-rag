-- The products table is created by the generated seed file (api/app/product/export_d1.py).
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS llm_usage (
	key TEXT NOT NULL,
	date TEXT NOT NULL,
	count INTEGER NOT NULL,
	PRIMARY KEY (key, date)
);
