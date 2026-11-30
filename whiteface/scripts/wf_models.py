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


def simulate_with_ice(dates, air_c, p, ice, tw_ice=0.5, tw_out=2.0, observed_brackets=None):
    """Surface temperature with ice: held near freezing from freeze-up to predicted ice-out.
    observed_brackets: {year: (last_icy_date, first_open_date)} from satellite; the predicted ice-out is
    clamped into that window when it falls outside it."""
    iceout = ice_out_dates(dates, air_c, ice)
    for y, (lo, hi) in (observed_brackets or {}).items():
        if y in iceout:
            iceout[y] = min(max(iceout[y], lo), hi)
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


# ---------------------------------------------------------------- moon (Schlyter low-precision ephemeris)
def _moon_ra_dec(jd):
    """Geocentric moon RA/Dec in degrees (error ~0.1-0.3 deg). jd = Julian date (UT)."""
    d = jd - 2451543.5
    rad = math.radians
    N = rad(125.1228 - 0.0529538083 * d)
    i = rad(5.1454)
    w = rad(318.0634 + 0.1643573223 * d)
    a = 60.2666
    e = 0.054900
    M = rad((115.3654 + 13.0649929509 * d) % 360)
    E = M + e * math.sin(M) * (1 + e * math.cos(M))
    for _ in range(5):
        E = E - (E - e * math.sin(E) - M) / (1 - e * math.cos(E))
    xv, yv = a * (math.cos(E) - e), a * math.sqrt(1 - e * e) * math.sin(E)
    v, r = math.atan2(yv, xv), math.hypot(xv, yv)
    xh = r * (math.cos(N) * math.cos(v + w) - math.sin(N) * math.sin(v + w) * math.cos(i))
    yh = r * (math.sin(N) * math.cos(v + w) + math.cos(N) * math.sin(v + w) * math.cos(i))
    zh = r * math.sin(v + w) * math.sin(i)
    lon, lat = math.atan2(yh, xh), math.atan2(zh, math.hypot(xh, yh))
    # main perturbations in longitude (deg)
    Ms = rad((356.0470 + 0.9856002585 * d) % 360)
    Lm = N + w + M
    Ls = rad(280.4665 + 0.98564736 * d)  # approximate sun mean longitude
    D = Lm - Ls
    F = Lm - N
    dlon = (-1.274 * math.sin(M - 2 * D) + 0.658 * math.sin(2 * D) - 0.186 * math.sin(Ms)
            - 0.059 * math.sin(2 * M - 2 * D) - 0.057 * math.sin(M - 2 * D + Ms) + 0.053 * math.sin(M + 2 * D)
            + 0.046 * math.sin(2 * D - Ms) + 0.041 * math.sin(M - Ms) - 0.035 * math.sin(D))
    dlat = -0.173 * math.sin(F - 2 * D)
    lon += rad(dlon)
    lat += rad(dlat)
    ecl = rad(23.4393 - 3.563e-7 * d)
    x = math.cos(lon) * math.cos(lat)
    y = math.sin(lon) * math.cos(lat)
    z = math.sin(lat)
    ye, ze = y * math.cos(ecl) - z * math.sin(ecl), y * math.sin(ecl) + z * math.cos(ecl)
    return math.degrees(math.atan2(ye, x)) % 360, math.degrees(math.atan2(ze, math.hypot(x, ye)))


def _jd(t_utc):
    return t_utc.timestamp() / 86400.0 + 2440587.5


def moon_day(date, lon_deg, tz_offset_h):
    """Phase and lunar transits (moon overhead = upper transit, underfoot = lower) for a local date.
    Returns dict(phase_name, illum_pct, age_days, overhead, underfoot) with local HH:MM strings or None."""
    import datetime as _dt
    start = _dt.datetime(date.year, date.month, date.day, tzinfo=_dt.timezone.utc) - _dt.timedelta(hours=tz_offset_h)

    def hour_angle(t):
        jd = _jd(t)
        ra, _ = _moon_ra_dec(jd)
        gmst = (280.46061837 + 360.98564736629 * (jd - 2451545.0)) % 360
        return ((gmst + lon_deg - ra + 180) % 360) - 180  # -180..180, 0 = overhead

    events = {"overhead": None, "underfoot": None}
    step = _dt.timedelta(minutes=10)
    t = start
    prev = hour_angle(t)
    while t < start + _dt.timedelta(days=1):
        t2 = t + step
        cur = hour_angle(t2)
        for name, target in (("overhead", 0.0), ("underfoot", 180.0)):
            a, b = (prev - target + 180) % 360 - 180, (cur - target + 180) % 360 - 180
            if a < 0 <= b and abs(b - a) < 90:
                frac = -a / (b - a)
                events[name] = (t + step * frac + _dt.timedelta(hours=tz_offset_h)).strftime("%H:%M")
        prev, t = cur, t2
    noon = start + _dt.timedelta(hours=12)
    age = ((_jd(noon) - 2451550.1) % 29.530588853)
    illum = (1 - math.cos(2 * math.pi * age / 29.530588853)) / 2 * 100
    names = ["new", "waxing crescent", "first quarter", "waxing gibbous", "full", "waning gibbous", "last quarter", "waning crescent"]
    phase = names[int((age / 29.530588853 * 8 + 0.5) % 8)]
    return {"phase_name": phase, "illum_pct": round(illum), "age_days": round(age, 1), **events}
