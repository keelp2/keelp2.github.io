#!/usr/bin/env python3
"""Download MN DNR ice-out and ice-in records for lakes within 60 km of Whiteface (1980 -> this year)."""
import csv
import datetime as dt
import json
import math
import os
import time
import urllib.request

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "raw", "ice_out",
                   "dnr_ice_out_within_60km.csv")
LAT, LON = 47.325, -92.146
URL = "https://maps.dnr.state.mn.us/cgi-bin/climatology/ice_{}_by_year.cgi?year={}"


def km(lat, lon):
    k = math.cos(math.radians(LAT))
    return math.hypot((lat - LAT) * 111.0, (lon - LON) * 111.0 * k)


def main(kind="out"):
    out_path = OUT if kind == "out" else OUT.replace("ice_out_within", "ice_in_within")
    rows = []
    for y in range(1980, dt.date.today().year + 1):
        for attempt in range(3):
            try:
                d = json.load(urllib.request.urlopen(URL.format(kind, y), timeout=60))
                break
            except Exception:
                time.sleep(5)
        else:
            raise RuntimeError(f"ice-out {y} failed")
        for r in (d.get("results") or []):
            dist = km(r["lat"], r["lon"])
            if dist <= 60 and r.get(f"ice_{kind}_date"):
                rows.append(dict(year=y, id=r["id"], name=r["name"], km=round(dist, 1), **{f"ice_{kind}": r[f"ice_{kind}_date"]}))
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with open(out_path, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=["year", "id", "name", "km", f"ice_{kind}"])
        w.writeheader()
        w.writerows(rows)
    print(f"{len(rows)} ice-{kind} records -> {out_path}")


if __name__ == "__main__":
    main("out")
    main("in")
