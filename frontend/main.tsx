import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  ChartNoAxesCombined,
  ContactRound,
  ChartPie,
  UserRoundMinus,
  Wallet,
  Package,
  ShoppingBasket,
  Grid2x2,
  ChartSpline,
  SlidersHorizontal,
  ScanLine,
  Target,
  Database,
  Download,
  CalendarDays,
  Globe2,
  ChevronRight,
  Menu,
  X,
  History,
  Filter,
  Search,
} from "lucide-react";
import "@fontsource-variable/inter";
import "./style.css";
import { date, exportCSV, type Row } from "./ui";
import Overview from "./Overview";
import { Studies } from "./Studies";

const pages = [
  ["overview", "Executive Overview", LayoutDashboard, "Performance"],
  ["revenue", "Revenue Analytics", ChartNoAxesCombined],
  ["products", "Product Intelligence", Package],
  ["basket", "Market Basket Analysis", ShoppingBasket],
  ["customer", "Customer Intelligence", ContactRound, "Customers"],
  ["segments", "Customer Segmentation", ChartPie],
  ["risk", "Churn Prediction", UserRoundMinus],
  ["value", "Customer Lifetime Value", Wallet],
  ["cohorts", "Retention & Cohorts", Grid2x2],
  ["forecast", "Revenue Forecasting", ChartSpline, "Planning"],
  ["simulate", "Marketing Simulator", SlidersHorizontal],
  ["anomalies", "Anomaly Detection", ScanLine],
  ["decisions", "Decision Centre", Target],
  ["quality", "Data Quality & Methodology", Database, "Governance"],
] as const;
const initial = {
  start: "2010-12-01",
  end: "2011-11-30",
  country: "",
  segment: "",
  sku: "",
  kind: "",
};
const lookup = () =>
  pages.find((p) => p[0] === location.hash.slice(1)) || pages[0];
const exports: Row = {
  overview: "trend",
  revenue: "trend",
  products: "products",
  basket: "rules",
  customer: "history",
  segments: "segments",
  risk: "people",
  value: "people",
  cohorts: "cohorts",
  forecast: "projection",
  simulate: "scenarios",
  anomalies: "flags",
  decisions: "months",
  quality: "quality",
};
async function request(url: string, signal?: AbortSignal, body?: string) {
  const r = await fetch("/api/" + url, {
    signal,
    ...(body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
        }
      : {}),
  });
  if (!r.ok) {
    const e = await r.json().catch(() => ({}));
    throw Error(
      typeof e.detail === "string"
        ? e.detail
        : "Could not load this view. Check the API and filters.",
    );
  }
  return r.json();
}
function App() {
  const [[page, title], Page] = useState(lookup),
    [mobile, Open] = useState(false),
    [filters, F] = useState(initial),
    [panel, P] = useState(""),
    [opt, O] = useState<Row>({}),
    [d, D] = useState<Row>({}),
    [error, E] = useState(""),
    [busy, B] = useState(true),
    [cid, ID] = useState("12347"),
    [search, S] = useState(cid),
    [sku, K] = useState("23172");
  const [inputs, I] = useState<Row>({
    strategy: "At risk",
    budget: 750,
    conversion: 5,
    margin: 40,
    discount: 10,
    cost: 1.5,
  });
  const dynamic = ["overview", "revenue", "products"].includes(page);
  const body = page === "simulate" ? JSON.stringify(inputs) : undefined;
  const url = dynamic
    ? "overview?" + new URLSearchParams(filters)
    : page === "customer"
      ? "customer/" + cid
      : page === "basket"
        ? "basket/" + encodeURIComponent(sku)
        : page === "simulate"
          ? page
          : "study/" + page;
  const nav = (s: string) => {
    location.hash = s;
    Open(false);
    P("");
  };
  const go = (n: number) => {
    ID(String(n));
    S(String(n));
    nav("customer");
  };
  useEffect(() => {
    const fn = () => {
      Page(lookup());
      window.scrollTo(0, 0);
      P("");
    };
    window.addEventListener("hashchange", fn);
    return () => window.removeEventListener("hashchange", fn);
  }, []);
  useEffect(() => {
    request("options")
      .then(O)
      .catch((e) => E(e.message));
  }, []);
  useEffect(() => {
    const ctrl = new AbortController();
    E("");
    B(true);
    const t = setTimeout(
      () =>
        request(url, ctrl.signal, body)
          .then((x) => {
            if (!ctrl.signal.aborted) {
              D({ ...x, url });
              B(false);
            }
          })
          .catch((e) => {
            if (!ctrl.signal.aborted) {
              E(e.message);
              B(false);
            }
          }),
      body ? 95 : 0,
    );
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [url, body]);
  const extra = !!(filters.segment || filters.sku || filters.kind);
  const active = pages
    .slice(0, pages.findIndex((p) => p[0] === page) + 1)
    .reverse()
    .find((p) => p[3])?.[3];
  const list = d[exports[page]] || [];
  function picker(
    key: "kind" | "segment" | "sku",
    items: string[],
    placeholder: string,
  ) {
    return (
      <select
        aria-label={placeholder}
        value={filters[key]}
        onChange={(e) => F({ ...filters, [key]: e.target.value })}
      >
        <option value="">{placeholder}</option>
        {key === "sku"
          ? opt.products?.map((p: Row) => (
              <option value={p.sku} key={p.sku}>
                {p.product} · {p.sku}
              </option>
            ))
          : items?.map((s) => <option key={s}>{s}</option>)}
      </select>
    );
  }
  return (
    <div>
      {mobile && (
        <button
          className="shade"
          aria-label="Dismiss"
          onClick={() => Open(false)}
        />
      )}
      <aside className={mobile ? "open" : ""}>
        <div className="brand">
          <span>
            <i />
            <i />
            <i />
          </span>
          Retail<span>IQ</span>
          <button
            className="mobile"
            onClick={() => Open(false)}
            aria-label="Close menu"
          >
            <X />
          </button>
        </div>
        <nav>
          {pages.map(([key, text, Icon, group]) => (
            <div key={key}>
              {group && <small>{group}</small>}
              <a
                href={"#" + key}
                aria-current={page === key ? "page" : undefined}
                onClick={() => Open(false)}
              >
                <Icon size={17} />
                {text}
              </a>
            </div>
          ))}
        </nav>
        <footer>
          <div className="avatar">PG</div>
          <div>
            Pratham Gajjar<p>Analytics workspace</p>
          </div>
        </footer>
      </aside>
      <main>
        <header>
          <button
            className="mobile"
            aria-label="Menu"
            onClick={() => Open(true)}
          >
            <Menu size={20} />
          </button>
          <span>{active}</span>
          <ChevronRight size={14} />
          <b>{title}</b>
          <div className="history">
            <History size={15} /> Historical data{" "}
            <span>· Dec 2009 – Dec 2011</span>
          </div>
        </header>
        <article>
          <div className="heading title">
            <h1>{title}</h1>
            <button
              className="primary"
              disabled={!list.length || busy || !!error}
              title={"Export " + exports[page]}
              onClick={() => exportCSV(list, page + "-" + exports[page])}
            >
              <Download size={16} />
              Export CSV
            </button>
          </div>
          {dynamic ? (
            <>
              <div className="controls">
                <button
                  className="control"
                  onClick={() => P(panel === "date" ? "" : "date")}
                >
                  <CalendarDays size={16} />
                  {date(filters.start)} – {date(filters.end)}{" "}
                  <ChevronRight size={13} className="down" />
                </button>
                <label className="control">
                  <Globe2 size={16} />
                  <select
                    aria-label="Country"
                    value={filters.country}
                    onChange={(e) => F({ ...filters, country: e.target.value })}
                  >
                    <option value="">All countries</option>
                    {opt.countries?.map((s: string) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <button
                  className={"control " + (extra ? "selected" : "")}
                  onClick={() => P(panel === "more" ? "" : "more")}
                >
                  <Filter size={15} />
                  Filters{extra ? " applied" : ""}
                </button>
                {(extra ||
                  filters.country ||
                  filters.start !== initial.start ||
                  filters.end !== initial.end) && (
                  <button
                    className="link"
                    onClick={() => {
                      F(initial);
                      P("");
                    }}
                  >
                    Reset
                  </button>
                )}
                <span className="status">
                  {filters.end > "2011-11-30"
                    ? "December 2011 is partial"
                    : d.previous
                      ? "Compared with prior year"
                      : "Historical selection"}
                </span>
              </div>
              {panel === "date" && (
                <div className="panel controls">
                  <label>
                    From{" "}
                    <input
                      type="date"
                      value={filters.start}
                      min="2009-12-01"
                      max="2011-12-09"
                      onChange={(e) => F({ ...filters, start: e.target.value })}
                    />
                  </label>
                  <label>
                    To{" "}
                    <input
                      type="date"
                      value={filters.end}
                      min="2009-12-01"
                      max="2011-12-09"
                      onChange={(e) => F({ ...filters, end: e.target.value })}
                    />
                  </label>
                  <button
                    className="link"
                    onClick={() =>
                      F({ ...filters, start: "2011-11-01", end: "2011-11-30" })
                    }
                  >
                    Last full month
                  </button>
                  <button
                    className="link"
                    onClick={() =>
                      F({ ...filters, start: "2009-12-01", end: "2011-12-09" })
                    }
                  >
                    Full archive
                  </button>
                </div>
              )}
              {panel === "more" && (
                <div className="panel controls">
                  {picker("segment", opt.segments, "All segments")}
                  {picker(
                    "kind",
                    ["Identified", "Anonymous"],
                    "All customer types",
                  )}
                  {picker("sku", [], "All products")}
                </div>
              )}
              {extra && (
                <p>
                  {[filters.segment, filters.kind, filters.sku]
                    .filter(Boolean)
                    .join(" · ")}{" "}
                  {filters.segment ? " · Segments fixed at 30 Nov 2011" : ""}
                </p>
              )}
            </>
          ) : (
            <div className="controls">
              {page === "customer" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    ID(search);
                  }}
                >
                  <input
                    aria-label="Customer ID"
                    required
                    pattern="[0-9]+"
                    list="buyers"
                    value={search}
                    onChange={(e) => S(e.target.value)}
                  />
                  <datalist id="buyers">
                    {opt.customers?.map((n: number) => (
                      <option key={n} value={n} />
                    ))}
                  </datalist>
                  <button className="primary">
                    <Search size={15} />
                    Find buyer
                  </button>
                </form>
              )}
              {page === "basket" && (
                <select
                  aria-label="Basket product"
                  value={sku}
                  onChange={(e) => K(e.target.value)}
                >
                  {opt.baskets?.map((p: Row) => (
                    <option key={p.sku} value={p.sku}>
                      {p.product} · {p.sku}
                    </option>
                  ))}
                </select>
              )}
              {page === "simulate" && (
                <select
                  aria-label="Strategy"
                  value={inputs.strategy}
                  onChange={(e) => I({ ...inputs, strategy: e.target.value })}
                >
                  {[...(opt.segments || []), "Value at risk"].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              )}
              <p>
                {page === "quality"
                  ? "Full historical source · through 9 Dec 2011"
                  : "Fixed study through 30 Nov 2011 · Transaction filters do not refit this analysis."}
              </p>
            </div>
          )}
          {error ? (
            <div className="panel blank" role="alert">
              {error}{" "}
              <button className="link" onClick={() => location.reload()}>
                Reload
              </button>
            </div>
          ) : d.url !== url || (busy && !body) ? (
            <div className="panel blank" role="status">
              Loading historical results…
            </div>
          ) : dynamic ? (
            <Overview key={page} page={page} d={d} nav={nav} />
          ) : (
            <Studies
              key={page}
              d={d}
              page={page}
              go={go}
              inputs={inputs}
              set={I}
            />
          )}
          <p className="source">
            UCI Online Retail II · GBP · Historical analysis by Pratham Gajjar
          </p>
        </article>
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
