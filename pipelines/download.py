"""Download the original archive, or read a manually supplied workbook."""

from pathlib import Path
from zipfile import ZipFile
import hashlib
import shutil
from urllib.request import urlopen
import pandas as pd

RAW = Path("data/raw")
URL = "https://archive.ics.uci.edu/static/public/502/online+retail+ii.zip"
COLUMNS = [
    "Invoice",
    "StockCode",
    "Description",
    "Quantity",
    "InvoiceDate",
    "Price",
    "Customer ID",
    "Country",
]


def extract() -> Path:
    RAW.mkdir(parents=True, exist_ok=True)
    book = RAW / "online_retail_II.xlsx"
    if not book.exists():
        archive = RAW / "retail.zip"
        if not archive.exists():
            with (
                urlopen(URL, timeout=180) as source,
                archive.with_suffix(".tmp").open("wb") as target,
            ):
                shutil.copyfileobj(source, target)
            archive.with_suffix(".tmp").replace(archive)
        with ZipFile(archive) as z:
            z.extract(book.name, RAW)
    fingerprint = hashlib.sha256(book.read_bytes()).hexdigest()
    raw = RAW / (fingerprint + ".parquet")
    if not raw.exists():
        sheets = pd.read_excel(
            book,
            sheet_name=None,
            engine="calamine",
            dtype={"Invoice": str, "StockCode": str, "Description": str},
        )
        if len(sheets) != 2:
            raise ValueError("Expected both UCI yearly sheets")
        for name, sheet in sheets.items():
            if list(sheet) != COLUMNS:
                raise ValueError(f"Unexpected columns in {name}")
            sheet["sheet"] = name
            sheet["row_no"] = sheet.index + 2
        df = pd.concat(sheets.values(), ignore_index=True)
        df.to_parquet(raw.with_suffix(".tmp"), index=False)
        raw.with_suffix(".tmp").replace(raw)
    return raw


if __name__ == "__main__":
    print(extract())
