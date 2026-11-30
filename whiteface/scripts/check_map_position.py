#!/usr/bin/env python3
"""Check the DNR depth map's position against Sentinel-2 (10 m) water masks.

For each clear summer scene: water = NDWI (green B03 vs near-infrared B08) > 0. Rasterize the DNR
lake outline (islands removed) onto the same 10 m grid, then search shifts of +-150 m (5 m steps)
for the one that best matches (intersection over union). A consistent shift across scenes means
the map is offset; scatter means it isn't (shoreline differences are then from water level,
bogs and vegetation, not position).
Output: data/quality/map_position.json. Needs numpy, scipy, rasterio, matplotlib.
"""
import json
import os
import urllib.request

import numpy as np
import rasterio
from matplotlib.path import Path
from rasterio.warp import transform
from scipy import ndimage

D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")
STAC = "https://earth-search.aws.element84.com/v1/search"
BBOX = [-92.27, 47.245, -92.06, 47.375]


def scenes(n=8):
    body = {"collections": ["sentinel-2-l2a"], "bbox": BBOX, "datetime": "2019-06-01T00:00:00Z/2026-09-20T00:00:00Z",
            "limit": 200, "query": {"eo:cloud_cover": {"lt": 2}}}
    req = urllib.request.Request(STAC, data=json.dumps(body).encode(), headers={"Content-Type": "application/json"})
    items = json.load(urllib.request.urlopen(req, timeout=90))["features"]
    items = [i for i in items if i["properties"]["datetime"][5:7] in ("06", "07", "08", "09")]
    seen, out = set(), []
    for i in sorted(items, key=lambda i: i["properties"]["eo:cloud_cover"]):
        d = i["properties"]["datetime"][:10]
        if d not in seen:
            seen.add(d)
            out.append(i)
    return out[:n]


def read_band(href, bounds_ll):
    with rasterio.open(href) as src:
        xs, ys = transform("EPSG:4326", src.crs, [bounds_ll[0], bounds_ll[2]], [bounds_ll[1], bounds_ll[3]])
        win = rasterio.windows.from_bounds(min(xs), min(ys), max(xs), max(ys), src.transform).round_offsets().round_lengths()
        return src.read(1, window=win).astype(float), src.window_transform(win), src.crs


def main():
    o = json.load(open(os.path.join(D, "gis", "whiteface_outline.geojson")))["features"]
    lake = [f for f in o if f["properties"]["island"] == "N"][0]["geometry"]["coordinates"]
    islands = [f["geometry"]["coordinates"][0] for f in o if f["properties"]["island"] == "Y"]
    results = []
    for it in scenes():
        a = it["assets"]
        try:
            g, tr, crs = read_band(a["green"]["href"], BBOX)
            nir, _, _ = read_band(a["nir"]["href"], BBOX)
            scl, trs, _ = read_band(a["scl"]["href"], BBOX)
        except Exception as e:
            print("skip", it["id"], e)
            continue
        h, w = g.shape
        scl = ndimage.zoom(scl, (h / scl.shape[0], w / scl.shape[1]), order=0)[:h, :w]
        cloud = np.isin(scl, [3, 8, 9, 10])
        if cloud.mean() > 0.01:
            continue
        water = ((g - nir) / np.maximum(g + nir, 1)) > 0
        cols, rows = np.meshgrid(np.arange(w), np.arange(h))
        X, Y = rasterio.transform.xy(tr, rows.ravel(), cols.ravel())
        pts = np.c_[X, Y]

        def to_xy(ring):
            x, y = transform("EPSG:4326", crs, [p[0] for p in ring], [p[1] for p in ring])
            return np.c_[x, y]
        dnr = Path(to_xy(lake[0])).contains_points(pts)
        for ring in lake[1:] + islands:
            dnr &= ~Path(to_xy(ring)).contains_points(pts)
        dnr = dnr.reshape(h, w)
        # restrict to the lake neighborhood, and to the main water body
        near = ndimage.binary_dilation(dnr, iterations=20)
        lab, _ = ndimage.label(water & near)
        main = lab == np.argmax(np.bincount(lab[dnr & water].ravel())) if (dnr & water).any() else water
        best = (-1, 0, 0)
        for dy in range(-15, 16):
            for dx in range(-15, 16):
                s = np.roll(np.roll(dnr, dy, 0), dx, 1)
                iou = (s & main).sum() / max((s | main)[near].sum(), 1)
                if iou > best[0]:
                    best = (iou, dx, dy)
        base = (dnr & main).sum() / max((dnr | main)[near].sum(), 1)
        edge = dnr ^ ndimage.binary_erosion(dnr)
        edge_s2 = main ^ ndimage.binary_erosion(main)
        dist = ndimage.distance_transform_edt(~edge) * 10
        d = dist[edge_s2 & near]
        # +dx = map must move east, +dy (rows) = map must move south
        r = {"date": it["properties"]["datetime"][:10], "iou_as_is": round(float(base), 3),
             "best_shift_east_m": best[1] * 10, "best_shift_north_m": -best[2] * 10, "iou_shifted": round(float(best[0]), 3),
             "shoreline_offset_median_m": round(float(np.median(d)), 1), "shoreline_offset_p90_m": round(float(np.percentile(d, 90)), 1)}
        print(r)
        results.append(r)
    if not results:
        print("no usable scenes")
        return
    e = np.array([r["best_shift_east_m"] for r in results])
    n = np.array([r["best_shift_north_m"] for r in results])
    out = {"scenes": results, "n_scenes": len(results),
           "shift_east_m": {"median": float(np.median(e)), "spread": float(np.percentile(e, 75) - np.percentile(e, 25))},
           "shift_north_m": {"median": float(np.median(n)), "spread": float(np.percentile(n, 75) - np.percentile(n, 25))},
           "shoreline_offset_median_m": float(np.median([r["shoreline_offset_median_m"] for r in results])),
           "method": "Sentinel-2 L2A NDWI > 0 water mask (10 m) vs DNR outline; shift search +-150 m, 10 m steps"}
    os.makedirs(os.path.join(D, "quality"), exist_ok=True)
    json.dump(out, open(os.path.join(D, "quality", "map_position.json"), "w"), indent=1)
    print(json.dumps({k: v for k, v in out.items() if k != "scenes"}, indent=1))


if __name__ == "__main__":
    main()
