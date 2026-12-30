# DockShift · Bike-share operations analytics

**If a crew can check five stations before the morning rush, which five should it visit?**

DockShift uses **2,029,304 Citi Bike trips** in Jersey City and Hoboken to compare two ways of choosing stations. It turns a year-over-year demand review into a decision a dispatcher can test.

[Operations brief](reports/OPERATIONS.md) · [SQL](sql/) · [Data checks](reports/audit.csv) · [Test results](reports/test.csv) · [Reproduce the analysis](#reproduce-the-analysis)

![DockShift dashboard showing monthly demand, electric-bike share, peak hours and station rankings](docs/overview.png)

## What changed?

| Measure | 2024 | 2025 |
|---|---:|---:|
| Rides retained | 1,036,361 | 992,943 |
| Electric rides | 611,710 | 637,759 |
| Member rides | 786,411 | 773,818 |
| Casual rides | 249,950 | 219,125 |
| Mean ride time | 8.91 min | 8.54 min |

Casual riders accounted for **30,825 of the 43,418 fewer rides**. Electric rides increased by 26,049 while classic rides fell by 69,467. The records do not distinguish changes in customer preferences from changes in the available fleet.

## Which stations should crews check?

We froze two lists using weekday mornings in January–September 2025. One ranks stations by departures. The other subtracts arrivals before ranking. On each of the next 66 weekday mornings, we counted net bike losses at each station and treated net gains as zero.

| Five-station list | Oct–Dec depletion | Share of network depletion |
|---|---:|---:|
| Most departures | 2,255 | 14.6% |
| Greatest net loss | 2,454 | 15.9% |

The net-loss list covered **8.8% more depletion** and led on 49 mornings. The advantage reversed for a 15-station list. The [operations brief](reports/OPERATIONS.md) explains the comparison, uncertainty and pilot design.

## Run the dashboard

The dashboard includes all aggregates, fonts and charts. There is no API key, database server or JavaScript build step. From a terminal with Git and Python 3.12 installed, run the following commands. On Windows, use `py -3.12` in place of `python` if needed.

```sh
git clone --single-branch --branch dockshift https://github.com/gajjarpratham001-web/RetailIQ.git DockShift
cd DockShift
python -m http.server 3000 --bind 127.0.0.1 --directory web
```

Open [localhost on port 3000](http://127.0.0.1:3000/).

For a portable copy, run `python src/portable.py` from the project directory. It bundles the charts, data, code, font and license in `DockShift.html`.

1. **Overview** compares 2025 with the same period in 2024. Select a city and quarter, switch to daily averages or focus a chart point. Use arrow keys on the heatmap.
2. **Station balance** shows where trips begin and end within each weekday rush window. Search for Hamilton Park and switch between morning and evening. Select a station for detail.
3. **Strategy test** compares fixed lists across both cities. The dates stay fixed so dashboard filters cannot change the evaluation period.

**Export CSV** downloads monthly counts for both years, matching station rows, or daily results, depending on the view. Duration totals are in seconds. The printed percentage-point change uses unrounded shares.

## Reproduce the analysis

Use a fresh Python 3.12 virtual environment. The first build fetches 24 archives and checks them against [the SHA-256 manifest](sources.sha256). Allow about 2 GB of free disk for archives, extracted files and the local DuckDB database.

```sh
python -m pip install -r requirements.txt
python src/build.py
python src/evaluate.py
python -m unittest discover -s tests -v
```

For the optional browser checks, install Playwright and its Chromium browser. The script starts a temporary loopback server.

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/browser.py
```

| Component | Purpose |
|---|---|
| [src/build.py](src/build.py) | Verify sources, execute SQL, reconcile charts and publish local aggregates |
| [01_trips.sql](sql/01_trips.sql) | Parse timestamps, deduplicate ride IDs and assign one outcome to each row |
| [02_activity.sql](sql/02_activity.sql) | Calculate city-month, weekday-hour and station totals |
| [03_flow.sql](sql/03_flow.sql) | Build arrival and departure events, freeze rankings and evaluate four list sizes |
| [src/evaluate.py](src/evaluate.py) | Resample paired calendar weeks to estimate uncertainty |
| [reports](reports/) | Inspect the audit, monthly data, station selections, daily test and sensitivity checks |
| [web](web/) | Explore the static dashboard with built-in SVG charts and CSV downloads |

## Data and attribution

This independent project uses [Citi Bike System Data](https://citibikenyc.com/system-data) under the [data sharing policy](https://citibikenyc.com/data-sharing-policy). Source archives come from the [tripdata bucket](https://s3.amazonaws.com/tripdata/index.html). The repository contains derived aggregates and a download manifest. Raw records remain local. DM Sans is distributed under the [SIL Open Font License](web/fonts/OFL.txt).
