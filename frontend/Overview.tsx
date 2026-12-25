import { useState } from "react";
import {
  PoundSterling,
  Users,
  ShoppingBag,
  Receipt,
  ArrowUpRight,
  ArrowDownRight,
  ArrowRight,
  Lightbulb,
} from "lucide-react";
import {
  Card,
  Table,
  Plot,
  Tip,
  format,
  label,
  number,
  pct,
  money,
  compact,
  date,
  type Row,
} from "./ui";
const metrics = [
  ["net", PoundSterling, "Signed merchandise sales after credits, in GBP."],
  ["orders", ShoppingBag, "Distinct invoices with positive merchandise lines."],
  ["customers", Users, "Distinct identified buyers with a positive purchase."],
  ["aov", Receipt, "Gross merchandise sales divided by orders."],
] as const;
function Spark({ data, color }: { data: number[]; color: string }) {
  const min = Math.min(...data),
    range = Math.max(...data) - min || 1;
  const path = data
    .map(
      (n, i) =>
        (i ? "L" : "M") +
        (i * 92) / (data.length - 1) +
        "," +
        (30 - ((n - min) * 26) / range),
    )
    .join(" ");
  return (
    <svg className="spark" viewBox="0 0 94 34" aria-hidden>
      <path d={path + " L92,34 L0,34 Z"} fill={color} fillOpacity=".07" />
      <path
        d={path}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}
export default function Overview({
  d,
  page,
  nav,
}: {
  d: Row;
  page: string;
  nav: (key: string) => void;
}) {
  const [metric, M] = useState("net"),
    [query, Q] = useState(""),
    [high, H] = useState(false),
    [all, A] = useState(false);
  const c = d.current,
    p = d.previous;
  if (!c)
    return (
      <div className="panel blank">
        No sales or credits match this selection. Try clearing a filter.
      </div>
    );
  const trend = d.trend.map((r: Row) => ({
    ...r,
    full: date(r.stamp),
    tick: new Date(r.stamp).toLocaleDateString(
      "en-GB",
      d.step === "day"
        ? { day: "numeric", month: "short" }
        : d.trend.length > 12
          ? { month: "short", year: "2-digit" }
          : { month: "short" },
    ),
  }));
  if (page === "products") {
    const list = d.products
      .filter(
        (r: Row) =>
          (r.product + " " + r.sku)
            .toLowerCase()
            .includes(query.toLowerCase()) &&
          (!high || r.orders >= 50),
      )
      .sort((a: Row, b: Row) =>
        high ? b.credit_rate - a.credit_rate : b.net - a.net,
      );
    return (
      <Card
        title="Product performance"
        sub="Net units include returns. High credit exposure requires at least 50 positive invoices."
      >
        <div className="controls">
          <input
            placeholder="Find a product or SKU"
            value={query}
            onChange={(e) => Q(e.target.value)}
          />
          <label>
            <input
              type="checkbox"
              checked={high}
              onChange={(e) => H(e.target.checked)}
            />{" "}
            Highest credit rates
          </label>
        </div>
        <Table
          key={query + high}
          rows={list}
          cols="product sku orders units net credits credit_rate"
          limit={15}
        />
      </Card>
    );
  }
  const more = [
    "gross",
    "credits",
    "credit_rate",
    "repeat_rate",
    "concentration",
  ];
  const volume = p?.aov != null ? (c.orders - p.orders) * p.aov : null;
  const basket =
    p?.aov != null && c.aov != null ? (c.aov - p.aov) * c.orders : null;
  const markets = d.markets.filter((r: Row) => r.net !== 0);
  return (
    <>
      <div className="kpis">
        {metrics.map(([k, Icon, tip], i) => {
          const delta = p?.[k] && c[k] != null ? c[k] / p[k] - 1 : null,
            color = ["#2563eb", "#07966b", "#7255d7", "#1678ac"][i];
          return (
            <div className="panel kpi" key={k}>
              <div className="khead">
                <span
                  className="symbol"
                  style={{ background: color + "12", color }}
                >
                  <Icon size={17} />
                </span>
                {label(k)}
                <Tip text={tip} />
              </div>
              <strong>{format(k, c[k])}</strong>
              <div className="change">
                {delta != null ? (
                  <>
                    <b className={delta < 0 ? "red" : ""}>
                      {delta >= 0 ? (
                        <ArrowUpRight size={13} />
                      ) : (
                        <ArrowDownRight size={13} />
                      )}
                      {pct(Math.abs(delta))}
                    </b>
                    vs prior year
                  </>
                ) : (
                  "No prior comparison"
                )}
              </div>
              {trend.length > 1 && (
                <Spark color={color} data={trend.map((r: Row) => r[k] || 0)} />
              )}
            </div>
          );
        })}
      </div>
      <div className="split">
        <Card
          title={metric === "net" ? "Revenue trend" : label(metric) + " trend"}
          action={
            <select
              aria-label="Trend metric"
              value={metric}
              onChange={(e) => M(e.target.value)}
            >
              {["net", "gross", "credits", "orders", "customers", "aov"].map(
                (k) => (
                  <option value={k} key={k}>
                    {label(k)}
                  </option>
                ),
              )}
            </select>
          }
        >
          <Plot
            rows={trend}
            keys={metric === "net" && p ? [metric, "previous"] : [metric]}
            gbp={!["orders", "customers"].includes(metric)}
          />
        </Card>
        <Card
          title="Revenue by country"
          action={
            <button className="link" onClick={() => A(!all)}>
              {all ? "Top 5" : "View all"}
              <ArrowRight size={14} />
            </button>
          }
        >
          {all ? (
            <Table rows={d.markets} cols="country net previous" limit={5} />
          ) : (
            <div className="countries">
              {markets.slice(0, 5).map((r: Row, i: number) => (
                <div key={r.country}>
                  <div className="between">
                    <span>{r.country}</span>
                    <b title={money(r.net)}>£{compact(r.net)}</b>
                  </div>
                  <div className="rail">
                    <div
                      style={{
                        background:
                          r.net < 0 ? "#d8636a" : i ? "#6495ef" : "#2763e4",
                        width:
                          (100 * Math.abs(r.net)) /
                            Math.max(
                              ...markets.map((m: Row) => Math.abs(m.net)),
                            ) +
                          "%",
                      }}
                    />
                  </div>
                </div>
              ))}
              {!markets.length && <p>No net movement</p>}
            </div>
          )}
        </Card>
      </div>
      {page === "revenue" && (
        <Card
          title="What moved revenue?"
          sub="Change against the same dates one year earlier. Volume uses the old order value. Basket size uses the new order count."
        >
          {basket != null && volume != null ? (
            <div className="summary">
              {Object.entries({
                "Order volume": volume,
                "Basket size": basket,
                "Credit impact": p.credits - c.credits,
                "Net movement": c.net - p.net,
              }).map(([k, v]) => (
                <div key={k}>
                  {k}
                  <strong>{money(v)}</strong>
                </div>
              ))}
            </div>
          ) : (
            <p>Both periods need positive sales for the breakdown.</p>
          )}
        </Card>
      )}
      <div className="split">
        <Card
          title="Top products"
          action={
            <button className="link" onClick={() => nav("products")}>
              All products <ArrowRight size={14} />
            </button>
          }
        >
          <Table rows={d.products.slice(0, 5)} cols="product orders net" />
        </Card>
        <Card title="Revenue by segment" sub="Buyer groups as at 30 Nov 2011">
          <div className="mix">
            {d.mix.map((m: Row, i: number) => (
              <div className="between" key={m.segment}>
                <span>
                  <i
                    style={{
                      background: [
                        "#2962eb",
                        "#079977",
                        "#785bdb",
                        "#469fce",
                        "#ffc455",
                        "#ef8776",
                        "#b1a0ea",
                        "#95a7bc",
                        "#666",
                      ][i],
                    }}
                  />
                  {m.segment}
                </span>
                <b>{money(m.net)}</b>
              </div>
            ))}
          </div>
        </Card>
      </div>
      <Card title="Sales and loyalty">
        <div className="summary">
          {more.map((k) => (
            <div key={k}>
              {label(k)}
              <strong>{format(k, c[k])}</strong>
            </div>
          ))}
        </div>
      </Card>
      <div className="note">
        <Lightbulb size={18} />
        <span>
          {p?.net > 0
            ? "Net revenue " +
              (c.net >= p.net ? "rose " : "fell ") +
              pct(Math.abs(c.net / p.net - 1)) +
              " against the prior year. "
            : ""}
          {c.customers
            ? number(c.customers) + " identified buyers made purchases. "
            : ""}
          Credit rate measures the value of credits relative to gross sales. Top
          10 share uses identified gross sales.
        </span>
      </div>
    </>
  );
}
