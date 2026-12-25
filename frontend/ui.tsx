import { useState, type ReactNode } from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { ArrowDownUp, ChevronLeft, ChevronRight, Info } from "lucide-react";
export type Row = Record<string, any>;
export const number = (n: number) =>
  n.toLocaleString("en-GB", { maximumFractionDigits: 2 });
export const money = (n: number) =>
  n == null
    ? "—"
    : n.toLocaleString("en-GB", {
        style: "currency",
        currency: "GBP",
        maximumFractionDigits: Math.abs(n) >= 1000 ? 0 : 2,
        minimumFractionDigits: Math.abs(n) >= 1000 ? 0 : 2,
      });
export const pct = (n: number) =>
  n == null ? "—" : (100 * n).toFixed(1) + "%";
export const date = (s: string) =>
  s
    ? new Date(s.slice(0, 10) + "T00:00:00").toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "—";
export const compact = (n: number) =>
  n.toLocaleString("en-GB", { notation: "compact", maximumFractionDigits: 1 });
const names: Row = {
  net: "Net revenue",
  gross: "Gross sales",
  aov: "Avg. order value",
  credit_rate: "Credit rate",
  repeat_rate: "Repeat rate",
  concentration: "Top 10 share",
  risk: "Inactivity risk",
  predicted_gbp: "90-day value",
  pr: "PR-AUC",
  roc: "ROC-AUC",
  day_key: "Date",
  customer_id: "Buyer ID",
  monetary: "Lifetime gross",
  previous: "Prior year",
  drivers: "SHAP contributions",
  adjusted: "Holm p",
  low: "CI low",
  high: "CI high",
  p: "Raw p",
  mae: "MAE",
  rmse: "RMSE",
  rfm: "RFM",
  sku: "SKU",
  mape: "MAPE",
  wape: "WAPE",
  roi: "ROI",
  lower_gbp: "Lower bound",
  upper_gbp: "Upper bound",
};
export const label = (key: string) =>
  names[key] || key.replaceAll("_", " ").replace(/^./, (x) => x.toUpperCase());
export function format(key: string, val: any) {
  if (val == null) return "—";
  if (Array.isArray(val)) return JSON.stringify(val);
  if (["day_key", "cohort", "stamp"].includes(key)) return date(val);
  if (
    [
      "net",
      "gross",
      "aov",
      "credits",
      "revenue",
      "previous",
      "mae",
      "rmse",
      "monetary",
      "estimate",
      "profit",
      "expected",
      "actual",
      "sales",
    ].includes(key) ||
    key.includes("gbp")
  )
    return money(val);
  if (["support", "leverage"].includes(key))
    return (val * 100).toFixed(3) + "%";
  if (["p", "adjusted"].includes(key)) return val.toExponential(2);
  if (
    [
      "risk",
      "retention",
      "repeat_rate",
      "credit_rate",
      "confidence",
      "test_confidence",
      "wape",
      "mape",
      "roi",
      "repeat_90",
      "concentration",
    ].includes(key)
  )
    return pct(val);
  if (key === "customer_id") return String(val);
  return typeof val === "number"
    ? Number.isInteger(val)
      ? number(val)
      : val.toFixed(3)
    : String(val);
}
export function Card({
  title,
  children,
  action,
  sub,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
  sub?: string;
}) {
  return (
    <section className="panel">
      <div className="heading">
        <div>
          <h2>{title}</h2>
          {sub && <p>{sub}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
export function Tip({ text }: { text: string }) {
  return (
    <span className="hint" tabIndex={0} aria-label={text}>
      <Info size={14} />
      <span>{text}</span>
    </span>
  );
}
export function Stats({ data }: { data: Row }) {
  return (
    <div className="stats">
      {Object.entries(data).map(([k, v]) => (
        <div className="panel" key={k}>
          <p>{label(k)}</p>
          <strong>{v}</strong>
        </div>
      ))}
    </div>
  );
}
export function Table({
  rows,
  cols,
  limit = 10,
  go,
}: {
  rows: Row[];
  cols: string;
  limit?: number;
  go?: (id: number) => void;
}) {
  const [sort, S] = useState(""),
    [dir, D] = useState(-1),
    [page, P] = useState(0);
  if (!rows.length)
    return <p className="blank">No matching records in this selection.</p>;
  const keys = cols.split(" "),
    ordered = sort
      ? [...rows].sort((a, b) =>
          a[sort] == null
            ? 1
            : b[sort] == null
              ? -1
              : dir *
                (typeof a[sort] === "number"
                  ? a[sort] - b[sort]
                  : String(a[sort]).localeCompare(String(b[sort]))),
        )
      : rows;
  const pages = Math.ceil(rows.length / limit),
    current = Math.min(page, pages - 1);
  return (
    <>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {keys.map((k) => (
                <th key={k}>
                  <button
                    onClick={() => {
                      S(k);
                      D(sort === k ? -dir : -1);
                      P(0);
                    }}
                  >
                    {label(k)}
                    {sort === k ? (
                      dir === 1 ? (
                        " ↑"
                      ) : (
                        " ↓"
                      )
                    ) : (
                      <ArrowDownUp size={11} />
                    )}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ordered
              .slice(current * limit, current * limit + limit)
              .map((r, i) => (
                <tr key={i}>
                  {keys.map((k) => (
                    <td key={k}>
                      {k === "customer_id" && go ? (
                        <button className="link" onClick={() => go(r[k])}>
                          {r[k]}
                        </button>
                      ) : (
                        format(k, r[k])
                      )}
                    </td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="pager">
          {number(rows.length)} records · {current + 1} / {pages}
          <button
            aria-label="Previous"
            disabled={!current}
            onClick={() => P(current - 1)}
          >
            <ChevronLeft size={16} />
          </button>
          <button
            aria-label="Next"
            disabled={current === pages - 1}
            onClick={() => P(current + 1)}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </>
  );
}
export function Plot({
  rows,
  keys,
  height = 260,
  gbp = true,
}: {
  rows: Row[];
  keys: string[];
  height?: number;
  gbp?: boolean;
}) {
  const colors = ["#2363e8", "#059878", "#8397b2", "#9860de"];
  return (
    <>
      <div className="key">
        {keys.map((k, i) => (
          <span key={k}>
            <i style={{ background: colors[i] }} />
            {label(k)}
          </span>
        ))}
      </div>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={rows}
            margin={{ top: 15, right: 15, bottom: 0, left: 0 }}
          >
            <defs>
              <linearGradient id={"wash" + keys[0]} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={colors[0]} stopOpacity=".17" />
                <stop offset="100%" stopColor={colors[0]} stopOpacity=".01" />
              </linearGradient>
            </defs>
            <CartesianGrid
              stroke="#e6ebf2"
              vertical={false}
              strokeDasharray="4 4"
            />
            <XAxis
              axisLine={false}
              tickLine={false}
              dataKey="tick"
              minTickGap={15}
              tickMargin={10}
              fontSize={11}
              stroke="#61728b"
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              width={58}
              fontSize={11}
              tickFormatter={(v) => (gbp ? "£" : "") + compact(v)}
              stroke="#61728b"
            />
            <Tooltip
              labelFormatter={(v, p) => p[0]?.payload?.full || v}
              formatter={(v, k) => [
                gbp ? money(Number(v)) : number(Number(v)),
                label(String(k)),
              ]}
              contentStyle={{ borderRadius: 8, fontSize: 12 }}
            />
            {keys.map((k, i) =>
              i === 0 ? (
                <Area
                  key={k}
                  dataKey={k}
                  stroke={colors[i]}
                  strokeWidth={2.6}
                  fill={"url(#wash" + k + ")"}
                  type="monotone"
                  isAnimationActive={false}
                  dot={
                    rows.length <= 14
                      ? {
                          r: 3,
                          fill: "#2363e8",
                          stroke: "white",
                          strokeWidth: 1,
                        }
                      : false
                  }
                />
              ) : (
                <Line
                  key={k}
                  type="monotone"
                  strokeDasharray={k === "previous" || i > 1 ? "5 4" : ""}
                  dataKey={k}
                  stroke={colors[i]}
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              ),
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}
export function exportCSV(rows: Row[], name: string) {
  if (!rows.length) return;
  const keys = Object.keys(rows[0]);
  const cell = (value: any) => {
    const s = String(value ?? "");
    return (
      '"' +
      (typeof value === "string" && /^[=+@-]/.test(s) ? "'" : "") +
      s.replaceAll('"', '""') +
      '"'
    );
  };
  const csv = [
    keys.join(","),
    ...rows.map((r) => keys.map((k) => cell(r[k])).join(",")),
  ].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\uFEFF" + csv], { type: "text/csv" }),
  );
  a.download = "RetailIQ-" + name + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
