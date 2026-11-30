#!/usr/bin/env python3
"""Download MN DNR ice-out records for lakes within 60 km of Whiteface (1980 -> this year)."""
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
URL = "https://maps.dnr.state.mn.us/cgi-bin/climatology/ice_out_by_year.cgi?year={}"


def km(lat, lon):
    k = math.cos(math.radians(LAT))
    return math.hypot((lat - LAT) * 111.0, (lon - LON) * 111.0 * k)


def main():
    rows = []
    for y in range(1980, dt.date.today().year + 1):
        for attempt in range(3):
            try:
                d = json.load(urllib.request.urlopen(URL.format(y), timeout=60))
                break
            except Exception:
                time.sleep(5)
        else:
            raise RuntimeError(f"ice-out {y} failed")
        for r in d["results"]:
            dist = km(r["lat"], r["lon"])
            if dist <= 60 and r.get("ice_out_date"):
                rows.append(dict(year=y, id=r["id"], name=r["name"], km=round(dist, 1), ice_out=r["ice_out_date"]))
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=["year", "id", "name", "km", "ice_out"])
        w.writeheader()
        w.writerows(rows)
    print(f"{len(rows)} ice-out records -> {OUT}")


if __name__ == "__main__":
    main()
