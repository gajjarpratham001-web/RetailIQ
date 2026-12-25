# Deployment guide

These commands assume the source tree is available. Use Python 3.12, Node.js 24, npm and Git. Use a short path such as C:\work\RetailIQ on Windows. The Windows launcher uses a dedicated .venv-win environment. DuckDB handles the workbook cache and Power BI exports on Windows without PyArrow.

## Windows PowerShell

Run in the repository root. No separate database server is necessary. The pipeline creates data/retail.duckdb, the analytical tables, JSON metrics and Power BI exports.

```powershell
$env:PYTHONUTF8 = "1"
py -3.12 -m venv .venv-win
$py = ".\.venv-win\Scripts\python.exe"
$env:OMP_NUM_THREADS = "2"
$env:OPENBLAS_NUM_THREADS = "1"
& $py -m pip install -r requirements.txt
& $py -m pipelines.run
.\.venv-win\Scripts\dbt.exe build --project-dir dbt --profiles-dir dbt
& $py -m pytest -q
.\.venv-win\Scripts\ruff.exe check .
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run build
& $py -m uvicorn backend.main:app --host 127.0.0.1 --port 3000
```

Open http://127.0.0.1:3000 and inspect the schema at http://127.0.0.1:3000/docs. The default overview should show £9,350,947 net and 18,957 orders. Select Germany, check a changed total, reset and export a CSV. If using the alternative scripts/Start.ps1 launcher, review it first and use the Rebuild switch after any data changes.

## Independent frontend and backend

Run the following in two PowerShell windows from the same root after building the warehouse. The Vite server proxies API traffic to port 9000.

```powershell
.\.venv-win\Scripts\python.exe -m uvicorn backend.main:app --port 9000 --reload
```

```powershell
npm.cmd --prefix frontend run dev -- --port 5173
```

## Database and offline import

The download helper can run alone with `python -m pipelines.download`. If downloading fails, manually download the [UCI archive](https://archive.ics.uci.edu/dataset/502/online+retail+ii) and extract online_retail_II.xlsx into data/raw without renaming sheets. Run the pipeline again. Keep services stopped during rebuilds. The default DuckDB configuration expects a single batch writer. Use RETAIL_DB consistently in the API, dbt and pipeline shells if overriding the database path.

```powershell
.\.venv-win\Scripts\python.exe -c "import duckdb; print(duckdb.connect('data/retail.duckdb',read_only=True).sql('select * from monthly order by 1 desc limit 3'))"
```

## Containers

```powershell
docker compose build
docker compose run --rm retailiq python -m pipelines.run
docker compose run --rm retailiq dbt build --project-dir dbt --profiles-dir dbt
docker compose up
```

The warehouse and exports persist in named volumes. Stop with `docker compose down`. Keep the service local because it has no user authentication. A local server can serve the dashboard, while GitHub hosts the code.

## Updating the repository

The main repository is [gajjarpratham001-web/RetailIQ](https://github.com/gajjarpratham001-web/RetailIQ). To verify a fresh checkout, compare the local and remote commit identifiers. To publish subsequent changes, choose the files explicitly and check the staged diff for credentials and generated data.

```powershell
git status --short
git rev-parse HEAD
git ls-remote origin refs/heads/main
git switch -c improve-retailiq
# Edit tracked source files, then review changes
git add -p
git diff --cached
git commit -m "Improve RetailIQ analysis"
git push -u origin improve-retailiq
```

Open a pull request and check the GitHub Actions results before merging. CI needs access to the UCI and package download hosts.
