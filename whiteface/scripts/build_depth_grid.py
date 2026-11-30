#!/usr/bin/env python3
"""Interpolate the DNR depth contours into a depth grid and find fishing structure.

Inputs : data/gis/whiteface_contours.geojson, data/gis/whiteface_outline.geojson
         (MN DNR "Lake Bathymetric Outlines, Contours, and DEM", from the 1997 lake map)
Outputs: data/gis/depth_grid.npz       depth (ft, positive down) on a 20 m grid, plus slope
         data/gis/structure.geojson    drop-offs, humps, flats as points with attributes
         data/gis/depth_map.png        quick-look map
         data/quality/depth_grid_check.json  area-by-depth vs the independent USGS hypsography
Needs numpy, scipy, matplotlib (offline step; outputs are committed).
"""
import csv
import json
import math
import os

import numpy as np
from matplotlib.path import Path
from scipy.interpolate import griddata
from scipy import ndimage

D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")
G = os.path.join(D, "gis")
LAT0, LON0 = 47.30, -92.17
KX = 111320 * math.cos(math.radians(LAT0))
KY = 110540
CELL = 20.0  # metres
FT = 3.28084


def to_xy(lon, lat):
    return (np.asarray(lon) - LON0) * KX, (np.asarray(lat) - LAT0) * KY


def to_lonlat(x, y):
    return x / KX + LON0, y / KY + LAT0


def main():
    contours = json.load(open(os.path.join(G, "whiteface_contours.geojson")))["features"]
    outline = json.load(open(os.path.join(G, "whiteface_outline.geojson")))["features"]

    pts, vals = [], []
    for f in contours:
        depth = f["properties"]["abs_depth"]
        if depth < 0:          # island outlines are tagged -2; treat as shoreline (0 ft)
            depth = 0
        geom = f["geometry"]
        lines = geom["coordinates"] if geom["type"] == "MultiLineString" else [geom["coordinates"]]
        for line in lines:
            arr = np.array(line)
            # densify long segments so interpolation follows the line
            for (x1, y1), (x2, y2) in zip(arr[:-1], arr[1:]):
                n = max(1, int(math.hypot((x2 - x1) * KX, (y2 - y1) * KY) / 15))
                for t in np.linspace(0, 1, n, endpoint=False):
                    pts.append((x1 + t * (x2 - x1), y1 + t * (y2 - y1)))
                    vals.append(depth)
    pts = np.array(pts)
    px, py = to_xy(pts[:, 0], pts[:, 1])
    vals = np.array(vals, dtype=float)

    lake = [f for f in outline if f["properties"]["island"] == "N"][0]
    rings = lake["geometry"]["coordinates"]
    islands = [f["geometry"]["coordinates"][0] for f in outline if f["properties"]["island"] == "Y"]

    ox, oy = to_xy(np.array(rings[0])[:, 0], np.array(rings[0])[:, 1])
    xs = np.arange(ox.min(), ox.max() + CELL, CELL)
    ys = np.arange(oy.min(), oy.max() + CELL, CELL)
    gx, gy = np.meshgrid(xs, ys)
    flat = np.c_[gx.ravel(), gy.ravel()]

    inside = Path(np.c_[ox, oy]).contains_points(flat)
    for ring in rings[1:] + islands:
        rx, ry = to_xy(np.array(ring)[:, 0], np.array(ring)[:, 1])
        inside &= ~Path(np.c_[rx, ry]).contains_points(flat)
    inside = inside.reshape(gx.shape)

    depth = griddata(np.c_[px, py], vals, (gx, gy), method="linear")
    near = griddata(np.c_[px, py], vals, (gx, gy), method="nearest")
    depth = np.where(np.isnan(depth), near, depth)
    depth = ndimage.gaussian_filter(depth, 1.0)  # soften triangulation facets
    depth[~inside] = np.nan

    # Slope in ft of depth per 100 ft horizontal
    dzdy, dzdx = np.gradient(np.nan_to_num(depth, nan=0.0), CELL * FT)
    slope = np.hypot(dzdx, dzdy) * 100
    slope[~inside] = np.nan

    np.savez_compressed(os.path.join(G, "depth_grid.npz"), depth_ft=depth.astype(np.float32),
                        slope_ft_per_100ft=slope.astype(np.float32), x0=xs[0], y0=ys[0], cell_m=CELL,
                        lat0=LAT0, lon0=LON0, kx=KX, ky=KY)

    # --- Quality check: area by depth vs USGS hypsography (independent source)
    cell_area = CELL * CELL
    total = np.sum(inside) * cell_area
    usgs = [(float(r[1]), float(r[2])) for r in csv.reader(open(os.path.join(D, "raw", "usgs", "whiteface_hypsography.csv")))]
    usgs_total = usgs[0][1]
    check = {"grid_area_km2": round(total / 1e6, 2), "usgs_area_km2": round(usgs_total / 1e6, 2), "by_depth": []}
    for m, a in usgs[:10]:
        ft = m * FT
        g = np.nansum(depth >= ft) * cell_area
        check["by_depth"].append({"depth_ft": round(ft, 1), "grid_pct": round(100 * g / total, 1),
                                  "usgs_pct": round(100 * a / usgs_total, 1)})
    check["max_abs_diff_pct"] = max(abs(r["grid_pct"] - r["usgs_pct"]) for r in check["by_depth"])
    os.makedirs(os.path.join(D, "quality"), exist_ok=True)
    json.dump(check, open(os.path.join(D, "quality", "depth_grid_check.json"), "w"), indent=1)

    # --- Structure
    feats = []

    def add(kind, iy, ix, **props):
        lon, lat = to_lonlat(xs[ix], ys[iy])
        feats.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": [round(lon, 6), round(lat, 6)]},
                      "properties": {"kind": kind, "depth_ft": round(float(depth[iy, ix]), 1), **props}})

    # Drop-offs: steepest edges in the walleye zone (6-22 ft), thinned to one per ~150 m
    zone = inside & (depth >= 6) & (depth <= 22)
    s = np.where(zone, slope, 0)
    thr = np.nanpercentile(slope[zone], 90)
    peaks = (s == ndimage.maximum_filter(s, size=int(150 / CELL))) & (s >= thr)
    for iy, ix in zip(*np.nonzero(peaks)):
        add("drop-off", iy, ix, slope_ft_per_100ft=round(float(slope[iy, ix]), 1))

    # Humps: local shallow spots at least 4 ft shallower than water ~150 m around them
    dfill = np.where(inside, depth, np.nan)
    surround = ndimage.generic_filter(np.nan_to_num(dfill, nan=-1), lambda w: np.max(w), size=int(300 / CELL))
    local_min = (dfill == ndimage.minimum_filter(np.nan_to_num(dfill, nan=99), size=int(150 / CELL)))
    humps = inside & local_min & (surround - dfill >= 4) & (dfill >= 3)
    lab, n = ndimage.label(humps)
    for i in range(1, n + 1):
        iy, ix = [int(v.mean()) for v in np.nonzero(lab == i)]
        if inside[iy, ix]:
            add("hump", iy, ix, rise_ft=round(float(surround[iy, ix] - depth[iy, ix]), 1))

    # Old river channel: deepest 5% of the lake (the flooded Whiteface River bed)
    chan = inside & (depth >= np.nanpercentile(depth[inside], 95))
    lab, n = ndimage.label(chan)
    for i in range(1, n + 1):
        cells = np.nonzero(lab == i)
        if len(cells[0]) * cell_area < 20000:
            continue
        k = np.argmax(depth[cells])
        add("deep channel / hole", cells[0][k], cells[1][k], area_acres=round(len(cells[0]) * cell_area / 4046.9, 1))

    # Flats: large areas 4-10 ft with low slope (spring/fall and stained-water daytime feeding)
    flats = inside & (depth >= 4) & (depth <= 10) & (slope < np.nanpercentile(slope[inside], 40))
    lab, n = ndimage.label(ndimage.binary_opening(flats, iterations=2))
    for i in range(1, n + 1):
        cells = np.nonzero(lab == i)
        a = len(cells[0]) * cell_area / 4046.9
        if a >= 20:
            add("flat", int(cells[0].mean()), int(cells[1].mean()), area_acres=round(a, 1))

    json.dump({"type": "FeatureCollection", "features": feats}, open(os.path.join(G, "structure.geojson"), "w"))

    # --- Quick-look map
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    fig, ax = plt.subplots(figsize=(10, 10), dpi=110)
    im = ax.imshow(depth, origin="lower", extent=[xs[0], xs[-1], ys[0], ys[-1]], cmap="Blues", vmin=0, vmax=35)
    ax.contour(gx, gy, np.nan_to_num(depth, nan=-1), levels=[5, 10, 15, 20, 25, 30], colors="k", linewidths=0.3)
    style = {"drop-off": ("v", "#d62728"), "hump": ("^", "#ff7f0e"), "deep channel / hole": ("s", "#4b0082"), "flat": ("o", "#2ca02c")}
    for kind, (mk, col) in style.items():
        sel = [f for f in feats if f["properties"]["kind"] == kind]
        if sel:
            xy = np.array([to_xy(*f["geometry"]["coordinates"]) for f in sel])
            ax.scatter(xy[:, 0], xy[:, 1], marker=mk, c=col, s=18, label=f"{kind} ({len(sel)})", edgecolors="none")
    ax.legend(loc="lower left")
    ax.set_title("Whiteface Reservoir: depth (ft) and structure (from MN DNR contours, 1997)")
    ax.set_xticks([]), ax.set_yticks([])
    fig.colorbar(im, ax=ax, shrink=0.6, label="depth (ft)")
    fig.savefig(os.path.join(G, "depth_map.png"), bbox_inches="tight")

    from collections import Counter
    print("grid", depth.shape, "cells in lake", int(inside.sum()), "max depth %.1f ft" % np.nanmax(depth))
    print("structure:", Counter(f["properties"]["kind"] for f in feats))
    print("check:", json.dumps(check))


if __name__ == "__main__":
    main()
