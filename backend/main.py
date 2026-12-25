"""Read-only reporting endpoints. All request values are bound parameters."""

from pathlib import Path
from datetime import date
from typing import Literal
import json
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from dateutil.relativedelta import relativedelta
from pipelines.config import connect, DB

app = FastAPI(title="RetailIQ", version="1.0")


def rows(db, query: str, args=()) -> list[dict]:
    frame = db.execute(query, args).df()
    return json.loads(frame.to_json(orient="records", date_format="iso", date_unit="s"))


def report(name: str) -> dict:
    return json.loads(Path("data/processed", name + ".json").read_text())


@app.get("/api/options")
def options():
    if not DB.exists():
        raise HTTPException(503, "Build the warehouse with python -m pipelines.run")
    with connect(True) as db:
        return dict(
            countries=[
                r[0]
                for r in db.execute(
                    "select country from dim_geography order by 1"
                ).fetchall()
            ],
            segments=[
                r[0]
                for r in db.execute(
                    "select distinct segment from profiles order by 1"
                ).fetchall()
            ],
            products=rows(db, "select * from dim_products order by product"),
            baskets=rows(
                db, "select distinct sku,product from recommendations order by product"
            ),
            customers=[
                r[0]
                for r in db.execute(
                    "select customer_id from profiles order by 1"
                ).fetchall()
            ],
        )


SUMMARY = """
with counts as (
 select period,customer_id,count(distinct invoice) purchases,sum(amount) sales
 from scoped where not credit and customer_id is not null group by all),
ranked as (select *,row_number() over(partition by period order by sales desc,customer_id) rn from counts),
buyers as (select period,avg((purchases>1)::int) repeat_rate,
 sum(sales) filter(rn<=10)/sum(sales) concentration from ranked group by 1)
select period,sum(amount) net,coalesce(sum(amount) filter(not credit),0) gross,
 coalesce(-sum(amount) filter(credit),0) credits,count(distinct invoice) filter(not credit) orders,
 count(distinct customer_id) filter(not credit) customers,
 gross/nullif(orders,0) aov,credits/nullif(gross,0) credit_rate,repeat_rate,concentration
 from scoped left join buyers using(period) group by period,repeat_rate,concentration
"""


@app.get("/api/overview")
def overview(
    start: date = date(2010, 12, 1),
    end: date = date(2011, 11, 30),
    country: str = "",
    segment: str = "",
    sku: str = "",
    kind: Literal["", "Identified", "Anonymous"] = "",
):
    if start > end or start < date(2009, 12, 1) or end > date(2011, 12, 9):
        raise HTTPException(422, "Select dates within the historical period.")
    prior_start = start - relativedelta(years=1)
    prior_end = end - relativedelta(years=1)
    comparable = prior_start >= date(2009, 12, 1) and prior_end < start
    conditions, params = [], []
    for field, val in [("country", country), ("segment", segment), ("sku", sku)]:
        if val:
            conditions.append(field + "=?")
            params.append(val)
    if kind:
        conditions.append(
            "customer_id is null" if kind == "Anonymous" else "customer_id is not null"
        )
    with connect(True) as db:
        db.execute(
            """create temp table scoped as
        select *,if(day_key between ? and ?,'current','previous') period
        from fact_order_lines left join customer_segments using(customer_id)
        where ((day_key between ? and ?) or (? and day_key between ? and ?)) and """
            + (" and ".join(conditions) or "true"),
            [start, end, start, end, comparable, prior_start, prior_end, *params],
        )
        kpi = {r.pop("period"): r for r in rows(db, SUMMARY)}
        if "current" not in kpi:
            return {}
        step = "day" if (end - start).days < 65 else "month"
        trend = rows(
            db,
            f"""with timeline as (
        select date_trunc('{step}',d)::date as stamp from generate_series(?::date,?::date, interval 1 day) s(d) group by 1),
        movements as (
        select date_trunc('{step}',if(period='current',day_key,day_key+interval 1 year))::date stamp,period,
        sum(amount) net,count(distinct invoice) filter(not credit) orders,count(distinct customer_id) filter(not credit) customers,
        sum(amount) filter(not credit) gross from scoped group by 1,2)
        select timeline.stamp,coalesce(c.net,0) net,coalesce(c.orders,0) orders,coalesce(c.customers,0) customers,
        coalesce(c.gross,0) gross,coalesce(c.gross-c.net,-c.net,0) credits,c.gross/nullif(c.orders,0) aov,
        if(?,coalesce(p.net,0),null) previous from timeline left join movements c on timeline.stamp=c.stamp and c.period='current'
        left join movements p on timeline.stamp=p.stamp and p.period='previous' order by 1""",
            [start, end, comparable],
        )
        markets = rows(
            db,
            """select country,coalesce(sum(amount) filter(period='current'),0) net,
        sum(amount) filter(period='previous') previous from scoped group by 1 order by 2 desc""",
        )
        products = rows(
            db,
            """select sku,product,sum(amount) net,sum(qty) units,count(distinct invoice) filter(not credit) orders,
        coalesce(-sum(amount) filter(credit),0) credits,credits/nullif(sum(amount) filter(not credit),0) credit_rate
        from scoped join dim_products using(sku) where period='current' group by 1,2 order by net desc,sku""",
        )
        mix = rows(
            db,
            """select coalesce(segment,if(customer_id is null,'Anonymous','Unscored')) segment,sum(amount) net
        from scoped where period='current' group by 1 order by 2 desc""",
        )
        return dict(
            **kpi, trend=trend, markets=markets, products=products, mix=mix, step=step
        )


@app.get("/api/customer/{cid}")
def customer(cid: int):
    with connect(True) as db:
        info = rows(db, "select * from profiles where customer_id=?", [cid])
        if not info:
            raise HTTPException(404, "No scored buyer with that ID at this cutoff.")
        return dict(
            info=info,
            history=rows(
                db,
                """select day_key,invoice,sum(amount) net from fact_order_lines
        where customer_id=? and day_key<'2011-12-01' group by 1,2 order by 1,2""",
                [cid],
            ),
            favourites=rows(
                db,
                """select sku,product,sum(qty) units from fact_order_lines join dim_products using(sku)
        where customer_id=? and not credit and day_key<'2011-12-01' group by 1,2 order by 3 desc,1 limit 10""",
                [cid],
            ),
            suggestions=rows(
                db,
                """with bought as (select distinct sku from fact_order_lines where customer_id=? and not credit and day_key<'2011-12-01')
        select product,suggestion,confidence from recommendations join bought using(sku)
        where complement not in (select sku from bought)
        qualify row_number() over(partition by complement order by confidence desc,sku)=1 order by confidence desc,suggestion limit 8""",
                [cid],
            ),
        )


@app.get("/api/basket/{sku}")
def basket(sku: str):
    with connect(True) as db:
        return dict(
            rules=rows(
                db,
                "select * from recommendations where sku=? order by confidence desc,complement",
                [sku],
            )
        )


@app.get("/api/study/{page}")
def study(page: str):
    with connect(True) as db:

        def q(sql):
            return rows(db, sql)

        if page == "segments":
            return dict(
                segments=q("""select segment,count(*) customers,median(recency) recency,median(frequency) frequency,
            sum(net) net,avg(risk) risk,avg(predicted_gbp) predicted_gbp from profiles group by 1 order by net desc"""),
                overlap=q(
                    "select segment,cluster,count(*) customers from profiles group by all order by 1,2"
                ),
                clusters=report("customers")["clusters"],
            )
        if page in ("risk", "value"):
            return dict(
                **report("customers"),
                people=q(
                    "select customer_id,segment,risk,predicted_gbp,monetary,drivers from profiles order by predicted_gbp desc,customer_id"
                ),
            )
        if page == "cohorts":
            return dict(
                cohorts=q("select * from cohorts order by 1,2"),
                tests=q("select * from comparisons"),
                lifecycle=q("""select cohort,median(second_days) median_days,avg((second_days is not null)::int) repeat_rate,
                avg(coalesce(second_days<=90,false)::int) filter(acquired<='2011-09-01') repeat_90 from lifecycle group by 1 order by 1"""),
            )
        if page == "forecast":
            return dict(
                **report("demand"),
                projection=q("select * from revenue_forecasts order by 1"),
                past=q(
                    "select day_key,revenue from daily where day_key between '2011-09-02' and '2011-11-30' order by 1"
                ),
                week=q(
                    "select dayname(day_key) weekday,avg(revenue) net from daily where day_key<'2011-12-01' group by 1,isodow(day_key) order by isodow(day_key)"
                ),
            )
        if page == "anomalies":
            return dict(flags=q("select * from anomalies order by score desc"))
        if page == "quality":
            return dict(
                quality=q("select * from quality order by line_count desc"),
                tests=q("select * from comparisons"),
            )
        if page == "decisions":
            return dict(
                months=q("select * from monthly order by 1 desc limit 2"),
                markets=q("""select country,sum(if(month(day_key)=11,amount,-amount)) change_gbp from fact_order_lines
              where day_key between '2011-10-01' and '2011-11-30' group by 1 order by 2 limit 1"""),
                attention=q(
                    "select segment,count(*) customers,sum(predicted_gbp) predicted_gbp from profiles where segment='At risk' group by 1"
                ),
                bundle=q(
                    "select * from recommendations where trials>=100 order by confidence desc,sku limit 1"
                ),
                test=q("select * from comparisons where comparison like '2+%'"),
            )
        raise HTTPException(404, "Unknown analysis")


class Scenario(BaseModel):
    budget: float = Field(ge=0, le=1e7)
    discount: float = Field(ge=0, le=100)
    margin: float = Field(ge=0, le=100)
    conversion: float = Field(ge=0, le=100)
    cost: float = Field(gt=0, le=10000)
    strategy: str


def simulate(s: Scenario, count: int, aov: float) -> dict:
    contacted = min(count, int(s.budget // s.cost))
    spend = contacted * s.cost
    contribution = aov * (s.margin - s.discount) / 100

    def outcome(rate):
        conversions = contacted * rate / 100
        profit = conversions * contribution - spend
        return dict(
            rate=rate,
            revenue=conversions * aov * (1 - s.discount / 100),
            profit=profit,
            roi=profit / spend if spend else None,
        )

    return dict(
        eligible=count,
        targeted=contacted,
        spend=spend,
        aov=aov,
        breakeven=s.cost / contribution if contribution > 0 and contacted else None,
        scenarios=[
            outcome(i)
            for i in [
                max(0, s.conversion - 2),
                s.conversion,
                min(100, s.conversion + 2),
            ]
        ],
    )


@app.post("/api/simulate")
def simulator(s: Scenario):
    with connect(True) as db:
        count, aov = db.execute(
            """select count(*),median(aov) from profiles where
        segment=? or (?='Value at risk' and risk>=0.6 and predicted_gbp >= (select quantile_cont(predicted_gbp,.9) from profiles))""",
            [s.strategy, s.strategy],
        ).fetchone()
        if not count:
            raise HTTPException(422, "No eligible customers")
        return simulate(s, count, aov)


if Path("frontend/dist").exists():
    app.mount("/", StaticFiles(directory="frontend/dist", html=True), name="dashboard")
