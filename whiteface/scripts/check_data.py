#!/usr/bin/env python3
"""Data quality checks for the Whiteface pipeline. Standard library only.

Writes data/quality/report.md and data/quality/report.json.
Exit code: 0 = all good or warnings only, 1 = at least one ERROR.
Use --no-staleness to skip freshness checks (e.g. when testing on old data).
"""
import csv
import datetime as dt
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
D = os.path.join(HERE, "..", "data")
results = []  # (level, dataset, check, detail)


def add(level, dataset, check, detail=""):
    results.append({"level": level, "dataset": dataset, "check": check, "detail": detail})


def rows(rel):
    path = os.path.join(D, rel)
    if not os.path.exists(path):
        add("ERROR", rel, "file exists", "missing")
        return []
    with open(path, newline="") as f:
        return list(csv.DictReader(f))


def num(v):
    try:
        x = float(v)
        return None if math.isnan(x) else x
    except (TypeError, ValueError):
        return None


def check_range(ds, rs, col, lo, hi, level="ERROR", allow_blank=False):
    bad, blank = [], 0
    for r in rs:
        x = num(r.get(col))
        if x is None:
            blank += 1
        elif not lo <= x <= hi:
            bad.append(f"{list(r.values())[0]}={x}")
    if bad:
        add(level, ds, f"{col} in [{lo}, {hi}]", f"{len(bad)} out of range, e.g. {', '.join(bad[:3])}")
    else:
        add("OK", ds, f"{col} in [{lo}, {hi}]")
    if blank and not allow_blank:
        add("WARN", ds, f"{col} not blank", f"{blank} blank")


def check_dupes(ds, rs, key):
    seen, d = set(), []
    for r in rs:
        k = tuple(r[c] for c in key) if isinstance(key, (list, tuple)) else r[key]
        if k in seen:
            d.append(k)
        seen.add(k)
    add("ERROR" if d else "OK", ds, f"no duplicate {key}", f"{len(d)} duplicates, e.g. {d[:3]}" if d else "")


def staleness(ds, latest, max_age, now, enabled):
    if not enabled:
        return
    age = now - latest
    if age > max_age:
        add("ERROR", ds, f"fresh (latest within {max_age})", f"latest {latest:%Y-%m-%d %H:%M}, {age} old")
    else:
        add("OK", ds, f"fresh (latest within {max_age})", f"latest {latest:%Y-%m-%d %H:%M}")


def main(check_fresh=True):
    now = dt.datetime.now()

    # Reservoir level (hourly bulletins)
    ds = "log/reservoir_level.csv"
    rs = rows(ds)
    if rs:
        check_dupes(ds, rs, "retrieved_local")
        check_range(ds, rs, "head_elev_ft", 1440, 1460)
        check_range(ds, rs, "outflow_cfs", 0, 5000, allow_blank=True)
        times = sorted(dt.datetime.fromisoformat(r["retrieved_local"]) for r in rs)
        staleness(ds, times[-1], dt.timedelta(hours=30), now, check_fresh)
        by_t = {dt.datetime.fromisoformat(r["retrieved_local"]): num(r["head_elev_ft"]) for r in rs}
        jumps = [(t, by_t[t] - by_t[p]) for p, t in zip(times, times[1:])
                 if by_t[t] is not None and by_t[p] is not None and (t - p) <= dt.timedelta(hours=2)
                 and abs(by_t[t] - by_t[p]) > 0.3]
        add("WARN" if jumps else "OK", ds, "no level jump > 0.3 ft within 2 h",
            f"{len(jumps)} jumps, e.g. {jumps[:2]}" if jumps else "")
        gaps = [(p, t) for p, t in zip(times, times[1:]) if t - p > dt.timedelta(hours=8)]
        add("WARN" if gaps else "OK", ds, "no gap > 8 h between readings",
            f"{len(gaps)} gaps, longest {max(t - p for p, t in gaps)}" if gaps else "")

    # Daily weather
    ds = "log/weather_daily.csv"
    rs = rows(ds)
    if rs:
        check_dupes(ds, rs, "date")
        days = sorted(dt.date.fromisoformat(r["date"]) for r in rs)
        missing = (days[-1] - days[0]).days + 1 - len(set(days))
        add("ERROR" if missing else "OK", ds, "continuous daily record",
            f"{missing} missing days between {days[0]} and {days[-1]}" if missing else f"{days[0]} .. {days[-1]}")
        staleness(ds, dt.datetime.combine(days[-1], dt.time()), dt.timedelta(days=6), now, check_fresh)
        check_range(ds, rs, "temperature_2m_mean", -50, 95)
        check_range(ds, rs, "temperature_2m_max", -45, 110)
        check_range(ds, rs, "temperature_2m_min", -60, 90)
        check_range(ds, rs, "precipitation_sum", 0, 10)
        check_range(ds, rs, "wind_speed_10m_max", 0, 80)
        check_range(ds, rs, "pressure_msl_mean", 960, 1060)
        bad = [r["date"] for r in rs if None not in (num(r["temperature_2m_min"]), num(r["temperature_2m_max"]))
               and num(r["temperature_2m_min"]) > num(r["temperature_2m_max"])]
        add("ERROR" if bad else "OK", ds, "min temp <= max temp", f"{bad[:3]}" if bad else "")

    # Processed DNR + water quality tables
    ds = "processed/dnr_catch_by_survey.csv"
    rs = rows(ds)
    if rs:
        check_range(ds, rs, "cpue", 0, 500)
        check_range(ds, rs, "catch", 0, 100000)
        check_dupes(ds, rs, ["date", "species", "gear"])
    ds = "processed/water_quality.csv"
    rs = rows(ds)
    if rs:
        check_range(ds, [r for r in rs if r["measure"] == "secchi_ft"], "value", 0.3, 20)
        check_range(ds, [r for r in rs if r["measure"] == "surface_temp_f"], "value", 32, 90)
    ds = "processed/temp_oxygen_profiles.csv"
    rs = rows(ds)
    if rs:
        check_range(ds, rs, "temp_c", 0, 35, allow_blank=True)
        check_range(ds, rs, "do_mg_l", 0, 20, allow_blank=True)
        check_range(ds, rs, "depth_ft", 0, 40)

    # Derived daily conditions
    ds = "derived/daily_conditions.csv"
    rs = rows(ds)
    if rs:
        check_dupes(ds, rs, "date")
        check_range(ds, rs, "water_temp_f", 32, 90)

    # App bundle + recommendations
    path = os.path.join(D, "app", "conditions.json")
    if os.path.exists(path):
        app = json.load(open(path))
        recs = app.get("recommendations", [])
        add("OK" if len(recs) >= 7 else "WARN", "app/conditions.json", "at least 7 days of recommendations", f"{len(recs)}")
        bad = [r["date"] for r in recs if not 0 <= r.get("rating", -1) <= 5 or not r.get("summary")]
        add("ERROR" if bad else "OK", "app/conditions.json", "every recommendation has rating 0-5 and summary", f"{bad[:3]}" if bad else "")
        deep = [r["date"] for r in recs for sp in r["species"].values()
                if r.get("stage") and sp.get("depth_ft") and sp["depth_ft"][1] > 37]
        add("ERROR" if deep else "OK", "app/conditions.json", "no recommended depth deeper than the lake", f"{deep[:3]}" if deep else "")
        add("OK" if app.get("alerts_checked") else "WARN", "app/conditions.json", "NWS alerts checked this run",
            f"{len(app.get('alerts') or [])} active" if app.get("alerts_checked") else "alerts API unreachable")
        if check_fresh:
            gen = dt.datetime.fromisoformat(app["generated"])
            add("OK" if now - gen <= dt.timedelta(hours=30) else "ERROR", "app/conditions.json", "generated within 30 h", app["generated"])
    else:
        add("ERROR", "app/conditions.json", "exists", "missing")

    # Model accuracy vs independent observations (refreshed every run)
    accuracy = {}
    dc = os.path.join(D, "derived", "daily_conditions.csv")
    ii = os.path.join(D, "raw", "ice_out", "dnr_ice_in_within_60km.csv")
    if os.path.exists(dc) and os.path.exists(ii):
        obs = {}
        for x in csv.DictReader(open(ii)):
            if x["id"] in ("69037500", "69042600"):
                d = dt.date.fromisoformat(x["ice_in"])
                y = d.year if d.month >= 9 else d.year - 1
                k = "wf" if x["id"] == "69037500" else "loon"
                obs.setdefault(y, {})[k] = min(d, obs.get(y, {}).get(k, d))
        pred = {}
        for r in csv.DictReader(open(dc)):
            d = dt.date.fromisoformat(r["date"])
            if d.month >= 9 and r["ice"] == "1" and d.year not in pred:
                pred[d.year] = d
        e = [(pred[y] - (v.get("wf") or v["loon"])).days for y, v in obs.items() if y in pred]
        if e:
            mae = sum(abs(x) for x in e) / len(e)
            accuracy["freeze_up"] = {"mae_days": round(mae, 1), "bias_days": round(sum(e) / len(e), 1), "n_years": len(e),
                                     "source": "DNR ice-in: Whiteface where recorded, else Loon Lake (10.7 km)"}
            add("OK" if mae <= 7 else "WARN", "derived/daily_conditions.csv", "freeze-up date within 7 days (MAE)",
                f"{mae:.1f} days over {len(e)} years")
    lv = os.path.join(D, "quality", "landsat_vs_model.json")
    if os.path.exists(lv):
        l = json.load(open(lv))
        accuracy["water_temp_vs_landsat"] = l
        add("OK" if l["rmse_c"] <= 3 else "WARN", "models/water_temp_params.json", "water temp vs Landsat RMSE <= 3 C",
            f"{l['rmse_c']} C over {l['n_scenes']} scenes ({l['years']})")
    if accuracy:
        os.makedirs(os.path.join(D, "quality"), exist_ok=True)
        json.dump(accuracy, open(os.path.join(D, "quality", "accuracy.json"), "w"), indent=1)

    # Displayed statistics re-derived from raw sources (catches hand-typed or stale numbers)
    lk = os.path.join(D, "app", "lake.json")
    if os.path.exists(lk):
        L = json.load(open(lk))
        raw = json.load(open(os.path.join(D, "raw", "lakefinder_survey_69037500.json")))["result"]
        exp = {"acres": round(raw["areaAcres"]), "max_depth_ft": raw["maxDepthFeet"],
               "littoral_pct": round(100 * raw["littoralAcres"] / raw["areaAcres"])}
        bad = [f"{k}: app {L['facts'].get(k)} vs DNR {v}" for k, v in exp.items() if L["facts"].get(k) != v]
        sec = sorted(float(r["value"]) for r in csv.DictReader(open(os.path.join(D, "processed", "water_quality.csv")))
                     if r["measure"] == "secchi_ft")
        import statistics
        if round(statistics.median(sec), 1) != L["facts"]["secchi_median_ft"]:
            bad.append(f"secchi median app {L['facts']['secchi_median_ft']} vs data {round(statistics.median(sec), 1)}")
        catch = {(r["species"], r["gear"], r["date"][:4]): float(r["cpue"]) for r in
                 csv.DictReader(open(os.path.join(D, "processed", "dnr_catch_by_survey.csv")))}
        code = {"Walleye": "WAE", "Northern pike": "NOP", "Yellow perch": "YEP", "Bluegill": "BLG", "Black crappie": "BLC"}
        for name, v in L["surveys"].items():
            gear = "Standard gill nets" if v["gear"] == "gill net" else "Standard trap nets"
            for y, c in v["points"]:
                k = (code[name], gear, str(y))
                if k in catch and abs(catch[k] - c) > 0.01:
                    bad.append(f"{name} {y}: app {c} vs DNR {catch[k]}")
        pdf = os.path.join(D, "raw", "dnr_docs", "whiteface_management_update-2019.pdf")
        if os.path.exists(pdf):
            try:
                import re
                import pypdf
                t = "\n".join(pg.extract_text() or "" for pg in pypdf.PdfReader(pdf).pages)
                cr = L["creel"]["catch_per_hour_targeted"]
                for sp, val in [("Walleye", cr["walleye"]), ("Northern Pike", cr["northern pike"]),
                                ("Black Crappie", cr["crappie & bluegill"]["black crappie"]), ("Bluegill", cr["crappie & bluegill"]["bluegill"])]:
                    m = re.search(sp + r" (\d\.\d\d) (\d\.\d\d)", t)
                    if not m or float(m.group(2)) != val:
                        bad.append(f"creel {sp}: app {val} vs PDF {m.group(2) if m else 'not found'}")
            except ImportError:
                add("WARN", "app/lake.json", "creel numbers checked against DNR PDF", "pypdf not installed")
        add("ERROR" if bad else "OK", "app/lake.json", "displayed lake/fish stats match raw sources",
            "; ".join(bad[:5]) if bad else f"{len(exp) + 1} facts, {sum(len(v['points']) for v in L['surveys'].values())} survey values, creel rates")

    # Fishing regulations must cover today (new booklet each March)
    rp = os.path.join(D, "regulations.json")
    if os.path.exists(rp):
        r = json.load(open(rp))
        ok = dt.date.today() <= dt.date.fromisoformat(r["valid_through"])
        add("OK" if ok else "ERROR", "regulations.json", "regulations cover today",
            f"valid through {r['valid_through']}" + ("" if ok else ": update from the new DNR booklet"))
        y = str(dt.date.today().year + 1)
        add("OK" if y in r["openers"] else "WARN", "regulations.json", f"opener known for {y}", r["openers"].get(y, "missing"))

    mp = os.path.join(D, "quality", "map_position.json")
    if os.path.exists(mp):
        m = json.load(open(mp))
        sh = (m["shift_east_m"]["median"] ** 2 + m["shift_north_m"]["median"] ** 2) ** 0.5
        add("OK" if sh <= 20 else "WARN", "gis/whiteface_outline.geojson", "depth map position vs Sentinel-2 within 20 m",
            f"best-fit shift {sh:.0f} m over {m['n_scenes']} scenes")

    sr = os.path.join(D, "quality", "source_refresh.json")
    if os.path.exists(sr):
        r = json.load(open(sr))
        age = (now - dt.datetime.fromisoformat(r["run"])).days
        add("OK" if age <= 40 and not r["errors"] else "WARN", "quality/source_refresh.json", "monthly DNR / water-quality refresh ran",
            f"{age} days ago" + (f"; errors: {r['errors']}" if r["errors"] else ""))
        if r.get("dnr_new_surveys"):
            add("WARN", "processed/dnr_catch_by_survey.csv", "new DNR survey(s) loaded: review", ", ".join(r["dnr_new_surveys"]))
    si = os.path.join(D, "quality", "ice_out_satellite_check.json")
    if os.path.exists(si):
        r = json.load(open(si))
        inside = sum(1 for c in r.get("vs_dnr", []) for y in r["years"] if y["year"] == c["year"]
                     and dt.date.fromisoformat(y["last_ice"]) - dt.timedelta(days=2) <= dt.date.fromisoformat(c["dnr"])
                     <= dt.date.fromisoformat(y["first_open"]) + dt.timedelta(days=2))
        n = len(r.get("vs_dnr", []))
        add("OK" if n == 0 or inside / n >= 0.75 else "WARN", "processed/ice_out_satellite.csv",
            "satellite ice-out window contains the DNR date (±2 d)", f"{inside} of {n} years")

    # Depth adjustment for water level must be sane (winter drawdown is up to ~4-5 ft)
    if os.path.exists(path := os.path.join(D, "app", "conditions.json")):
        lvl = json.load(open(path)).get("level") or {}
        off = lvl.get("depth_offset_ft")
        add("OK" if off is not None and -6 <= off <= 2 else "WARN", "app/conditions.json",
            "depth adjustment for water level within -6..+2 ft", f"{off} ft vs map pool {lvl.get('map_pool_ft')}")

    # Depth grid vs USGS hypsography
    path = os.path.join(D, "quality", "depth_grid_check.json")
    if os.path.exists(path):
        c = json.load(open(path))
        add("OK" if c["max_abs_diff_pct"] <= 5 else "WARN", "gis/depth_grid.npz",
            "area-by-depth within 5 points of USGS", f"max diff {c['max_abs_diff_pct']:.1f} points")

    # Models
    for name, key, limit in [("water_temp_params.json", "validation", None), ("ice_params.json", None, None)]:
        path = os.path.join(D, "models", name)
        if not os.path.exists(path):
            add("ERROR", "models/" + name, "exists", "missing")
            continue
        m = json.load(open(path))
        if name == "water_temp_params.json":
            v = m["validation"]
            worst = max(v["fit_pre2012_test_2012plus_rmse_c"], v["fit_2012plus_test_pre2012_rmse_c"])
            add("OK" if worst <= 3.0 else "WARN", "models/" + name, "out-of-sample RMSE <= 3.0 C", f"{worst} C")
        else:
            add("OK" if m["holdout_test_mae_days"] <= 5 else "WARN", "models/" + name,
                "ice-out holdout error <= 5 days", f"{m['holdout_test_mae_days']} days")

    # Report
    n = {lvl: sum(r["level"] == lvl for r in results) for lvl in ("ERROR", "WARN", "OK")}
    os.makedirs(os.path.join(D, "quality"), exist_ok=True)
    json.dump({"run": now.isoformat(timespec="minutes"), "summary": n, "results": results},
              open(os.path.join(D, "quality", "report.json"), "w"), indent=1)
    icon = {"ERROR": "❌", "WARN": "⚠️", "OK": "✅"}
    lines = [f"# Data quality report", "", f"Run {now:%Y-%m-%d %H:%M}: "
             f"{n['ERROR']} errors, {n['WARN']} warnings, {n['OK']} passed.", "",
             "| | Dataset | Check | Detail |", "|---|---|---|---|"]
    order = {"ERROR": 0, "WARN": 1, "OK": 2}
    for r in sorted(results, key=lambda r: (order[r["level"]], r["dataset"])):
        lines.append(f"| {icon[r['level']]} | `{r['dataset']}` | {r['check']} | {r['detail']} |")
    open(os.path.join(D, "quality", "report.md"), "w").write("\n".join(lines) + "\n")
    print(f"quality: {n['ERROR']} errors, {n['WARN']} warnings, {n['OK']} ok")
    for r in results:
        if r["level"] != "OK":
            print(f"  {r['level']}: {r['dataset']}: {r['check']}: {r['detail']}")
    return 1 if n["ERROR"] else 0


if __name__ == "__main__":
    sys.exit(main(check_fresh="--no-staleness" not in sys.argv))
