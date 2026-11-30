#!/usr/bin/env python3
"""Fit the water temperature model to every measured surface temperature we have.

Inputs : data/log/weather_daily.csv (Open-Meteo, 1980-), data/raw/usgs/whiteface_obs.csv,
         data/processed/water_quality.csv
Needs : data/models/ice_params.json (from scripts/fit_ice.py)
Outputs: data/models/water_temp_params.json (params + validation stats)
         data/processed/surface_temp_observed.csv (the combined observations)
Needs numpy + scipy (offline only; the daily pipeline uses wf_models.py alone).
"""
import csv
import datetime as dt
import json
import os
import sys

import numpy as np
from scipy.optimize import differential_evolution

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wf_models import MODEL_DIR, f_to_c, load_params, simulate_with_ice  # noqa: E402

D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")


def load_weather():
    dates, air = [], []
    for r in csv.DictReader(open(os.path.join(D, "log", "weather_daily.csv"))):
        if r["temperature_2m_mean"] in ("", None):
            continue
        dates.append(dt.date.fromisoformat(r["date"]))
        air.append(f_to_c(float(r["temperature_2m_mean"])))
    return dates, np.array(air)


def load_obs():
    obs = {}
    for site, date, depth, temp, src in csv.reader(open(os.path.join(D, "raw", "usgs", "whiteface_obs.csv"))):
        if float(depth) <= 1.0:
            obs.setdefault(date, []).append(("usgs:" + src.strip('"'), float(temp)))
    for r in csv.DictReader(open(os.path.join(D, "processed", "water_quality.csv"))):
        if r["measure"] == "surface_temp_f":
            obs.setdefault(r["date"], []).append(("wqp:" + r["site"], f_to_c(float(r["value"]))))
    rows = []
    for date, vals in sorted(obs.items()):
        temps = [v for _, v in vals]
        rows.append((dt.date.fromisoformat(date), float(np.median(temps)), len(temps)))
    return rows


ICE = None


def main():
    global ICE
    ICE = load_params("ice_params.json")
    dates, air = load_weather()
    idx = {d: i for i, d in enumerate(dates)}
    obs = [(d, t, n) for d, t, n in load_obs() if d in idx and 3 <= d.month <= 11]
    with open(os.path.join(D, "processed", "surface_temp_observed.csv"), "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["date", "surface_temp_c", "surface_temp_f", "n_readings"])
        for d, t, n in obs:
            w.writerow([d, round(t, 2), round(t * 1.8 + 32, 1), n])
    oi = np.array([idx[d] for d, _, _ in obs])
    ot = np.array([t for _, t, _ in obs])
    years = np.array([d.year for d, _, _ in obs])
    names = ["a1", "a2", "a3", "a4", "a5", "a6"]
    bounds = [(-1, 2), (0.001, 0.5), (0.001, 0.5), (1, 50), (0, 2), (0, 1)]

    def err(x, mask):
        p = dict(zip(names, x))
        sim = np.array(simulate_with_ice(dates, air, p, ICE)[0])
        r = sim[oi[mask]] - ot[mask]
        return float(np.sqrt(np.mean(r ** 2)))

    def fit(mask, seed=1):
        res = differential_evolution(lambda x: err(x, mask), bounds, seed=seed, maxiter=35,
                                     popsize=12, tol=1e-6, polish=True)
        return res.x

    # Validation: fit on observations before 2012, test on 2012 and later (and the reverse)
    early, late = years < 2012, years >= 2012
    xa = fit(early)
    xb = fit(late)
    val = {
        "fit_pre2012_test_2012plus_rmse_c": round(err(xa, late), 2),
        "fit_2012plus_test_pre2012_rmse_c": round(err(xb, early), 2),
    }
    full = np.ones_like(early, dtype=bool)
    x = fit(full)
    p = dict(zip(names, [float(v) for v in x]))
    sim = np.array(simulate_with_ice(dates, air, p, ICE)[0])
    resid = sim[oi] - ot
    val.update({
        "n_obs": int(len(ot)), "obs_years": f"{years.min()}-{years.max()}",
        "train_rmse_c": round(float(np.sqrt(np.mean(resid ** 2))), 2),
        "train_bias_c": round(float(resid.mean()), 2),
        "mae_c": round(float(np.mean(np.abs(resid))), 2),
        "pct_within_2c": round(float(np.mean(np.abs(resid) <= 2) * 100), 1),
    })
    os.makedirs(MODEL_DIR, exist_ok=True)
    out = {"params": p, "validation": val,
           "fitted": dt.date.today().isoformat(),
           "notes": "air2water-style model with degree-day ice cover (ice_params.json); daily Open-Meteo mean air temp at 47.325N 92.146W; "
                    "surface obs <=1 m from USGS (MN DNR/WQP) and Water Quality Portal"}
    json.dump(out, open(os.path.join(MODEL_DIR, "water_temp_params.json"), "w"), indent=2)
    print(json.dumps(out, indent=2))


if __name__ == "__main__":
    main()
