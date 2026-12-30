# Morning dispatch brief

**Pilot a five-station inventory check before 7 am.** Start with Hamilton Park, Brunswick St, Liberty Light Rail, Marin Light Rail and Brunswick & 6th. Confirm bike counts and available docks before moving equipment. The order below reflects historical demand, without travel-time optimization.

## Why departures alone can mislead

A destination may also see heavy outbound traffic. During 2025 weekday mornings, Grove St PATH had 1,986 departures and 15,872 arrivals. It gained 13,886 bikes through customer trips across those windows. Hamilton Park had 4,356 departures and 1,802 arrivals. It lost 2,554 bikes and recorded a net loss on 243 weekdays. Both sites warrant attention, for different reasons.

The [two rankings](picks.csv) agree on three of the top five sites. The net-loss rule replaces Columbus Park and 9 St HBLR with Liberty Light Rail and Brunswick & 6th.

## Did the pattern persist?

Only weekdays from January through September 2025 contributed to the rankings. For each station, we summed departures between 7 am inclusive and 10 am exclusive, then separately ranked departures minus arrivals in that same window. Ties use the station ID. We kept both lists fixed for the final three months.

For evaluation, **daily depletion** equals the greater of zero and departures minus arrivals at one station on one morning. We sum this measure over the selected stations and test days. Surplus bikes at a different station or on another day cannot offset the counted loss. A bike can contribute on multiple days.

| Test month | Weekdays | Network | Net-loss list | Departure list | Difference |
|---|---:|---:|---:|---:|---:|
| October | 23 | 6,889 | 1,097 | 1,001 | +96 |
| November | 20 | 4,943 | 776 | 715 | +61 |
| December | 23 | 3,591 | 581 | 539 | +42 |
| **Total** | **66** | **15,423** | **2,454** | **2,255** | **+199** |

The net-loss list led on 49 days, tied on two and trailed on 15. It covered 15.9% of recorded depletion compared with 14.6% for the departure list. The relative difference was 8.82%. The data support an inventory check. They cannot establish a reduction in missed rides or a return on investment.

## How much confidence should operations place in the result?

Resampling the [daily outcomes](test.csv) in 14 paired Monday-based calendar weeks gave a 95% bootstrap percentile interval of **+5.78% to +12.18%** for the relative difference. The script uses 10,000 draws with replacement and seed 2025. Each draw samples the two strategies together. The first and last blocks are partial weeks. With one season and a small number of blocks, this interval only describes variation within this test period. It omits uncertainty from refitting the lists and changing fleet conditions.

The result depends on how many stations a crew can inspect. With the same dates and scoring rule, the relative difference was +21.52% for three, +8.82% for five, +0.94% for ten and −3.17% for fifteen. Treat these [alternative sizes](sensitivity.csv) as a sensitivity check. Choosing a new list size after seeing these results requires a fresh test period.

## Data quality and definitions

- The [input audit](audit.csv) reconciles 2,055,155 source rows to 2,029,304 retained trips. The pipeline excludes 24 duplicate ID rows, 14,036 missing or external station pairs and 11,791 trips outside the inclusive 1–120 minute range.
- Both station IDs must begin with JC or HB. Trip counts use departure location and time. Station flow counts each event at its own location and time, so cross-city rides and rides spanning 7 am or 10 am contribute correctly.
- Weekdays include holidays. Timestamps follow published local clock values with no daylight-saving correction. Station names use the latest observed start label for each ID. IDs can change when sites move. Network totals include changing station coverage.
- The [monthly export](months.csv) counts rides, electric rides and member rides, plus total seconds. The dashboard divides totals by calendar days or ride counts as appropriate. The hourly heatmap sums ride starts across all occurrences of each weekday and hour.
- Historical trips miss unmet demand, service outages, station capacity, staff transfers and short stockouts within the window. A busy station can run empty and refill before 10 am. Net loss alone cannot detect that sequence.

## How to run the pilot

Collect live inventory, station capacity and dispatch logs first. Pair comparable weekday mornings by weekday and expected demand. Randomly assign the five-station group to a refill check or usual operations within each pair. Keep teams and service areas comparable. Use minutes with zero available bikes as the primary outcome and track full-dock minutes at nearby stations, rides, crew time and cost per empty minute avoided. Estimate the required number of trial days using baseline variability and a minimum worthwhile improvement before starting. Expand only if the benefit persists without shifting shortages to nearby sites.
