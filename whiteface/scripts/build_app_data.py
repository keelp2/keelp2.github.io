#!/usr/bin/env python3
"""Static data files for the app that only change when the source data changes.

Outputs: data/app/contours.geojson  simplified DNR depth contours (small enough for a phone)
         data/app/lake.json         lake facts, fish survey trends, season calendar, model accuracy
Standard library only.
"""
import csv
import datetime as dtx
import json
import math
import os
import statistics as stx
from collections import defaultdict

D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")
LAT0 = 47.3
KX, KY = 111320 * math.cos(math.radians(LAT0)), 110540


def simplify(pts, tol_m):
    """Douglas-Peucker on lon/lat points with a tolerance in metres."""
    if len(pts) < 3:
        return pts

    def dist(p, a, b):
        ax, ay, bx, by, px, py = a[0] * KX, a[1] * KY, b[0] * KX, b[1] * KY, p[0] * KX, p[1] * KY
        dx, dy = bx - ax, by - ay
        if dx == dy == 0:
            return math.hypot(px - ax, py - ay)
        t = max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
        return math.hypot(px - ax - t * dx, py - ay - t * dy)

    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        i, j = stack.pop()
        best, k = 0, None
        for m in range(i + 1, j):
            dd = dist(pts[m], pts[i], pts[j])
            if dd > best:
                best, k = dd, m
        if k is not None and best > tol_m:
            keep[k] = True
            stack += [(i, k), (k, j)]
    return [p for p, kp in zip(pts, keep) if kp]


def contours():
    src = json.load(open(os.path.join(D, "gis", "whiteface_contours.geojson")))
    feats = []
    for f in src["features"]:
        depth = max(0, f["properties"]["abs_depth"])
        g = f["geometry"]
        lines = g["coordinates"] if g["type"] == "MultiLineString" else [g["coordinates"]]
        out = []
        for line in lines:
            s = simplify(line, 6)
            if len(s) >= 2:
                out.append([[round(x, 5), round(y, 5)] for x, y in s])
        if out:
            feats.append({"type": "Feature", "properties": {"d": depth},
                          "geometry": {"type": "MultiLineString", "coordinates": out}})
    json.dump({"type": "FeatureCollection", "features": feats},
              open(os.path.join(D, "app", "contours.geojson"), "w"), separators=(",", ":"))


def _accuracy():
    p = os.path.join(D, "quality", "accuracy.json")
    if not os.path.exists(p):
        return {}
    a = json.load(open(p))
    out = {}
    if "water_temp_vs_landsat" in a:
        l = a["water_temp_vs_landsat"]
        out.update(landsat_rmse_c=l["rmse_c"], landsat_bias_c=l["bias_model_minus_sat_c"], landsat_n=l["n_scenes"],
                   landsat_years=l["years"], landsat_r=l["r"])
    mp = os.path.join(D, "quality", "map_position.json")
    if os.path.exists(mp):
        m = json.load(open(mp))
        best = sorted(m["scenes"], key=lambda r: -r["iou_as_is"])[:2]
        out.update(map_shift_m=round((m["shift_east_m"]["median"] ** 2 + m["shift_north_m"]["median"] ** 2) ** 0.5),
                   map_scenes=m["n_scenes"], map_shore_median_m=round(sum(r["shoreline_offset_median_m"] for r in best) / len(best)))
    if "freeze_up" in a:
        out.update(freeze_mae_days=a["freeze_up"]["mae_days"], freeze_n=a["freeze_up"]["n_years"])
    return out


def lake():
    lf = json.load(open(os.path.join(D, "raw", "lakefinder_survey_69037500.json")))["result"]
    catch = list(csv.DictReader(open(os.path.join(D, "processed", "dnr_catch_by_survey.csv"))))
    names = {"WAE": "Walleye", "NOP": "Northern pike", "YEP": "Yellow perch", "BLG": "Bluegill",
             "BLC": "Black crappie", "RKB": "Rock bass", "PMK": "Pumpkinseed", "WTS": "White sucker"}
    series = {}
    for sp, gear in [("WAE", "Standard gill nets"), ("NOP", "Standard gill nets"), ("YEP", "Standard gill nets"),
                     ("BLG", "Standard trap nets"), ("BLC", "Standard trap nets")]:
        series[names[sp]] = {"gear": "gill net" if "gill" in gear else "trap net",
                             "points": [[int(r["date"][:4]), float(r["cpue"])] for r in catch
                                        if r["species"] == sp and r["gear"] == gear]}
    # older survey years that LakeFinder lacks (from the DNR 2019 management update slides)
    for r in csv.DictReader(open(os.path.join(D, "processed", "dnr_catch_extra_years.csv"))):
        if r["species"] in series:
            series[r["species"]]["points"].append([int(r["year"]), float(r["cpue"])])
    for v in series.values():
        v["points"].sort()
    lens = list(csv.DictReader(open(os.path.join(D, "processed", "dnr_length_frequency.csv"))))
    for name, code in [("Walleye", "WAE"), ("Northern pike", "NOP"), ("Yellow perch", "YEP"), ("Bluegill", "BLG"), ("Black crappie", "BLC")]:
        yrs = sorted({r["date"] for r in lens if r["species"] == code and r["date"][:4] != "2021"})
        if yrs and name in series:
            last = yrs[-1]
            series[name]["lengths"] = {"date": last, "counts": sorted([int(r["length_in"]), int(r["count"])] for r in lens
                                                                      if r["species"] == code and r["date"] == last)}
    for v in series.values():
        if "lengths" in v:
            c = v["lengths"]["counts"]
            n = sum(k for _, k in c)
            flat = sorted(l for l, k in c for _ in range(k))
            v["lengths"]["n"] = n
            v["lengths"]["median_in"] = stx.median(flat)
            v["lengths"]["pct_by_band"] = {f"{a}-{b}": round(100 * sum(k for l, k in c if a <= l <= b) / n) for a, b in
                                            [(0, 9), (10, 15), (16, 19), (20, 99)]}
    a = json.load(open(os.path.join(D, "analysis", "analysis_summary.json")))
    wt = json.load(open(os.path.join(D, "models", "water_temp_params.json")))["validation"]
    ice = json.load(open(os.path.join(D, "models", "ice_params.json")))
    wq = list(csv.DictReader(open(os.path.join(D, "processed", "water_quality.csv"))))
    secchi = sorted(float(r["value"]) for r in wq if r["measure"] == "secchi_ft")
    sec_recent = sorted(float(r["value"]) for r in wq if r["measure"] == "secchi_ft" and r["date"] >= "2016")
    color = [(r["date"][:4], float(r["value"])) for r in wq if r["measure"] == "color_pcu"]

    def observed_ice(kind):  # DNR records: Whiteface where recorded, else Loon Lake (10.7 km)
        path = os.path.join(D, "raw", "ice_out", f"dnr_ice_{kind}_within_60km.csv")
        byyear = defaultdict(dict)
        for x in csv.DictReader(open(path)):
            if x["id"] in ("69037500", "69042600"):
                d = dtx.date.fromisoformat(x[f"ice_{kind}"])
                y = d.year if (kind == "out" or d.month >= 9) else d.year - 1
                k = "wf" if x["id"] == "69037500" else "loon"
                byyear[y][k] = min(d, byyear[y].get(k, d))
        dates = [v.get("wf") or v["loon"] for v in byyear.values()]
        n = [(d - dtx.date(d.year if (kind == "out" or d.month >= 9) else d.year - 1, 1, 1)).days for d in dates]
        md = lambda v: (dtx.date(2001, 1, 1) + dtx.timedelta(days=int(round(v)))).strftime("%b %d")
        return {"median": md(stx.median(n)), "earliest": md(min(n)), "latest": md(max(n)), "n_years": len(n),
                "years": f"{min(d.year for d in dates)}-{max(d.year for d in dates)}", "source": "DNR records (Whiteface, else Loon Lake 10.7 km)"}
    out = {
        "facts": {"acres": round(lf["areaAcres"]), "max_depth_ft": lf["maxDepthFeet"], "littoral_acres": round(lf["littoralAcres"]),
                  "littoral_pct": round(100 * lf["littoralAcres"] / lf["areaAcres"]),
                  "secchi_recent_median_ft": round(stx.median(sec_recent), 1), "secchi_recent_n": len(sec_recent),
                  "secchi_years": "1976-2025", "color_range_pcu": [min(c for _, c in color), max(c for _, c in color)],
                  "color_years": "-".join(sorted({y for y, _ in color})[::max(1, len({y for y, _ in color}) - 1)]),
                  "shoreline_miles": lf["shoreLengthMiles"], "built": 1923, "dnr_id": lf["DOWNumber"],
                  "secchi_median_ft": round(stx.median(secchi), 1), "secchi_n": len(secchi),
                  "color": "Heavily tea-stained",
                  "species": "Walleye, northern pike, black crappie, bluegill, pumpkinseed, rock bass, yellow perch, "
                             "burbot, channel catfish, black bullhead. No smallmouth bass in any DNR survey."},
        "surveys": series,
        "creel": {
            "source": "MN DNR 2017-18 creel survey of Whiteface (1,300 angler interviews, 55,605 angler-hours)",
            "avg_trip_hours": 3.4,
            "catch_per_hour_targeted": {"walleye": 0.43, "crappie & bluegill": {"black crappie": 0.29, "bluegill": 0.74},
                                        "northern pike": 0.24},
            "avg_size_in": {"walleye": {"kept": 14.1, "released": 10.2}, "black crappie": {"kept": 11.4, "released": 9.5},
                            "bluegill": {"kept": 8.6, "released": 7.9}, "northern pike": {"kept": 20.1, "released": 15.5}},
            "pct_anglers_targeting": {"walleye": 71.3, "black crappie": 18.3, "bluegill": 5.9, "northern pike": 4.3},
        },
        "walleye_size": a["walleye_size_by_survey"],
        "season": a["season_summary_1981_2026"],
        "ice_observed": {"ice_out": observed_ice("out"), "ice_in": observed_ice("in")},
        "by_month": a["by_month"],
        "habitat": {("25+ ft" if k == "25-40 ft" else k): v for k, v in a["habitat_acres_by_depth"].items()},
        "habitat_note": a["habitat_note"],
        "models": {"water_temp_rmse_c": max(wt["fit_pre2012_test_2012plus_rmse_c"], wt["fit_2012plus_test_pre2012_rmse_c"]),
                   "water_temp_n_obs": wt["n_obs"], "ice_out_mae_days": ice["holdout_test_mae_days"],
                   **_accuracy()},
    }
    json.dump(out, open(os.path.join(D, "app", "lake.json"), "w"), indent=1)


def depth_grid():
    """Depth per 20 m cell (whole feet, 255 = land) for tap-to-read depth and on-phone boat distance,
    plus a color depth image for the map. Needs numpy + Pillow."""
    import base64
    import numpy as np
    from PIL import Image
    g = np.load(os.path.join(D, "gis", "depth_grid.npz"))
    dep = g["depth_ft"]
    q = np.where(np.isnan(dep), 255, np.clip(np.round(dep), 0, 254)).astype(np.uint8)
    meta = {"h": int(dep.shape[0]), "w": int(dep.shape[1]), "x0": float(g["x0"]), "y0": float(g["y0"]),
            "cell": float(g["cell_m"]), "lat0": float(g["lat0"]), "lon0": float(g["lon0"]),
            "kx": float(g["kx"]), "ky": float(g["ky"])}
    json.dump({**meta, "depth": base64.b64encode(q.tobytes()).decode()},
              open(os.path.join(D, "app", "depth_grid.json"), "w"), separators=(",", ":"))
    # Color image: 5-ft bands, light (shallow) to dark (deep); land transparent. Row 0 = north.
    bands = [(0, (214, 236, 246)), (5, (168, 212, 235)), (10, (116, 181, 220)), (15, (66, 145, 198)),
             (20, (33, 106, 168)), (25, (19, 74, 132)), (30, (10, 46, 92))]
    rgba = np.zeros(dep.shape + (4,), np.uint8)
    for lo, col in bands:
        m = ~np.isnan(dep) & (dep >= lo)
        rgba[m, :3] = col
        rgba[m, 3] = 215
    img = Image.fromarray(rgba[::-1]).resize((dep.shape[1] * 3, dep.shape[0] * 3), Image.NEAREST)
    img.save(os.path.join(D, "app", "depth.png"), optimize=True)
    x1 = meta["x0"] + (meta["w"] - 0.5) * meta["cell"]
    y1 = meta["y0"] + (meta["h"] - 0.5) * meta["cell"]
    xa, ya = meta["x0"] - 0.5 * meta["cell"], meta["y0"] - 0.5 * meta["cell"]
    bounds = [[ya / meta["ky"] + meta["lat0"], xa / meta["kx"] + meta["lon0"]],
              [y1 / meta["ky"] + meta["lat0"], x1 / meta["kx"] + meta["lon0"]]]
    json.dump({"bounds": bounds, "bands_ft": [b[0] for b in bands],
               "colors": ["rgb(%d,%d,%d)" % b[1] for b in bands]},
              open(os.path.join(D, "app", "depth_meta.json"), "w"))


if __name__ == "__main__":
    os.makedirs(os.path.join(D, "app"), exist_ok=True)
    contours()
    lake()
    depth_grid()
    for f in ("contours.geojson", "lake.json", "depth_grid.json", "depth.png"):
        print(f, os.path.getsize(os.path.join(D, "app", f)) // 1024, "KB")
