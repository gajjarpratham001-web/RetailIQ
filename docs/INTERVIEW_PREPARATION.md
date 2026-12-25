# RetailIQ interview preparation

**Pratham Gajjar · MSc Artificial Intelligence · University of East London**

## Business reasoning

**1. What question drove this project?** Why did sales grow while customers placed fewer orders? I separated the effects of order volume, average order value and credits, then explored how customer behaviour might guide the next experiment.

**2. Which comparison would you show a director?** I would compare December 2010 through November 2011 with the same 12 months a year earlier. Both include a full holiday cycle. December 2011 only runs through the ninth.

**3. What drove the 1.8% growth?** Larger baskets added about £602,168 at the new order count. Lower volume removed £375,373 at the old average. Additional credits removed £63,665. The net gain was £163,129.

**4. Why investigate product 23166?** A sale of 74,215 units and an equal credit appeared on the same day. This single reversal can make the product look unreliable. I would check the invoices with operations before changing the assortment.

**5. Can you claim you recovered sales?** No. The archive includes neither campaign assignment nor outcomes. A controlled trial would be needed to measure incremental revenue and net contribution.

## Python, ETL and quality

**6. How did you ingest a million spreadsheet rows?** I read both sheets using pandas with the Calamine engine, kept invoice and product codes as strings, checked the schema and cached the combined data in Parquet.

**7. Why use Parquet?** The workbook is slow to parse. DuckDB can read typed columns directly from compressed Parquet. A fingerprint of the workbook identifies the cache.

**8. Why keep the sheet and row number?** The source lacks a stable line identifier. This pair lets an analyst trace each inclusion or exclusion to the original workbook.

**9. How did you catch duplicate sales?** The two sheets overlap in December 2010. I numbered equal rows within each sheet, then aligned matching occurrences across sheets. That removed 22,523 extra rows while retaining ambiguous repeated lines within one sheet.

**10. What if those remaining repeats are errors?** The retained possible repeats contribute £53,862.45 in signed value across the archive. I would present that sensitivity and ask for original invoice line identifiers.

**11. What happens if the customer ID is missing?** The line can still contribute to product, order and revenue analysis. It cannot establish that two purchases came from the same person, so it stays out of buyer models.

**12. Why exclude some stock codes?** Postage, fees and manual adjustments could distort product metrics. I used a five-digit prefix as a merchandise heuristic and kept excluded rows for review. A product master could restore legitimate exceptions.

**13. How do you check the money?** I round each quantity-times-price line to pennies. Signed gross plus credits and every excluded category must reconcile to the audit. Separately I check daily gross less credit magnitude against the fact total.

**14. Is a rerun safe?** The analytical tables are rebuilt from the same input instead of appending. A second build produced the same row count and net. Production would also need an atomic release of all model outputs.

## SQL, modelling and Power BI

**15. What is the grain?** One fact row is a retained merchandise line. The order table has one positive invoice per buyer, date and country. The customer profile is a single snapshot per identified buyer.

**16. Why a star schema?** Product, calendar, country and customer dimensions give consistent filters. I verify joins preserve the fact row count so that duplicate dimension keys cannot inflate sales.

**17. Why DuckDB?** It is a portable analytical database for a single-machine portfolio. I would consider PostgreSQL or a managed warehouse for concurrent writes and central access control.

**18. What did dbt contribute?** A staging view separates sales from credits, an intermediate view aggregates invoices, and two marts serve markets and customers. Six tests check required keys, uniqueness and reconciliation.

**19. How do window functions help?** ROW_NUMBER selects a first invoice, LEAD calculates the next purchase gap and LAG brings the previous month's result onto the current row. I order tied dates by invoice where a stable order matters.

**20. What does a Pareto calculation show?** Order buyers by descending lifetime spend, then divide cumulative spend by total spend. It shows the concentration curve without assuming an 80/20 split.

**21. How did you check the index?** I used EXPLAIN ANALYZE and measured medians over 51 warm lookups on the same customer before and after adding the index. The saved plan changed from sequential to index scan. This does not predict speed for broad aggregations.

**22. Why avoid summing monthly customer counts?** The same buyer may appear in several months. A distinct count over the selected period gives the actual number of unique buyers for that scope.

**23. How does Power BI use the data?** Power Query reads the Parquet exports and merges the profile into the customer dimension. Single-direction dimension filters propagate to facts. The forecast uses its own date axis. The supplied assets require Power BI Desktop validation.

**24. Why use DIVIDE in DAX?** A credit-only period has no gross-sales denominator. A blank rate conveys that the ratio is undefined.

## Customer analytics and validation

**25. What is RFM?** Recency is days since the latest purchase, frequency counts distinct purchase invoices and monetary value totals gross purchases. Low recency and high frequency and monetary values score well.

**26. How do segments differ from clusters?** Seven named groups use operational rules. K-means groups buyers by distances in scaled log RFM. One can guide a campaign while the other checks whether natural groupings agree.

**27. How many clusters fit?** I compared two through seven using inertia, sampled silhouette and Davies–Bouldin. Two had the strongest silhouette, 0.4343, and lowest Davies–Bouldin, 0.8828. The two groups had median recencies of 282 and 23 days.

**28. What does churn mean here?** No positive purchase in the next 90 days. Some wholesale or seasonal buyers can return later, so the prediction concerns inactivity during a defined window.

**29. How did you prevent leakage?** Each predictor uses dates strictly before its cutoff. Future orders supply the next 90-day labels. The latest training cutoff is March 2011, validation starts in June and the untouched evaluation starts in September.

**30. Can a buyer appear in both training and testing?** Yes, at different dates. This tests rescoring known buyers. A separate customer-disjoint test would be needed for generalisation to unseen buyers.

**31. Which classification methods did you compare?** A prior-probability dummy, scaled logistic regression, random forest and XGBoost. All use the same calendar cutoffs.

**32. Why pick the forest?** It had the lowest validation Brier score, 0.15648, just ahead of XGBoost at 0.15663. Risk estimates matter to targeting. XGBoost narrowly beat it on the test Brier score, so I would investigate stability.

**33. What does ROC-AUC 0.791 tell us?** A randomly chosen inactive buyer will usually rank above a returning buyer. AUC measures ranking across thresholds. I also inspect calibration and the number of false alerts.

**34. How many mistakes did it make?** At 0.5, the forest flagged 1,205 returning buyers and missed 249 inactive ones out of 5,224 test buyers. The threshold should reflect budget, contact fatigue and expected benefit.

**35. What is top-decile lift?** Divide the inactivity rate among the highest-scored tenth by the overall rate. On test it was about 1.60 times the average. It says nothing about willingness to respond to marketing.

**36. How do you explain a score?** Tree SHAP assigns feature contributions to a forest prediction relative to its reference level. The explorer shows the three largest absolute contributions. Correlated features can share credit.

**37. Why use a finite customer value horizon?** The data support a 90-day gross-spend holdout. A lifetime profit forecast would require assumptions about future purchasing, costs and discounting that are difficult to validate here.

**38. What did the customer value model get wrong?** The forest led on validation MAE, £332.72 versus £348.84. On test the run rate was better, £399.82 versus £423.99. I would keep the simple benchmark in business use pending more rolling validation.

## Forecasts, experiments and delivery

**39. How did you test forecasts?** At nine cutoffs spaced 30 days apart I fitted models using data available at each cutoff and evaluated the following 30, 60 and 90 days. Some holdouts overlap, which limits independent evidence.

**40. Which forecast worked best?** The lag-feature forest had 34.8% daily WAPE over 90 days. The year-aligned baseline had 35.9%. That modest gain needs further testing across more holiday seasons.

**41. How do you communicate uncertainty?** I use historical error percentiles within lead-time bands. The daily bounds are empirical. Adding them would not give a valid interval for the total.

**42. How were basket rules mined?** The two-item Apriori implementation starts with products clearing 0.3% support and counts co-occurring pairs. I require at least 15% confidence and lift over 1.5. Test baskets come from September through November 2011.

**43. Why distinguish confidence from lift?** Confidence is the probability of B given A. Lift divides that by the general frequency of B. A popular product can have high confidence with little incremental association.

**44. How did you handle censoring?** A blank cohort cell means the month is unavailable. The 90-day repeat rate includes only buyers with enough follow-up. A separate median describes only buyers who returned.

**45. Is the retention difference causal?** No. Customers with multiple early purchases may already be unusually loyal. Welch tests use customer-level observations and Holm adjustment across four comparisons. Randomised reminders would test a causal effect.

**46. What drove the anomaly flags?** Isolation Forest ranks unusual patterns in order, net, credit and average-order-value deviations from the previous eight matching weekdays. Product-country movements help focus investigation.

**47. How do you calculate break-even?** Divide contact cost by typical gross order value times the difference between assumed margin and discount fractions. If contribution is nonpositive, there is no viable break-even response rate.

**48. How did you check the software?** I ran 35 Python tests, four dbt builds and six dbt tests, compiled TypeScript and checked all 14 dashboard routes in desktop and mobile Chromium. I would add access control, deployment monitoring and scheduled model review before operational use.

## CV bullets

- Built a Python, DuckDB and dbt pipeline for 1,067,371 UCI retail lines, identifying 22,523 cross-sheet repeats and reconciling £18.98 million of net merchandise revenue.
- Compared four inactivity classifiers with chronological validation and testing, achieving 0.791 ROC-AUC and 1.60× top-decile lift across 5,224 test customers with a random forest.
- Developed 14 FastAPI and React analytics views and evaluated six revenue forecasting methods across nine rolling origins, reducing 90-day daily WAPE from 61.6% for a last-value baseline to 34.8% for a lag-based forest.

## Five-minute demonstration

**0:00–0:45 · Executive Overview.** Show 1 December 2010 to 30 November 2011. “Annual net sales climbed 1.8%, even as orders fell 4%. I wanted to know how much came from basket size and how much was lost to credits.” Point out the historical date range and the missing final three weeks of December.

**0:45–1:30 · Revenue and Product Intelligence.** Show the bridge. Higher average order values added £602,168, lower order volume cost £375,373 and extra credits took £63,665. Filter for SKU 23166. Explain the paired January reversal before discussing product quality.

**1:30–2:20 · Customer Intelligence.** Search for 12347. Show the seven purchases, RFM score 445 and Champions segment. Explain the distinction between 90-day inactivity risk and expected revenue. Show how the SHAP arrows describe model contributions. They cannot tell us which intervention will work.

**2:20–3:10 · Churn Prediction and Customer Lifetime Value.** Compare the selected forest to the baseline. The churn model achieved 0.791 test ROC-AUC and 1.60× lift among the highest-risk tenth. The value model missed by £424 per customer on average, compared with £400 for the run-rate baseline. Explain why wider validation is needed.

**3:10–4:00 · Market Basket Analysis and Marketing Simulator.** Select pink Regency tea plate 23172 and show the 101 of 112 holdout result. In the simulator, adjust conversion and discount. Explain that all response rates are assumptions and that a discount to existing buyers could reduce margin.

**4:00–5:00 · Forecasting and Decision Centre.** Show the projected 30-day revenue, the uncertainty band and 34.8% 90-day rolling WAPE. Recommend a controlled trial and finish in Data Quality by tracing the overlapping sheets to the reconciliation table.