#!/usr/bin/env python3
"""Satellite check of the water temperature model: Landsat 8/9 surface temperature over Whiteface.

For each clear Landsat scene (May-Oct), read the surface-temperature band (ST_B10) at open-water
cells at least 300 m from shore (shoreline pixels are contaminated by land: ~4.9 C error vs
~1.3 C in open water), mask cloud / shadow / non-water with QA_PIXEL, and take the median.
Then compare with the model's estimate for that day.

Data: Microsoft Planetary Computer STAC (landsat-c2-l2), anonymous SAS token. Incremental.
Outputs: data/processed/landsat_surface_temp.csv, data/quality/landsat_vs_model.json
Needs numpy, rasterio (pip install rasterio). Run: python scripts/landsat_check.py [start-year]
"""
import csv
import datetime as dt
import json
import os
import sys
import time
import urllib.request

import numpy as np
import rasterio
from rasterio.warp import transform as warp_transform
from scipy import ndimage

D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")
STAC = "https://planetarycomputer.microsoft.com/api/stac/v1/search"
TOKEN = "https://planetarycomputer.microsoft.com/api/sas/v1/token/landsat-c2-l2"
BBOX = [-92.25, 47.25, -92.08, 47.36]
OUT = os.path.join(D, "processed", "landsat_surface_temp.csv")
FIELDS = ["date", "time_utc", "scene", "n_pixels", "median_c", "p25_c", "p75_c"]


def http_json(url, body=None, tries=4):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, data=json.dumps(body).encode() if body else None,
                                         headers={"Content-Type": "application/json", "User-Agent": "whiteface-pipeline"})
            with urllib.request.urlopen(req, timeout=90) as r:
                return json.load(r)
        except Exception as e:
            if i == tries - 1:
                raise
            time.sleep(10 * (i + 1))


def sample_points():
    g = np.load(os.path.join(D, "gis", "depth_grid.npz"))
    dep = g["depth_ft"]
    inside = ~np.isnan(dep)
    from_shore_m = ndimage.distance_transform_edt(inside) * float(g["cell_m"])
    ys, xs = np.nonzero(inside & (from_shore_m >= 300))
    x = float(g["x0"]) + xs * float(g["cell_m"])
    y = float(g["y0"]) + ys * float(g["cell_m"])
    lon = x / float(g["kx"]) + float(g["lon0"])
    lat = y / float(g["ky"]) + float(g["lat0"])
    return lon, lat


def search(start, end):
    items, body = [], {"collections": ["landsat-c2-l2"], "bbox": BBOX, "datetime": f"{start}/{end}", "limit": 200,
                       "query": {"eo:cloud_cover": {"lt": 60}, "platform": {"in": ["landsat-8", "landsat-9"]}}}
    while True:
        d = http_json(STAC, body)
        items += d["features"]
        nxt = next((l for l in d.get("links", []) if l.get("rel") == "next"), None)
        if not nxt:
            return items
        body = nxt.get("body") or body
        if not nxt.get("body"):
            return items


def read_scene(item, lon, lat, token):
    a = item["assets"]
    st_url, qa_url = a["lwir11"]["href"] + "?" + token, a["qa_pixel"]["href"] + "?" + token
    with rasterio.open(st_url) as st, rasterio.open(qa_url) as qa:
        xs, ys = warp_transform("EPSG:4326", st.crs, list(lon), list(lat))
        st_v = np.array([v[0] for v in st.sample(zip(xs, ys))], dtype=float)
        qa_v = np.array([v[0] for v in qa.sample(zip(xs, ys))], dtype=np.int64)
    water = (qa_v >> 7) & 1
    bad = ((qa_v >> 1) & 1) | ((qa_v >> 3) & 1) | ((qa_v >> 4) & 1) | ((qa_v >> 2) & 1)
    ok = (st_v > 0) & (water == 1) & (bad == 0)
    t_c = st_v[ok] * 0.00341802 + 149.0 - 273.15
    t_c = t_c[(t_c > -5) & (t_c < 40)]
    return t_c


def main(start_year=2013):
    have = {}
    if os.path.exists(OUT):
        have = {r["scene"]: r for r in csv.DictReader(open(OUT))}
    lon, lat = sample_points()
    # one point per ~60 m is plenty and keeps reads fast
    keep = np.arange(len(lon))[:: max(1, len(lon) // 400)]
    lon, lat = lon[keep], lat[keep]
    token = http_json(TOKEN)["token"]
    items = []
    for y in range(start_year, dt.date.today().year + 1):
        items += [i for i in search(f"{y}-05-01T00:00:00Z", f"{y}-10-31T23:59:59Z") if i["id"] not in have]
    print(f"{len(items)} new scenes, {len(lon)} open-water sample points")
    rows = list(have.values())
    for n, it in enumerate(sorted(items, key=lambda i: i["properties"]["datetime"])):
        try:
            t = read_scene(it, lon, lat, token)
        except Exception as e:
            print("  skip", it["id"], e)
            continue
        when = it["properties"]["datetime"]
        row = {"date": when[:10], "time_utc": when[11:16], "scene": it["id"], "n_pixels": int(len(t)),
               "median_c": round(float(np.median(t)), 2) if len(t) else "", "p25_c": round(float(np.percentile(t, 25)), 2) if len(t) else "",
               "p75_c": round(float(np.percentile(t, 75)), 2) if len(t) else ""}
        rows.append(row)
        if n % 10 == 0:
            print(f"  {n}/{len(items)} {row['date']} n={row['n_pixels']} median={row['median_c']}")
    rows.sort(key=lambda r: r["date"])
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS)
        w.writeheader()
        w.writerows(rows)
    compare(rows)


def compare(rows, min_pixels=60):
    model = {r["date"]: float(r["water_temp_f"]) for r in csv.DictReader(open(os.path.join(D, "derived", "daily_conditions.csv")))}
    pairs = []
    for r in rows:
        if r["median_c"] == "" or int(r["n_pixels"]) < min_pixels or r["date"] not in model:
            continue
        sat = float(r["median_c"])
        if float(r["p75_c"]) - float(r["p25_c"]) > 3:  # patchy cloud / haze contamination
            continue
        pairs.append((r["date"], sat, (model[r["date"]] - 32) / 1.8))
    if not pairs:
        print("no usable scenes")
        return
    sat = np.array([p[1] for p in pairs])
    mod = np.array([p[2] for p in pairs])
    diff = mod - sat
    by_month = {}
    for (d, s, m) in pairs:
        by_month.setdefault(int(d[5:7]), []).append(m - s)
    out = {"n_scenes": len(pairs), "years": f"{pairs[0][0][:4]}-{pairs[-1][0][:4]}",
           "rmse_c": round(float(np.sqrt(np.mean(diff ** 2))), 2), "bias_model_minus_sat_c": round(float(diff.mean()), 2),
           "mae_c": round(float(np.mean(np.abs(diff))), 2), "r": round(float(np.corrcoef(sat, mod)[0, 1]), 3),
           "pct_within_2c": round(float(np.mean(np.abs(diff) <= 2) * 100), 1),
           "bias_by_month_c": {str(m): round(float(np.mean(v)), 2) for m, v in sorted(by_month.items())},
           "note": "Landsat measures the skin temperature (top ~mm) around 11:30 local; the model estimates a daily "
                   "mean surface temperature, so ~0.5-1.5 C differences on calm sunny days are expected."}
    os.makedirs(os.path.join(D, "quality"), exist_ok=True)
    json.dump(out, open(os.path.join(D, "quality", "landsat_vs_model.json"), "w"), indent=1)
    print(json.dumps(out, indent=1))


if __name__ == "__main__":
    main(int(sys.argv[1]) if len(sys.argv) > 1 else 2013)
