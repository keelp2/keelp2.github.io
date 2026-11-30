#!/usr/bin/env python3
"""Static data files for the app that only change when the source data changes.

Outputs: data/app/contours.geojson  simplified DNR depth contours (small enough for a phone)
         data/app/lake.json         lake facts, fish survey trends, season calendar, model accuracy
Standard library only.
"""
import csv
import json
import math
import os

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
    a = json.load(open(os.path.join(D, "analysis", "analysis_summary.json")))
    wt = json.load(open(os.path.join(D, "models", "water_temp_params.json")))["validation"]
    ice = json.load(open(os.path.join(D, "models", "ice_params.json")))
    wq = list(csv.DictReader(open(os.path.join(D, "processed", "water_quality.csv"))))
    secchi = sorted(float(r["value"]) for r in wq if r["measure"] == "secchi_ft")
    out = {
        "facts": {"acres": round(lf["areaAcres"]), "max_depth_ft": lf["maxDepthFeet"], "littoral_acres": round(lf["littoralAcres"]),
                  "shoreline_miles": lf["shoreLengthMiles"], "built": 1923, "dnr_id": lf["DOWNumber"],
                  "secchi_median_ft": round(secchi[len(secchi) // 2], 1), "secchi_n": len(secchi),
                  "color": "Heavily tea-stained (70-160 PCU)",
                  "regs": "Sunfish 5 daily / 20 possession; black crappie 5 daily / 10 possession (since 2021). "
                          "Walleye and pike: statewide rules; opener the Saturday before Mother's Day.",
                  "species": "Walleye, northern pike, black crappie, bluegill, pumpkinseed, rock bass, yellow perch, "
                             "burbot, channel catfish, black bullhead. No smallmouth bass in any DNR survey."},
        "surveys": series,
        "walleye_size": a["walleye_size_by_survey"],
        "season": a["season_summary_1981_2026"],
        "by_month": a["by_month"],
        "habitat": a["habitat_acres_by_depth"],
        "habitat_note": a["habitat_note"],
        "models": {"water_temp_rmse_c": max(wt["fit_pre2012_test_2012plus_rmse_c"], wt["fit_2012plus_test_pre2012_rmse_c"]),
                   "water_temp_n_obs": wt["n_obs"], "ice_out_mae_days": ice["holdout_test_mae_days"],
                   **_accuracy()},
    }
    json.dump(out, open(os.path.join(D, "app", "lake.json"), "w"), indent=1)


if __name__ == "__main__":
    os.makedirs(os.path.join(D, "app"), exist_ok=True)
    contours()
    lake()
    for f in ("contours.geojson", "lake.json"):
        print(f, os.path.getsize(os.path.join(D, "app", f)) // 1024, "KB")
