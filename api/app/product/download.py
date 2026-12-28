"""Download the latest ASX monthly report.

Usage: python -m app.product.download
"""

from pathlib import Path

import requests
from bs4 import BeautifulSoup

ASX_URL = "https://www.asx.com.au"
REPORT_PAGE = f"{ASX_URL}/issuers/investment-products/asx-investment-products-monthly-report"

save_path = (Path(__file__).parent / ".." / "data" / "latest.xlsx").resolve()


def download_asx_report():
    page = requests.get(REPORT_PAGE, timeout=30)
    page.raise_for_status()

    links = [
        a["href"]
        for a in BeautifulSoup(page.text, "html.parser").find_all("a", href=True)
        if str(a["href"]).lower().endswith(".xlsx")
    ]
    if not links:
        raise ValueError("No XLSX found")

    # Newest report first. Links can be relative.
    url = requests.compat.urljoin(ASX_URL, links[0])
    report = requests.get(url, timeout=60)
    report.raise_for_status()
    save_path.write_bytes(report.content)
    print(f"Downloaded {url}")


if __name__ == "__main__":
    download_asx_report()
