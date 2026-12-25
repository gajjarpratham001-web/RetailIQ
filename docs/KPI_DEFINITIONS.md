# KPI definitions

| Metric | Numerator or definition | Denominator or scope |
|---|---|---|
| Gross sales | Sum of positive merchandise amounts | GBP, including anonymous purchases |
| Credits | Absolute value of negative merchandise lines | Credit-note date, without original-order matching |
| Net revenue | Gross sales less credits | GBP, excluding nonstandard codes |
| Orders | Distinct positive invoices | At least one selected positive line |
| Customers | Distinct known IDs with purchases | Excludes anonymous and credit-only buyers |
| AOV | Gross merchandise sales | Distinct positive invoices |
| Repeat rate | Identified buyers with at least two orders | Identified buyers in the same filter context |
| Credit rate | Value of credits | Gross sales, may exceed 100% |
| Top 10 share | Ten largest identified buyer gross totals | Identified gross sales |
| Growth | Current net less net one year earlier | Prior net for non-overlapping comparable dates |
| Net units | Sum of signed quantities | Credits reduce units |
| Retention at month m | Cohort buyers with purchases at m | Initial cohort size |
| Revenue retention | Cohort gross purchases at m | Initial month gross purchases |
| Risk | Estimated probability of zero purchases in 90 days | Buyers known by the prediction date |
| Customer value | Forecast 90-day gross purchases per buyer | Excludes future acquisition and profit |
| Support | Baskets with both products | Eligible positive baskets |
| Confidence | Baskets with both | Baskets with the first product |
| Lift | Confidence | Overall frequency of second product |
| Leverage | Joint support minus product of marginal supports | Probability points |
| WAPE | Sum of absolute daily errors | Sum of absolute actual daily net |
| Campaign ROI | Hypothetical incremental contribution less contact spend | Contact spend |

The transaction views default to 1 December 2010 through 30 November 2011. The prior year uses identical dates shifted one calendar year. Unsupported or zero-denominator ratios are blank. A product filter counts just matching lines, so AOV becomes gross selected product sales per matching order. Segment filters apply the end-November snapshot retrospectively. Avoid interpreting a segment-filtered history as a prediction made at that earlier date.
