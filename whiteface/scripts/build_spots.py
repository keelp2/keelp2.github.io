#!/usr/bin/env python3
"""Add boat distances from each ramp to every structure spot, and give spots names.

Boat distance is the shortest path through water (cells at least 2 ft deep on the 20 m depth
grid, 8-way moves), so it follows the arms and goes around peninsulas.
Inputs : data/gis/depth_grid.npz, data/gis/structure.geojson, data/gis/access_sites.geojson
Outputs: data/gis/structure.geojson (updated in place), data/gis/ramps.geojson
Needs numpy (offline step).
"""
import heapq
import json
import math
import os

import numpy as np

G = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "gis")
MILE = 1609.34


def main():
    g = np.load(os.path.join(G, "depth_grid.npz"))
    dep = g["depth_ft"]
    x0, y0, cell = float(g["x0"]), float(g["y0"]), float(g["cell_m"])
    lat0, lon0, kx, ky = float(g["lat0"]), float(g["lon0"]), float(g["kx"]), float(g["ky"])
    water = ~np.isnan(dep) & (np.nan_to_num(dep) >= 2)
    H, W = dep.shape

    def cell_of(lon, lat):
        ix = int(round(((lon - lon0) * kx - x0) / cell))
        iy = int(round(((lat - lat0) * ky - y0) / cell))
        return iy, ix

    def nearest_water(iy, ix):
        ys, xs = np.nonzero(water)
        k = np.argmin((ys - iy) ** 2 + (xs - ix) ** 2)
        return int(ys[k]), int(xs[k])

    def dijkstra(src):
        dist = np.full(dep.shape, np.inf)
        dist[src] = 0
        pq = [(0.0, src)]
        steps = [(dy, dx, math.hypot(dy, dx)) for dy in (-1, 0, 1) for dx in (-1, 0, 1) if dy or dx]
        while pq:
            d, (y, x) = heapq.heappop(pq)
            if d > dist[y, x]:
                continue
            for dy, dx, c in steps:
                ny, nx = y + dy, x + dx
                if 0 <= ny < H and 0 <= nx < W and water[ny, nx]:
                    nd = d + c
                    if nd < dist[ny, nx]:
                        dist[ny, nx] = nd
                        heapq.heappush(pq, (nd, (ny, nx)))
        return dist * cell / MILE

    acc = json.load(open(os.path.join(G, "access_sites.geojson")))["features"]
    ramps = []
    for f in acc:
        name = "South ramp (MN Power, Blais Rd)" if "(S)" in f["properties"]["access_name"] else "North ramp (USFS campground)"
        lon, lat = f["geometry"]["coordinates"]
        ramps.append({"name": name, "lon": lon, "lat": lat,
                      "dist": dijkstra(nearest_water(*cell_of(lon, lat)))})
    json.dump({"type": "FeatureCollection", "features": [
        {"type": "Feature", "geometry": {"type": "Point", "coordinates": [r["lon"], r["lat"]]},
         "properties": {"name": r["name"], "kind": "ramp"}} for r in ramps]},
        open(os.path.join(G, "ramps.geojson"), "w"))

    st = json.load(open(os.path.join(G, "structure.geojson")))
    counters = {}
    for f in st["features"]:
        p = f["properties"]
        iy, ix = nearest_water(*cell_of(*f["geometry"]["coordinates"]))
        p["boat_miles"] = {}
        for r in ramps:
            d = r["dist"][iy, ix]
            p["boat_miles"][r["name"]] = None if not np.isfinite(d) else round(float(d), 2)
        near = min((v, k) for k, v in p["boat_miles"].items() if v is not None)
        p["nearest_ramp"], p["nearest_ramp_miles"] = near[1], near[0]
        short = {"drop-off": "D", "hump": "H", "deep channel / hole": "C", "flat": "F"}[p["kind"]]
        counters[short] = counters.get(short, 0) + 1
        p["id"] = f"{short}{counters[short]}"
    # strength: percentile rank within each kind (steepness / rise / area), 0..1
    metric = {"drop-off": "slope_ft_per_100ft", "hump": "rise_ft", "flat": "area_acres", "deep channel / hole": "area_acres"}
    for kind, key in metric.items():
        fs = [f for f in st["features"] if f["properties"]["kind"] == kind]
        vals = sorted(f["properties"].get(key) or 0 for f in fs)
        for f in fs:
            v = f["properties"].get(key) or 0
            f["properties"]["strength"] = round(sum(x <= v for x in vals) / len(vals), 2) if len(vals) > 1 else 1.0
    json.dump(st, open(os.path.join(G, "structure.geojson"), "w"))
    for r in ramps:
        reach = [f["properties"]["boat_miles"][r["name"]] for f in st["features"]]
        print(r["name"], "spots reachable:", sum(v is not None for v in reach), "median miles %.1f" % np.median([v for v in reach if v is not None]))


if __name__ == "__main__":
    main()
