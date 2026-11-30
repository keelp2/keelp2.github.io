#!/usr/bin/env python3
"""Map floating / emergent vegetation (lily pads, wild rice, bulrush, bog edges) on Whiteface from Sentinel-2.

Method: for clear late-summer scenes (Jul 15 - Sep 10, < 1% cloud over the lake), compute NDVI =
(NIR B08 - red B04) / (NIR + red) at 10 m inside the DNR lake outline (islands and 20 m shoreline buffer
removed, to avoid mixed land pixels). Open water has NDVI < 0; floating/emergent plants are > 0.2.
A pixel counts as vegetated if NDVI > 0.2 in at least 60% of scenes (persistent beds, not scum or glint).
Submerged weeds are NOT visible through Whiteface's tea-stained water (Secchi ~4 ft).

Outputs: data/app/vegetation.png (+ vegetation_meta.json) for the map; data/gis/vegetation_beds.geojson
(bed centroids >= 0.5 acre, with area and depth); data/quality/vegetation_check.json.
Needs numpy, scipy, rasterio, matplotlib, Pillow.
"""
import json
import os
import urllib.request

import numpy as np
import rasterio
from matplotlib.path import Path
from PIL import Image
from rasterio.warp import transform
from scipy import ndimage

D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")
STAC = "https://earth-search.aws.element84.com/v1/search"
BBOX = [-92.27, 47.245, -92.06, 47.375]
THRESH, PERSIST = 0.2, 0.6


def scenes():
    body = {"collections": ["sentinel-2-l2a"], "bbox": BBOX, "limit": 300,
            "datetime": "2019-07-15T00:00:00Z/2026-09-10T23:59:59Z", "query": {"eo:cloud_cover": {"lt": 5}}}
    req = urllib.request.Request(STAC, data=json.dumps(body).encode(), headers={"Content-Type": "application/json"})
    items = json.load(urllib.request.urlopen(req, timeout=90))["features"]
    keep = [i for i in items if (i["properties"]["datetime"][5:10] >= "07-15" and i["properties"]["datetime"][5:10] <= "09-10")]
    seen, out = set(), []
    for i in sorted(keep, key=lambda i: i["properties"]["datetime"], reverse=True):
        d = i["properties"]["datetime"][:10]
        if d not in seen:
            seen.add(d)
            out.append(i)
    return out


def main():
    o = json.load(open(os.path.join(D, "gis", "whiteface_outline.geojson")))["features"]
    lake = [f for f in o if f["properties"]["island"] == "N"][0]["geometry"]["coordinates"]
    islands = [f["geometry"]["coordinates"][0] for f in o if f["properties"]["island"] == "Y"]
    stack, grid = [], None
    for it in scenes():
        a = it["assets"]
        try:
            with rasterio.open(a["red"]["href"]) as src:
                xs, ys = transform("EPSG:4326", src.crs, [BBOX[0], BBOX[2]], [BBOX[1], BBOX[3]])
                win = rasterio.windows.from_bounds(min(xs), min(ys), max(xs), max(ys), src.transform).round_offsets().round_lengths()
                red = src.read(1, window=win).astype(float)
                tr, crs = src.window_transform(win), src.crs
            with rasterio.open(a["nir"]["href"]) as src:
                nir = src.read(1, window=win).astype(float)
            with rasterio.open(a["scl"]["href"]) as src:
                w2 = rasterio.windows.from_bounds(min(xs), min(ys), max(xs), max(ys), src.transform).round_offsets().round_lengths()
                scl = src.read(1, window=w2)
        except Exception as e:
            print("skip", it["id"], e)
            continue
        if grid is None:
            h, w = red.shape
            cols, rows = np.meshgrid(np.arange(w), np.arange(h))
            X, Y = rasterio.transform.xy(tr, rows.ravel(), cols.ravel())
            pts = np.c_[X, Y]

            def xy(ring):
                x, y = transform("EPSG:4326", crs, [p[0] for p in ring], [p[1] for p in ring])
                return np.c_[x, y]
            m = Path(xy(lake[0])).contains_points(pts)
            for ring in lake[1:] + islands:
                m &= ~Path(xy(ring)).contains_points(pts)
            inside = ndimage.binary_erosion(m.reshape(h, w), iterations=2)  # 20 m from shore
            grid = dict(tr=tr, crs=crs, shape=(h, w), inside=inside)
        if red.shape != grid["shape"]:
            continue
        sc = ndimage.zoom(scl, (red.shape[0] / scl.shape[0], red.shape[1] / scl.shape[1]), order=0)[:red.shape[0], :red.shape[1]]
        cloud = np.isin(sc, [3, 8, 9, 10]) & grid["inside"]
        if cloud.sum() > 0.01 * grid["inside"].sum():
            continue
        ndvi = (nir - red) / np.maximum(nir + red, 1)
        stack.append(np.where(grid["inside"], ndvi, np.nan))
        print(it["properties"]["datetime"][:10], "used")
        if len(stack) >= 12:
            break
    if len(stack) < 3:
        print("not enough clear scenes:", len(stack))
        return
    S = np.array(stack)
    frac = np.nanmean(S > THRESH, axis=0)
    veg = grid["inside"] & (frac >= PERSIST)
    veg = ndimage.binary_opening(veg, iterations=1)
    cell_acres = 100 / 4046.86
    lake_acres = grid["inside"].sum() * cell_acres

    # PNG overlay in lat/lon bounds (reproject pixel centers' bbox corners)
    h, w = grid["shape"]
    rgba = np.zeros((h, w, 4), np.uint8)
    rgba[veg] = (46, 139, 87, 210)
    Image.fromarray(rgba).resize((w * 2, h * 2), Image.NEAREST).save(os.path.join(D, "app", "vegetation.png"), optimize=True)
    left, top = grid["tr"] * (0, 0)
    right, bottom = grid["tr"] * (w, h)
    lons, lats = transform(grid["crs"], "EPSG:4326", [left, right], [bottom, top])
    json.dump({"bounds": [[lats[0], lons[0]], [lats[1], lons[1]]], "n_scenes": len(stack),
               "note": "Floating/emergent vegetation from Sentinel-2 NDVI (10 m), late summer. Submerged weeds not visible."},
              open(os.path.join(D, "app", "vegetation_meta.json"), "w"))

    # beds -> centroids with depth from the DNR grid
    g = np.load(os.path.join(D, "gis", "depth_grid.npz"))
    dep = g["depth_ft"]
    lab, n = ndimage.label(veg)
    feats = []
    for i in range(1, n + 1):
        cells = np.nonzero(lab == i)
        area = len(cells[0]) * cell_acres
        if area < 0.5:
            continue
        cy, cx = cells[0].mean(), cells[1].mean()
        x, y = grid["tr"] * (cx + 0.5, cy + 0.5)
        lon, lat = transform(grid["crs"], "EPSG:4326", [x], [y])
        gx = int(round(((lon[0] - float(g["lon0"])) * float(g["kx"]) - float(g["x0"])) / float(g["cell_m"])))
        gy = int(round(((lat[0] - float(g["lat0"])) * float(g["ky"]) - float(g["y0"])) / float(g["cell_m"])))
        d = float(dep[gy, gx]) if 0 <= gy < dep.shape[0] and 0 <= gx < dep.shape[1] and not np.isnan(dep[gy, gx]) else None
        feats.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": [round(lon[0], 6), round(lat[0], 6)]},
                      "properties": {"kind": "weed bed", "area_acres": round(area, 1), "depth_ft": round(d, 1) if d is not None else 2.0,
                                     "persistence": round(float(frac[cells].mean()), 2)}})
    json.dump({"type": "FeatureCollection", "features": feats}, open(os.path.join(D, "gis", "vegetation_beds.geojson"), "w"))
    depths = [f["properties"]["depth_ft"] for f in feats]
    chk = {"n_scenes": len(stack), "vegetated_acres": round(float(veg.sum() * cell_acres)), "lake_acres_analyzed": round(float(lake_acres)),
           "pct_of_lake": round(float(100 * veg.sum() / grid["inside"].sum()), 1), "n_beds_half_acre_plus": len(feats),
           "bed_depth_ft_median": round(float(np.median(depths)), 1) if depths else None,
           "pct_beds_shallower_than_8ft": round(100 * float(np.mean(np.array(depths) < 8)), 0) if depths else None,
           "sanity": "Floating/emergent plants should be in shallow water; most beds deeper than ~8 ft would indicate false positives."}
    os.makedirs(os.path.join(D, "quality"), exist_ok=True)
    json.dump(chk, open(os.path.join(D, "quality", "vegetation_check.json"), "w"), indent=1)
    print(json.dumps(chk, indent=1))


if __name__ == "__main__":
    main()
