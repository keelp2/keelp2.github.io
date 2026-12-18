"""Build a self-contained HTML page of the best trades from a scan.

    python3 arb.py --risk red --budget 63000 --depth 40 --report report/index.html

The map is a schematic of the royal continent: zones laid out from how they
connect (the game files give no world coordinates), so it is not to scale.
"""
from __future__ import annotations

import html
import json
import math
import os
import random
import re
from dataclasses import asdict
from datetime import datetime, timezone

import route as routing

MAP_LEVELS = {"blue", "yellow", "red"}


def _map_zones(zones: dict[str, routing.Zone]) -> dict[str, routing.Zone]:
    """Road zones of the royal continent (no outlands, mists, banks or market rooms)."""
    keep = {}
    for z in zones.values():
        if z.level not in MAP_LEVELS or "NOFURNITURE" in z.kind or z.id.startswith("5"):
            continue
        keep[z.id] = z
    # Only the zones you can actually walk to from Caerleon (drops islands of the graph).
    start = routing.CITY_CLUSTERS["Caerleon"]
    seen, stack = {start}, [start]
    while stack:
        for t, _, _ in keep[stack.pop()].exits:
            if t in keep and t not in seen:
                seen.add(t)
                stack.append(t)
    return {zid: z for zid, z in keep.items() if zid in seen}


def layout(zones: dict[str, routing.Zone], cache_path: str | None = None,
           iterations: int = 400, seed: int = 7) -> dict[str, tuple[float, float]]:
    """Force-directed positions in [0, 1] for the royal continent, cached on disk."""
    if cache_path and os.path.exists(cache_path):
        with open(cache_path, encoding="utf-8") as f:
            return {k: tuple(v) for k, v in json.load(f).items()}
    import numpy as np

    keep = _map_zones(zones)
    ids = sorted(keep)
    index = {z: i for i, z in enumerate(ids)}
    edges = sorted({tuple(sorted((index[z.id], index[t]))) for z in keep.values()
                    for t, _, _ in z.exits if t in index and t != z.id})
    n = len(ids)
    rng = random.Random(seed)
    pos = np.array([[rng.random(), rng.random()] for _ in ids])
    # Start the royal cities on a ring around Caerleon so the picture settles the right way up.
    ring = ["Fort Sterling", "Lymhurst", "Bridgewatch", "Martlock", "Thetford"]
    for name, cid in routing.CITY_CLUSTERS.items():
        if cid in index and name in ring:
            ang = 2 * np.pi * ring.index(name) / len(ring) - np.pi / 2
            pos[index[cid]] = [0.5 + 0.4 * np.cos(ang), 0.5 + 0.4 * np.sin(ang)]
    if routing.CITY_CLUSTERS["Caerleon"] in index:
        pos[index[routing.CITY_CLUSTERS["Caerleon"]]] = [0.5, 0.5]
    e = np.array(edges)
    k = np.sqrt(1.0 / n)
    temp = 0.1
    for _ in range(iterations):
        delta = pos[:, None, :] - pos[None, :, :]
        dist = np.maximum(np.linalg.norm(delta, axis=2), 1e-4)
        disp = (delta / dist[..., None] * (k * k / dist)[..., None]).sum(axis=1)
        d = pos[e[:, 0]] - pos[e[:, 1]]
        dl = np.maximum(np.linalg.norm(d, axis=1), 1e-4)
        f = d / dl[:, None] * (dl * dl / k)[:, None]
        np.add.at(disp, e[:, 0], -f)
        np.add.at(disp, e[:, 1], f)
        length = np.maximum(np.linalg.norm(disp, axis=1), 1e-9)
        pos += disp / length[:, None] * np.minimum(length, temp)[:, None]
        temp *= 0.99
    pos -= pos.min(axis=0)
    pos /= pos.max(axis=0)
    out = {ids[i]: (round(float(pos[i, 0]), 4), round(float(pos[i, 1]), 4)) for i in range(n)}
    if cache_path:
        os.makedirs(os.path.dirname(cache_path), exist_ok=True)
        with open(cache_path, "w", encoding="utf-8") as f:
            json.dump(out, f)
    return out


def map_data(zones: dict[str, routing.Zone], pos: dict[str, tuple[float, float]]) -> dict:
    keep = {zid: z for zid, z in _map_zones(zones).items() if zid in pos}
    nodes = [{"id": zid, "n": z.name, "l": z.level, "x": pos[zid][0], "y": pos[zid][1]}
             for zid, z in keep.items()]
    links = sorted({tuple(sorted((z.id, t))) for z in keep.values() for t, _, _ in z.exits
                    if t in keep and t != z.id})
    cities = {name: cid for name, cid in routing.CITY_CLUSTERS.items()
              if cid in keep and name != "Black Market"}
    return {"nodes": nodes, "links": [list(l) for l in links], "cities": cities}


def plan(opps: list, budget: float | None, size: int = 5) -> list:
    """Best trips by risk-adjusted silver per minute.

    Trips run one after another. An instant trade pays back on arrival, so its
    silver is free for the next trip; a listing keeps its silver tied up until it
    sells, so later trips must fit in what is left. One trip per item, and only
    those worth doing after risk, on a known road.
    """
    chosen, seen = [], set()
    free = budget
    for o in sorted(opps, key=lambda o: o.ev_min or 0, reverse=True):
        cost = o.depth_cost or o.buy_price
        key = (o.item_id, o.quality)
        if (o.ce if o.ce is not None else o.ev or 0) <= 0 or key in seen or o.route_min is None:
            continue
        if free and cost > free:
            continue
        if free and o.kind != "instant":
            free -= cost
        chosen.append(o)
        seen.add(key)
        if len(chosen) == size:
            break
    return chosen


def build(opps: list, zones: dict[str, routing.Zone], meta: dict, cache_dir: str) -> str:
    pos = layout(zones, os.path.join(cache_dir, "layout.json"))
    rows = [asdict(o) for o in opps[:150]]
    trips = [opps.index(o) for o in plan(opps[:150], meta.get("budget"))]
    data = {"rows": rows, "plan": trips, "map": map_data(zones, pos), "meta": meta}
    blob = json.dumps(data, separators=(",", ":")).replace("</", "<\\/")
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "report_template.html"),
              encoding="utf-8") as f:
        page = f.read()
    stamp = meta.get("generated", "")
    return (page.replace("__DATA__", blob)
                .replace("__STAMP__", html.escape(stamp)))


def trade_key(o) -> str:
    return f"{o.kind}|{o.item_id}|{o.quality}|{o.buy_city}|{o.sell_city}"


def at_budget(o, budget: float, model: dict) -> tuple[float, float] | None:
    """(risk-adjusted silver, per minute) for one trade sized to `budget`, the same
    way the page's size() does it, with `budget` as the bankroll. None if not even
    one unit fits."""
    units = cost = profit = 0
    if o.fills:
        for n, ask, margin, *_ in o.fills:
            k = min(n, int((budget - cost) // ask))
            if k <= 0:
                break
            units += k; cost += k * ask; profit += k * margin
            if k < n:
                break
    elif o.buy_price <= budget:
        units, cost, profit = 1, o.buy_price, o.profit
    if units == 0:
        return None
    import risk as rk
    m = rk.RiskModel(**{k: v for k, v in model.items() if k in rk.RiskModel.__dataclass_fields__})
    if o.kind == "instant":
        bait = bool(o.usual_price) and o.sell_price > m.bait_ratio * o.usual_price and units <= 2
        p_ok = (o.p_ok_base if o.p_ok_base is not None else (o.p_ok or 0)) * (m.bait_penalty if bait else 1)
    else:
        p_ok = rk.p_listing_sells(m, units, o.daily_volume)
    p_ask = o.p_ask if o.p_ask is not None else rk.p_ask_alive(m, o.buy_age_h)
    fb = units * (o.fallback_net or m.salvage * o.buy_price)
    mins = o.route_min if o.route_min is not None else m.mists_minutes
    _, ce = rk.score(m, budget, kind=o.kind, units=units, cost=cost, profit=profit, p_ok=p_ok,
                     p_ask=p_ask, p_die=o.p_die or 0, fallback=fb, minutes=mins,
                     exit_h=rk.exit_hours(m, o.kind, units, o.daily_volume), volatility=o.volatility)
    return round(ce), round(ce / max(mins, 1.0), 1)


def record_ranking(path: str, opps: list, budget: float, model: dict, when: str,
                   keep_hours: float = 72, top: int = 40) -> dict:
    """Append this scan's top trades (at the page's starting budget) to a rolling file.

    rankings.json: {"budget": B, "scans": [{"t": iso, "top": [[key, value, value per minute], ...]}, ...],
    "names": {key: [item name, kind, buy city, sell city, quality]}}, newest scan last,
    trimmed to `keep_hours`. The page uses it to show how each trade's rank moved.
    """
    data = {"budget": budget, "scans": [], "names": {}}
    if os.path.exists(path):
        try:
            with open(path, encoding="utf-8") as f:
                data = json.load(f)
        except (OSError, ValueError):
            pass
    scored = []
    for o in opps:
        v = at_budget(o, budget, model)
        if v and v[0] > 0 and o.route_min is not None:
            scored.append((trade_key(o), v[0], v[1], o))
    scored.sort(key=lambda x: -x[2])
    # One entry per item, as in the page's plan.
    seen, rows = set(), []
    for key, ev, evm, o in scored:
        if (o.item_id, o.quality) in seen:
            continue
        seen.add((o.item_id, o.quality))
        rows.append([key, ev, evm])
        data["names"][key] = [o.name or o.item_id, o.kind, o.buy_city, o.sell_city, o.quality]
        if len(rows) == top:
            break
    data["budget"] = budget
    data["scans"] = [s for s in data.get("scans", []) if s.get("t") != when] + [{"t": when, "top": rows}]
    cutoff = datetime.strptime(when, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc).timestamp() - keep_hours * 3600
    data["scans"] = [s for s in data["scans"]
                     if datetime.strptime(s["t"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc).timestamp() >= cutoff]
    live = {k for s in data["scans"] for k, *_ in s["top"]}
    data["names"] = {k: v for k, v in data["names"].items() if k in live}
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, separators=(",", ":"))
    return data


def write_items(path: str, names: dict[str, str]) -> None:
    """[[id, name], ...] for every tiered item, for the market page's search box."""
    items = [[i, n] for i, n in names.items() if n and re.match(r"T\d_", i)]
    with open(path, "w", encoding="utf-8") as f:
        json.dump(items, f, separators=(",", ":"))


def write(path: str, opps: list, zones: dict[str, routing.Zone], meta: dict, cache_dir: str) -> None:
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    meta = dict(meta)
    now = datetime.now(timezone.utc)
    meta.setdefault("generated", now.strftime("%Y-%m-%d %H:%M UTC"))
    meta.setdefault("generated_iso", now.strftime("%Y-%m-%dT%H:%M:%SZ"))
    with open(path, "w", encoding="utf-8") as f:
        f.write(build(opps, zones, meta, cache_dir))
    # A small file the market page reads for its data-health panel.
    status = {k: meta.get(k) for k in ("generated", "generated_iso", "rows", "freshness", "qc")}
    status["trades"] = len(opps)
    if meta.get("budget"):
        record_ranking(os.path.join(os.path.dirname(os.path.abspath(path)), "rankings.json"),
                       opps, meta["budget"], meta.get("model") or {}, meta["generated_iso"])
    with open(os.path.join(os.path.dirname(os.path.abspath(path)), "status.json"), "w", encoding="utf-8") as f:
        json.dump(status, f, indent=1)
