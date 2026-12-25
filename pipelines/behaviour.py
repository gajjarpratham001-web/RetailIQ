"""Independent customer-level comparisons with Holm adjustment."""

from pathlib import Path
from scipy.stats import ttest_ind
import numpy as np
import pandas as pd
from statsmodels.stats.multitest import multipletests
from pipelines.config import connect


def run() -> None:
    with connect() as db:
        db.execute(Path("sql/behaviour.sql").read_text(encoding="utf-8"))
        data = db.sql("select * from lifecycle join profiles using(customer_id)").df()
        results = []

        def compare(name, x, y, log=False):
            if log:
                x, y = np.log(x), np.log(y)
            result = ttest_ind(x, y, equal_var=False)
            low, high = result.confidence_interval()
            results.append(
                dict(
                    comparison=name,
                    n1=len(x),
                    n2=len(y),
                    effect=x.mean() - y.mean(),
                    low=low,
                    high=high,
                    p=result.pvalue,
                    skew1=x.skew(),
                    skew2=y.skew(),
                )
            )

        repeat = data.frequency > 1
        compare("Repeat vs single · log AOV", data.aov[repeat], data.aov[~repeat], True)
        compare(
            "Germany vs UK · log AOV",
            data.aov[data.market == "Germany"],
            data.aov[data.market == "United Kingdom"],
            True,
        )
        early = data[data.acquired <= "2011-09-02"]
        compare(
            "2+ vs 1 first-month orders · retention",
            early.retained[early.first_orders > 1].astype(float),
            early.retained[early.first_orders == 1].astype(float),
        )
        compare(
            "Champions vs loyal · any credit",
            *(
                data.credits[data.segment == s].gt(0).astype(float)
                for s in ["Champions", "Loyal"]
            ),
        )
        for row, p in zip(
            results, multipletests([r["p"] for r in results], method="holm")[1]
        ):
            row["adjusted"] = p
        tests = pd.DataFrame(results)
        if tests[["n1", "n2"]].min().min() < 30:
            raise ValueError("Small group")
        db.register("test_frame", tests)
        db.execute("create or replace table comparisons as select * from test_frame")
        print(tests.to_string(index=False))
        print(
            db.sql("select count(*),sum(successes)/sum(trials) from rules").fetchall()
        )


if __name__ == "__main__":
    run()
