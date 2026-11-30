#!/usr/bin/env python3
"""Build derived conditions for Whiteface Reservoir. Standard library only.

Inputs : data/log/weather_daily.csv, data/log/reservoir_level.csv, data/models/*.json,
         Open-Meteo forecast (fetched live; skipped if offline)
Outputs: data/derived/daily_conditions.csv  one row per day, 1980 -> end of forecast
         data/derived/forecast_hourly.json  next 16 days, hourly
         data/app/conditions.json           everything the app needs, in one small file
"""
import csv
import datetime as dt
import json
import os
import sys
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from wf_models import c_to_f, f_to_c, load_params, moon_day, oxygen_squeeze, simulate_with_ice  # noqa: E402
from wf_recommend import pick_spots, recommend  # noqa: E402

D = os.path.join(HERE, "..", "data")
LAT, LON = 47.325, -92.146
UA = "whiteface-fishing-pipeline (github.com/keelp2/keelp2.github.io)"
FORECAST = ("https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}"
            "&daily=temperature_2m_max,temperature_2m_min,temperature_2m_mean,precipitation_sum,"
            "wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant,cloud_cover_mean,"
            "pressure_msl_mean,sunrise,sunset"
            "&hourly=temperature_2m,wind_speed_10m,wind_gusts_10m,wind_direction_10m,cloud_cover,"
            "precipitation_probability,precipitation,pressure_msl,shortwave_radiation"
            "&forecast_days=16&timezone=America%2FChicago&temperature_unit=fahrenheit"
            "&wind_speed_unit=mph&precipitation_unit=inch")

# Spawning windows by water temperature (F). Sources and verification status: RESEARCH.md
SPAWN = {
    "northern_pike": (46, 55),   # USFWS HSI (Inskip 1982): starts ~8 C, done once >=13 C
    "walleye": (45, 50),         # USFWS 1993 compilation (DTIC ADA322591): best 7.2-10 C
    "yellow_perch": (45, 52),    # Krieger et al. 1983 (via secondary citation): 7-11 C
    "black_crappie": (61, 68),   # WI DNR species sheet (not peer-reviewed)
    "bluegill": (65, 75),        # approximate; not verified against a primary source
}


def fetch_json(url, tries=5):
    import time
    for attempt in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except Exception as e:
            if attempt == tries - 1:
                raise
            print(f"  forecast retry in {15 * (attempt + 1)}s ({e})")
            time.sleep(15 * (attempt + 1))


STAGES = ["ice", "ice-out / cold water", "spawn", "post-spawn", "early summer", "summer",
          "late summer / early fall", "fall", "late fall"]


def fetch_alerts():
    """Active NWS alerts for the lake (severe storms, wind, heat, etc). Returns (alerts, ok)."""
    url = f"https://api.weather.gov/alerts/active?point={LAT},{LON}"
    try:
        d = fetch_json(url, tries=3)
    except Exception as e:
        print(f"alerts unavailable: {e}")
        return [], False
    out = []
    for f in d.get("features", []):
        p = f["properties"]
        out.append({k: p.get(k) for k in ("event", "severity", "urgency", "headline", "onset", "ends", "expires", "instruction")}
                   | {"description": (p.get("description") or "")[:600]})
    order = {"Extreme": 0, "Severe": 1, "Moderate": 2, "Minor": 3}
    out.sort(key=lambda a: order.get(a["severity"], 9))
    return out, True


def season_stage(d, wt_f, iced, peak_passed):
    """Walleye-oriented season stage from estimated surface water temperature."""
    if iced:
        return "ice"
    if not peak_passed:
        if wt_f < 42:
            return "ice-out / cold water"
        if wt_f < 50:
            return "spawn"
        if wt_f < 60:
            return "post-spawn"
        if wt_f < 68:
            return "early summer"
        return "summer"
    if wt_f >= 68:
        return "summer"
    if wt_f >= 60:
        return "late summer / early fall"
    if wt_f >= 45:
        return "fall"
    return "late fall"


def main():
    p = load_params()["params"]
    ice = load_params("ice_params.json")
    oxy_rule = load_params("oxygen_rule.json")

    hist = [r for r in csv.DictReader(open(os.path.join(D, "log", "weather_daily.csv"))) if r["temperature_2m_mean"]]
    days = [dict(r, source="observed") for r in hist]
    last = dt.date.fromisoformat(days[-1]["date"])

    fc_daily, fc_hourly = None, None
    saved = os.path.join(D, "derived", "forecast_latest.json")
    try:
        fc = fetch_json(FORECAST.format(lat=LAT, lon=LON))
        fc_daily, fc_hourly = fc["daily"], fc["hourly"]
        os.makedirs(os.path.dirname(saved), exist_ok=True)
        json.dump({"fetched": dt.datetime.now().isoformat(timespec="minutes"), "daily": fc_daily, "hourly": fc_hourly},
                  open(saved, "w"))
    except Exception as e:
        print(f"forecast unavailable: {e}")
        if os.path.exists(saved):  # fall back to the last good forecast
            fc = json.load(open(saved))
            fc_daily, fc_hourly = fc["daily"], fc["hourly"]
            print(f"  using saved forecast from {fc['fetched']}")

    # Bridge recent days (archive lags ~2 days) and the forecast onto the observed record
    if fc_daily:
        for i, day in enumerate(fc_daily["time"]):
            if dt.date.fromisoformat(day) > last and fc_daily["temperature_2m_mean"][i] is not None:
                days.append({"date": day, "source": "forecast",
                             **{k: fc_daily[k][i] for k in fc_daily if k != "time"}})

    dates = [dt.date.fromisoformat(r["date"]) for r in days]
    air_c = [f_to_c(float(r["temperature_2m_mean"])) for r in days]
    brackets = {}
    sp = os.path.join(D, "processed", "ice_out_satellite.csv")
    if os.path.exists(sp):
        for r in csv.DictReader(open(sp)):
            brackets[int(r["year"])] = (dt.date.fromisoformat(r["last_ice"]), dt.date.fromisoformat(r["first_open"]))
    tw_c, iced, iceout = simulate_with_ice(dates, air_c, p, ice, observed_brackets=brackets)

    # Seasonal peak flag (warming vs cooling half of the open-water season)
    peak_day = {}
    for d, t in zip(dates, tw_c):
        if 5 <= d.month <= 9 and (d.year not in peak_day or t > peak_day[d.year][1]):
            peak_day[d.year] = (d, t)

    # 5-day trailing mean of water temp for staging (avoids day-to-day flicker at thresholds)
    smooth = [sum(tw_c[max(0, i - 4):i + 1]) / len(tw_c[max(0, i - 4):i + 1]) for i in range(len(tw_c))]
    out = []
    stage_idx, stage_year = 0, None
    for r, d, t, ts, frz in zip(days, dates, tw_c, smooth, iced):
        wt_f = c_to_f(t)
        peak_passed = d.year in peak_day and d > peak_day[d.year][0]
        # During the current, not-yet-finished season the peak may be in the future
        if d.year == dates[-1].year and dates[-1].month <= 8:
            peak_passed = False
        # Stages only move forward through the open-water season (reset each winter)
        stage = season_stage(d, c_to_f(ts), frz, peak_passed)
        if stage == "ice" or stage_year != d.year and d.month <= 6:
            stage_idx, stage_year = 0, d.year
        if stage != "ice":
            stage_idx = max(stage_idx, STAGES.index(stage))
            stage = STAGES[stage_idx]
        oxy = oxygen_squeeze(wt_f, d.month, oxy_rule) if not frz else {"level": "none", "max_depth_ft": None}
        spawning = [s for s, (lo, hi) in SPAWN.items() if not frz and lo <= wt_f <= hi
                    and (not peak_passed) and d.month <= 7]
        out.append({
            "date": r["date"], "source": r["source"],
            "air_mean_f": round(float(r["temperature_2m_mean"]), 1),
            "air_max_f": r.get("temperature_2m_max"), "air_min_f": r.get("temperature_2m_min"),
            "gust_max_mph": r.get("wind_gusts_10m_max"),
            "wind_max_mph": r.get("wind_speed_10m_max"), "wind_dir_deg": r.get("wind_direction_10m_dominant"),
            "cloud_pct": r.get("cloud_cover_mean"), "precip_in": r.get("precipitation_sum"),
            "pressure_hpa": r.get("pressure_msl_mean"),
            "water_temp_f": round(wt_f, 1), "ice": int(frz),
            "season_stage": stage,
            "spawning": "|".join(spawning),
            "oxygen_squeeze": oxy["level"], "oxygen_max_depth_ft": oxy["max_depth_ft"] or "",
        })

    # Barometric pressure change and moon (logged for later testing against trip results; not scored)
    from zoneinfo import ZoneInfo
    tz = ZoneInfo("America/Chicago")
    prev_p = None
    for r in out:
        pr = r.get("pressure_hpa")
        pr = float(pr) if pr not in (None, "") else None
        r["pressure_change_hpa"] = round(pr - prev_p, 1) if pr is not None and prev_p is not None else ""
        prev_p = pr
        d = dt.date.fromisoformat(r["date"])
        if d.year >= 2020:
            off = tz.utcoffset(dt.datetime(d.year, d.month, d.day, 12)).total_seconds() / 3600
            m = moon_day(d, LON, off)
            r.update(moon_phase=m["phase_name"], moon_illum_pct=m["illum_pct"],
                     moon_overhead=m["overhead"] or "", moon_underfoot=m["underfoot"] or "")
        else:
            r.update(moon_phase="", moon_illum_pct="", moon_overhead="", moon_underfoot="")

    os.makedirs(os.path.join(D, "derived"), exist_ok=True)
    with open(os.path.join(D, "derived", "daily_conditions.csv"), "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(out[0].keys()))
        w.writeheader()
        w.writerows(out)
    with open(os.path.join(D, "derived", "ice_out_predicted.csv"), "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["year", "ice_out_predicted"])
        for y in sorted(iceout):
            w.writerow([y, iceout[y].isoformat()])

    # Reservoir level: latest + 7-day change
    lv = list(csv.DictReader(open(os.path.join(D, "log", "reservoir_level.csv"))))
    level = None
    if lv:
        lv.sort(key=lambda r: r["retrieved_local"])
        latest = lv[-1]
        t_latest = dt.datetime.fromisoformat(latest["retrieved_local"])
        week = [r for r in lv if dt.datetime.fromisoformat(r["retrieved_local"]) <= t_latest - dt.timedelta(days=7)]
        level = {"time": latest["retrieved_local"], "elev_ft": float(latest["head_elev_ft"]),
                 "outflow_cfs": latest["outflow_cfs"], "summer_target_ft": 1452.92,
                 "change_7d_ft": round(float(latest["head_elev_ft"]) - float(week[-1]["head_elev_ft"]), 2) if week else None}

    # Water level vs the depth map's reference pool: actual depth = map depth + offset
    ref = load_params("map_reference.json")
    depth_offset = 0.0
    if level:
        depth_offset = round(level["elev_ft"] - ref["map_pool_ft"], 2)
        level.update(map_pool_ft=ref["map_pool_ft"], depth_offset_ft=depth_offset, map_pool_basis=ref["basis"])

    today = dt.date.today().isoformat()
    # ---- series for the app's drill-down charts
    t0 = (dt.date.today() - dt.timedelta(days=60)).isoformat()
    recent = [{k: r[k] for k in ("date", "source", "water_temp_f", "air_max_f", "air_min_f", "wind_max_mph",
                                 "gust_max_mph", "precip_in", "ice", "pressure_hpa", "moon_phase")} for r in out if r["date"] >= t0]
    level_series = []
    if lv:
        cut = (dt.datetime.fromisoformat(lv[-1]["retrieved_local"]) - dt.timedelta(days=14)).isoformat()
        level_series = [[r["retrieved_local"][:16], float(r["head_elev_ft"]), r["outflow_cfs"]] for r in lv
                        if r["retrieved_local"] >= cut and r["head_elev_ft"]]
    hourly = None
    if fc_hourly:
        hourly = {k: fc_hourly[k] for k in ("time", "temperature_2m", "wind_speed_10m", "wind_gusts_10m",
                                            "wind_direction_10m", "cloud_cover", "precipitation_probability")}
    landsat = []
    lp = os.path.join(D, "processed", "landsat_surface_temp.csv")
    if os.path.exists(lp):
        for r in csv.DictReader(open(lp)):
            if r["median_c"] and int(r["n_pixels"]) >= 60 and r["date"] >= (dt.date.today() - dt.timedelta(days=400)).isoformat():
                landsat.append([r["date"], round(float(r["median_c"]) * 1.8 + 32, 1)])
    by_date = {r["date"]: r for r in out}
    now_row = by_date.get(today) or out[-1]
    upcoming = [r for r in out if r["date"] >= today][:16]
    # Recommendations for today + forecast days, using hourly forecast for best hours
    recs = []
    sp = os.path.join(D, "gis", "structure.geojson")
    structure = json.load(open(sp))["features"] if os.path.exists(sp) else []
    hourly_by_day = {}
    if fc_hourly:
        for i, t in enumerate(fc_hourly["time"]):
            hourly_by_day.setdefault(t[:10], []).append({
                "time": dt.datetime.fromisoformat(t), "cloud": fc_hourly["cloud_cover"][i],
                "wind": fc_hourly["wind_speed_10m"][i], "precip_prob": fc_hourly["precipitation_probability"][i]})
    sun = {}
    if fc_daily:
        for i, day in enumerate(fc_daily["time"]):
            sun[day] = (dt.datetime.fromisoformat(fc_daily["sunrise"][i]), dt.datetime.fromisoformat(fc_daily["sunset"][i]))
    for r in upcoming:
        sr, ss = sun.get(r["date"], (None, None))
        rec = recommend({k: str(v) for k, v in r.items()}, hourly_by_day.get(r["date"]), sr, ss)
        used = set()
        for spec in sorted(rec["species"].values(), key=lambda v: -v.get("rating", 0)):
            if spec.get("rating", 0) > 0:
                spec["spots"] = pick_spots(spec, structure, used=used, depth_offset=depth_offset)
        recs.append(rec)

    alerts, alerts_ok = fetch_alerts()

    app = {
        "generated": dt.datetime.now().isoformat(timespec="minutes"),
        "lake": {"name": "Whiteface Reservoir", "dnr_id": "69037500", "lat": LAT, "lon": LON},
        "today": now_row,
        "level": level,
        "forecast_days": upcoming,
        "recommendations": recs,
        "alerts": alerts, "alerts_checked": dt.datetime.now().isoformat(timespec="minutes") if alerts_ok else None,
        "series": {"recent_days": recent, "level_hourly": level_series, "hourly_forecast": hourly, "landsat_f": landsat},
        "sun": ({"sunrise": fc_daily["sunrise"][:16], "sunset": fc_daily["sunset"][:16]} if fc_daily else None),
        "ice_out_predicted_this_year": iceout.get(dt.date.today().year, None) and iceout[dt.date.today().year].isoformat(),
        "models": {"water_temp": load_params()["validation"], "ice": {k: ice[k] for k in ("mae_days", "holdout_test_mae_days")},
                   "oxygen_confidence": oxy_rule["confidence"]},
        "attribution": "Weather: Open-Meteo.com (CC BY 4.0). Water level: Minnesota Power via NWS Duluth. "
                       "Fish and lake data: MN DNR. Water quality: Water Quality Portal (MPCA, USGS).",
    }
    os.makedirs(os.path.join(D, "app"), exist_ok=True)
    json.dump(app, open(os.path.join(D, "app", "conditions.json"), "w"), indent=1)
    regs = json.load(open(os.path.join(D, "regulations.json")))
    json.dump(regs, open(os.path.join(D, "app", "regulations.json"), "w"), indent=1)
    for name in ("structure.geojson", "ramps.geojson", "vegetation_beds.geojson"):
        src = os.path.join(D, "gis", name)
        if os.path.exists(src):
            with open(src) as fi, open(os.path.join(D, "app", name), "w") as fo:
                fo.write(fi.read())
    print(f"conditions: {len(out)} days ({out[0]['date']}..{out[-1]['date']}); today {now_row['date']}: "
          f"water {now_row['water_temp_f']}F, {now_row['season_stage']}, ice={now_row['ice']}")


if __name__ == "__main__":
    main()
