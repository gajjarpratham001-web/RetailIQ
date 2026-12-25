# Model evaluation

## Inactivity

A buyer is inactive if no positive invoice occurs in the next 90 days. Cutoffs are inclusive for labels and exclusive for predictors. Use all available history before each cutoff. Training snapshots begin 1 June, 1 September and 1 December 2010 and 1 March 2011. Validate on 1 June 2011, test on 1 September, then refit through the evaluated snapshots to score 5,824 buyers on 1 December. Repeated buyers across snapshots are intentional. There is no test of scoring entirely unseen IDs.

| Model | Validation Brier | Test ROC-AUC | Test average precision | Test F1 | Test Brier | Lift at 10% |
|---|---:|---:|---:|---:|---:|---:|
| Prior | .22989 | .500 | .572 | .728 | .24483 | 1.00 |
| Logistic | .16193 | .789 | .815 | .781 | .18797 | 1.60 |
| Forest | .15648 | .791 | .815 | .790 | .18759 | 1.60 |
| XGBoost | .15663 | .792 | .812 | .790 | .18668 | 1.59 |

The forest led on validation Brier score, the prespecified loss for probability accuracy. It produced 1,031 true negatives, 1,205 false positives, 249 false negatives and 2,739 true positives at a 0.5 threshold. Precision was 69.4% and recall 91.7%. Test prevalence was 57.2%, down from 67.1% in validation. Review calibration before committing budget. Average precision summarises the precision–recall curve. Top-decile ties are allocated fractionally. The customer view displays three largest absolute Tree SHAP contributions to the predicted positive-class probability.

## Customer value

Predict gross positive purchases over 90 days, including zeros. The benchmark multiplies gross historical purchases by 90 and divides by the greater of 180 or observed tenure days. The forest can use returns, diversity and changing activity without requiring independence between monetary value and purchase frequency.

| Model | Validation MAE | Test MAE | Test RMSE |
|---|---:|---:|---:|
| Historical run rate | £348.84 | £399.82 | £1,786.08 |
| Forest | £332.72 | £423.99 | £2,395.73 |

The application displays the validation winner. The simpler approach won the later holdout. Retain it as the benchmark for planning and gather more rolling tests before operational use. Neither estimate is profit or guaranteed recoverable revenue.

## Segmentation

Apply ordered rules to known buyers. Recency above 365, 180 or 90 days gives Lost, Hibernating or At risk respectively. Champions require recency of at most 45 days, five purchases and upper-quartile gross spend. Remaining buyers with at least three orders are Loyal. One order within 30 days is New. The remainder are Potential loyalists. Displayed RFM digits use quintile ranks with recency reversed.

K-means uses standardised log(1+x) transformations of recency, frequency and monetary value. With 15 initialisations and seed 41, inertia for k=2 through 7 was 8,625, 6,399, 4,872, 4,108, 3,556 and 3,196. The elbow is ambiguous. Two clusters had highest sampled silhouette (.4343) and lowest Davies–Bouldin (.8828). Their median recencies were 282 and 23 days. All 889 Champions were in the more recent cluster, while 1,495 of 1,531 Lost buyers fell in the other. Keep the named segments for outreach design.

## Demand

Fit six daily net models on expanding histories across nine origins, spaced 30 days apart. Use weekly seasonality for smoothing and SARIMA. The forest uses calendar position, lags of 1, 7, 14, 21, 28 and 364 days and the trailing 28-day mean. Multi-day forecasts feed predictions back recursively.

| Model | 90-day MAE per day | RMSE | WAPE |
|---|---:|---:|---:|
| Last day | £15,215 | £19,873 | 61.6% |
| Last week | £12,507 | £18,441 | 50.7% |
| Aligned prior year | £8,852 | £13,506 | 35.9% |
| Exponential smoothing | £11,149 | £16,055 | 45.2% |
| SARIMA | £13,135 | £17,628 | 53.2% |
| Lag forest | £8,601 | £13,128 | 34.8% |

The lag forest projected £843,433, £1,410,297 and £2,028,854 over 30, 60 and 90 days from 1 December 2011. Its respective WAPE was 35.3%, 34.2% and 34.8%. Percentage errors exclude zero actual days for MAPE. Prediction bands use pooled historical signed errors by 30-day lead group, with the 10th and 90th percentiles added to the estimate. The origins overlap and also informed model selection. These intervals have no independent coverage guarantee. A zero-activity day could represent closure or incomplete capture. Two annual cycles offer little evidence for isolating holiday effects.

## Basket rules and anomaly detection

Two-item Apriori keeps SKUs with support of at least 0.3% before counting directed pairs. Train through August 2011. Require pair support of at least 0.3%, 15% confidence and lift over 1.5. The 13,014 rules cover 1,061 antecedents. In September–November, training rules had 23.66% aggregate hits per eligible rule trial. A basket can contribute several trials. Neither rule success nor lift measures incremental sales.

The anomaly detector scores deviations in revenue, order count, AOV and credit totals from prior eight-week same-weekday medians. For each of the 15 highest Isolation Forest scores, compare product-country net movements with the previous eight matching weekdays’ mean. These retrospective flags support invoice review.
