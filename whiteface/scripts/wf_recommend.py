"""Recommendation engine v1 for Whiteface Reservoir. Standard library only.

Transparent rules, weighted by the strength of evidence (see IDEAS.md section 2 and
reports/). Every output carries its reasons. Nothing here has been checked against real
catch data yet: that needs Dad's trip results.

Evidence weights used for the daily rating (walleye):
  strong   season stage from water temperature, light (cloud, time of day), oxygen squeeze
  moderate fishing pressure (weekends/holidays)
  weak     wind, pressure trend (shown, tiny weight)
"""
import datetime as dt
import math

# Whiteface specifics (verified): dark water (Secchi ~4 ft, color 70-160 PCU), 98% littoral,
# max 35 ft, midsummer oxygen squeeze below ~13-15 ft, old river channel = deepest water.

WALLEYE = {
    "ice": None,
    "ice-out / cold water": dict(
        score=2, where="Shallow rock and gravel near inflows and current (Whiteface River and Skunk Creek mouths)",
        structure=["flat", "drop-off"], depth=(3, 10), what="Jig and minnow, fished slowly",
        why="Water under 42°F: before the spawn. Walleye stage near spawning areas; cold water means slow feeding."),
    "spawn": dict(
        score=2, where="Shallow rock and gravel, inflow areas", structure=["flat"], depth=(2, 8),
        what="Jig and minnow, slow", why="Spawning temperatures (best 45–50°F per USFWS). Fish are shallow and focused on spawning."),
    "post-spawn": dict(
        score=4, where="Shallow flats and the first drop-off next to them", structure=["flat", "drop-off"],
        depth=(5, 12), what="Jig and minnow, or a slip bobber with a leech or minnow",
        why="Post-spawn (50–60°F). Walleye recover and feed in the shallows."),
    "early summer": dict(
        score=5, where="Drop-offs and hump tops near flats", structure=["drop-off", "hump"], depth=(8, 16),
        what="Live-bait rig or jig with a leech or nightcrawler",
        why="Warming water (60–68°F): fish active and feeding, and deep water still has oxygen."),
    "summer": dict(
        score=3, where="Flat edges and hump tops, staying shallow", structure=["hump", "drop-off", "flat"],
        depth=(6, 13), what="Crawler harness, leech rigs, or trolled crankbaits",
        why="Warm water (68°F+). Deep water is likely low in oxygen (walleye avoid under ~3–5 mg/L), so fish hold in the top ~13 ft."),
    "late summer / early fall": dict(
        score=4, where="Drop-offs, as the lake starts to mix again", structure=["drop-off", "hump"],
        depth=(10, 20), what="Jig with a minnow or plastic, crankbaits along edges",
        why="Cooling water (60–68°F). Oxygen returns to deeper water and fish spread along the breaks."),
    "fall": dict(
        score=4, where="Deeper drop-offs and old river channel edges", structure=["drop-off", "deep channel / hole"],
        depth=(14, 25), what="Jig and a bigger minnow, fished slowly",
        why="Fall feeding (45–60°F). Walleye move toward the deeper channel edges."),
    "late fall": dict(
        score=2, where="Old river channel and the deepest holes", structure=["deep channel / hole"],
        depth=(18, 32), what="Jig and minnow, very slow",
        why="Cold water (under 45°F). Fish are deep and sluggish but bunched up."),
}

PANFISH = {  # bluegill + crappie (Whiteface's quality fish; limits 5 sunfish, 5 crappie daily)
    "ice-out / cold water": dict(score=1, where="Shallow dark-bottom bays that warm first", depth=(2, 6),
                                 what="Tiny jig or a minnow under a small bobber", why="Very cold water; panfish barely active."),
    "spawn": dict(score=2, where="Shallow dark-bottom bays that warm first", depth=(2, 6),
                  what="Tiny jig or a minnow under a small bobber", why="Crappie start moving shallow as bays warm."),
    "post-spawn": dict(score=3, where="Shallow bays warming first, near cover", depth=(2, 8),
                       what="Small jig or a tiny minnow under a bobber", why="Crappie move toward shallow spawning areas as the water warms."),
    "early summer": dict(score=5, where="Shallow bays, flooded timber and weed edges", depth=(2, 6),
                         what="Small jigs or a waxworm under a bobber; crappie on small minnows",
                         why="Spawning: crappie peak at 61–68°F (WI DNR); bluegill roughly 65–75°F. Fish are shallow and easy to find."),
    "summer": dict(score=4, where="Weed edges and timber; crappie suspend off drop-offs", depth=(6, 12),
                   what="Small jigs, leech pieces; crappie at dusk", why="Post-spawn summer pattern."),
    "late summer / early fall": dict(score=3, where="Weed edges and basin edges", depth=(8, 15),
                                     what="Small jigs and minnows", why="Fish follow cooling water toward the basin."),
    "fall": dict(score=3, where="Crappie school over deeper basin areas", depth=(12, 22),
                 what="Small minnows on a jig", why="Fall schooling."),
    "late fall": dict(score=2, where="Deeper basin areas", depth=(15, 25), what="Small minnows, slow",
                      why="Cold water; crappie schooled deep."),
}

PIKE = {
    "post-spawn": dict(score=4, where="Shallow bays and weedy flats", depth=(3, 10),
                       what="Spoons, spinnerbaits, suckers", why="After spawning (done by ~55°F), pike feed in shallow bays."),
    "early summer": dict(score=4, where="Weed edges and flats", depth=(5, 12), what="Spinnerbaits, spoons, swimbaits",
                         why="Active in warming water."),
    "summer": dict(score=3, where="Weed edges and points, cooler water near drop-offs", depth=(8, 14),
                   what="Spoons, jerkbaits", why="Large pike prefer cooler water, but low oxygen limits how deep they can go."),
    "late summer / early fall": dict(score=4, where="Weed edges and points", depth=(6, 15),
                                     what="Spinnerbaits, swimbaits", why="Fall feeding starts."),
    "fall": dict(score=4, where="Points and drop-offs", depth=(8, 20), what="Large spoons, suckers", why="Fall feeding."),
}


import json as _json
import os as _os

_REGS = _json.load(open(_os.path.join(_os.path.dirname(_os.path.abspath(__file__)), "..", "data", "regulations.json")))


def mn_opener(year):
    """Minnesota walleye/pike opener: DNR table, else the Saturday 16 days before Memorial Day."""
    if str(year) in _REGS["openers"]:
        return dt.date.fromisoformat(_REGS["openers"][str(year)])
    memorial = dt.date(year, 5, 31)
    memorial -= dt.timedelta(days=memorial.weekday())  # last Monday of May
    return memorial - dt.timedelta(days=16)


def season_closed(species, d):
    """Walleye/pike: closed from March 1 until the opener. Others: open all year."""
    r = _REGS["species"].get(species, {})
    return bool(r.get("closed_season")) and d < mn_opener(d.year) and d.month >= 3


def regs_for(species):
    return _REGS["species"].get(species, {}).get("limit")


def is_holiday_weekend(d):
    us = {(1, 1), (7, 4)}
    if (d.month, d.day) in us:
        return True
    # Memorial Day (last Mon of May) and Labor Day (1st Mon of Sep) weekends
    if d.month == 5 and d.day >= 23 and d.weekday() in (5, 6, 0) and (d + dt.timedelta(days=(0 - d.weekday()) % 7)).month == 5:
        return True
    if d.month == 9 and d.day <= 8 and d.weekday() in (5, 6, 0):
        return True
    return False


def best_hours(hours, sunrise, sunset):
    """Rank daylight hours by low light + moderate wind. hours: list of dicts with time,cloud,wind,precip_prob."""
    scored = []
    for h in hours:
        t = h["time"]
        if not (sunrise - dt.timedelta(minutes=30) <= t <= sunset + dt.timedelta(minutes=30)):
            continue
        s = 0.0
        to_edge = min(abs((t - sunrise).total_seconds()), abs((t - sunset).total_seconds())) / 3600
        s += 2.0 if to_edge <= 1.5 else 1.0 if to_edge <= 3 else 0.0   # dawn/dusk (smaller effect in dark water)
        s += (h.get("cloud") or 0) / 100 * 1.0                          # overcast helps
        w = h.get("wind") or 0
        s += 0.3 if 5 <= w <= 15 else (-1.5 if w > 20 else 0)          # light chop ok; strong wind is unsafe
        s -= (h.get("precip_prob") or 0) / 100 * 1.0
        scored.append((s, t))
    scored.sort(reverse=True)
    top = sorted(t for _, t in scored[:4])
    # merge into windows
    windows = []
    for t in top:
        if windows and t - windows[-1][1] <= dt.timedelta(hours=1):
            windows[-1][1] = t
        else:
            windows.append([t, t])
    return [f"{a:%-I %p}–{(b + dt.timedelta(hours=1)):%-I %p}".replace(":00", "") for a, b in windows]


def recommend(day, hours=None, sunrise=None, sunset=None):
    """day: a row of data/derived/daily_conditions.csv (dict). Returns a recommendation dict."""
    d = dt.date.fromisoformat(day["date"])
    stage = day["season_stage"]
    wt = float(day["water_temp_f"])
    wind = float(day.get("wind_max_mph") or 0)
    cloud = float(day.get("cloud_pct") or 0)
    precip = float(day.get("precip_in") or 0)
    out = {"date": day["date"], "stage": stage, "water_temp_f": wt, "species": {}, "flags": [], "best_hours": []}

    if day.get("ice") == "1" or stage == "ice":
        out["summary"] = "Ice on the lake. No open-water fishing."
        out["rating"] = 0
        return out

    if wind >= 25:
        out["flags"].append(f"Wind up to {wind:.0f} mph: rough and unsafe on the open basins. Consider another day.")
    elif wind >= 18:
        out["flags"].append(f"Breezy (up to {wind:.0f} mph): fish protected bays and the lee shore.")
    if precip >= 0.5:
        out["flags"].append(f"Rain likely ({precip:.1f} in). Watch for storms.")
    if day.get("oxygen_squeeze") in ("high", "moderate"):
        basis = "11 of 12" if day["oxygen_squeeze"] == "high" else "6 of 7"
        out["flags"].append(f"Deep water likely low on oxygen ({basis} measured profiles at this water temp were layered). "
                            f"Stay above ~{day['oxygen_max_depth_ft']} ft.")
    w_depth = (WALLEYE.get(stage) or {}).get("depth", (0, 0))[1]
    if w_depth > 30:
        out["flags"].append("Fish caught deeper than ~30 ft die more often after release: 15% vs 1.5% shallower (Lyon et al. 2022).")
    if wt >= 68:
        out["flags"].append("Water 68°F+: release fish fast and keep them wet. Walleye release deaths went from ~0% to 12% above 68°F (Mille Lacs study).")

    opener = mn_opener(d.year)
    # Walleye
    w = WALLEYE.get(stage)
    if w:
        score = w["score"]
        reasons = [w["why"]]
        if cloud >= 70:
            score += 0.5
            reasons.append("Overcast: low light favors walleye feeding (Ryder 1977; lower light raised catch in Shaw et al. 2021).")
        elif cloud <= 20:
            score -= 0.3
            reasons.append("Bright sun: dawn and dusk matter more. Whiteface's dark water softens this (walleye sit shallower in stained lakes).")
        if d.weekday() >= 5 or is_holiday_weekend(d):
            score -= 0.3
            reasons.append("Weekend/holiday: heavy recent fishing lowers catch rates (shown for pike, Kuparinen et al. 2010).")
        if wind >= 18:
            score -= 0.5
        if wt < 40 and stage == "late fall":
            score = 1
            reasons.append("Water near freezing: very slow fishing and cold-water danger. Wear a life jacket.")
        closed = season_closed("walleye", d)
        dmax = w["depth"][1]
        if day.get("oxygen_max_depth_ft"):
            dmax = min(dmax, int(float(day["oxygen_max_depth_ft"])))
        out["species"]["walleye"] = {
            "rating": 0 if closed else max(1, min(5, round(score))),
            "where": w["where"], "structure": w["structure"], "depth_ft": [w["depth"][0], dmax],
            "what": w["what"], "reasons": reasons,
            "limit": regs_for("walleye"),
            **({"closed": f"Walleye season opens {opener:%b %-d}."} if closed else {}),
        }
    for name, table in (("crappie & bluegill", PANFISH), ("northern pike", PIKE)):
        p = table.get(stage)
        if p:
            closed = season_closed(name, d)
            out["species"][name] = {"rating": 0 if closed else p["score"], "where": p["where"],
                                    "structure": ["flat", "hump", "drop-off"] if name.startswith("crappie") else ["drop-off", "flat", "hump"],
                                    "depth_ft": list(p["depth"]), "what": p["what"], "reasons": [p["why"]],
                                    "limit": regs_for(name),
                                    **({"closed": f"Pike season opens {opener:%b %-d}."} if closed else {})}

    if hours and sunrise and sunset:
        out["best_hours"] = best_hours(hours, sunrise, sunset)

    open_species = {k: v for k, v in out["species"].items() if v["rating"] > 0}
    if open_species:
        top = max(open_species.items(), key=lambda kv: kv[1]["rating"])
        out["rating"] = top[1]["rating"] - (1 if wind >= 25 else 0)
        out["summary"] = f"Best bet: {top[0]} ({top[1]['rating']}/5): {top[1]['where'].lower()}, {top[1]['depth_ft'][0]}–{top[1]['depth_ft'][1]} ft."
    else:
        out["rating"] = 1
        out["summary"] = "Slow time of year."
    return out


def structure_strength(p):
    """0..1: how pronounced a structure feature is, as a percentile within its kind (from build_spots.py)."""
    if "strength" in p:
        return p["strength"]
    if p["kind"] == "drop-off":
        return min(1.0, (p.get("slope_ft_per_100ft") or 0) / 12.0)
    if p["kind"] == "hump":
        return min(1.0, (p.get("rise_ft") or 0) / 10.0)
    return min(1.0, (p.get("area_acres") or 0) / 60.0)


def pick_spots(spec, structure, n=5, min_gap_mi=0.35, used=None, depth_offset=0.0):
    """Pick n structure spots for a species recommendation. Ranking uses only fishing value:
    preferred structure type, how pronounced the structure is, and fit to the recommended depth.
    Distance from a ramp or dock is NOT a factor (it is reported for information only).
    Spots are spread out, and spots already given to another species that day are pushed back.
    depth_offset: today's water level minus the depth map's reference pool (ft); actual depth = map + offset."""
    kinds = spec.get("structure") or ["drop-off", "hump", "flat"]
    lo, hi = spec["depth_ft"]
    mid, half = (lo + hi) / 2, max(1.0, (hi - lo) / 2)
    cands = []
    for f in structure:
        p = f["properties"]
        depth = p["depth_ft"] + depth_offset
        if p["kind"] not in kinds or not (lo - 1 <= depth <= hi + 1):
            continue
        score = (kinds.index(p["kind"]) * 0.8 - structure_strength(p)
                 + 0.5 * abs(depth - mid) / half + (1.5 if used and p["id"] in used else 0))
        cands.append((score, f))
    cands.sort(key=lambda t: t[0])
    picked = []
    for _, f in cands:
        lon, lat = f["geometry"]["coordinates"]
        if all(math.hypot((lon - q[0]) * 47.0, (lat - q[1]) * 69.0) >= min_gap_mi for q in
               (g["geometry"]["coordinates"] for g in picked)):
            picked.append(f)
        if len(picked) >= n:
            break
    out = [{"id": f["properties"]["id"], "kind": f["properties"]["kind"],
            "depth_ft": round(f["properties"]["depth_ft"] + depth_offset, 1), "map_depth_ft": f["properties"]["depth_ft"],
            "lat": f["geometry"]["coordinates"][1], "lon": f["geometry"]["coordinates"][0],
            "ramp": f["properties"].get("nearest_ramp"), "boat_miles": f["properties"].get("nearest_ramp_miles"),
            "strength": round(structure_strength(f["properties"]), 2)} for f in picked]
    if used is not None:
        used.update(o["id"] for o in out)
    return out


