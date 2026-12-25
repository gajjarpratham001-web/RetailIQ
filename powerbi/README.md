# Power BI Desktop handover

The pipeline writes 11 Snappy Parquet files into `powerbi/export`. They are deliberately excluded from Git. Run `python -m pipelines.run` first. Power BI Desktop is required to author and test the report. No PBIX is included.

1. Open a blank Power BI Desktop report. Under **Transform data → Manage parameters** add a Text parameter named `ExportFolder` containing the absolute path of the export directory without a final backslash.
2. Create a blank query called `LoadRetail`. Paste [Load.m](Load.m) in Advanced Editor. It returns a function. Create blank queries using the formula bar, e.g. `= LoadRetail("fact_order_lines")`. Give each query its exact table name. Repeat for dim_date, dim_products, dim_geography, revenue_forecasts, cohorts, recommendations and quality. Skip monthly unless using it as a disconnected reconciliation table.
3. Create dim_customers using [Customers.m](Customers.m). It merges the snapshot before import. Leave IDs as whole numbers, invoice and sku as text, day_key and month_start as dates, credit as Boolean, amount as fixed decimal and risk as decimal. Close and Apply. Mark dim_date as the date table on day_key, disable automatic date hierarchies and set the locale to English (United Kingdom).
4. Create **single direction, one-to-many** relationships from dim_date.day_key, dim_products.sku, dim_geography.country and dim_customers.customer_id to matching fields in fact_order_lines. Disable automatic relationships to other tables. Blank IDs resolve to the unknown member. Forecast dates and cohort ages have independent timelines. Keep recommendations disconnected and filter directly by its product column.
5. Use **New measure** once per assignment in [Measures.dax](Measures.dax). Apply £ formatting to amounts, percent to shares, growth, rates and risk. Import [RetailIQ.json](RetailIQ.json) via **View → Themes → Browse**. Mark each page “Historical · UCI Online Retail II”. Use single contiguous date ranges for time intelligence and complete calendar months for MoM.
6. Check 1 Dec 2010 – 30 Nov 2011 with no other filters. Net Revenue should show £9,350,947.21, Orders 18,957 and Identified Buyers 4,293. Full archive net including partial December is £18,980,128.63. Compare against [KPI definitions](../docs/KPI_DEFINITIONS.md). Refresh after rebuilding exports.

## Three 16:9 report pages

| Page | Top strip | Centre | Bottom and interactions |
|---|---|---|---|
| Executive Performance | Date and country slicers, net, growth, orders, AOV and buyers | Current and prior net by month, market contribution bars | Credit rate and repeat rate by month. Select a market to filter trend. Default to the reference year above. |
| Customer Intelligence | Fixed 30 Nov 2011 header, segment and cluster slicers, scored count, mean risk, expected gross | RFM group bars and risk vs predicted gross scatter by customer_id | Buyer table with recency, frequency, monetary, drivers. Cohort matrix with age on columns and retention as colour. Keep matrix independent. Disable transaction slicers on this page. |
| Product and Revenue Performance | SKU, date and country slicers, gross, credited units and credit rate | SKU ranking and net by month. Use SKU as rank axis and name as tooltip. | Separate pair table with confidence, trials and lift. Use a separate forecast chart on its own day_key axis. Disable actual-date interactions with both. |

Validate the measures, theme and relationships in Desktop before distribution.
