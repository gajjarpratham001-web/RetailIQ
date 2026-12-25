# Data quality and reconciliation

Daqing Chen's [Online Retail II](https://doi.org/10.24432/C5CG6D) workbook has 525,461 rows in Year 2009–2010 and 541,910 in Year 2010–2011. Both sheets contain 1–9 December 2010. The downloaded workbook SHA-256 was `bcbe73b35f5b7babf197fb0cb983a11f5d9ff929078d4aa53d171b1f2df2e980`.

## Ledger

| Mutually exclusive classification | Lines | Signed GBP | Treatment |
|---|---:|---:|---|
| All raw lines | 1,067,371 | 19,287,250.55 | Immutable workbook and cached extract |
| Sheet overlap | 22,523 | 377,488.45 | Remove later matching copies |
| Nonpositive price or zero quantity | 6,029 | −158,676.14 | Quarantine |
| Other codes | 5,901 | 88,309.61 | Quarantine for catalogue review |
| Retained sales | 1,014,945 | 19,699,784.97 | Gross merchandise sales |
| Retained credits | 17,973 | −719,656.34 | Separate credit analysis |
| **Retained total** | **1,032,918** | **18,980,128.63** | **Net merchandise revenue** |

Subtract the three excluded categories from raw signed value, including the negative sign on adjustments. This yields the same total as retained sales less credits. The 24 complete months total £18,538,765.41. The remaining £441,363.22 belongs to the partial last month.

## Audit rules

- Trim stock codes and normalise case. Require a five-digit prefix, retaining product suffixes. This separates postage, manual charges, discounts and other nonstandard codes. A few genuine products may be quarantined. Confirm against a product master before operational use.
- Assign an occurrence number within each sheet to equal canonical lines. Compare matching invoice, SKU, description, timestamp, buyer, market, quantity, price and occurrence across sheets. Preserve multiplicity within a sheet. The retained 11,790 possible repeats carry £53,862.45 signed exposure.
- Reject unusable dates, missing required identifiers or amounts and positive C-prefixed invoices with conflicting signs. These categories were empty on this extract. A valid positive price with negative quantity is a credit. All retained credits carried the C prefix.
- Keep extreme values. Review lines with absolute value of at least £5,000. There are ten sales and three credits at this threshold. An ordinary sale and a same-day reversal can be individually extreme while leaving zero net movement.
- Keep the 226,758 anonymous positive lines and 332 anonymous credits for finance. Exclude them from customer prediction and retention. No retained line was missing a description. The display name uses the latest non-empty description, with a SKU fallback.
- Keep prices to four decimal places and round extended values at line level to pennies. Rebuilding tables twice reconciled to the same net amount.

See [audit CSV](../reports/audit.csv) for counts by quality flag. In DuckDB, locate the original workbook rows with `select * from audit_lines where invoice in ('541431','C541433') order by sheet,row_no`.
