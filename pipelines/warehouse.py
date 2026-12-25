"""Rebuild the star and check both sides of the audit bridge."""

from pathlib import Path
from pipelines.config import connect
from pipelines.download import extract


def build() -> None:
    raw = extract()
    with connect() as db:
        db.read_parquet(str(raw)).create_view("raw_data", replace=True)
        db.execute("begin")
        db.execute(Path("sql/warehouse.sql").read_text(encoding="utf-8"))
        ok = db.execute("""select (select count(*) from raw_data)=sum(line_count)
         and sum(signed_gbp)=(select sum(amount) from fact_order_lines)+coalesce(sum(signed_gbp) filter(disposition not in ('Sale','Credit')),0)
         and sum(signed_gbp) filter(disposition in ('Sale','Credit'))=(select sum(gross-credits) from daily) from quality""").fetchone()[
            0
        ]
        if not ok:
            raise ValueError("Warehouse reconciliation failed")
        db.execute("commit")
        print(db.table("quality").df().to_string(index=False))
        db.sql("copy quality to 'reports/audit.csv' (header)")


if __name__ == "__main__":
    build()
