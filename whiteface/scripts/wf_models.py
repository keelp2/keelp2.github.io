"""Shared, dependency-free model code for the Whiteface pipeline.

Water temperature: an air2water-style model (Piccolroaz et al. 2013) that turns
daily air temperature into lake surface temperature. Parameters are fitted
offline by scripts/fit_water_temp.py and stored in data/models/water_temp_params.json.
"""
import json
import math
import os

HERE = os.path.dirname(os.path.abspath(__file__))
MODEL_DIR = os.path.join(HERE, "..", "data", "models")


def f_to_c(f):
    return (f - 32) / 1.8


def c_to_f(c):
    return c * 1.8 + 32


def simulate_surface_temp(dates, air_c, p, tw0=2.0, substeps=4):
    """Return daily lake surface temperature (deg C) for each date.

    dTw/dt = (a1 + a2*Ta - a3*Tw + a5*cos(2*pi*(doy/365.25 - a6))) / delta
    delta = exp(-(Tw - 4)/a4) when Tw >= 4 (deeper mixing in warm water damps change), else 1.
    Tw is kept >= 0 (ice).
    """
    a1, a2, a3, a4, a5, a6 = (p[k] for k in ("a1", "a2", "a3", "a4", "a5", "a6"))
    tw = tw0
    out = []
    h = 1.0 / substeps
    for d, ta in zip(dates, air_c):
        doy = d.timetuple().tm_yday
        season = a5 * math.cos(2 * math.pi * (doy / 365.25 - a6))
        for _ in range(substeps):
            delta = math.exp(-(tw - 4.0) / a4) if tw >= 4.0 else 1.0
            tw += h * (a1 + a2 * ta - a3 * tw + season) / max(delta, 1e-3)
            tw = max(tw, 0.0)
        out.append(tw)
    return out


def ice_out_dates(dates, air_c, ice):
    """Predict ice-out date per year with a degree-day model.

    Ice season starts on the first day after Nov 1 with air < 0 C. Freezing degree-days (FDD)
    accumulate all winter; thawing degree-days (TDD, air above `base`) accumulate from Mar 1.
    Ice goes out on the first day where TDD >= beta*sqrt(FDD) + gamma (thicker ice takes more heat).
    Returns {year: date}.
    """
    beta, gamma, base = ice["beta"], ice["gamma"], ice["base"]
    out = {}
    fdd = 0.0
    tdd = 0.0
    on = False
    for d, ta in zip(dates, air_c):
        if d.month == 11 and d.day == 1:
            fdd, tdd, on = 0.0, 0.0, False
        if not on and (d.month >= 11 or d.month <= 2) and ta < 0:
            on = True
        if on:
            fdd += max(0.0, -ta)
            if (3 <= d.month <= 6):
                tdd += max(0.0, ta - base)
                if tdd >= beta * math.sqrt(fdd) + gamma:
                    out[d.year] = d
                    on = False
    return out


def simulate_with_ice(dates, air_c, p, ice, tw_ice=0.5, tw_out=2.0):
    """Surface temperature with ice: held near freezing from freeze-up to predicted ice-out."""
    iceout = ice_out_dates(dates, air_c, ice)
    a1, a2, a3, a4, a5, a6 = (p[k] for k in ("a1", "a2", "a3", "a4", "a5", "a6"))
    tw = 4.0
    frozen = False
    out, ice_flags = [], []
    for d, ta in zip(dates, air_c):
        if frozen and iceout.get(d.year) == d:
            frozen, tw = False, tw_out
        if not frozen and (d.month >= 11 or d.month <= 3) and tw <= 0.5 and ta < 0 \
                and not (d.month <= 6 and d.year in iceout and d >= iceout[d.year]):
            frozen = True
        if frozen:
            tw = tw_ice
        else:
            doy = d.timetuple().tm_yday
            season = a5 * math.cos(2 * math.pi * (doy / 365.25 - a6))
            for _ in range(4):
                delta = math.exp(-(tw - 4.0) / a4) if tw >= 4.0 else 1.0
                tw += 0.25 * (a1 + a2 * ta - a3 * tw + season) / max(delta, 1e-3)
                tw = max(tw, 0.0)
        out.append(tw)
        ice_flags.append(frozen)
    return out, ice_flags, iceout


def load_params(name="water_temp_params.json"):
    with open(os.path.join(MODEL_DIR, name)) as f:
        return json.load(f)


# Oxygen squeeze rule, derived in scripts/fit_oxygen_rule.py from 23 temperature profiles
# (USGS/MN DNR 1986-2019) and the 2005 + 2019 oxygen profiles (MPCA).
def oxygen_squeeze(surface_f, month, rule):
    """Return dict(level, max_depth_ft, note) for the deep-water oxygen risk."""
    for band in rule["bands"]:
        if surface_f >= band["min_surface_f"] and month in band["months"]:
            return {"level": band["level"], "max_depth_ft": band["max_depth_ft"], "note": band["note"]}
    return {"level": "none", "max_depth_ft": None, "note": "Lake mixed; oxygen fine at all depths."}
