"""Integration tests use UCI. Campaign parameters are synthetic test inputs."""

from pathlib import Path
import json
import pytest
import pyarrow.parquet as pq
from fastapi.testclient import TestClient
from backend.main import app, Scenario, simulate
from pipelines.config import connect
from pipelines.deliver import TABLES
from models.customers import snapshot

client = TestClient(app)
fixture = {
    "budget": 100,
    "discount": 10,
    "margin": 40,
    "cost": 2,
    "conversion": 10,
    "strategy": "At risk",
}


def test_finance():
    result = simulate(Scenario(**fixture), 80, 100)
    assert result["targeted"] == 50
    assert result["scenarios"][1] == {
        "rate": 10,
        "profit": 50,
        "revenue": 450,
        "roi": 0.5,
    }
    assert result["breakeven"] == pytest.approx(2 / 30)


@pytest.mark.parametrize(
    "budget,eligible,targeted", [(0, 10, 0), (40, 3, 3), (17, 20, 8)]
)
def test_caps(budget, eligible, targeted):
    result = simulate(
        Scenario(**{**fixture, "budget": budget, "discount": 40}), eligible, 100
    )
    assert result["targeted"] == targeted
    assert result["breakeven"] is None
    if budget == 0:
        assert result["scenarios"][1]["roi"] is None


def test_financial_bridge():
    with connect(True) as db:
        assert db.sql("select sum(line_count) from quality").fetchone()[0] == 1067371
        assert (
            db.sql(
                "select count(*) from audit_lines where disposition='Sheet overlap'"
            ).fetchone()[0]
            == 22523
        )
        assert (
            db.sql(
                "select count(*) from fact_order_lines where credit!=(amount<0)"
            ).fetchone()[0]
            == 0
        )
        net = db.sql("select sum(amount) from fact_order_lines").fetchone()[0]
        assert str(net) == "18980128.63"
        assert net == db.sql("select sum(gross-credits) from daily").fetchone()[0]
        assert (
            db.sql(
                "select count(*) from fact_order_lines where customer_id is null"
            ).fetchone()[0]
            > 0
        )


def test_join_grain():
    with connect(True) as db:
        assert db.sql("""select count(*)=count(distinct(sheet,row_no)) and count(*)=(select count(*) from fact_order_lines)
        from fact_order_lines join dim_products using(sku) join dim_date using(day_key)
        join dim_geography using(country) left join dim_customers using(customer_id)""").fetchone()[
            0
        ]
        assert db.sql(
            """select count(*)=count(distinct customer_id) and count(*)=5824 and min(risk)>=0 and max(risk)<=1 and min(predicted_gbp)>=0 and count(distinct segment)=7 from profiles"""
        ).fetchone()[0]


def test_time_boundary():
    with connect(True) as db:
        study = snapshot(db, "2011-09-01")
        assert len(study) == 5224
        assert study.inactive.sum() == 2988
        assert study.recency.min() >= 1
        assert study.future.sum() == pytest.approx(2699494.19)
        assert study.monetary.sum() == pytest.approx(
            float(
                db.sql(
                    "select sum(gross) from orders where customer_id is not null and day_key<'2011-09-01'"
                ).fetchone()[0]
            )
        )


def test_forecast():
    with connect(True) as db:
        assert db.sql(
            """select count(*)=90 and min(day_key)=date '2011-12-01' and bool_and(lower_gbp<=upper_gbp) from revenue_forecasts"""
        ).fetchone()[0]
        assert db.sql("select count(*) from backtests").fetchone()[0] == 9 * 6 * 90


def test_cohort_censoring():
    with connect(True) as db:
        assert db.sql(
            "select count(*)=300 and max(retention)=1 and min(retention)>=0 and max(age_months) filter(cohort='2011-11-01')=0 from cohorts"
        ).fetchone()[0]


@pytest.mark.parametrize("name", TABLES)
def test_export_grain(name):
    with connect(True) as db:
        assert (
            pq.read_metadata(f"powerbi/export/{name}.parquet").num_rows
            == db.table(name).count("*").fetchone()[0]
        )


@pytest.mark.parametrize(
    "page", "segments risk value cohorts forecast anomalies quality decisions".split()
)
def test_study(page):
    result = client.get("/api/study/" + page)
    assert result.status_code == 200 and result.json()


def test_options():
    options = client.get("/api/options").json()
    assert 12347 in options["customers"] and "Germany" in options["countries"]


def test_overview():
    data = client.get("/api/overview").json()
    assert data["current"]["net"] == 9350947.21
    assert sum(x["net"] for x in data["trend"]) == pytest.approx(9350947.21)
    assert sum(x["net"] for x in data["mix"]) == pytest.approx(9350947.21)
    assert data["previous"]["net"] == 9187818.2
    assert data["current"]["orders"] == 18957


def test_filters():
    result = client.get(
        "/api/overview?country=Germany&kind=Identified&sku=23172"
    ).json()
    assert len(result["products"]) == len(result["markets"]) == 1
    assert client.get("/api/overview?segment=Champions&kind=Anonymous").json() == {}
    assert client.get("/api/overview?start=2012-01-01").status_code == 422
    assert "previous" not in client.get("/api/overview?start=2009-12-01").json()


def test_profile():
    assert client.get("/api/customer/0").status_code == 404
    result = client.get("/api/customer/12347").json()
    assert len(result["history"]) == 7
    assert all(x["day_key"] < "2011-12-01" for x in result["history"])


def test_rule():
    rule = client.get("/api/basket/23172").json()["rules"][0]
    assert rule["complement"] == "23171"
    assert rule["test_confidence"] == pytest.approx(101 / 112)


def test_simulator():
    assert client.post("/api/simulate", json=fixture).json()["eligible"] == 611
    assert client.post("/api/simulate", json={**fixture, "cost": 0}).status_code == 422


def test_reports():
    for name in ("customers", "demand"):
        assert json.loads(Path("data/processed", name + ".json").read_text())["winner"]
