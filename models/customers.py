"""Point-in-time revenue and inactivity experiments."""

import json
from pathlib import Path
import numpy as np
import pandas as pd
import shap
from sklearn.cluster import KMeans
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn import metrics as m
from sklearn.calibration import calibration_curve
from xgboost import XGBClassifier
from pipelines.config import AS_OF, SEED, connect


def snapshot(db, date: str, labels: bool = True) -> pd.DataFrame:
    db.execute("set variable cutoff = cast(? as date)", [date])
    history = (
        db.sql("""
    with past as (select *,getvariable('cutoff')-day_key age_days from fact_order_lines
    where day_key<getvariable('cutoff') and customer_id is not null),
    features as (
    select customer_id,min(age_days) filter(not credit) recency,
    max(age_days) filter(not credit) tenure,count(distinct invoice) filter(not credit) frequency,
    sum(amount) filter(not credit) monetary, sum(amount) net,
    count(distinct sku) filter(not credit) diversity,count(distinct invoice) filter(credit) credits,
    sum(case when age_days<=90 then amount when age_days<=180 then -amount else 0 end) spend_change,
    count(distinct invoice) filter(not credit and age_days<=90) -
    count(distinct invoice) filter(not credit and age_days between 91 and 180) frequency_change
    from past group by 1 having frequency>0)
    select *,monetary/frequency aov,coalesce((tenure-recency)/nullif(frequency-1,0),0) gap_days
    from features order by 1""")
        .df()
        .set_index("customer_id")
    )
    if labels:
        future = (
            db.sql("""select customer_id,sum(gross) future from orders where
            day_key>=getvariable('cutoff') and day_key<getvariable('cutoff')+90 group by 1""")
            .df()
            .set_index("customer_id")
        )
        history["future"] = future.future.reindex(history.index, fill_value=0)
        history["inactive"] = (history.future == 0).astype(int)
    return history


def segment(frame: pd.DataFrame) -> tuple[pd.DataFrame, list]:
    r, f, v = frame.recency, frame.frequency, frame.monetary
    out = pd.DataFrame(index=frame.index)

    def score(x):
        return np.ceil(x.rank(pct=True) * 5).astype(int)

    out["rfm"] = 100 * score(-r) + 10 * score(f) + score(v)
    out["segment"] = np.select(
        [
            r > 365,
            r > 180,
            r > 90,
            (r <= 45) & (f >= 5) & (v >= v.quantile(0.75)),
            f >= 3,
            (f == 1) & (r <= 30),
        ],
        ["Lost", "Hibernating", "At risk", "Champions", "Loyal", "New"],
        default="Potential loyalists",
    )
    x = StandardScaler().fit_transform(
        np.log1p(frame[["recency", "frequency", "monetary"]])
    )
    results = []
    for k in range(2, 8):
        fit = KMeans(k, n_init=15, random_state=SEED).fit(x)
        results.append(
            dict(
                k=k,
                inertia=round(fit.inertia_),
                silhouette=round(
                    m.silhouette_score(
                        x, fit.labels_, sample_size=2000, random_state=SEED
                    ),
                    4,
                ),
                davies=round(m.davies_bouldin_score(x, fit.labels_), 4),
            )
        )
        out[k] = fit.labels_
    best = max(results, key=lambda row: row["silhouette"])["k"]
    out["cluster"] = out[best] + 1
    return out[["rfm", "segment", "cluster"]], results


def measure(y, p) -> dict:
    pred = p >= 0.5
    truth = y.to_numpy()
    n = int(np.ceil(len(y) / 10))
    cutoff = np.sort(p)[-n]
    top = p > cutoff
    # Fractional allocation within ties avoids arbitrary prior-model lift.
    lift = (
        (truth[top].sum() + (n - top.sum()) * truth[p == cutoff].mean()) / n / y.mean()
    )
    observed, expected = calibration_curve(y, p, n_bins=8, strategy="quantile")
    return dict(
        precision=m.precision_score(y, pred, zero_division=0),
        recall=m.recall_score(y, pred),
        f1=m.f1_score(y, pred),
        roc=m.roc_auc_score(y, p),
        pr=m.average_precision_score(y, p),
        brier=m.brier_score_loss(y, p),
        lift=lift,
        confusion=m.confusion_matrix(y, pred).tolist(),
        calibration=[dict(predicted=a, actual=b) for a, b in zip(expected, observed)],
    )


def explain(model, x: pd.DataFrame) -> list[str]:
    if hasattr(model, "named_steps"):
        scaled = model[0].transform(x)
        values = shap.LinearExplainer(model[1], scaled).shap_values(scaled)
    elif isinstance(model, DummyClassifier):
        return ["No individual effects"] * len(x)
    else:
        values = shap.TreeExplainer(model).shap_values(x, check_additivity=False)
        if values.ndim == 3:
            values = values[:, :, 1]
    return [
        " · ".join(
            f"{x.columns[j].replace('_', ' ')} {'↑' if row[j] > 0 else '↓'} {abs(row[j]):.3f}"
            for j in np.argsort(-np.abs(row))[:3]
        )
        for row in values
    ]


def run() -> None:
    with connect() as db:
        train = pd.concat(
            [
                snapshot(db, d)
                for d in ["2010-06-01", "2010-09-01", "2010-12-01", "2011-03-01"]
            ]
        )
        val, test = snapshot(db, "2011-06-01"), snapshot(db, "2011-09-01")
        current = snapshot(db, AS_OF, False)
        features = list(current)
        segments, cluster = segment(current)
        candidates = {
            "Prior": DummyClassifier(strategy="prior"),
            "Logistic": make_pipeline(
                StandardScaler(), LogisticRegression(max_iter=1000)
            ),
            "Forest": RandomForestClassifier(
                n_estimators=120, min_samples_leaf=20, random_state=SEED, n_jobs=2
            ),
            "XGBoost": XGBClassifier(
                n_estimators=80,
                max_depth=3,
                learning_rate=0.07,
                random_state=SEED,
                n_jobs=2,
            ),
        }
        risk = []
        for name, model in candidates.items():
            model.fit(train[features], train.inactive)
            for split, data in [("Validation", val), ("Test", test)]:
                risk.append(
                    dict(
                        model=name,
                        split=split,
                        n=len(data),
                        **measure(
                            data.inactive, model.predict_proba(data[features])[:, 1]
                        ),
                    )
                )
        winner = min(
            (r for r in risk if r["split"] == "Validation"), key=lambda r: r["brier"]
        )["model"]
        reg = RandomForestRegressor(
            n_estimators=150, min_samples_leaf=25, random_state=SEED, n_jobs=2
        )
        reg.fit(train[features], train.future)
        value = []

        def baseline(x):
            return x.monetary * 90 / np.maximum(x.tenure, 180)

        for split, data in [("Validation", val), ("Test", test)]:
            for name, p in [
                ("Run rate", baseline(data)),
                ("Forest", reg.predict(data[features])),
            ]:
                value.append(
                    dict(
                        model=name,
                        split=split,
                        mae=m.mean_absolute_error(data.future, p),
                        rmse=m.root_mean_squared_error(data.future, p),
                        expected=p.sum(),
                        actual=data.future.sum(),
                    )
                )
        choice = min(value[:2], key=lambda r: r["mae"])["model"]
        full = pd.concat([train, val, test])
        chosen = candidates[winner].fit(full[features], full.inactive)
        pred = pd.DataFrame(index=current.index)
        pred["risk"] = chosen.predict_proba(current)[:, 1]
        pred["predicted_gbp"] = (
            reg.fit(full[features], full.future).predict(current)
            if choice == "Forest"
            else baseline(current)
        )
        pred["drivers"] = explain(chosen, current)
        for name, df in [
            ("customer_features", current),
            ("customer_segments", segments),
            ("customer_predictions", pred),
        ]:
            db.register("result", df.reset_index())
            db.execute("create or replace table " + name + " as select * from result")
        db.execute(
            "create or replace view profiles as select * from customer_features join customer_segments using(customer_id) join customer_predictions using(customer_id)"
        )
        report = dict(
            risk=risk, winner=winner, value=value, choice=choice, clusters=cluster
        )
        Path("data/processed").mkdir(exist_ok=True)
        Path("data/processed/customers.json").write_text(json.dumps(report, indent=2))
        print(winner, choice, len(current))


if __name__ == "__main__":
    run()
