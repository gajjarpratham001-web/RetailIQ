# RetailIQ · Reproducibility record

All project files are versioned in this repository. A new checkout can rebuild from UCI without the original Cloud workspace. Keep large workbooks, Parquet exports and the DuckDB file out of source control.

- [x] 01 Python 3.12 and Node 24 setup
- [x] 02 Both UCI sheets ingested
- [x] 03 Row-count and financial reconciliation
- [x] 04 DuckDB warehouse, 28 executed SQL analyses and indexed lookup measurement
- [x] 05 Four dbt models and six passing data tests
- [x] 06 Four customer-level comparisons with 95% intervals and Holm adjustment
- [x] 07 RFM, K-means, four inactivity models, SHAP and two 90-day value methods
- [x] 08 Six forecasting methods, nine origins, two-item Apriori and held-out baskets
- [x] 09 API routes and input validation
- [x] 10 Production frontend build and 14 views
- [x] 11 Marketing simulation, anomaly review and Decision Centre
- [x] 12 Eleven Parquet exports verified against warehouse counts. DAX, M and theme supplied for Desktop.
- [x] 13 All 35 Python tests passed. Browser exercised all views on desktop and mobile.
- [x] 14 Executive report, reference guides, genuine screenshots, interview questions and CV bullets
- [x] 15 GitHub publication and [end-to-end test](https://github.com/gajjarpratham001-web/RetailIQ/actions/runs/51781507897)

## Recheck on a new machine

Follow [Deployment](docs/DEPLOYMENT.md). Compare the overview with the annual figures in the README. Inspect the latest Actions run for dependency or download failures. The browser test regenerates screenshots locally. Generated data is never required to clone this repository.

Windows native execution and report rendering inside Power BI Desktop require separate validation. Any estimate of budget impact is a scenario, and scoring uses an historical 30 November 2011 cutoff.