#!/usr/bin/env python3
"""Observed ice-out on Whiteface from Sentinel-2 (2017 -> now).

For every spring scene (Mar 10 - Jun 10) the Sentinel-2 scene classification (SCL, 20 m) is read over
open water at least 100 m from shore: class 11 = snow/ice, 6 = water; clouds (3, 8, 9, 10) are masked.
Scenes with < 60% of the lake visible are skipped. Ice-out = first scene with < 10% ice after the last
scene with > 50% ice; the uncertainty is the gap between those two scenes.

Outputs: data/processed/ice_out_satellite_scenes.csv (every scene), data/processed/ice_out_satellite.csv
(one row per year), data/quality/ice_out_satellite_check.json (vs DNR records).
Needs numpy, scipy, rasterio, matplotlib. Usage: python scripts/satellite_ice_out.py [first_year]
"""
import csv
import datetime as dt
import json
import os
import sys
import urllib.request

import numpy as np
import rasterio
from matplotlib.path import Path
from rasterio.warp import transform
from scipy import ndimage

D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")
STAC = "https://earth-search.aws.element84.com/v1/search"
BBOX = [-92.27, 47.245, -92.06, 47.375]
SCENES = os.path.join(D, "processed", "ice_out_satellite_scenes.csv")


def search(year):
    body = {"collections": ["sentinel-2-l2a"], "bbox": BBOX, "limit": 200,
            "datetime": f"{year}-03-10T00:00:00Z/{year}-06-10T23:59:59Z", "query": {"eo:cloud_cover": {"lt": 70}}}
    req = urllib.request.Request(STAC, data=json.dumps(body).encode(), headers={"Content-Type": "application/json"})
    return json.load(urllib.request.urlopen(req, timeout=90))["features"]


_mask_cache = {}


def lake_mask(crs, tr, shape):
    key = (str(crs), tuple(tr)[:6], shape)
    if key in _mask_cache:
        return _mask_cache[key]
    o = json.load(open(os.path.join(D, "gis", "whiteface_outline.geojson")))["features"]
    lake = [f for f in o if f["properties"]["island"] == "N"][0]["geometry"]["coordinates"]
    islands = [f["geometry"]["coordinates"][0] for f in o if f["properties"]["island"] == "Y"]
    h, w = shape
    cols, rows = np.meshgrid(np.arange(w), np.arange(h))
    X, Y = rasterio.transform.xy(tr, rows.ravel(), cols.ravel())
    pts = np.c_[X, Y]

    def xy(ring):
        x, y = transform("EPSG:4326", crs, [p[0] for p in ring], [p[1] for p in ring])
        return np.c_[x, y]
    m = Path(xy(lake[0])).contains_points(pts)
    for ring in lake[1:] + islands:
        m &= ~Path(xy(ring)).contains_points(pts)
    m = ndimage.binary_erosion(m.reshape(h, w), iterations=5)  # 5 x 20 m = 100 m from shore
    _mask_cache[key] = m
    return m


def read_scene(item):
    href = item["assets"]["scl"]["href"]
    with rasterio.open(href) as src:
        xs, ys = transform("EPSG:4326", src.crs, [BBOX[0], BBOX[2]], [BBOX[1], BBOX[3]])
        win = rasterio.windows.from_bounds(min(xs), min(ys), max(xs), max(ys), src.transform).round_offsets().round_lengths()
        scl = src.read(1, window=win)
        m = lake_mask(src.crs, src.window_transform(win), scl.shape)
    v = scl[m]
    clear = ~np.isin(v, [0, 1, 3, 8, 9, 10])
    if clear.mean() < 0.6:
        return None
    vv = v[clear]
    return {"visible_pct": round(100 * clear.mean()), "ice_pct": round(100 * float(np.mean(vv == 11)), 1),
            "water_pct": round(100 * float(np.mean(vv == 6)), 1)}


def ice_out_from(rows):
    rows = sorted(rows, key=lambda r: r["date"])
    last_ice = None
    for r in rows:
        if float(r["ice_pct"]) > 50:
            last_ice = r
    if not last_ice:
        return None
    after = [r for r in rows if r["date"] > last_ice["date"] and float(r["ice_pct"]) < 10]
    if not after:
        return None
    a, b = dt.date.fromisoformat(last_ice["date"]), dt.date.fromisoformat(after[0]["date"])
    mid = a + (b - a) / 2
    return {"year": b.year, "ice_out": mid.isoformat(), "last_ice": a.isoformat(), "first_open": b.isoformat(),
            "uncertainty_days": round((b - a).days / 2, 1)}


def main(first_year=2017):
    have = {}
    if os.path.exists(SCENES):
        have = {(r["date"], r["scene"]): r for r in csv.DictReader(open(SCENES))}
    rows = list(have.values())
    seen = {k[1] for k in have}
    for y in range(first_year, dt.date.today().year + 1):
        for it in search(y):
            if it["id"] in seen:
                continue
            try:
                r = read_scene(it)
            except Exception as e:
                print("skip", it["id"], e)
                continue
            seen.add(it["id"])
            row = {"date": it["properties"]["datetime"][:10], "scene": it["id"],
                   **(r or {"visible_pct": "", "ice_pct": "", "water_pct": ""})}
            rows.append(row)
        print(y, "scenes:", sum(r["date"].startswith(str(y)) for r in rows))
    os.makedirs(os.path.dirname(SCENES), exist_ok=True)
    with open(SCENES, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=["date", "scene", "visible_pct", "ice_pct", "water_pct"])
        w.writeheader()
        w.writerows(sorted(rows, key=lambda r: r["date"]))
    usable = [r for r in rows if r["ice_pct"] != ""]
    years = sorted({r["date"][:4] for r in usable})
    out = [x for x in (ice_out_from([r for r in usable if r["date"].startswith(y)]) for y in years) if x]
    with open(os.path.join(D, "processed", "ice_out_satellite.csv"), "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=["year", "ice_out", "last_ice", "first_open", "uncertainty_days"])
        w.writeheader()
        w.writerows(out)
    # validate vs DNR ice-out (Whiteface where recorded, else Loon Lake)
    obs = {}
    for x in csv.DictReader(open(os.path.join(D, "raw", "ice_out", "dnr_ice_out_within_60km.csv"))):
        if x["id"] in ("69037500", "69042600"):
            d = dt.date.fromisoformat(x["ice_out"])
            k = "wf" if x["id"] == "69037500" else "loon"
            obs.setdefault(d.year, {})[k] = min(d, obs.get(d.year, {}).get(k, d))
    cmp = []
    for r in out:
        y = int(r["year"])
        if y in obs:
            o = obs[y].get("wf") or obs[y]["loon"]
            cmp.append({"year": y, "satellite": r["ice_out"], "dnr": o.isoformat(), "diff_days": (dt.date.fromisoformat(r["ice_out"]) - o).days,
                        "satellite_uncertainty_days": r["uncertainty_days"], "dnr_lake": "Whiteface" if "wf" in obs[y] else "Loon"})
    res = {"years": out, "vs_dnr": cmp}
    if cmp:
        e = [abs(c["diff_days"]) for c in cmp]
        res["mae_days"] = round(sum(e) / len(e), 1)
        res["bias_days"] = round(sum(c["diff_days"] for c in cmp) / len(cmp), 1)
    os.makedirs(os.path.join(D, "quality"), exist_ok=True)
    json.dump(res, open(os.path.join(D, "quality", "ice_out_satellite_check.json"), "w"), indent=1)
    print(json.dumps(res, indent=1))


if __name__ == "__main__":
    main(int(sys.argv[1]) if len(sys.argv) > 1 else 2017)
