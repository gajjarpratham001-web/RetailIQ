# RetailIQ · Customer Intelligence & Revenue Analytics

[![RetailIQ verification](https://github.com/gajjarpratham001-web/RetailIQ/actions/workflows/verify.yml/badge.svg)](https://github.com/gajjarpratham001-web/RetailIQ/actions/workflows/verify.yml)

**How did revenue grow when order volume fell?** RetailIQ traces a UK retailer’s sales back to invoices, separates changes in basket size from changes in demand, and helps management choose which retention and merchandising ideas to test.

[Executive report](reports/EXECUTIVE_REPORT.md) · [Run locally](#run-on-windows) · [Model evaluation](docs/MODEL_EVALUATION.md) · [Power BI](powerbi/README.md) · [Five-minute demo](docs/INTERVIEW_PREPARATION.md#five-minute-demonstration)

![RetailIQ Executive Overview with revenue comparisons, country contribution and leading products](docs/screenshots/overview.png)

## What changed?

The last complete year covers **1 December 2010 to 30 November 2011**. All transactions are historical. The workbook ends on 9 December 2011, so the final partial month is available through date filters and excluded from the standard comparison.

| Measure | Previous 12 months | Latest complete 12 months |
|---|---:|---:|
| Gross merchandise sales | £9,428,750.36 | £9,655,544.63 |
| Credits | £240,932.16 | £304,597.42 |
| **Net revenue** | **£9,187,818.20** | **£9,350,947.21** |
| Orders | 19,743 | 18,957 |
| Identified buyers | 4,239 | 4,293 |
| Average gross order | £477.57 | £509.34 |
| Repeat buyer rate | 66.4% | 63.9% |

Larger baskets contributed £602,168, offsetting £375,373 lost to lower volume and £63,665 in additional credits. The net result was **£163,129 growth**. The most useful follow-up is a controlled test of second-order reminders. Buyers who placed several orders in their first 30 days were 26.0 percentage points more likely to return in days 30–89. Existing loyalty could explain the association.

A single £77,183.60 sale and matching credit on 18 January 2011 explains why an apparently problematic storage jar needs an invoice review before a product decision. [Read the evidence](docs/BUSINESS_INSIGHTS.md).

## Explore the 14 views

| Area | Views | Try this |
|---|---|---|
| Commercial performance | Executive Overview, Revenue Analytics, Product Intelligence | Change the market, inspect the revenue bridge and search for SKU 23166. |
| Customers | Customer Intelligence, Customer Segmentation, Churn Prediction, Customer Lifetime Value | Look up buyer 12347, inspect the SHAP contributions and compare historical RFM with K-means. |
| Purchasing patterns | Market Basket Analysis, Retention & Cohorts | Select 23172. The green tea plate occurred in 101 of 112 qualifying holdout baskets. Switch between customer and sales retention. |
| Planning | Revenue Forecasting, Marketing Simulator, Anomaly Detection | Compare 30, 60 and 90 days. Change contact cost or discount and check the break-even conversion rate. |
| Governance | Decision Centre, Data Quality & Methodology | Trace a recommendation to its evidence, assumptions and proposed success measure. |

<details>
<summary>View customer, cohort, planning and mobile screenshots</summary>

![Customer profile with SHAP explanation](docs/screenshots/customer.png)
![Acquisition cohort heatmap](docs/screenshots/cohorts.png)
![Daily revenue forecast](docs/screenshots/forecast.png)
![Campaign sensitivity](docs/screenshots/simulate.png)
<img src="docs/screenshots/mobile.png" width="320" alt="Executive overview on a phone">

</details>

## Run on Windows

Install **Git**, **Python 3.12** with the Python launcher and **Node.js 24** with npm. In PowerShell run the following commands. The first build requires internet access and a few minutes for processing, training and tests.

```powershell
git clone https://github.com/gajjarpratham001-web/RetailIQ.git
cd RetailIQ
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\Start.ps1
```

Open **[http://127.0.0.1:3000](http://127.0.0.1:3000)**. Expect £9,350,947 net revenue and 18,957 orders with the default dates. Inspect [the API](http://127.0.0.1:3000/docs) or export the monthly CSV. Stop the server with Ctrl+C. Add `-Rebuild` to the launch command to regenerate the data. The script sets no permanent execution policy.

For the manual database setup, independent API and frontend commands and offline workbook import, see [Deployment](docs/DEPLOYMENT.md). DuckDB creates a local database at `data/retail.duckdb`. No database password is required. If automatic download fails, place the original workbook at `data/raw/online_retail_II.xlsx`.

### Updating a Windows installation

If the old launcher stopped while importing PyArrow, update the checkout with `git pull --ff-only` and run `.\scripts\Start.ps1` from the repository root. Windows uses a separate `.venv-win` environment and DuckDB's native Parquet support. The previous `.venv` stays untouched. No application-control settings need changing. Wait for **Uvicorn running** before opening the address. If another library is blocked, consult the device administrator.

### Linux or macOS

```bash
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=2
python -m pipelines.run
dbt build --project-dir dbt --profiles-dir dbt
python -m pytest -q
npm --prefix frontend ci
npm --prefix frontend run build
python -m uvicorn backend.main:app --host 127.0.0.1 --port 3000
```

### Docker Compose

```bash
docker compose build
docker compose run --rm retailiq python -m pipelines.run
docker compose run --rm retailiq dbt build --project-dir dbt --profiles-dir dbt
docker compose up
```

Use the same local URL. To stop, run `docker compose down`. The named data volume persists between launches.

## Data engineering and controls

Daqing Chen, [Online Retail II](https://archive.ics.uci.edu/dataset/502/online+retail+ii), UCI Machine Learning Repository, [doi:10.24432/C5CG6D](https://doi.org/10.24432/C5CG6D), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). This project normalises, filters, aggregates and models the original workbook. The software licence is separate from the data licence.

The two sheets contain **1,067,371 raw lines**. Matching repeated occurrences across sheets removed 22,523 duplicate lines. A further 6,029 nonpositive-price or zero-quantity rows and 5,901 nonstandard product codes stay in the audit. The remaining **1,032,918 lines reconcile to £18,980,128.63 net** including the partial month. Ambiguous same-sheet repeats are flagged. Anonymous orders count towards finance but never create a shared customer profile.

```mermaid
flowchart LR
  UCI[UCI workbook] --> Raw[Calamine and Parquet]
  Raw --> Audit[Line-level audit]
  Audit --> DB[(DuckDB star)]
  DB --> dbt[dbt marts and checks]
  DB --> Models[Python model evaluation]
  DB --> API[FastAPI]
  Models --> API
  API --> UI[React and Recharts]
  DB --> BI[Power BI exports]
```

```mermaid
erDiagram
  DIM_DATE ||--o{ FACT_ORDER_LINES : dates
  DIM_PRODUCTS ||--o{ FACT_ORDER_LINES : identifies
  DIM_GEOGRAPHY ||--o{ FACT_ORDER_LINES : locates
  DIM_CUSTOMERS o|--o{ FACT_ORDER_LINES : purchases
  DIM_CUSTOMERS ||--o| CUSTOMER_FEATURES : observed
  CUSTOMER_FEATURES ||--|| CUSTOMER_SEGMENTS : grouped
  CUSTOMER_FEATURES ||--|| CUSTOMER_PREDICTIONS : scored
```

[Architecture and pipeline](docs/ARCHITECTURE.md) · [Data dictionary](docs/DATA_DICTIONARY.md) · [Audit report](docs/DATA_QUALITY_REPORT.md) · [KPI definitions](docs/KPI_DEFINITIONS.md)

### SQL example

The [28 business queries](sql/business.sql) cover year-on-year performance, invoice gaps, Pareto concentration, lifecycle, recommendations, product ranking and cancellations. This example computes the order-volume contribution while holding last month's basket size constant.

```sql
with m as (
  select month_start, orders,
         lag(orders) over (order by month_start) as last_orders,
         lag(gross / nullif(orders, 0)) over (order by month_start) as last_aov
  from monthly
)
select month_start, (orders - last_orders) * last_aov as volume_effect
from m order by month_start;
```

Net revenue subtracts credit value from gross merchandise sales. AOV divides gross sales by positive orders. Credit rate divides credit value by gross sales. Repeat rate uses identified buyers with two or more purchases. The pipeline also compares indexed and unindexed customer lookups using EXPLAIN ANALYZE and 51 warm queries each. In the [saved benchmark](reports/plans.txt), a selective customer lookup fell from 0.821 ms to 0.423 ms. Runtime varies by machine and query.

## Model performance

| Task | Selection rule | Measured performance |
|---|---|---|
| 90-day inactivity | Lowest validation Brier score, random forest | Test ROC-AUC 0.791, average precision 0.815 and top-decile lift 1.60× across 5,224 buyers |
| 90-day gross spend | Lowest validation MAE, random forest | Test MAE £423.99 versus £399.82 for the historical benchmark. Keep the benchmark for planning pending further evaluation. |
| Daily net revenue | Lowest 90-day WAPE across nine rolling origins | Lag forest 34.8%, year-aligned baseline 35.9%, last-day baseline 61.6% |
| Segmentation | Silhouette with inertia and Davies–Bouldin checks | Two clusters, silhouette 0.434. Seven named RFM groups support distinct outreach policies. |

Chronological labels and features are separated at each cutoff. Training ends with the March 2011 snapshot, validation starts in June and testing in September. The scored snapshot uses information through 30 November. Review the [full comparison tables and assumptions](docs/MODEL_EVALUATION.md).

## Engineering checks

Run `ruff check .`, `python -m pytest -q` and `dbt build --project-dir dbt --profiles-dir dbt` after generating data. With the server running in another terminal, install Playwright using `python -m pip install playwright` and `python -m playwright install chromium`, then run `python scripts/browser_test.py`. [GitHub Actions](https://github.com/gajjarpratham001-web/RetailIQ/actions) reruns the analytical pipeline, TypeScript build, tests and browser checks.

The backend uses Python, pandas, NumPy, DuckDB, scikit-learn, XGBoost, SHAP, Statsmodels, SciPy, FastAPI and Pydantic. The interface uses React, TypeScript, Vite, Tailwind CSS, Lucide and Recharts. Power BI support includes eleven generated Parquet tables, 31 DAX measures, Power Query scripts, a theme and three page layouts. Authoring and validation in Power BI Desktop remain separate.

## Limits and next steps

Inactivity is a time-window proxy. Forecast errors overlap across origins. The data cannot establish marketing impact or profit. The application is for local historical analysis and has no user authentication. Before operational use, add controlled experiments, a governed product catalogue, margin and consent data, scheduled drift checks and authenticated deployment.

**Pratham Gajjar** · MSc Artificial Intelligence · University of East London · London, UK
