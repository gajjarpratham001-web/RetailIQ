import { useState } from "react";
import {
  Card,
  Table,
  Plot,
  Stats,
  money,
  pct,
  number,
  date,
  type Row,
} from "./ui";
const actions: Row = {
  Champions: "Offer early access and measure margin against a control.",
  Loyal: "Test complementary products before offering discounts.",
  Lost: "Limit paid outreach until a low-cost reactivation test succeeds.",
  New: "Trial a second-order reminder.",
  "At risk": "Test a replenishment prompt with a holdout.",
  Hibernating: "Use a small opt-in win-back test.",
  "Potential loyalists": "Test suggestions from prior baskets.",
};
export function Studies({
  page,
  d,
  go,
  inputs,
  set,
}: {
  page: string;
  d: Row;
  go: (id: number) => void;
  inputs: Row;
  set: (x: Row) => void;
}) {
  const [toggle, T] = useState(false),
    [horizon, H] = useState(90),
    [choice, C] = useState(0);
  if (page === "customer") {
    const r = d.info[0];
    return (
      <>
        <Stats
          data={{
            "Buyer ID": r.customer_id,
            segment: r.segment,
            "RFM score": r.rfm,
            risk: pct(r.risk),
            predicted_gbp: money(r.predicted_gbp),
          }}
        />
        <div className="note">
          {actions[r.segment]} Main model effects on inactivity probability
          (SHAP) · {r.drivers}
        </div>
        <Card
          title="Purchase history"
          sub={
            r.frequency +
            " orders · " +
            money(r.net) +
            " net · " +
            r.recency +
            " days since last purchase"
          }
        >
          <Plot
            height={180}
            rows={d.history.map((x: Row) => ({ ...x, tick: date(x.day_key) }))}
            keys={["net"]}
          />
          <Table
            rows={[...d.history].reverse()}
            cols="day_key invoice net"
            limit={5}
          />
        </Card>
        <div className="pair">
          <Card title="Favourite products">
            <Table rows={d.favourites} cols="product units" />
          </Card>
          <Card
            title="Suggested additions"
            sub="Trained pairs excluding items already bought"
          >
            <Table rows={d.suggestions} cols="product suggestion confidence" />
          </Card>
        </div>
      </>
    );
  }
  if (page === "segments")
    return (
      <>
        <Card
          title="RFM groups"
          sub="Median days since purchase and order count, total net and mean predictions."
        >
          <Table
            rows={d.segments}
            cols="segment customers recency frequency net risk predicted_gbp"
          />
        </Card>
        <div className="pair">
          <Card
            title="K-means diagnostics"
            sub="Select the highest sampled silhouette. Lower Davies–Bouldin indicates better separation."
          >
            <Table rows={d.clusters} cols="k inertia silhouette davies" />
          </Card>
          <Card title="Rule and cluster overlap">
            <Table
              rows={d.overlap}
              cols="segment cluster customers"
              limit={7}
            />
          </Card>
        </div>
        <Card title="Campaign tests">
          {d.segments.map((r: Row) => (
            <p className="line" key={r.segment}>
              <b>{r.segment}</b> · {actions[r.segment]}
            </p>
          ))}
        </Card>
      </>
    );
  if (page === "risk" || page === "value") {
    const risk = page === "risk",
      selected = d.risk.find(
        (r: Row) => r.split === "Test" && r.model === d.winner,
      );
    const cutoff = d.people[Math.floor(d.people.length * 0.1)].predicted_gbp;
    const people = d.people
      .filter(
        (r: Row) => !toggle || (r.risk >= 0.6 && r.predicted_gbp >= cutoff),
      )
      .sort((a: Row, b: Row) =>
        risk ? b.risk - a.risk : b.predicted_gbp - a.predicted_gbp,
      );
    const bins = risk
      ? [0, 0.2, 0.4, 0.6, 0.8]
      : [0, 100, 250, 500, 1000, 2500];
    const dist = bins.map((v, i) => ({
      tick: (risk ? pct(v) : money(v)) + "+",
      buyers: d.people.filter((r: Row) => {
        const x = r[risk ? "risk" : "predicted_gbp"];
        return x >= v && x < (bins[i + 1] ?? Infinity);
      }).length,
    }));
    return (
      <>
        <Stats
          data={
            risk
              ? {
                  "Selected model": d.winner,
                  "Test ROC-AUC": selected.roc.toFixed(3),
                  "Top-decile lift": selected.lift.toFixed(2) + "×",
                  "Brier score": selected.brier.toFixed(3),
                }
              : {
                  "Selected model": d.choice,
                  "Test MAE": money(
                    d.value.find(
                      (r: Row) => r.split === "Test" && r.model === d.choice,
                    ).mae,
                  ),
                  "Top decile starts near": money(cutoff),
                }
          }
        />
        <Card
          title={risk ? "90-day inactivity" : "Expected gross spend · 90 days"}
          sub={
            risk
              ? "No positive purchase in the next 90 days. The confusion matrix uses rows for actual labels, columns for predictions and inactivity as positive."
              : "Revenue proxy for customer value. The validation winner underperformed the baseline on test MAE."
          }
        >
          <Table
            rows={d[risk ? "risk" : "value"].filter(
              (r: Row) => r.split === "Test",
            )}
            cols={
              risk
                ? "model precision recall f1 roc pr lift brier confusion"
                : "model mae rmse expected actual"
            }
          />
        </Card>
        <Card
          title="Customer priorities"
          action={
            <label>
              <input
                type="checkbox"
                checked={toggle}
                onChange={() => T(!toggle)}
              />{" "}
              Top value decile &amp; risk ≥ 60%
            </label>
          }
          sub="Select a buyer ID to inspect purchase history."
        >
          <Table
            rows={people}
            go={go}
            cols="customer_id segment risk predicted_gbp monetary drivers"
            limit={8}
          />
        </Card>
        <div className="pair">
          <Card title="Distribution" sub="Lower bound of each band">
            <Plot rows={dist} keys={["buyers"]} gbp={false} />
          </Card>
          {risk && (
            <Card
              title="Probability calibration"
              sub="Holdout · mean predicted vs observed risk by quantile"
            >
              <Plot
                rows={selected.calibration.map((r: Row, i: number) => ({
                  ...r,
                  tick: "Q" + (i + 1),
                }))}
                keys={["predicted", "actual"]}
                gbp={false}
              />
            </Card>
          )}
        </div>
      </>
    );
  }
  if (page === "basket")
    return (
      <Card
        title={d.rules[0]?.product || "Basket rules"}
        sub="Training through August 2011 · support ≥ 0.3%, confidence ≥ 15%, lift > 1.5. Trials count September–November baskets containing the chosen item."
      >
        <Table
          rows={d.rules}
          cols="suggestion support confidence lift leverage trials successes test_confidence"
        />
        <p>
          Confidence is the fraction also buying the suggested item. Lift
          compares that fraction with the suggested item’s overall frequency. A
          blank test rate means no qualifying test baskets.
        </p>
      </Card>
    );
  if (page === "cohorts") {
    const groups = [...new Set<string>(d.cohorts.map((r: Row) => r.cohort))];
    return (
      <>
        <Card
          title="Monthly retention"
          action={
            <select
              aria-label="Retention basis"
              value={+toggle}
              onChange={(e) => T(!!Number(e.target.value))}
            >
              <option value={0}>Customers</option>
              <option value={1}>Gross sales</option>
            </select>
          }
          sub="Relative to acquisition month. Unobserved months stay blank. Scroll to see all cohorts."
        >
          <div className="scroll heat">
            <table>
              <thead>
                <tr>
                  <th>Cohort</th>
                  <th>Buyers</th>
                  {groups.map((_, i) => (
                    <th key={i}>M{i}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {groups.map((g) => {
                  const cells = d.cohorts.filter((r: Row) => r.cohort === g);
                  return (
                    <tr key={g}>
                      <td>{date(g).slice(2)}</td>
                      <td>{cells[0].initial}</td>
                      {cells.map((r: Row) => {
                        const v = r[toggle ? "revenue_retention" : "retention"];
                        return (
                          <td
                            key={r.age_months}
                            style={{
                              background:
                                "rgba(26,95,219," +
                                Math.min(0.96, v * 2.2) +
                                ")",
                              color: v > 0.25 ? "white" : "#173353",
                            }}
                          >
                            {pct(v)}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
        <Card
          title="Time to second order"
          sub="Median days among repeat buyers. The 90-day rate requires a mature observation window."
        >
          <Table
            rows={d.lifecycle}
            cols="cohort median_days repeat_rate repeat_90"
          />
        </Card>
      </>
    );
  }
  if (page === "forecast") {
    const points = d.projection.slice(0, horizon);
    return (
      <>
        <Stats
          data={Object.fromEntries(
            [30, 60, 90].map((h) => [
              h + " days",
              money(
                d.projection
                  .slice(0, h)
                  .reduce((s: number, r: Row) => s + r.estimate, 0),
              ),
            ]),
          )}
        />
        <Card
          title="Daily net revenue"
          sub={
            d.winner +
            " · projected from 1 Dec 2011 · dashed lines show empirical 10th and 90th percentile error limits"
          }
          action={
            <select
              aria-label="Horizon"
              value={horizon}
              onChange={(e) => H(+e.target.value)}
            >
              {[30, 60, 90].map((h) => (
                <option key={h} value={h}>
                  {h} days
                </option>
              ))}
            </select>
          }
        >
          <Plot
            rows={[...d.past, ...points].map((r) => ({
              ...r,
              tick: date(r.day_key).slice(0, -5),
            }))}
            keys={["revenue", "estimate", "lower_gbp", "upper_gbp"]}
          />
        </Card>
        <div className="pair">
          <Card
            title="Rolling backtest"
            sub={
              d.origins +
              " overlapping origins · daily errors · MAPE excludes zeros"
            }
          >
            <Table
              rows={d.metrics.filter((r: Row) => r.horizon === horizon)}
              cols="model mae rmse wape mape"
            />
          </Card>
          <Card title="Average historical net by weekday">
            <Table rows={d.week} cols="weekday net" />
          </Card>
        </div>
      </>
    );
  }
  if (page === "simulate") {
    const s = d.scenarios[1];
    return (
      <>
        <div className="note">
          Hypothetical campaign · No campaign outcomes are available. Each
          incremental buyer places one order at the segment median AOV.
          Discounts apply only to incremental sales.
        </div>
        <div className="pair">
          <Card title="Campaign assumptions">
            <div className="knobs">
              {Object.entries({
                budget: ["Budget (£)", 0, 25000, 50],
                conversion: ["Incremental conversion (%)", 0, 30, 0.5],
                discount: ["Discount (%)", 0, 60, 1],
                cost: ["Cost per contact (£)", 0.25, 10, 0.25],
                margin: ["Gross margin (%)", 0, 90, 1],
              } as Record<string, [string, number, number, number]>).map(
                ([k, [name, min, max, step]]) => (
                  <label key={k}>
                    {name}
                    <b>{inputs[k]}</b>
                    <input
                      type="range"
                      min={min}
                      max={max}
                      step={step}
                      value={inputs[k]}
                      onChange={(e) => set({ ...inputs, [k]: +e.target.value })}
                    />
                  </label>
                ),
              )}
            </div>
          </Card>
          <Card
            title="Estimated impact"
            sub={
              d.eligible +
              " eligible · " +
              money(d.aov) +
              " typical order · " +
              money(d.spend) +
              " spent"
            }
          >
            <div className="mix">
              {Object.entries({
                Contacts: d.targeted,
                "Incremental revenue": money(s.revenue),
                "Incremental profit": money(s.profit),
                ROI: pct(s.roi),
                "Break-even conversion":
                  d.breakeven == null || d.breakeven > 1
                    ? "Unavailable"
                    : pct(d.breakeven),
              }).map(([k, v]) => (
                <div key={k} className="between line">
                  {k}
                  <b>{v}</b>
                </div>
              ))}
            </div>
          </Card>
        </div>
        <Card
          title="Conversion sensitivity"
          sub="Scenario range of ±2 percentage points, bounded to 0–100%. Rates are percentages."
        >
          <Table rows={d.scenarios} cols="rate revenue profit roi" />
        </Card>
      </>
    );
  }
  if (page === "anomalies") {
    const r = d.flags[choice];
    return (
      <Card
        title="Unusual trading days"
        sub="Isolation Forest · 15 highest scores · compared with the median of eight preceding matching weekdays"
      >
        <select
          value={choice}
          aria-label="Flagged date"
          onChange={(e) => C(+e.target.value)}
        >
          {d.flags.map((x: Row, i: number) => (
            <option key={i} value={i}>
              {date(x.day_key)}
            </option>
          ))}
        </select>
        <p className="note">
          Net moved by {money(r.revenue_delta)}. Orders changed by{" "}
          {number(r.orders_delta)}, average order value by {money(r.aov_delta)}{" "}
          and credits by {money(r.credits_delta)}. The largest product and
          market shift against the eight-week mean was {r.product} in{" "}
          {r.country} ({money(r.change_gbp)}). Investigate the invoices before
          inferring a cause.
        </p>
        <Table
          rows={d.flags}
          cols="day_key score revenue orders aov credits country sku"
          limit={15}
        />
      </Card>
    );
  }
  if (page === "decisions") {
    const [m, b] = d.months,
      a = d.attention[0],
      pair = d.bundle[0],
      w = d.markets[0];
    const items = [
      [
        "Review peak trading capacity",
        "November net rose " +
          pct(m.revenue / b.revenue - 1) +
          " month on month as order count changed by " +
          number(m.orders - b.orders) +
          ".",
        "Check fulfilment staffing against the " +
          money(m.revenue - b.revenue) +
          " increase.",
        "High confidence in observed sales. Holiday demand may fade.",
        "On-time orders and net revenue",
      ],
      [
        "Test second-order reminders",
        "Buyers with multiple orders in their first 30 days had " +
          (d.test[0].effect * 100).toFixed(1) +
          " percentage points higher subsequent retention.",
        "Reserve a control group. " +
          a.customers +
          " at-risk buyers represent " +
          money(a.predicted_gbp) +
          " in projected 90-day spend, with uncertain recoverability.",
        "The association may reflect existing loyalty. Test new and returning buyers separately.",
        "Incremental repeat rate and margin",
      ],
      [
        "Trial a complementary offer",
        pair.product +
          " → " +
          pair.suggestion +
          " appeared together in " +
          pair.successes +
          " of " +
          pair.trials +
          " qualifying holdout baskets.",
        "Test a paired placement across similar baskets. Baseline attachment was " +
          pct(pair.test_confidence) +
          ".",
        "Stock availability and product mix may change. Incremental lift is unknown.",
        "Attachment and profit per basket",
      ],
      [
        "Investigate the largest market decline",
        w.country + " lost " + money(-w.change_gbp) + " month on month.",
        "Review wholesale timing and credits before pricing changes. The drop sizes the exposure.",
        "A single month can reflect purchase timing.",
        "Rolling market net revenue",
      ],
    ];
    return (
      <>
        {items.map(([title, fact, action, caveat, metric], i) => (
          <Card key={i} title={"0" + (i + 1) + "  ·  " + title}>
            <div className="decision">
              <b>{fact}</b>
              <p>{action}</p>
              <p>{caveat}</p>
              <span>Measure · {metric}</span>
            </div>
          </Card>
        ))}
      </>
    );
  }
  return (
    <>
      <Card
        title="Source reconciliation"
        sub="UCI Online Retail II · 1 Dec 2009 – 9 Dec 2011 · all signed lines by audit category"
      >
        <Table
          rows={d.quality}
          cols="disposition line_count signed_gbp anonymous_lines possible_repeats missing_names large_lines"
        />
        <p>
          Only Sale and Credit enter the warehouse. Same-sheet repeats are
          flagged and retained. Large lines start at £5,000 absolute value.
          Non-standard codes are quarantined. December 2011 is incomplete.
        </p>
      </Card>
      <Card
        title="Customer-level tests"
        sub="Welch comparisons · first group minus second · 95% individual intervals and Holm-adjusted p-values"
      >
        <Table
          rows={d.tests}
          cols="comparison n1 n2 effect low high adjusted"
        />
        <p>
          Order value effects use natural logs. Binary effects are proportion
          differences. Observational comparisons cannot establish causality.
        </p>
      </Card>
      <Card title="Definitions">
        <p>
          Net revenue equals gross merchandise sales less credits. Credit rate
          divides credit value by gross sales. Repeat rate counts identified
          buyers with at least two orders divided by identified buyers. Buyer
          assignments use the 30 November snapshot even when filtering earlier
          transactions.
        </p>
        <p>
          Risk means 90 days without a positive order. Value estimates gross
          revenue over that horizon. Forecasts use complete calendar months. See
          the project documentation for validation splits and caveats.
        </p>
      </Card>
    </>
  );
}
