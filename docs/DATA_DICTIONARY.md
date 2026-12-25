# Warehouse dictionary

All monetary fields use GBP. Calendar dates follow the workbook without timezone conversion. An invoice is a document and may contain multiple line items.

| Relation | Row grain and key | Interpretation |
|---|---|---|
| raw_data | Sheet and source row | Two-sheet Parquet view |
| audit_lines | Sheet and row_no | Canonical raw line with occurrence, copy_no and disposition |
| quality | Disposition | Row counts, signed value, diagnostic flags |
| fact_order_lines | Sheet and row_no | Accepted sale or credit, joined by day_key, sku, country and nullable customer_id |
| fact_cancellations | Accepted credit line | Filtered view of the fact, never add twice |
| dim_date | Calendar day | Day, month, weekday and complete-month flag |
| dim_geography | Country text | Observed country from the source |
| dim_products | Normalised sku | Latest available display description |
| dim_customers | Known customer ID | First and last positive order dates, possibly null |
| orders | Positive invoice, customer, date and country | Gross merchandise amount and SKU breadth |
| daily | Calendar day | Includes zero-activity days |
| monthly | Complete month | Net, gross, orders and credits |
| customer_features | Known purchaser at 1 Dec 2011 | RFM, net, breadth, tenure, gap, credit count and recent shifts |
| customer_segments | Scored customer | Rule, RFM score and cluster |
| customer_predictions | Scored customer | Inactivity probability, expected gross purchases and main SHAP contributions |
| profiles | Scored customer | Joined snapshot across the three preceding tables |
| lifecycle | Customer | First observed month, time to second order and early activity |
| cohorts | Acquisition month and observed age in months | Initial buyers, active buyers, gross sales and retention |
| rules / recommendations | Directed pair of distinct products | Counts, rule metrics, validation trials and complementary names |
| comparisons | Hypothesis | Welch estimate, interval, sample sizes, skewness and adjusted probability |
| backtests | Origin index, model and lead day | Actual, estimate and signed error |
| revenue_forecasts | Projected day | Net estimate and empirical daily bounds |
| anomalies | Flagged historical day | Deviation from weekday history, outlier score and largest SKU-country movement |
| stg_lines | Retained merchandise line | dbt splitting sales from credits |
| int_invoices | Day, country, invoice and buyer | dbt invoice totals |
| mart_customers | Identified ID | dbt totals including credit-only IDs |
| mart_markets | Month and country | dbt sales, credits and active buyers |

Feature values use orders strictly before the scoring date. Recency and tenure count days since the latest and first sale. Frequency counts purchases, diversity counts distinct purchased SKUs, gap_days is (tenure − recency) / (frequency − 1) for repeat buyers and zero otherwise. Spend and frequency changes compare the latest 90 days with the preceding 90. Spend changes include credits.
