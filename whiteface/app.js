/* Whiteface Fishing: reads data/app/*.json built by the GitHub Action every 6 hours. */
(() => {
  "use strict";

  const DATA = "data/app/";
  const KIND = {
    "drop-off": { cls: "k-drop", color: "#c0392b", label: "Drop-off" },
    "hump": { cls: "k-hump", color: "#d9822b", label: "Hump" },
    "deep channel / hole": { cls: "k-chan", color: "#5b3a8c", label: "Deep channel" },
    "flat": { cls: "k-flat", color: "#2e8b57", label: "Flat" },
  };
  const WORD = ["Ice", "Slow", "Fair", "OK", "Good", "Great"];
  const state = { cond: null, lake: null, structure: null, ramps: null, contours: null, day: 0, tab: "today",
                  grid: null, dock: null, dockDist: null };

  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const dateOf = (iso) => { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d); };
  const fmtDay = (iso, opts = { weekday: "short" }) => dateOf(iso).toLocaleDateString("en-US", opts);
  const compass = (deg) => deg === "" || deg == null || isNaN(deg) ? "" :
    ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(((+deg % 360) / 45)) % 8];
  const sky = (c) => c == null || c === "" ? "" : c >= 80 ? "Overcast" : c >= 50 ? "Mostly cloudy" : c >= 25 ? "Partly cloudy" : "Sunny";
  const n0 = (v) => v === "" || v == null ? "–" : Math.round(+v);
  const timeOf = (iso) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

  const ICON_WARN = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4M12 17.5v.5"/></svg>';

  async function getJSON(name) {
    const r = await fetch(DATA + name, { cache: "no-cache" });
    if (!r.ok) throw new Error(name + " " + r.status);
    return r.json();
  }

  // ---------------------------------------------------------------- private dock (never leaves the phone)
  function readDockPeek() {
    if (/dock=/.test(location.hash)) return true;
    try { return !!localStorage.getItem("wf_dock"); } catch (e) { return false; }
  }
  function readDock() {
    const m = location.hash.match(/dock=(-?[\d.]+),(-?[\d.]+)/);
    if (m) {
      const d = { lat: +m[1], lon: +m[2] };
      try { localStorage.setItem("wf_dock", JSON.stringify(d)); } catch (e) { /* private mode */ }
      history.replaceState(null, "", location.pathname);  // drop it from the address bar
      return d;
    }
    try { return JSON.parse(localStorage.getItem("wf_dock") || "null"); } catch (e) { return null; }
  }
  function decodeGrid(g) {  // depth in whole feet per 20 m cell, 255 = land
    const raw = atob(g.depth), n = g.w * g.h, depth = new Uint8Array(n), water = new Uint8Array(n);
    for (let i = 0; i < n; i++) { depth[i] = raw.charCodeAt(i); water[i] = depth[i] !== 255 && depth[i] >= 2 ? 1 : 0; }
    return { ...g, depth, water };
  }
  function depthAt(lat, lon) {
    const g = state.grid; if (!g) return null;
    const [iy, ix] = cellOf(g, lon, lat);
    if (iy < 0 || iy >= g.h || ix < 0 || ix >= g.w) return null;
    const v = g.depth[iy * g.w + ix];
    return v === 255 ? null : v;
  }
  function cellOf(g, lon, lat) {
    return [Math.round(((lat - g.lat0) * g.ky - g.y0) / g.cell), Math.round(((lon - g.lon0) * g.kx - g.x0) / g.cell)];
  }
  function nearestWater(g, iy, ix) {
    for (let r = 0; r < 60; r++)
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dy), Math.abs(dx)) !== r) continue;
        const y = iy + dy, x = ix + dx;
        if (y >= 0 && y < g.h && x >= 0 && x < g.w && g.water[y * g.w + x]) return [y, x];
      }
    return null;
  }
  function boatDistances(g, lon, lat) {  // Dijkstra through water cells, 8-way; result in miles
    const start = nearestWater(g, ...cellOf(g, lon, lat));
    if (!start) return null;
    const N = g.w * g.h, dist = new Float64Array(N).fill(Infinity), heap = [];
    const push = (d, i) => { heap.push([d, i]); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
    const s0 = start[0] * g.w + start[1]; dist[s0] = 0; push(0, s0);
    const steps = [[-1, -1, Math.SQRT2], [-1, 0, 1], [-1, 1, Math.SQRT2], [0, -1, 1], [0, 1, 1], [1, -1, Math.SQRT2], [1, 0, 1], [1, 1, Math.SQRT2]];
    while (heap.length) {
      const [d, i] = pop();
      if (d > dist[i]) continue;
      const y = (i / g.w) | 0, x = i % g.w;
      for (const [dy, dx, c] of steps) {
        const ny = y + dy, nx = x + dx;
        if (ny < 0 || ny >= g.h || nx < 0 || nx >= g.w) continue;
        const j = ny * g.w + nx;
        if (!g.water[j]) continue;
        const nd = d + c;
        if (nd < dist[j]) { dist[j] = nd; push(nd, j); }
      }
    }
    const k = g.cell / 1609.34;
    for (let i = 0; i < N; i++) dist[i] *= k;
    return dist;
  }
  function milesFromDock(lon, lat) {
    const g = state.grid, c = nearestWater(g, ...cellOf(g, lon, lat));
    const v = c ? state.dockDist[c[0] * g.w + c[1]] : Infinity;
    return isFinite(v) ? Math.round(v * 100) / 100 : null;
  }
  function pickSpots(spec, used) {  // same scoring as scripts/wf_recommend.pick_spots, distance from the dock
    const kinds = spec.structure || ["drop-off", "hump", "flat"], [lo, hi] = spec.depth_ft, out = [];
    const cands = state.structure.features.map((f) => {
      const p = f.properties;
      if (!kinds.includes(p.kind) || p.depth_ft < lo - 1 || p.depth_ft > hi + 1) return null;
      const mi = milesFromDock(...f.geometry.coordinates);
      if (mi == null) return null;
      return [kinds.indexOf(p.kind) * 0.8 + mi + (used.has(p.id) ? 1.5 : 0), f, mi];
    }).filter(Boolean).sort((a, b) => a[0] - b[0]);
    for (const [, f, mi] of cands) {
      const [lon, lat] = f.geometry.coordinates;
      if (out.every((q) => Math.hypot((lon - q.lon) * 47, (lat - q.lat) * 69) >= 0.35))
        out.push({ id: f.properties.id, kind: f.properties.kind, depth_ft: f.properties.depth_ft, lat, lon, boat_miles: mi, ramp: "your dock" });
      if (out.length >= 5) break;
    }
    out.forEach((q) => used.add(q.id));
    return out.sort((a, b) => a.boat_miles - b.boat_miles);
  }
  const spotCache = {};
  function spotsFor(rec, name) {
    if (!state.dockDist || !state.structure) return rec.species[name].spots || [];
    if (!spotCache[rec.date]) {
      const used = new Set(), m = {};
      Object.entries(rec.species).filter(([, v]) => v.rating > 0).sort((a, b) => b[1].rating - a[1].rating)
        .forEach(([k, v]) => { m[k] = pickSpots(v, used); });
      spotCache[rec.date] = m;
    }
    return spotCache[rec.date][name] || [];
  }
  async function setupDock() {
    state.dock = readDock();
    if (!state.dock) return;
    state.grid = state.grid || decodeGrid(await getJSON("depth_grid.json"));
    state.dockDist = boatDistances(state.grid, state.dock.lon, state.dock.lat);
    Object.keys(spotCache).forEach((k) => delete spotCache[k]);
  }

  // ---------------------------------------------------------------- render: header + day chips
  function renderHeader() {
    const c = state.cond;
    const gen = new Date(c.generated);
    const ageH = (Date.now() - gen) / 36e5;
    $("#updated").innerHTML = `Updated ${gen.toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit" })}` +
      (ageH > 8 ? `<br><b style="color:var(--warn)">Stale: ${ageH > 48 ? Math.round(ageH / 24) + " days" : Math.round(ageH) + " h"} old</b>` : "");
    $("#days").innerHTML = c.recommendations.map((r, i) =>
      `<button class="day-chip" data-i="${i}" aria-pressed="${i === state.day}">
         <span class="d">${i === 0 ? "Today" : fmtDay(r.date)}</span>
         <span class="r">${r.rating ? r.rating : "❄"}</span></button>`).join("");
  }

  // ---------------------------------------------------------------- render: today
  function creelLine(name) {
    const c = state.lake && state.lake.creel;
    if (!c) return "";
    const r = c.catch_per_hour_targeted[name];
    if (r == null) return "";
    const txt = typeof r === "number" ? `${r} fish/hour` : Object.entries(r).map(([k, v]) => `${k} ${v}/hour`).join(", ");
    return `<dt>Expect</dt><dd>${txt} <span class="tiny">(Whiteface average for anglers targeting them, DNR creel 2017–18)</span></dd>`;
  }

  function speciesCard(name, sp, rec) {
    const closed = sp.closed ? `<div class="closed">${esc(sp.closed)}</div>` : "";
    const list = spotsFor(rec, name);
    const spots = list.map((s, k) => (k === 3 ? `<button class="more-spots" data-more>More spots ›</button><div hidden>` : "") +
      `<button class="spot" data-lat="${s.lat}" data-lon="${s.lon}" data-id="${esc(s.id)}">
         <span class="badge ${KIND[s.kind].cls}">${k + 1}</span>
         <span class="meta"><span class="t">${KIND[s.kind].label}, ${Math.round(s.depth_ft)} ft</span><br>
           <span class="small muted">${s.boat_miles} mi by boat from ${s.ramp === "your dock" ? "your dock" : "the " + esc(s.ramp.split(" (")[0].toLowerCase())}</span></span>
         <span class="go">Map ›</span></button>`).join("") + (list.length > 3 ? "</div>" : "");
    return `<div class="card species">
      <div class="head"><div class="score r${sp.rating}">${sp.rating || "–"}</div>
        <div><h3>${esc(cap(name))}</h3>
        <div class="small muted">${sp.rating ? WORD[sp.rating] : "Closed"}</div></div></div>
      <div class="body">
        <dl class="kv">
          <dt>Where</dt><dd>${esc(sp.where)}</dd>
          <dt>Depth</dt><dd><b>${sp.depth_ft[0]}–${sp.depth_ft[1]} ft</b></dd>
          <dt>Use</dt><dd>${esc(sp.what)}</dd>
          ${creelLine(name)}
          ${sp.limit ? `<dt>Limit</dt><dd class="small">${esc(sp.limit)}</dd>` : ""}
        </dl>
        ${closed}
        <div class="why"><b>Why</b><ul>${sp.reasons.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
      </div>
      ${spots ? `<div class="spots">${spots}</div>` : ""}
    </div>`;
  }

  function iceCard(rec) {
    const L = state.lake;
    const y = new Date().getFullYear() + (new Date().getMonth() >= 6 ? 1 : 0);
    const opener = minnesotaOpener(y);
    const s = L ? L.season : null;
    return `<div class="card hero ice-card">
      <div class="top-row"><div class="score r0">❄<small>ICE</small></div>
        <div><div class="headline">Ice season</div>
        <div class="sub">Modeled freeze-up dates run ±${L && L.models.freeze_mae_days ? Math.round(L.models.freeze_mae_days) : 5} days, so check the lake before going out.</div></div></div>
      ${s ? `<div class="timeline">
        <div><span>Typical ice-out</span><span>${s.ice_out.median}<br><span class="tiny">${s.ice_out.earliest} – ${s.ice_out.latest}</span></span></div>
        <div><span>Walleye &amp; pike opener ${y}</span><span>${opener.toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span></div>
        <div><span>Best walleye stretch (60–68°F water)</span><span>late May – mid Jun</span></div>
      </div>` : ""}
    </div>`;
  }

  function minnesotaOpener(year) {
    const o = state.regs && state.regs.openers[String(year)];
    if (o) { const [Y, M, D] = o.split("-").map(Number); return new Date(Y, M - 1, D); }
    const mem = new Date(year, 4, 31); mem.setDate(31 - ((mem.getDay() + 6) % 7));  // last Monday of May
    return new Date(year, 4, mem.getDate() - 16);
  }


  function topSpecies(rec) {
    return Object.entries(rec.species || {}).filter(([, v]) => v.rating > 0).sort((a, b) => b[1].rating - a[1].rating)[0];
  }
  const cap = (t) => t ? t[0].toUpperCase() + t.slice(1) : "";
  function headline(rec) {
    const top = topSpecies(rec);
    if (!top) return esc(rec.summary);
    const [name, sp] = top;
    return `${esc(cap(name))}: ${esc(sp.where.split(";")[0].toLowerCase())}, <span style="white-space:nowrap">${sp.depth_ft[0]}–${sp.depth_ft[1]} ft</span>`;
  }
  const errText = () => {
    const m = state.lake ? state.lake.models : {};
    const c = m.water_temp_rmse_c || 3;
    return `±${(c * 1.8).toFixed(1)}°F`;
  };

  function renderToday() {
    const c = state.cond;
    const rec = c.recommendations[state.day];
    const day = c.forecast_days[state.day] || c.today;
    const lvl = c.level;
    const sun = c.sun && c.sun.sunrise[state.day] ? { rise: c.sun.sunrise[state.day], set: c.sun.sunset[state.day] } : null;
    let html = "";

    if (!rec.rating) {
      html += iceCard(rec);
    } else {
      html += `<div class="card hero">
        <div class="top-row"><div class="score r${rec.rating}">${rec.rating}<small>${WORD[rec.rating].toUpperCase()}</small></div>
          <div><div class="headline">${headline(rec)}</div>
          <div class="sub">${esc(rec.stage[0].toUpperCase() + rec.stage.slice(1))} · water about ${Math.round(rec.water_temp_f)}°F</div></div></div>
        ${rec.best_hours.length ? `<div class="hours">${rec.best_hours.map((h) => `<span class="pill">⏱ ${esc(h)}</span>`).join("")}</div>` : ""}
        ${rec.flags.length ? `<div class="flags">${rec.flags.map((f) => `<div class="flag">${ICON_WARN}<span>${esc(f)}</span></div>`).join("")}</div>` : ""}
      </div>`;
    }

    html += `<div class="section-title">Conditions ${state.day ? "· " + fmtDay(rec.date, { weekday: "long", month: "short", day: "numeric" }) : ""}</div>
      <div class="stats">
        <div class="stat tap" data-detail="water"><div class="k">Water (est.) ›</div><div class="v">${n0(day.water_temp_f)}°</div><div class="n">${day.ice == 1 || day.ice === "1" ? "under ice" : "surface, " + errText()}</div></div>
        <div class="stat tap" data-detail="air"><div class="k">Air high / low ›</div><div class="v">${n0(day.air_max_f)}° <span style="font-size:15px;color:var(--ink-2)">/ ${n0(day.air_min_f)}°</span></div><div class="n">°F</div></div>
        <div class="stat tap" data-detail="wind"><div class="k">Wind (mph) ›</div><div class="v">${n0(day.wind_max_mph)} <span style="font-size:15px;color:var(--ink-2)">/ ${n0(day.gust_max_mph)}</span></div><div class="n">max / gusts, from ${compass(day.wind_dir_deg) || "–"}</div></div>
        <div class="stat tap" data-detail="sky"><div class="k">Sky ›</div><div class="v" style="font-size:16px;padding-top:4px">${sky(day.cloud_pct)}</div><div class="n">${n0(day.cloud_pct)}% cloud</div></div>
        <div class="stat tap" data-detail="sky"><div class="k">Precip ›</div><div class="v">${day.precip_in === "" || day.precip_in == null ? "–" : (+day.precip_in).toFixed(2)}</div><div class="n">inches</div></div>
        <div class="stat"><div class="k">Sun</div><div class="v" style="font-size:15px;padding-top:4px">${sun ? timeOf(sun.rise) : "–"}</div><div class="n">${sun ? "sets " + timeOf(sun.set) : ""}</div></div>
      </div>`;

    if (lvl) {
      const diff = (lvl.elev_ft - lvl.summer_target_ft);
      html += `<div class="section-title">Reservoir level</div>
        <div class="card tap" data-detail="level"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px">
          <div><div style="font-size:26px;font-weight:800">${lvl.elev_ft.toFixed(2)} ft <span class="tiny">›</span></div>
          <div class="small muted">${diff >= 0 ? "+" : ""}${diff.toFixed(2)} ft vs 1452.92 summer target · dam outflow ${esc(lvl.outflow_cfs)} cfs</div></div>
          <div class="tiny">Minnesota Power<br>${new Date(lvl.time).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric" })}</div></div>
          ${lvl.change_7d_ft != null ? `<div class="small" style="margin-top:6px">7-day change: ${lvl.change_7d_ft >= 0 ? "+" : ""}${lvl.change_7d_ft} ft</div>` : ""}
        </div>`;
    }

    const sp = Object.entries(rec.species || {}).sort((a, b) => b[1].rating - a[1].rating);
    if (sp.length && rec.rating) {
      html += `<div class="section-title">By species</div>` + sp.map(([k, v]) => speciesCard(k, v, rec)).join("");
    }
    html += `<p class="tiny" style="margin-top:18px">Scores are rule-based (fisheries research + this lake's data), not yet tested against catches.</p>`;
    $("#today-view").innerHTML = html;
  }

  // ---------------------------------------------------------------- render: forecast
  function renderForecast() {
    const c = state.cond;
    const rows = c.recommendations.map((r, i) => {
      const d = c.forecast_days[i] || {};
      const top = Object.entries(r.species || {}).sort((a, b) => b[1].rating - a[1].rating)[0];
      const what = !r.rating ? "Ice" : top ? `<b>${esc(top[0][0].toUpperCase() + top[0].slice(1))}</b><br><span class="muted">${top[1].depth_ft[0]}–${top[1].depth_ft[1]} ft</span>` : esc(r.summary);
      const flag = r.flags.length ? ` <span title="${esc(r.flags.join(" "))}" style="color:var(--warn)">⚠</span>` : "";
      return `<button class="fc-row" data-i="${i}">
        <span class="day"><b>${i === 0 ? "Today" : fmtDay(r.date)}</b><span>${fmtDay(r.date, { month: "short", day: "numeric" })}</span></span>
        <span class="score r${r.rating}">${r.rating || "❄"}</span>
        <span class="what">${what}${flag}</span>
        <span class="wx"><b>${n0(d.air_mean_f)}°</b> · ${n0(d.wind_max_mph)} mph<br>${sky(d.cloud_pct)}</span>
      </button>`;
    }).join("");
    $("#forecast-view").innerHTML = `<div class="section-title" style="margin-top:4px">Next ${c.recommendations.length} days</div>
      <div class="card" style="padding:0">${rows}</div>
      <p class="tiny">5 great · 4 good · 3 OK · 2 fair · 1 slow. Accuracy drops after ~7 days (weather forecast).</p>`;
  }

  // ---------------------------------------------------------------- render: lake
  function spark(points, color) {
    const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y1 = Math.max(...ys) * 1.1 || 1;
    const W = 120, H = 40, X = (x) => 4 + (x - x0) / (x1 - x0 || 1) * (W - 8), Y = (y) => H - 4 - y / y1 * (H - 8);
    const path = points.map((p, i) => `${i ? "L" : "M"}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join("");
    return `<svg viewBox="0 0 ${W} ${H}" class="spark" style="height:40px" aria-hidden="true">
      <path d="${path}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>
      ${points.map((p) => `<circle cx="${X(p[0]).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="2.2" fill="${color}"/>`).join("")}</svg>`;
  }

  function renderLake() {
    const L = state.lake;
    if (!L) { $("#lake-view").innerHTML = '<div class="loading">Lake data unavailable.</div>'; return; }
    const f = L.facts, s = L.season;
    const hab = Object.entries(L.habitat);
    const maxHab = Math.max(...hab.map((h) => h[1]));
    const trends = Object.entries(L.surveys).map(([name, v]) => {
      const p = v.points, first = p[0], last = p[p.length - 1];
      return `<div class="trend-row tap" data-detail="fish" data-species="${esc(name)}"><div><div class="name">${esc(name)} ›</div>
        <div class="chg">${first[1]} → <b>${last[1]}</b> per ${v.gear} (${first[0]}–${last[0]})</div></div>
        ${spark(p, "var(--lake-2)")}</div>`;
    }).join("");
    const months = Object.entries(L.by_month).filter(([m]) => !["Apr", "Nov"].includes(m)).map(([m, v]) =>
      `<tr><td>${m}</td><td>${Math.round(v.avg_water_f)}°F</td><td>${esc(v.main_stages[0].replace(/ \d+%$/, ""))}${v.pct_oxygen_high >= 40 ? " · oxygen squeeze" : ""}</td></tr>`).join("");
    $("#lake-view").innerHTML = `
      <div class="section-title" style="margin-top:4px">Whiteface Reservoir</div>
      <div class="facts">
        <div class="stat"><div class="k">Size</div><div class="v">${f.acres.toLocaleString()}</div><div class="n">acres</div></div>
        <div class="stat"><div class="k">Max depth</div><div class="v">${f.max_depth_ft} ft</div><div class="n">98% shallow enough for weeds</div></div>
        <div class="stat"><div class="k">Clarity</div><div class="v">${f.secchi_median_ft} ft</div><div class="n">${esc(f.color.split(" (")[0])}</div></div>
        <div class="stat"><div class="k">Built</div><div class="v">${f.built}</div><div class="n">flooded forest, ${Math.round(f.shoreline_miles)} mi shore</div></div>
      </div>

      <div class="section-title">The year on Whiteface</div>
      <div class="card"><table class="cal">
        <tr><td>Ice-out</td><td>${s.ice_out.median}</td><td>${s.ice_out.earliest} – ${s.ice_out.latest}</td></tr>
        <tr><td>Walleye spawn</td><td>${s.walleye_spawn_start.median}</td><td>before the opener</td></tr>
        <tr><td>Summer water (68°F+)</td><td>${s.summer_start.median}</td><td>${s.summer_start.earliest} – ${s.summer_start.latest}</td></tr>
        <tr><td>Fall cooling (&lt;60°F)</td><td>${s.fall_start.median}</td><td>${s.fall_start.earliest} – ${s.fall_start.latest}</td></tr>
        <tr><td>Freeze-up (rough)</td><td>${s.ice_in.median}</td><td>${s.ice_in.earliest} – ${s.ice_in.latest}</td></tr>
      </table>
      <table class="cal" style="margin-top:12px">${months}</table>
      <p class="note">Modeled from 46 years of weather (1981–2026). In July and August the deep water usually runs low on oxygen, so fish stay in the top ~15 ft (about ${L.habitat_note.pct_lake_usable_during_high_oxygen_squeeze}% of the lake).</p></div>

      <div class="section-title">Fish: DNR surveys since 1968</div>
      <div class="card">${trends}
        <p class="note">Catch per net in DNR surveys. Walleye reproduce naturally (no stocking since 1970); most are 10–15 in.
        Bluegill and crappie run large. Limits: ${esc(f.regs)}</p>
        <p class="tiny">${esc(f.species)}</p></div>

      <div class="section-title">How much water at each depth</div>
      <div class="card"><div class="bars">${hab.map(([k, v]) =>
        `<div class="bar"><span>${k}</span><span class="track"><span class="fill" style="width:${(v / maxHab * 100).toFixed(0)}%"></span></span><span class="num">${v.toLocaleString()} ac</span></div>`).join("")}</div></div>

      <div class="section-title">How accurate is this</div>
      <div class="card note">
        <table class="cal">
          <tr><td>Water temperature</td><td>±${(L.models.water_temp_rmse_c * 1.8).toFixed(1)}°F</td><td>vs ${L.models.water_temp_n_obs} measured days, held-out years</td></tr>
          <tr><td>Ice-out date</td><td>±${L.models.ice_out_mae_days} d</td><td>held-out years</td></tr>
          <tr><td>Freeze-up date</td><td>±${L.models.freeze_mae_days || "–"} d</td><td>${L.models.freeze_n || "–"} years of DNR records</td></tr>
          <tr><td>Depth map</td><td>≤1.8 pts</td><td>vs USGS, % of lake at each depth</td></tr>
        </table>
        <p>Typical error on data the models weren't fitted to. Water temperature also agrees with ${L.models.landsat_n || "–"} Landsat satellite passes within ±${L.models.landsat_rmse_c ? (L.models.landsat_rmse_c * 1.8).toFixed(1) : "–"}°F (a consistency check: the satellite has its own error).</p>
        <p><b>Scores</b> follow published fisheries research: water temperature, light and oxygen weigh most; recent fishing pressure a little. Not scored: wind and barometric pressure (no peer-reviewed effect found), moon (small effect in one study; will test against Dad's trips). <b>Not yet tested against catches.</b></p>
        <p class="tiny">Updates every 2 h. Weather: Open-Meteo (CC BY 4.0). Level: Minnesota Power via NWS. Fish, depths, lake: MN DNR. Water quality: MPCA/USGS. Satellite: USGS Landsat. 1997 depth map: not for navigation.</p>
        <p class="tiny"><a href="RESEARCH.md">Sources and evidence</a> · <a href="data/quality/report.md">Data quality report</a> · <a href="reports/Round%203%20analysis.md">Analysis</a></p>
      </div>`;
  }

  // ---------------------------------------------------------------- charts + detail sheet
  // series: [{pts: [[x, y]], color, dash, dots, label}]; x = Date or number
  function lineChart(series, { yUnit = "", height = 190, yMin, yMax, refs = [], xTime = true, bars = false, cat = false } = {}) {
    if (cat) {  // categorical x (e.g. survey years): even spacing, one label per bar
      const cats = series[0].pts.map((p) => p[0]);
      series = series.map((s) => ({ ...s, pts: s.pts.map((p) => [cats.indexOf(p[0]), p[1]]) }));
      const sv = lineChart(series, { yUnit, height, yMin, yMax, refs, xTime: false, bars, catLabels: cats });
      return sv;
    }
    const W = 340, H = height, L = 46, R = 10, T = 10, B = 26;
    const all = series.flatMap((s) => s.pts).filter((p) => p[1] != null && !isNaN(p[1]));
    if (!all.length) return '<p class="muted small">No data.</p>';
    const xv = all.map((p) => +p[0]), yv = all.map((p) => p[1]).concat(refs.map((r) => r.y));
    let x0 = Math.min(...xv), x1 = Math.max(...xv);
    if (x0 === x1) { x0 -= 1; x1 += 1; }
    let y0 = yMin ?? Math.min(...yv), y1 = yMax ?? Math.max(...yv);
    const pad = (y1 - y0) * 0.08 || 1; if (yMin == null) y0 -= pad; if (yMax == null) y1 += pad;
    const X = (x) => L + (+x - x0) / (x1 - x0) * (W - L - R), Y = (y) => T + (1 - (y - y0) / (y1 - y0)) * (H - T - B);
    const step = niceStep((y1 - y0) / 4);
    let g = "";
    for (let v = Math.ceil(y0 / step) * step; v <= y1; v += step)
      g += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="grid"/><text x="${L - 5}" y="${Y(v) + 4}" text-anchor="end" class="ax">${v.toFixed(Math.max(0, -Math.floor(Math.log10(step) + 1e-9)))}${yUnit}</text>`;
    // x ticks
    const catLabels = arguments[1] && arguments[1].catLabels;
    if (catLabels) { x0 = -0.6; x1 = catLabels.length - 0.4; }
    const ticks = catLabels ? catLabels.map((c, i) => [i, String(c)]) : xTime ? timeTicks(x0, x1) : Array.from(new Set(xv)).sort((a, b) => a - b).filter((_, i, a) => a.length < 9 || i % Math.ceil(a.length / 8) === 0).map((v) => [v, String(v)]);
    ticks.forEach(([v, lab]) => { const x = X(v), a = x > W - R - 14 ? "end" : x < L + 10 ? "start" : "middle"; g += `<text x="${x}" y="${H - 8}" text-anchor="${a}" class="ax">${lab}</text>`; });
    refs.forEach((r) => { g += `<line x1="${L}" x2="${W - R}" y1="${Y(r.y)}" y2="${Y(r.y)}" stroke="${r.color || "var(--ink-3)"}" stroke-dasharray="4 3"/><text x="${W - R}" y="${Y(r.y) - 4}" text-anchor="end" class="ax">${esc(r.label)}</text>`; });
    if (xTime) { const now = Date.now(); if (now > x0 && now < x1) g += `<line x1="${X(now)}" x2="${X(now)}" y1="${T}" y2="${H - B}" class="now"/>`; }
    series.forEach((s) => {
      const pts = s.pts.filter((p) => p[1] != null && !isNaN(p[1]));
      if (s.barsFrom != null || bars) {
        const bw = Math.max(3, (W - L - R) / Math.max(pts.length, 1) * 0.6);
        pts.forEach((p) => { g += `<rect x="${X(p[0]) - bw / 2}" y="${Y(p[1])}" width="${bw}" height="${Y(y0 < 0 ? 0 : y0) - Y(p[1])}" fill="${s.color}" rx="2"/>`; });
      } else if (!s.dotsOnly) {
        g += `<path d="${pts.map((p, i) => (i ? "L" : "M") + X(p[0]).toFixed(1) + "," + Y(p[1]).toFixed(1)).join("")}" fill="none" stroke="${s.color}" stroke-width="2.2" ${s.dash ? 'stroke-dasharray="5 4"' : ""} stroke-linejoin="round"/>`;
      }
      if (s.dots || s.dotsOnly) pts.forEach((p) => { g += `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="3.2" fill="${s.color}" stroke="var(--panel)" stroke-width="1"/>`; });
    });
    const legend = series.filter((s) => s.label).map((s) => `<span><i style="background:${s.color}${s.dash ? ";opacity:.6" : ""}"></i>${esc(s.label)}</span>`).join("");
    return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img">${g}</svg>${legend ? `<div class="legend" style="padding:4px 0 0">${legend}</div>` : ""}`;
  }
  function niceStep(r) { const p = Math.pow(10, Math.floor(Math.log10(r || 1))), m = r / p; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p; }
  function fmtNum(v) { return Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(0) : +v.toFixed(2) + ""; }
  function timeTicks(x0, x1) {
    const span = (x1 - x0) / 864e5, out = [];
    const stepH = span <= 1.2 ? 6 : span <= 3 ? 24 : null;
    if (stepH) {
      const d = new Date(x0); d.setMinutes(0, 0, 0); d.setHours(Math.ceil(d.getHours() / stepH) * stepH);
      for (; +d <= x1; d.setHours(d.getHours() + stepH)) out.push([+d, stepH < 24 ? d.toLocaleTimeString("en-US", { hour: "numeric" }) : d.toLocaleDateString("en-US", { weekday: "short" })]);
    } else {
      const stepD = span <= 10 ? 2 : span <= 30 ? 7 : span <= 120 ? 14 : 60;
      const d = new Date(x0); d.setHours(0, 0, 0, 0);
      for (; +d <= x1; d.setDate(d.getDate() + stepD)) out.push([+d, d.toLocaleDateString("en-US", { month: "short", day: "numeric" })]);
    }
    return out;
  }
  const D_ = (iso) => (iso.length <= 10 ? dateOf(iso) : new Date(iso));

  function openSheet(title, body) {
    let el = $("#sheet");
    if (!el) {
      el = document.createElement("div"); el.id = "sheet";
      el.innerHTML = '<div class="sheet-bg" data-close></div><div class="sheet" role="dialog" aria-modal="true"><div class="sheet-head"><h2></h2><button class="sheet-x" data-close aria-label="Close">✕</button></div><div class="sheet-body"></div></div>';
      document.body.appendChild(el);
      el.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) closeSheet(); });
      document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeSheet(); });
    }
    $("h2", el).textContent = title; $(".sheet-body", el).innerHTML = body;
    el.classList.add("open"); document.body.style.overflow = "hidden";
  }
  function closeSheet() { const el = $("#sheet"); if (el) el.classList.remove("open"); document.body.style.overflow = ""; }

  function hoursForDay(iso) {
    const h = state.cond.series && state.cond.series.hourly_forecast;
    if (!h) return null;
    const idx = h.time.map((t, i) => [t, i]).filter(([t]) => t.startsWith(iso)).map(([, i]) => i);
    return idx.length ? idx.map((i) => ({ t: new Date(h.time[i]), temp: h.temperature_2m[i], wind: h.wind_speed_10m[i], gust: h.wind_gusts_10m[i], dir: h.wind_direction_10m[i], cloud: h.cloud_cover[i], pop: h.precipitation_probability[i] })) : null;
  }

  function showDetail(kind, opts = {}) {
    const c = state.cond, rec = c.recommendations[state.day], ser = c.series || {}, L0 = state.lake;
    const dayName = fmtDay(rec.date, { weekday: "long", month: "short", day: "numeric" });
    if (kind === "water") {
      const r = ser.recent_days || [];
      const obs = r.filter((d) => d.source === "observed").map((d) => [D_(d.date), +d.water_temp_f]);
      const fc = r.filter((d) => d.source === "forecast").map((d) => [D_(d.date), +d.water_temp_f]);
      if (obs.length && fc.length) fc.unshift(obs[obs.length - 1]);
      const sat = (ser.landsat_f || []).filter((p) => D_(p[0]) >= D_(r.length ? r[0].date : "2000-01-01")).map((p) => [D_(p[0]), p[1]]);
      const m = L0 ? L0.models : {};
      openSheet("Water temperature (surface)", lineChart([
        { pts: obs, color: "var(--lake-2)", label: "Model (from observed weather)" },
        { pts: fc, color: "var(--lake-2)", dash: true, label: "Model (from forecast)" },
        { pts: sat, color: "#d9822b", dotsOnly: true, label: "Landsat satellite" }], { yUnit: "°", refs: [{ y: 68, label: "68°F: oxygen squeeze / release care" }] }) +
        `<div class="note"><p>Estimated daily mean surface temperature. No live water sensor exists on Whiteface, so it's modeled from air temperature (air2water) and checked against ${m.water_temp_n_obs || 90} measured days: typical error ±${((m.water_temp_rmse_c || 3) * 1.8).toFixed(1)}°F.</p>
        <p>Under ice the model holds the surface near 33°F. Ice-out is predicted within ±${m.ice_out_mae_days || 3} days.</p></div>`);
    } else if (kind === "air" || kind === "wind" || kind === "sky") {
      const hrs = hoursForDay(rec.date);
      if (!hrs) {
        const r = (ser.recent_days || []).map((d) => [D_(d.date), d]);
        const pick = kind === "air" ? [{ pts: r.map(([t, d]) => [t, +d.air_max_f]), color: "#c0392b", label: "High" }, { pts: r.map(([t, d]) => [t, +d.air_min_f]), color: "var(--lake-2)", label: "Low" }]
          : kind === "wind" ? [{ pts: r.map(([t, d]) => [t, +d.wind_max_mph]), color: "var(--lake-2)", label: "Max wind" }, { pts: r.map(([t, d]) => [t, +d.gust_max_mph]), color: "#d9822b", dash: true, label: "Gusts" }]
          : [{ pts: r.map(([t, d]) => [t, +d.precip_in]), color: "var(--lake-2)", label: "Precip (in)", barsFrom: 0 }];
        return openSheet({ air: "Air temperature", wind: "Wind", sky: "Precipitation" }[kind] + " · last 60 days + forecast", lineChart(pick, { yUnit: kind === "air" ? "°" : "" }));
      }
      if (kind === "air") openSheet(`Air temperature · ${dayName}`, lineChart([{ pts: hrs.map((h) => [h.t, h.temp]), color: "#c0392b", label: "°F, hourly forecast" }], { yUnit: "°" }));
      if (kind === "wind") openSheet(`Wind · ${dayName}`, lineChart([{ pts: hrs.map((h) => [h.t, h.wind]), color: "var(--lake-2)", label: "Wind (mph, 10 m)" }, { pts: hrs.map((h) => [h.t, h.gust]), color: "#d9822b", dash: true, label: "Gusts" }], { yMin: 0, refs: [{ y: 18, label: "18 mph: fish the lee side" }] }) +
        `<table class="cal small" style="margin-top:8px">${hrs.filter((h) => h.t.getHours() % 3 === 0 && h.t.getHours() >= 6 && h.t.getHours() <= 21).map((h) => `<tr><td>${h.t.toLocaleTimeString("en-US", { hour: "numeric" })}</td><td>${Math.round(h.wind)}–${Math.round(h.gust)} mph</td><td>from ${compass(h.dir)}</td></tr>`).join("")}</table>`);
      if (kind === "sky") openSheet(`Clouds & rain · ${dayName}`, lineChart([{ pts: hrs.map((h) => [h.t, h.cloud]), color: "var(--ink-3)", label: "Cloud cover %" }, { pts: hrs.map((h) => [h.t, h.pop]), color: "var(--lake-2)", label: "Chance of rain %" }], { yMin: 0, yMax: 100, yUnit: "%" }) +
        `<p class="note">Overcast and dawn/dusk light favor walleye feeding (Ryder 1977; Shaw et al. 2021).</p>`);
    } else if (kind === "level") {
      const lv = ser.level_hourly || [];
      openSheet("Reservoir level · last 14 days", lineChart([{ pts: lv.map((p) => [new Date(p[0]), p[1]]), color: "var(--lake-2)", label: "Pool elevation (ft above sea level)" }], { refs: [{ y: 1452.92, label: "summer target 1452.92" }] }) +
        lineChart([{ pts: lv.map((p) => [new Date(p[0]), +p[2]]), color: "#2e8b57", label: "Dam outflow (cfs)" }], { height: 140, yMin: 0 }) +
        `<div class="note"><p>Hourly readings from Minnesota Power (via NWS Duluth), logged by this app since Nov 2026. Minnesota Power draws the reservoir down in winter (up to ~4 ft, from ~Nov 1) and refills it by spring.</p></div>`);
    } else if (kind === "fish") {
      const name = opts.species, s = L0.surveys[name];
      const creel = L0.creel || {};
      const key = { "Walleye": "walleye", "Northern pike": "northern pike", "Bluegill": "bluegill", "Black crappie": "black crappie", "Yellow perch": "yellow perch" }[name];
      const size = creel.avg_size_in && creel.avg_size_in[key];
      const rate = creel.catch_per_hour_targeted && (creel.catch_per_hour_targeted[key] ?? (creel.catch_per_hour_targeted["crappie & bluegill"] || {})[key]);
      const len = s.lengths;
      const nLen = len ? len.counts.reduce((a, b) => a + b[1], 0) : 0;
      openSheet(name, `<div class="section-title" style="margin-top:0">DNR survey catch per ${s.gear}</div>` +
        lineChart([{ pts: s.points, color: "var(--lake-2)", barsFrom: 0 }], { cat: true, yMin: 0 }) +
        (len ? `<div class="section-title">Lengths in the ${len.date.slice(0, 4)} survey (${nLen} fish)</div>` +
          lineChart([{ pts: len.counts, color: "#2e8b57", barsFrom: 0 }], { xTime: false, yMin: 0, height: 150 }) + '<p class="tiny">inches →</p>' : "") +
        `<table class="cal" style="margin-top:6px">
          ${rate != null ? `<tr><td>Catch rate (anglers targeting it)</td><td>${rate}/hour</td><td>DNR creel 2017–18</td></tr>` : ""}
          ${size ? `<tr><td>Average size</td><td>${size.kept}" kept</td><td>${size.released}" released</td></tr>` : ""}
        </table>
        <p class="tiny">Survey catch rates are an index of abundance (same nets, same season each survey), not a population count.</p>`);
    }
  }

  // ---------------------------------------------------------------- map
  let map, layers = {}, meMarker = null, watchId = null;
  function contourColor(d) {
    return d <= 0 ? "#3b6b85" : d <= 5 ? "#7fb8d6" : d <= 10 ? "#4d97c2" : d <= 15 ? "#2b78ab" : d <= 20 ? "#1b5d8e" : d <= 25 ? "#124770" : "#0b3253";
  }
  function initMap() {
    if (map || !window.L) return;
    map = L.map("map", { zoomControl: true, attributionControl: true, maxZoom: 17 }).setView([47.30, -92.17], 12);
    layers.photo = L.tileLayer("https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}",
      { maxZoom: 17, maxNativeZoom: 16, crossOrigin: true, attribution: "USGS The National Map" });
    layers.topo = L.tileLayer("https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}",
      { maxZoom: 17, maxNativeZoom: 16, crossOrigin: true, attribution: "USGS The National Map" });
    layers.photo.addTo(map);
    layers.depthImg = state.depthMeta ? L.imageOverlay("data/app/depth.png", state.depthMeta.bounds, { opacity: 0.92, interactive: false }) : null;
    layers.contourLines = L.geoJSON(null, {
      style: (f) => ({ color: f.properties.d <= 0 ? "#ffffff" : "rgba(255,255,255,.55)", weight: f.properties.d <= 0 ? 1.6 : f.properties.d % 10 === 0 ? 1.1 : 0.6, opacity: 1, interactive: false }),
    });
    layers.contours = L.layerGroup([layers.contourLines].concat(layers.depthImg ? [layers.depthImg] : [])).addTo(map);
    if (layers.depthImg) layers.depthImg.bringToFront();
    addDepthLegend();
    map.on("click", (e) => {
      const d = depthAt(e.latlng.lat, e.latlng.lng);
      if (d == null) return;
      const mi = state.dockDist ? milesFromDock(e.latlng.lng, e.latlng.lat) : null;
      L.popup({ offset: [0, -4] }).setLatLng(e.latlng).setContent(`<b>~${d} ft deep</b>${mi != null ? `<br>${mi} mi by boat from the cabin` : ""}<br><span class="tiny">1997 DNR depth survey; summer pool level</span>`).openOn(map);
    });
    layers.structure = L.layerGroup();
    layers.spots = L.layerGroup().addTo(map);
    layers.ramps = L.layerGroup().addTo(map);
    map.attributionControl.addAttribution("Depths: MN DNR (1997)");
    if (state.contours) layers.contourLines.addData(state.contours);
    drawStructure(); drawRamps(); drawSpots();
    if (state.depthMeta) map.fitBounds(state.depthMeta.bounds, { padding: [6, 6] });
  }
  function addDepthLegend() {
    if (!state.depthMeta) return;
    const ctl = L.control({ position: "bottomright" });
    ctl.onAdd = () => {
      const div = L.DomUtil.create("div", "depth-legend");
      const b = state.depthMeta.bands_ft, c = state.depthMeta.colors;
      div.innerHTML = "<b>Depth (ft)</b>" + b.map((v, i) => `<div><i style="background:${c[i]}"></i>${v}${i < b.length - 1 ? "–" + b[i + 1] : "+"}</div>`).join("") + '<div class="tiny">Tap water for depth</div>';
      return div;
    };
    ctl.addTo(map);
  }
  function popupFor(p) {
    const miles = Object.entries(p.boat_miles || {}).map(([k, v]) => `${esc(k.split(" (")[0])}: ${v} mi`).join("<br>");
    return `<b>${KIND[p.kind].label}</b> · ${Math.round(p.depth_ft)} ft<br>${p.slope_ft_per_100ft ? `Steepness ${p.slope_ft_per_100ft} ft per 100 ft<br>` : ""}${p.rise_ft ? `Rises ${p.rise_ft} ft<br>` : ""}${p.area_acres ? `${p.area_acres} acres<br>` : ""}<span class="tiny">By boat: <br>${miles}</span>`;
  }
  function drawStructure() {
    if (!map || !state.structure) return;
    layers.structure.clearLayers();
    state.structure.features.forEach((f) => {
      const [lon, lat] = f.geometry.coordinates;
      L.circleMarker([lat, lon], { radius: 5, color: "#fff", weight: 1, fillColor: KIND[f.properties.kind].color, fillOpacity: .95 })
        .bindPopup(popupFor(f.properties)).addTo(layers.structure);
    });
  }
  // Isometric cabin, drawn after the family's cabin: two charcoal volumes on concrete piers,
  // standing-seam metal roofs, an orange panel, and a covered stair bridge between them.
  function cabinSVG(w = 64) {
    const C = Math.cos(Math.PI / 6), S = 0.5, all = [];
    const P = (x, y, z) => { const p = [(x - y) * C, (x + y) * S - z]; all.push(p); return p; };
    const poly = (pts, fill, sw = 0.35, stroke = "#1b2026") =>
      `<polygon points="${pts.map((p) => P(...p).map((v) => v.toFixed(2)).join(",")).join(" ")}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
    // visible faces for a viewer looking from +x,+y: front (y+d), right (x+w), top
    const box = (x, y, z, wd, d, h, top, front, right) =>
      poly([[x, y + d, z], [x + wd, y + d, z], [x + wd, y + d, z + h], [x, y + d, z + h]], front) +
      poly([[x + wd, y, z], [x + wd, y + d, z], [x + wd, y + d, z + h], [x + wd, y, z + h]], right) +
      (top ? poly([[x, y, z + h], [x + wd, y, z + h], [x + wd, y + d, z + h], [x, y + d, z + h]], top) : "");
    const roof = (x, y, z, wd, d, rise, o = 0.9) => {   // gable, ridge along x
      const a = x - o, b = x + wd + o, c = y - o, e = y + d + o, m = (y + y + d) / 2, r = z + rise;
      return poly([[a, c, z], [b, c, z], [b, m, r], [a, m, r]], "#f1f4f6") +
             poly([[a, m, r], [b, m, r], [b, e, z], [a, e, z]], "#cdd5db") +
             poly([[b, c, z], [b, m, r], [b, e, z]], "#9aa6af");
    };
    const winF = (x, y, z, wd, h) => poly([[x, y, z], [x + wd, y, z], [x + wd, y, z + h], [x, y, z + h]], "#d7ecfa", 0.45, "#ffffff");
    const winR = (x, y, z, d, h) => poly([[x, y, z], [x, y + d, z], [x, y + d, z + h], [x, y, z + h]], "#a8cde8", 0.45, "#ffffff");
    const pier = (x, y) => box(x, y, 0, 1.3, 1.3, 4, "#dcdcd6", "#c2c2bb", "#a3a39c");
    const charcoal = ["#454e57", "#323941"];
    let out = "";
    // back volume (main house) and its piers
    out += [[0.5, 0.5], [9, 0.5], [0.5, 7.5], [9, 7.5]].map(([x, y]) => pier(x, y)).join("");
    out += box(0, 0, 4, 11, 9, 8.5, null, ...charcoal);
    out += poly([[3, 9, 5.5], [7, 9, 5.5], [7, 9, 12], [3, 9, 12]], "#e46a24", 0.35, "#b9531b");
    out += winF(3.8, 9, 8.6, 2.4, 2.6) + winF(0.9, 9, 6.2, 1.5, 2.2) + winF(8.5, 9, 6.2, 1.7, 2.2) + winR(11, 1.5, 8.8, 2.4, 2.2) + winR(11, 5.6, 6.2, 2, 2);
    out += roof(0, 0, 12.5, 11, 9, 2.2, 0.7);
    // front-right wing
    out += [[14.5, 8.5], [21.5, 8.5], [14.5, 14], [21.5, 14]].map(([x, y]) => pier(x, y)).join("");
    out += box(14, 8, 4, 9, 7.5, 7, null, ...charcoal);
    out += winF(15.6, 15.5, 6.8, 2, 2.2) + winF(19.4, 15.5, 6.8, 2, 2.2) + winR(23, 10, 6.8, 2.4, 2.2) + winR(23, 13.1, 6.8, 1.6, 2.2);
    out += roof(14, 8, 11, 9, 7.5, 1.9, 0.7);
    // covered stair rising from the ground (front) up to the deck between the volumes
    const s0 = 17, s1 = 9.5;   // y where the stair starts (ground) and ends (deck)
    for (let k = 0; k < 7; k++) {
      const y = s0 - (k + 1) * (s0 - s1) / 7, z = (k + 1) * 8 / 7;
      out += box(11.6, y, z - 0.5, 2.6, (s0 - s1) / 7, 0.5, "#e6e6df", "#c9c9c1", "#aeaea6");
    }
    out += poly([[11.2, s0 + 0.6, 4.2], [14.6, s0 + 0.6, 4.2], [14.6, s1, 12.4], [11.2, s1, 12.4]], "#c3ccd3", 0.35);
    out += poly([[14.6, s0 + 0.6, 4.2], [14.6, s1, 12.4], [14.6, s1, 10.9], [14.6, s0 + 0.6, 2.7]], "#8d9aa4", 0.3);
    const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
    const x0 = Math.min(...xs) - 1, x1 = Math.max(...xs) + 1, y0 = Math.min(...ys) - 1, y1 = Math.max(...ys) + 2.5;
    const g = P(12, 12, 0);
    const shadow = `<ellipse cx="${g[0].toFixed(1)}" cy="${(g[1] + 0.5).toFixed(1)}" rx="${((x1 - x0) * 0.42).toFixed(1)}" ry="3.2" fill="rgba(0,0,0,.25)"/>`;
    const h = Math.round(w * (y1 - y0) / (x1 - x0));
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0.toFixed(1)} ${y0.toFixed(1)} ${(x1 - x0).toFixed(1)} ${(y1 - y0).toFixed(1)}" width="${w}" height="${h}">${shadow}${out}</svg>`;
  }

  function drawRamps() {
    if (!map || !state.ramps) return;
    layers.ramps.clearLayers();
    if (state.dock) L.marker([state.dock.lat, state.dock.lon], { zIndexOffset: 500, icon: L.divIcon({ className: "cabin-marker", html: cabinSVG(60), iconSize: [60, 48], iconAnchor: [30, 42] }) })
      .bindPopup("<b>The cabin</b><br><span class='tiny'>Spot distances are by boat from here. Saved on this device only.</span>").addTo(layers.ramps);
    state.ramps.features.forEach((f) => {
      const [lon, lat] = f.geometry.coordinates;
      L.marker([lat, lon], { icon: L.divIcon({ className: "", html: '<div class="ramp-marker">⛵</div>', iconSize: [26, 26], iconAnchor: [13, 13] }) })
        .bindPopup(`<b>${esc(f.properties.name)}</b>`).addTo(layers.ramps);
    });
  }
  function drawSpots() {
    if (!map || !state.cond) return;
    layers.spots.clearLayers();
    const rec = state.cond.recommendations[state.day];
    const top = Object.entries(rec.species || {}).filter(([, v]) => v.rating > 0).sort((a, b) => b[1].rating - a[1].rating)[0];
    if (!top) return;
    spotsFor(rec, top[0]).forEach((s, k) => {
      const f = state.structure && state.structure.features.find((x) => x.properties.id === s.id);
      L.marker([s.lat, s.lon], { icon: L.divIcon({ className: "", html: `<div class="spot-marker" style="background:${KIND[s.kind].color}">${k + 1}</div>`, iconSize: [28, 28], iconAnchor: [14, 14] }), zIndexOffset: 1000 })
        .bindPopup(`<b>#${k + 1} for ${esc(top[0])}</b><br>` + (f ? popupFor(f.properties) : `${KIND[s.kind].label} · ${Math.round(s.depth_ft)} ft`))
        .addTo(layers.spots);
    });
  }
  function toggle(btn, on, off) {
    const p = btn.getAttribute("aria-pressed") !== "true";
    btn.setAttribute("aria-pressed", p);
    (p ? on : off)();
  }
  function bindMapTools() {
    $("#t-spots").onclick = (e) => toggle(e.currentTarget, () => layers.spots.addTo(map), () => map.removeLayer(layers.spots));
    $("#t-structure").onclick = (e) => toggle(e.currentTarget, () => layers.structure.addTo(map), () => map.removeLayer(layers.structure));
    $("#t-contours").onclick = (e) => toggle(e.currentTarget, () => layers.contours.addTo(map), () => map.removeLayer(layers.contours));
    $("#t-photo").onclick = (e) => toggle(e.currentTarget,
      () => { map.removeLayer(layers.topo); layers.photo.addTo(map); layers.photo.bringToBack(); },
      () => { map.removeLayer(layers.photo); layers.topo.addTo(map); layers.topo.bringToBack(); });
    $("#t-me").onclick = (e) => toggle(e.currentTarget, startLocate, stopLocate);
    $("#t-dock").onclick = () => {
      if (!navigator.geolocation) return;
      if (!confirm("Save your current location as your dock? It stays on this device only.")) return;
      navigator.geolocation.getCurrentPosition(async (pos) => {
        location.hash = `dock=${pos.coords.latitude.toFixed(5)},${pos.coords.longitude.toFixed(5)}`;
        await setupDock(); renderToday(); drawRamps(); drawSpots();
      }, (err) => alert("Couldn't get your location: " + err.message), { enableHighAccuracy: true });
    };
  }
  function startLocate() {
    if (!navigator.geolocation) return alert("Location isn't available on this device.");
    watchId = navigator.geolocation.watchPosition((pos) => {
      const ll = [pos.coords.latitude, pos.coords.longitude];
      if (!meMarker) {
        meMarker = L.marker(ll, { icon: L.divIcon({ className: "", html: '<div class="me-marker"></div>', iconSize: [16, 16], iconAnchor: [8, 8] }) }).addTo(map);
        map.setView(ll, Math.max(map.getZoom(), 14));
      } else meMarker.setLatLng(ll);
    }, (err) => { alert("Couldn't get your location: " + err.message); stopLocate(); $("#t-me").setAttribute("aria-pressed", "false"); },
    { enableHighAccuracy: true, maximumAge: 10000 });
  }
  function stopLocate() {
    if (watchId != null) navigator.geolocation.clearWatch(watchId);
    watchId = null;
    if (meMarker) { map.removeLayer(meMarker); meMarker = null; }
  }

  // ---------------------------------------------------------------- navigation
  const isDesk = () => matchMedia("(min-width: 960px)").matches;
  function setTab(tab) {
    if (tab === "map" && isDesk()) tab = "today";
    state.tab = tab;
    document.querySelectorAll("[data-tab]").forEach((b) => b.setAttribute("aria-selected", b.dataset.tab === tab));
    ["today", "forecast", "lake"].forEach((t) => $(`#${t}-view`).classList.toggle("active", t === tab));
    $("#map-view").classList.toggle("active", tab === "map");
    document.body.classList.toggle("map-open", tab === "map");
    if (tab === "map" || isDesk()) { initMap(); setTimeout(() => map && map.invalidateSize(), 50); }
    if (tab !== "map") window.scrollTo(0, 0);
  }
  function setDay(i) {
    state.day = i;
    renderHeader(); renderToday(); drawSpots();
  }
  function showSpot(lat, lon, id) {
    if (!isDesk()) setTab("map");
    initMap();
    setTimeout(() => {
      map.invalidateSize();
      map.setView([lat, lon], 15);
      layers.spots.eachLayer((m) => { const ll = m.getLatLng(); if (Math.abs(ll.lat - lat) < 1e-6 && Math.abs(ll.lng - lon) < 1e-6) m.openPopup(); });
    }, 80);
  }

  document.addEventListener("click", (e) => {
    const tab = e.target.closest("[data-tab]");
    if (tab) return setTab(tab.dataset.tab);
    const chip = e.target.closest(".day-chip");
    if (chip) return setDay(+chip.dataset.i);
    const row = e.target.closest(".fc-row");
    if (row) { setDay(+row.dataset.i); return setTab("today"); }
    const det = e.target.closest("[data-detail]");
    if (det) return showDetail(det.dataset.detail, { species: det.dataset.species });
    const more = e.target.closest("[data-more]");
    if (more) { more.nextElementSibling.hidden = false; more.remove(); return; }
    const spot = e.target.closest(".spot");
    if (spot) return showSpot(+spot.dataset.lat, +spot.dataset.lon, spot.dataset.id);
  });

  function syncHeaderHeight() {
    document.documentElement.style.setProperty("--header-h", $("#top").offsetHeight + "px");
    if (map) map.invalidateSize();
  }
  new ResizeObserver(syncHeaderHeight).observe($("#top"));
  matchMedia("(min-width: 960px)").addEventListener("change", () => setTab(state.tab));

  // ---------------------------------------------------------------- boot
  async function boot() {
    try {
      const [cond, lake, structure, ramps, regs, depthMeta] = await Promise.all([
        getJSON("conditions.json"), getJSON("lake.json").catch(() => null),
        getJSON("structure.geojson").catch(() => null), getJSON("ramps.geojson").catch(() => null),
        getJSON("regulations.json").catch(() => null), getJSON("depth_meta.json").catch(() => null)]);
      Object.assign(state, { cond, lake, structure, ramps, regs, depthMeta });
      // depth grid powers tap-for-depth and boat distances (loaded in the background if no dock)
      if (!readDockPeek()) getJSON("depth_grid.json").then((g) => { state.grid = state.grid || decodeGrid(g); }).catch(() => {});
      await setupDock().catch(() => {});
      // Start on today's date if the file is from an earlier day
      const today = new Date().toLocaleDateString("en-CA");
      const idx = cond.recommendations.findIndex((r) => r.date === today);
      state.day = idx > 0 ? idx : 0;
      renderHeader(); renderToday(); renderForecast(); renderLake();
      bindMapTools();
      if (isDesk()) setTab("today");
      getJSON("contours.geojson").then((c) => { state.contours = c; if (map) layers.contourLines.addData(c); }).catch(() => {});
    } catch (err) {
      $("#error").innerHTML = `<div class="err">Couldn't load the lake data (${esc(err.message)}). If you're offline, open the app once with a signal to save it.</div>`;
      $("#today-view").innerHTML = "";
    }
  }
  boot();

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }
})();
