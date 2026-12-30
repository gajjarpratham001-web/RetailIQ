"use strict";
const $ = (s) => document.querySelector(s);
const D = window.NETWORK;
const icons = {
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  arrows: "M3 7h17l-4-4m5 14H4l4 4M20 7l-4 4M4 17l4-4",
  flask: "M9 3h6m-5 0v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M7 14h10",
  info: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 11v6m0-10v.5",
  calendar:
    "M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M7 3v4m10-4v4M3 10h18",
  pin: "M20 10q0 5-8 12-8-7-8-12a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  download: "M12 3v12m-5-5 5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4",
  bike: "M9 16a4 4 0 1 1-8 0 4 4 0 1 1 8 0m14 0a4 4 0 1 1-8 0 4 4 0 1 1 8 0M5 16l4-8h7l-4 8H5m7 0L8 6H6m13 10L15 4h3",
  pulse: "M2 12h5l3-9 4 18 3-9h5",
  people:
    "M15 21v-2q0-5-6-5t-6 5v2M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0m4-3q6 3 0 7m1 4q4 1 4 6",
  clock: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 6v6l4 2",
  close: "M5 5l14 14M5 19 19 5",
  right: "M4 12h16m-6-6 6 6-6 6",
  bolt: "M14 2 4 14h7l-1 8 10-12h-7z",
};
function icon(name) {
  return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
}
document
  .querySelectorAll("[data-icon]")
  .forEach((el) => el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon)));
const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const days = "Mon Tue Wed Thu Fri Sat Sun".split(" ");
const fmt = (n) => n.toLocaleString("en-US", { maximumFractionDigits: 0 });
const pct = (n) => (100 * n).toFixed(1) + "%";
const sum = (rows, key) => rows.reduce((a, r) => a + r[key], 0);
const seq = (n) => Array.from({ length: n }, (_, i) => i);
const safe = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
const names = Object.fromEntries(D.stations.map((r) => [r.id, r.name]));
const cityName = (id) => (id.startsWith("JC") ? "Jersey City" : "Hoboken");
const colors = ["#2d63ef", "#089c94", "#8156df", "#ee8a30"];
let page, city, quarter, selected, csvRows;
let period = "AM",
  metric = "rides",
  sort = "draw",
  search = "";
const match = (r) =>
  selected.includes(r.mo) && (!city || (r.city || r.id.slice(0, 2)) === city);
const dayCount = (yr, m) => new Date(yr, m, 0).getDate();
function monthly(yr) {
  return selected.map((m) => {
    const rows = D.months.filter((r) => r.yr === yr && r.mo === m && match(r));
    return {
      year: yr,
      month: m,
      city: city || "Both",
      days: dayCount(yr, m),
      rides: sum(rows, "rides"),
      members: sum(rows, "members"),
      ebikes: sum(rows, "ebikes"),
      seconds: sum(rows, "seconds"),
    };
  });
}
function aggregate(rows) {
  const n = sum(rows, "rides");
  return {
    rides: n,
    daily: n / sum(rows, "days"),
    members: sum(rows, "members") / n,
    duration: sum(rows, "seconds") / n / 60,
    ebikes: sum(rows, "ebikes"),
  };
}
function spark(values, i) {
  const low = Math.min(...values),
    range = Math.max(...values) - low || 1;
  const pts = values.map((v, j) => [
    (j * 88) / (values.length - 1),
    30 - ((v - low) * 25) / range,
  ]);
  const path = "M" + pts.map((p) => p.join(",")).join(" L");
  return `<svg class="spark" viewBox="-2 0 92 37" aria-hidden="true">
  <defs><linearGradient id="s${i}" x2="0" y2="100%"><stop stop-color="${colors[i]}" stop-opacity=".22"/><stop offset="1" stop-color="${colors[i]}" stop-opacity="0"/></linearGradient></defs>
  <path d="${path} V37 H0Z" fill="url(#s${i})"/><path d="${path}" fill="none" stroke="${colors[i]}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}
function kpis(now, last) {
  const a = aggregate(now),
    b = aggregate(last);
  return (
    '<section class="cards">' +
    [
      ["bike", "Total rides", "rides", fmt(a.rides)],
      ["pulse", "Daily average", "daily", fmt(a.daily)],
      ["people", "Member share", "members", pct(a.members)],
      [
        "clock",
        "Avg. ride time",
        "duration",
        a.duration.toFixed(1) + " <small>min</small>",
      ],
    ]
      .map(([ic, label, key, val], i) => {
        const pp = key === "members",
          delta = pp ? a[key] - b[key] : a[key] / b[key] - 1;
        return `<article class="kpi" style="--color:${colors[i]}">
    <div class="key"><i>${icon(ic)}</i>${label}</div><strong>${val}</strong>
    ${spark(
      now.map((r) => aggregate([r])[key]),
      i,
    )}
    <div class="change"><span class="${delta >= 0 ? "up" : "down"}">${delta >= 0 ? "↑" : "↓"} ${(Math.abs(delta) * 100).toFixed(1)}${pp ? " pp" : "%"}</span> vs 2024</div>
   </article>`;
      })
      .join("") +
    "</section>"
  );
}
function segment(items, current, attr) {
  return (
    '<div class="toggle">' +
    items
      .map(
        ([id, label]) =>
          `<button data-${attr}="${id}" aria-pressed="${id === current}">${label}</button>`,
      )
      .join("") +
    "</div>"
  );
}
function trend(now, last) {
  const daily = metric === "daily";
  const get = (r) => (daily ? r.rides / r.days : r.rides);
  const a = now.map(get),
    b = last.map(get);
  const step =
    Math.ceil(Math.max(...a, ...b) / 4 / (daily ? 100 : 1000)) *
    (daily ? 100 : 1000);
  const y = (v) => 215 - (v / step) * 50;
  const x = (i) => 49 + (650 / (a.length - 1)) * i;
  const line = (v) => "M" + v.map((d, i) => [x(i), y(d)].join(",")).join(" L");
  const label = (v) => (v >= 1000 ? v / 1000 + "k" : fmt(v));
  return `<div class="row"><h2>Ridership trend</h2>${segment(
    [
      ["rides", "Total rides"],
      ["daily", "Daily avg."],
    ],
    metric,
    "metric",
  )}</div>
 <div class="legend"><span><i class="solid"></i>2025</span><span><i class="dash"></i>2024</span></div>
 <svg class="chart" viewBox="0 0 720 250" role="group" aria-label="Monthly ${daily ? "average daily rides" : "rides"}">
 <defs><linearGradient id="wash" x2="0" y2="100%"><stop stop-color="#4278ff" stop-opacity=".22"/><stop offset="1" stop-color="#4278ff" stop-opacity=".01"/></linearGradient></defs>
 ${seq(5)
   .map(
     (i) =>
       `<path d="M49 ${y(i * step)}H699" stroke="#e3e9f1" stroke-dasharray="${i ? "4 4" : "0"}"/><text x="37" y="${y(i * step) + 4}" text-anchor="end">${label(step * i)}</text>`,
   )
   .join("")}
 <path d="${line(a)} V215 H49Z" fill="url(#wash)"/>
 <path d="${line(b)}" fill="none" stroke="#98a9c4" stroke-dasharray="6 6" stroke-width="2.5"/>
 <path d="${line(a)}" fill="none" stroke="#2d63ef" stroke-width="3.4" stroke-linejoin="round"/>
 ${a
   .map((v, i) => {
     const tip = `${months[selected[i] - 1]} · ${daily ? "Daily average" : "Rides"}\n2025   ${fmt(v)}\n2024   ${fmt(b[i])}`;
     return `<g class="point" tabindex="0" data-tip="${tip}" aria-label="${tip}">
 <text x="${x(i)}" y="241" text-anchor="middle">${months[selected[i] - 1]}</text>
 <circle cx="${x(i)}" cy="${y(v)}" r="4.6" fill="white" stroke="#2d63ef" stroke-width="2.6"/>
 <rect x="${x(i) - 21}" y="0" width="42" height="220" fill="transparent"/></g>`;
   })
   .join("")}</svg>`;
}
function mix(a) {
  const share = a.ebikes / a.rides;
  return `<h2>Bike type</h2><div class="ringbox">
 <div class="ring" style="--p:${share * 100}%"><div><strong>${pct(share)}</strong><span>Electric</span></div></div></div>
 ${[
   ["Electric bikes", a.ebikes],
   ["Classic bikes", a.rides - a.ebikes],
 ]
   .map(
     ([label, n], i) =>
       `<div class="split"><span><i style="background:${colors[i]}"></i>${label}</span><span>${fmt(n)}</span><b>${pct(n / a.rides)}</b></div>`,
   )
   .join("")}`;
}
function heat() {
  const values = Array(168).fill(0);
  D.heat
    .filter(match)
    .forEach((r) => (values[(r.dow - 1) * 24 + r.hr] += r.rides));
  const max = Math.max(...values),
    peak = values.indexOf(max);
  const time = (h) => (h % 12 || 12) + (h % 24 < 12 ? " am" : " pm");
  const color = (v) => "hsl(220 85% " + (97 - Math.sqrt(v / max) * 50) + "%)";
  return `<div class="row"><h2>Rides by day and hour</h2><div class="scale">Less ${seq(
    5,
  )
    .map((i) => `<i style="background:${color(max * (i / 4) ** 2)}"></i>`)
    .join("")} More</div></div>
 <div class="heat" role="group" aria-label="Hourly ride totals. Use arrow keys to navigate.">
 <div></div>${seq(24)
   .map((h) => `<small>${h % 3 ? "" : time(h).replace(" ", "")}</small>`)
   .join("")}
 ${days
   .map(
     (day, d) =>
       `<span>${day}</span>` +
       seq(24)
         .map((h) => {
           const idx = d * 24 + h,
             v = values[idx],
             tip =
               day +
               " · " +
               time(h) +
               " – " +
               time(h + 1) +
               "\n" +
               fmt(v) +
               " rides";
           return `<button data-cell="${idx}" tabindex="${idx === peak ? 0 : -1}" aria-label="${tip}" data-tip="${tip}" style="background:${color(v)}"></button>`;
         })
         .join(""),
   )
   .join("")}</div>
 <div class="hint">${icon("pulse")} Peak hour <b>${days[Math.floor(peak / 24)]}, ${time(peak % 24)} – ${time((peak % 24) + 1)}</b> · ${fmt(max)} rides</div>`;
}
function group(rows, fields) {
  const map = new Map();
  rows.forEach((r) => {
    if (!map.has(r.id)) map.set(r.id, { id: r.id, name: names[r.id] });
    const s = map.get(r.id);
    fields.forEach((f) => (s[f] = (s[f] || 0) + r[f]));
  });
  return [...map.values()];
}
function leaders() {
  const top = group(D.starts.filter(match), ["rides"])
    .sort((a, b) => b.rides - a.rides)
    .slice(0, 5);
  return `<div class="row"><h2>Top start stations</h2><a href="#stations">View all ${icon("right")}</a></div>
 <div class="leaders">${top.map((s, i) => `<button data-id="${s.id}"><span class="rank">0${i + 1}</span><span class="name">${safe(s.name)}</span><b>${fmt(s.rides)}</b><i style="width:${(s.rides / top[0].rides) * 100}%"></i></button>`).join("")}</div>`;
}
function overview() {
  const now = monthly(2025),
    last = monthly(2024);
  csvRows = [...now, ...last];
  return (
    kpis(now, last) +
    `<div class="layout">
 <article id="trend">${trend(now, last)}</article><article class="mix">${mix(aggregate(now))}</article>
 <article>${heat()}</article><article>${leaders()}</article></div>`
  );
}
function flows(slot) {
  return group(
    D.flow.filter((r) => match(r) && r.period === slot),
    ["departures", "arrivals", "loss_days"],
  ).map((s) => ({ ...s, draw: s.departures - s.arrivals }));
}
function stations() {
  return `<article><div class="row flexible"><h2>Weekday station flows</h2>
 ${segment(
   [
     ["AM", "7–10 am"],
     ["PM", "4–7 pm"],
   ],
   period,
   "period",
 )}</div>
 <p>Net loss is departures minus arrivals. A negative value means the station gained bikes.</p>
 <div class="row flexible filters"><input type="search" aria-label="Search stations" placeholder="Search station or ID" value="${safe(search)}">
 <label class="filter"><select id="sort" aria-label="Order stations">${[
   ["draw", "Largest loss"],
   ["gain", "Largest gain"],
   ["departures", "Most departures"],
   ["arrivals", "Most arrivals"],
   ["loss_days", "Most loss days"],
 ]
   .map(
     ([k, v]) =>
       `<option value="${k}" ${sort === k ? "selected" : ""}>${v}</option>`,
   )
   .join("")}</select></label></div>
 <div id="list"></div></article>`;
}
function table() {
  const rows = flows(period)
    .filter((r) =>
      (r.name + " " + r.id).toLowerCase().includes(search.toLowerCase().trim()),
    )
    .sort((a, b) => (sort === "gain" ? a.draw - b.draw : b[sort] - a[sort]));
  csvRows = rows.map((r) => ({
    year: 2025,
    quarter: quarter || "All",
    period,
    ...r,
  }));
  $("#download").disabled = !rows.length;
  $("#list").innerHTML = rows.length
    ? `<div class="scroll"><table><thead><tr><th>Station</th><th>Departures</th><th>Arrivals</th><th>Net loss</th><th>Days with loss</th></tr></thead><tbody>
 ${rows
   .map(
     (
       r,
     ) => `<tr><td><button data-id="${r.id}">${safe(r.name)}</button><small>${r.id} · ${cityName(r.id)}</small></td>
 <td>${fmt(r.departures)}</td><td>${fmt(r.arrivals)}</td><td><b class="${r.draw > 0 ? "red" : "blue"}">${fmt(r.draw)}</b></td><td>${r.loss_days}</td></tr>`,
   )
   .join("")}</tbody></table></div>`
    : "<p>No stations match this search.</p>";
}
function detail(id) {
  const rows = D.starts.filter((r) => match(r) && r.id === id);
  const n = sum(rows, "rides");
  modal(
    names[id],
    `<p>${cityName(id)} · ${id} · ${$("#quarter").selectedOptions[0].text}</p>
 <h3>All ride starts</h3><strong>${fmt(n)}</strong>
 ${n ? `<p>${pct(sum(rows, "ebikes") / n)} electric · ${pct(sum(rows, "members") / n)} member rides · ${(sum(rows, "seconds") / 60 / n).toFixed(1)} min average</p>` : ""}
 <h3>Weekday rush hours</h3>${["AM", "PM"]
   .map((slot) => {
     const s = flows(slot).find((r) => r.id === id);
     return (
       `<div class="detail"><b>${slot === "AM" ? "7–10 am" : "4–7 pm"}</b><span>${s ? fmt(Math.abs(s.draw)) + (s.draw > 0 ? " net loss" : " net gain") : "No events"}</span></div>` +
       (s
         ? `<p>${fmt(s.departures)} departures · ${fmt(s.arrivals)} arrivals · ${s.loss_days} days with net loss</p>`
         : "")
     );
   })
   .join(
     "",
   )}<p>These totals span the selected period. They exclude staff moves and do not measure dock availability.</p>`,
  );
}
function test() {
  csvRows = D.test;
  const a = sum(D.test, "selected"),
    b = sum(D.test, "baseline"),
    total = sum(D.test, "total");
  const wins = D.test.filter((d) => d.selected > d.baseline).length;
  const strategy = (key, heading, n) => `<article><h2>${heading}</h2>
 <p>${fmt(n)} bikes · ${pct(n / total)} of morning depletion</p>
 <ol>${[...D.picks]
   .sort((x, y) => x[key] - y[key])
   .slice(0, 5)
   .map((r) => `<li>${safe(r.name)}</li>`)
   .join("")}</ol></article>`;
  return `<article class="finding"><h2>Where should a crew check first?</h2>
 <strong>+${pct(a / b - 1)}</strong><p>The five stations chosen by net loss accounted for <b>${fmt(a - b)} more bikes</b> in morning depletion than the five busiest departure stations. They led on ${wins} of ${D.test.length} weekdays in the test period.</p></article>
 <div class="pair">${strategy("loss_rank", "Ranked by net loss", a)}${strategy("volume_rank", "Ranked by departures", b)}</div>
 <article class="comparison"><h2>What changes when crews check more stations?</h2>
 <p>Change in measured depletion when selecting by net loss instead of departures, using the same test dates.</p>
 ${D.sizes.map((r) => `<div class="size"><span>${r.k} stations</span><div><i style="left:${r.lift_pct < 0 ? 20 + r.lift_pct * 3 : 20}%;width:${Math.abs(r.lift_pct) * 3}%;background:${r.lift_pct < 0 ? "#c44552" : "#2d63ef"}"></i></div><b>${r.lift_pct > 0 ? "+" : ""}${r.lift_pct.toFixed(1)}%</b></div>`).join("")}
 <p>At 15 stations, the departure ranking leads. Start with a small pilot and check performance again before expanding.</p></article>
 <article><h2>How the test works</h2>
 <p>We ranked stations using January–September 2025 weekday mornings across both cities, then froze both lists. From October through December, we counted departures minus arrivals at each station between 7 and 10 am. We counted gains as zero so they could not cancel losses at other stations or on other days.</p>
 <p>The network recorded ${fmt(total)} bikes of depletion during the test. The result measures where bikes left faster than they returned. It cannot tell us how many customers walked away or how many bikes a truck should move.</p>
 <h3>Recommended pilot</h3><p>Check live inventory at the five net-loss stations before 7 am. Compare days with and without a targeted refill using empty-station minutes, rides and crew cost. Monitor full docks at destinations as well.</p></article>`;
}
function modal(title, html) {
  $("#modal").innerHTML =
    `<div class="row"><h2 id="modal-title">${safe(title)}</h2><button aria-label="Close" id="close">${icon("close")}</button></div>${html}`;
  $("dialog").showModal();
  $("#close").onclick = () => $("dialog").close();
}
$("#notes").onclick = () =>
  modal(
    "Data notes",
    `
 <h3>Source and scope</h3><p>24 monthly <a href="https://citibikenyc.com/system-data" target="_blank" rel="noopener">Citi Bike JC archives</a> for 2024 and 2025. Both endpoints must have a Jersey City (JC) or Hoboken (HB) station ID. Trips lasting 1 to 120 minutes are included. Station names use the latest observed start label.</p>
 <h3>Ride quality checks</h3>
 ${[2024, 2025]
   .map((yr) => {
     const a = D.audit.filter((r) => r.yr === yr);
     return `<p>${yr} · ${fmt(a.find((r) => r.outcome === "accepted").n)} retained from ${fmt(sum(a, "n"))} rows</p>`;
   })
   .join("")}
 <p>Excluded rows include duplicate IDs, missing or external stations, and duration outliers. Trip times use the local clock as recorded.</p>
 <h3>How to read the dashboard</h3>
 <p>Overview assigns rides to the start city and month. Daily averages use calendar days. Changes compare the same period in 2024. Member share changes use percentage points (pp). The heatmap sums starts in each hour.</p>
 <p>Station balance groups departures and returns separately by station and event time. Weekdays include holidays. The strategy test always uses both cities and fixed dates.</p>
 <p>Independent analysis using historical records. No live fleet status or rider identities are available.</p>`,
  );
function render() {
  page = location.hash.slice(1);
  if (!["overview", "stations", "test"].includes(page)) page = "overview";
  city = $("#city").value;
  quarter = Number($("#quarter").value);
  selected = seq(12)
    .map((i) => i + 1)
    .filter((m) => !quarter || Math.ceil(m / 3) === quarter);
  const info = {
    overview: [
      "Network overview",
      "Citi Bike ridership in " +
        (city ? cityName(city) : "Jersey City and Hoboken"),
    ],
    stations: ["Station balance", "Where bikes leave faster than they return"],
    test: [
      "Strategy test",
      "Both cities · Trained Jan–Sep 2025 · Tested Oct–Dec 2025",
    ],
  }[page];
  $("h1").textContent = info[0];
  $("#subtitle").textContent = info[1];
  document.title = info[0] + " · DockShift";
  document
    .querySelectorAll("nav a")
    .forEach((a) =>
      a.setAttribute("aria-current", a.hash === "#" + page ? "page" : "false"),
    );
  document
    .querySelectorAll(".controls .filter")
    .forEach((el) => (el.hidden = page === "test"));
  $("#download").disabled = false;
  $("#tooltip").hidden = true;
  $("#view").innerHTML = { overview, stations, test }[page]();
  if (page === "stations") {
    table();
    $("input").oninput = (e) => {
      search = e.target.value;
      table();
    };
    $("#sort").onchange = (e) => {
      sort = e.target.value;
      table();
    };
  }
}
window.onhashchange = () => {
  search = "";
  render();
  window.scrollTo(0, 0);
};
$("#quarter").onchange = $("#city").onchange = render;
$("#view").onclick = (e) => {
  const el = e.target.closest("button");
  if (!el) return;
  const d = el.dataset;
  if (d.metric) {
    metric = d.metric;
    $("#trend").innerHTML = trend(monthly(2025), monthly(2024));
    $(`[data-metric="${metric}"]`).focus({ preventScroll: true });
  }
  if (d.period) {
    period = d.period;
    render();
    $(`[data-period="${period}"]`).focus({ preventScroll: true });
  }
  if (d.id) detail(d.id);
};
function showTip(e) {
  const el = e.target.closest("[data-tip]"),
    tip = $("#tooltip");
  if (!el) {
    tip.hidden = true;
    return;
  }
  const rect = el.getBoundingClientRect();
  tip.textContent = el.dataset.tip;
  tip.hidden = false;
  tip.style.left =
    Math.max(
      5,
      Math.min(
        innerWidth - tip.offsetWidth - 5,
        rect.left + rect.width / 2 - tip.offsetWidth / 2,
      ),
    ) + "px";
  tip.style.top =
    (rect.top > tip.offsetHeight + 10
      ? rect.top - tip.offsetHeight - 6
      : rect.bottom + 5) + "px";
}
$("#view").onpointerover = showTip;
$("#view").addEventListener("focusin",showTip);
$("#view").addEventListener("focusout",()=>$("#tooltip").hidden=true);
$("#view").onpointerleave =
  window.onscroll =
    () => ($("#tooltip").hidden = true);
document.onkeydown = (e) => {
  if (e.key === "Escape") $("#tooltip").hidden = true;
  const step = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: -24, ArrowDown: 24 }[
    e.key
  ];
  if (step && e.target.hasAttribute("data-cell")) {
    e.preventDefault();
    const next = $(`[data-cell="${Number(e.target.dataset.cell) + step}"]`);
    if (next) {
      e.target.tabIndex = -1;
      next.tabIndex = 0;
      next.focus();
    }
  }
};
$("#download").onclick = () => {
  const escape = (v) => '"' + String(v).replaceAll('"', '""') + '"';
  const fields = Object.keys(csvRows[0]);
  const csv = [fields, ...csvRows.map((r) => fields.map((k) => r[k]))]
    .map((row) => row.map(escape).join(","))
    .join("\r\n");
  const url = URL.createObjectURL(
    new Blob([csv], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "DockShift-" + page + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
render();
