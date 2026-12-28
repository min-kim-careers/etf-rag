"""Write the ASX report as SQL for the Cloudflare D1 database.

Usage: python -m app.product.export_d1 <output.sql>
"""

import base64
import re
import sys

import numpy as np
import pandas as pd

from app.product.download import save_path as latest_data_path
from app.product.process import clean_data

TEXT_COLUMNS = {"asx_code", "type", "issuer", "fund_name", "category", "region"}


def _quantise(embedding: list[float]) -> str:
    """Scale to int8 and base64 encode. Cosine similarity ignores the scale."""
    v = np.asarray(embedding, dtype=np.float32)
    return base64.b64encode((v / np.abs(v).max() * 127).round().astype(np.int8)).decode()


def _literal(value) -> str:
    if value is None or pd.isna(value):
        return "NULL"
    if isinstance(value, str):
        return "'" + value.replace("'", "''") + "'"
    return repr(float(value))


def _report_month() -> str:
    """Find the report month, such as 'November 2026', in the sheets' first rows."""
    months = "January|February|March|April|May|June|July|August|September|October|November|December"
    for sheet in pd.read_excel(latest_data_path, sheet_name=None, header=None, nrows=15).values():
        for cell in sheet.to_numpy().ravel():
            if isinstance(cell, pd.Timestamp):
                return cell.strftime("%B %Y")
            if match := re.search(rf"\b({months})\s+(20\d\d)\b", str(cell)):
                return match.group(0)
    raise ValueError("Report month not found")


def export(output_path: str):
    month = _report_month()
    df = clean_data(latest_data_path)
    columns = [c for c in df.columns if c not in ("id", "embedding")]

    lines = [
        "DROP TABLE IF EXISTS products;",
        "CREATE TABLE products (id INTEGER PRIMARY KEY, "
        + ", ".join(f'"{c}" {"TEXT" if c in TEXT_COLUMNS else "REAL"}' for c in columns)
        + ", embedding TEXT NOT NULL);",
    ]
    for row in df.to_dict(orient="records"):
        values = [str(row["id"]), *(_literal(row[c]) for c in columns), f"'{_quantise(row['embedding'])}'"]
        lines.append(f"INSERT INTO products VALUES ({', '.join(values)});")
    lines.append(f"INSERT OR REPLACE INTO meta (key, value) VALUES ('report_month', '{month}');")

    with open(output_path, "w") as f:
        f.write("\n".join(lines) + "\n")
    print(f"{len(df)} funds, {month}, {output_path}")


if __name__ == "__main__":
    export(sys.argv[1])
