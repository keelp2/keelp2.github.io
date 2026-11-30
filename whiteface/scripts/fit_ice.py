#!/usr/bin/env python3
"""Fit the degree-day ice-out model (wf_models.ice_out_dates).

Calibration target: DNR ice-out dates for Whiteface (69037500) where recorded, otherwise
Loon Lake (69042600, 10.7 km away; Whiteface runs within about +-8 days of it).
Inputs : data/log/weather_daily.csv, data/raw/ice_out/dnr_ice_out_within_60km.csv
         (re-download: scripts/fetch_ice_out.py)
Output : data/models/ice_params.json
"""
import collections
import csv
import datetime as dt
import itertools
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wf_models import MODEL_DIR, f_to_c, ice_out_dates  # noqa: E402

D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")
GRID = itertools.product([0, 0.5, 1, 1.5, 2, 3], [40, 60, 80, 100, 120, 150, 200], [-4, -3, -2, -1])


def main():
    rows = [r for r in csv.DictReader(open(os.path.join(D, "log", "weather_daily.csv"))) if r["temperature_2m_mean"]]
    dates = [dt.date.fromisoformat(r["date"]) for r in rows]
    air = [f_to_c(float(r["temperature_2m_mean"])) for r in rows]
    io = collections.defaultdict(dict)
    for x in csv.DictReader(open(os.path.join(D, "raw", "ice_out", "dnr_ice_out_within_60km.csv"))):
        if x["id"] in ("69037500", "69042600"):
            d = dt.date.fromisoformat(x["ice_out"])
            k = "wf" if x["id"] == "69037500" else "loon"
            io[d.year][k] = min(d, io[d.year].get(k, d))
    obs = {y: (v.get("wf") or v["loon"]) for y, v in io.items() if y > dates[0].year}

    def errors(b, g, s, years):
        pr = ice_out_dates(dates, air, dict(beta=b, gamma=g, base=s))
        return [(pr[y] - obs[y]).days for y in years if y in pr]

    def mae(b, g, s, years):
        e = errors(b, g, s, years)
        return sum(abs(x) for x in e) / len(e) if len(e) >= len(years) - 1 else 99

    grid = list(GRID)
    years = sorted(obs)
    m, b, g, s = min((mae(b, g, s, years), b, g, s) for b, g, s in grid)
    train = [y for y in years if y < 2005]
    test = [y for y in years if y >= 2005]
    _, bt, gt, st = min((mae(b_, g_, s_, train), b_, g_, s_) for b_, g_, s_ in grid)
    e = errors(b, g, s, years)
    out = dict(beta=b, gamma=g, base=s, mae_days=round(m, 1),
               holdout_test_mae_days=round(mae(bt, gt, st, test), 1),
               n_years=len(e), bias_days=round(sum(e) / len(e), 1),
               pct_within_5_days=round(100 * sum(abs(x) <= 5 for x in e) / len(e)),
               calibration="DNR ice-out: Whiteface (2004-2015, 6 yrs) else Loon Lake 69042600 (10.7 km)")
    os.makedirs(MODEL_DIR, exist_ok=True)
    json.dump(out, open(os.path.join(MODEL_DIR, "ice_params.json"), "w"), indent=2)
    print(json.dumps(out, indent=2))


if __name__ == "__main__":
    main()
