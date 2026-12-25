"""Daily net revenue forecasts with weekly and year-aligned comparators."""

import json
from pathlib import Path
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor, IsolationForest
from statsmodels.tsa.holtwinters import ExponentialSmoothing
from statsmodels.tsa.statespace.sarimax import SARIMAX
from pipelines.config import connect, SEED, AS_OF


def forecast(y: np.ndarray, h: int = 90) -> dict:
    def lags(history):
        return [
            len(history) % 7,
            *[history[-i] for i in [1, 7, 14, 21, 28, 364]],
            np.mean(history[-28:]),
        ]

    rf = RandomForestRegressor(n_estimators=70, min_samples_leaf=3, random_state=SEED)
    rf.fit([lags(y[:i]) for i in range(364, len(y))], y[364:])
    history = list(y)
    for _ in range(h):
        history.append(rf.predict([lags(history)])[0])
    return {
        "Naive": np.repeat(y[-1], h),
        "Weekly": np.resize(y[-7:], h),
        "Year aligned": y[-364 : -364 + h],
        "ETS": ExponentialSmoothing(y, seasonal="add", seasonal_periods=7)
        .fit()
        .forecast(h),
        "SARIMA": SARIMAX(
            y / 10000, order=(1, 0, 0), seasonal_order=(1, 0, 0, 7), trend="c"
        )
        .fit(disp=False)
        .forecast(h)
        * 10000,
        "Lag forest": np.array(history[-h:]),
    }


def demand(db) -> dict:
    days = db.sql(f"select * from daily where day_key<'{AS_OF}' order by 1").df()
    y = days.revenue.to_numpy()
    rows = []
    for stop in range(len(y) - 330, len(y) - 89, 30):
        for name, p in forecast(y[:stop]).items():
            for i, (a, b) in enumerate(zip(y[stop : stop + 90], p)):
                rows.append([stop, name, i + 1, a, b, a - b])
    errors = pd.DataFrame(
        rows, columns=["origin", "model", "lead", "actual", "estimate", "error"]
    )
    results = []
    paths = forecast(y)
    forecast_frame = pd.DataFrame({"day_key": pd.date_range(AS_OF, periods=90)})
    for name, group in errors.groupby("model"):
        for horizon in [30, 60, 90]:
            g = group[group.lead <= horizon]
            e = g.error
            results.append(
                dict(
                    model=name,
                    horizon=horizon,
                    mae=e.abs().mean(),
                    rmse=np.sqrt((e**2).mean()),
                    wape=e.abs().sum() / g.actual.abs().sum(),
                    mape=(e / g.actual.replace(0, np.nan)).abs().mean(),
                )
            )
    winner = min((r for r in results if r["horizon"] == 90), key=lambda r: r["wape"])[
        "model"
    ]
    forecast_frame["estimate"] = paths[winner]
    chosen = errors[errors.model == winner]
    forecast_frame["band"] = forecast_frame.index // 30
    intervals = (
        chosen.groupby((chosen.lead - 1) // 30).error.quantile([0.1, 0.9]).unstack()
    )
    for column, q in [("lower_gbp", 0.1), ("upper_gbp", 0.9)]:
        forecast_frame[column] = forecast_frame.estimate + forecast_frame.band.map(
            intervals[q]
        )
    db.register("forecast_frame", forecast_frame)
    db.register("errors", errors)
    db.execute(
        "create or replace table revenue_forecasts as select day_key::date day_key,estimate,lower_gbp,upper_gbp from forecast_frame"
    )
    db.execute("create or replace table backtests as select * from errors")
    days["aov"] = (days.gross / days.orders.replace(0, np.nan)).fillna(0)
    for key in ["revenue", "orders", "aov", "credits"]:
        days[key + "_delta"] = days[key] - days.groupby(days.day_key.dt.weekday)[
            key
        ].transform(lambda s: s.shift().rolling(8).median())
    valid = days.dropna().copy()
    cols = [x for x in valid if x.endswith("delta")]
    valid["score"] = (
        -IsolationForest(random_state=SEED).fit(valid[cols]).score_samples(valid[cols])
    )
    db.register("flagged", valid.nlargest(15, "score"))
    db.execute("""create or replace table anomalies as
    with contributions as (
      select a.day_key,sku,country,sum(if(f.day_key=a.day_key,amount,-amount/8)) change_gbp
      from flagged a join fact_order_lines f on a.day_key::date-f.day_key in (0,7,14,21,28,35,42,49,56)
      group by 1,2,3 qualify row_number() over(partition by a.day_key order by abs(change_gbp) desc,sku,country)=1)
    select * from flagged join contributions using(day_key) join dim_products using(sku) order by score desc""")
    return dict(metrics=results, winner=winner, origins=errors.origin.nunique())


def run() -> None:
    with connect() as db:
        result = demand(db)
        print(result["winner"])
        Path("data/processed/demand.json").write_text(json.dumps(result, indent=2))


if __name__ == "__main__":
    run()
