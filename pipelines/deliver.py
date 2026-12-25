"""Check the SQL workbook, measure query plans and export Power BI tables."""

from pathlib import Path
import time
import statistics
from pipelines.config import connect

TABLES = [
    "fact_order_lines",
    "dim_date",
    "dim_products",
    "dim_customers",
    "dim_geography",
    "profiles",
    "revenue_forecasts",
    "cohorts",
    "recommendations",
    "quality",
    "monthly",
]


def run() -> None:
    out = Path("powerbi/export")
    out.mkdir(exist_ok=True, parents=True)
    with connect() as db:
        for n, query in enumerate(
            Path("sql/business.sql")
            .read_text(encoding="utf8")
            .strip()
            .rstrip(";")
            .split(";"),
            1,
        ):
            db.execute(query).fetchall()
        print(n, "queries passed")
        for name in TABLES:
            db.sql(
                f"copy {name} to '{out / name}.parquet' (format parquet,compression snappy)"
            )
        plans = []
        db.execute("create temp table benchmark as select * from fact_order_lines")
        for label in ["Scan", "Indexed"]:
            q = "select sum(amount) from benchmark where customer_id=12347"
            if label == "Indexed":
                db.execute("create index lookup on benchmark(customer_id)")
            plans.append(
                label + "\n" + db.execute("explain analyze " + q).fetchone()[1]
            )
            times = []
            for _ in range(51):
                start = time.perf_counter()
                db.execute(q).fetchall()
                times.append(1000 * (time.perf_counter() - start))
            plans.append(
                f"Median of 51 warm queries: {statistics.median(times):.3f} ms"
            )
        Path("reports/plans.txt").write_text("\n".join(plans), encoding="utf8")


if __name__ == "__main__":
    run()
