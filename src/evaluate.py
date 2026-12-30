"""Quantify holdout sensitivity using paired weekly blocks and alternate list sizes."""
import random
from pathlib import Path

import duckdb

ROOT = Path(__file__).resolve().parents[1]


def bootstrap(rows, iterations=10000):
    # Resample paired weeks to retain common weather shocks and within-week dependence.
    rng = random.Random(2025)
    samples = []
    for _ in range(iterations):
        draw = rng.choices(rows, k=len(rows))
        samples.append(sum(x for x, y in draw) / sum(y for x, y in draw) - 1)
    samples.sort()
    return samples[int(.025 * iterations)], samples[int(.975 * iterations)]


def main():
    with duckdb.connect(str(ROOT / 'raw/analysis.duckdb'), read_only=True) as db:
        rows = db.sql("""
            SELECT sum(selected),sum(baseline) FROM holdout
            GROUP BY date_trunc('week',day) ORDER BY date_trunc('week',day)
        """).fetchall()
        lo, hi = bootstrap(rows)
        print(f'{len(rows)} week blocks, 95% percentile interval {lo:.2%} to {hi:.2%}')


if __name__ == '__main__':
    main()
