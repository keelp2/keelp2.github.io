#!/usr/bin/env python3
"""Monthly refresh of slow-changing sources, and rebuild of the clean tables made from them.

1. MN DNR LakeFinder (fish surveys)  -> processed/dnr_catch_by_survey.csv, dnr_length_frequency.csv, dnr_survey_narratives.md
2. Water Quality Portal, 11 Whiteface sites -> processed/water_quality.csv, temp_oxygen_profiles.csv
3. DNR ice-out / ice-in records (scripts/fetch_ice_out.py)
Writes data/quality/source_refresh.json listing what's new since the last refresh (new survey, new readings).
Standard library only.
"""
import csv
import datetime as dt
import json
import os
import re
import subprocess
import sys
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
D = os.path.join(HERE, "..", "data")
UA = "whiteface-fishing-pipeline (github.com/keelp2/keelp2.github.io)"
LAKEFINDER = "https://maps.dnr.state.mn.us/cgi-bin/lakefinder/detail.cgi?type=lake_survey&id=69037500"
SITES = ["MNPCA-69-0375-00-201", "MNPCA-69-0375-00-202", "MNPCA-69-0375-00-203", "MNPCA-69-0375-00-204",
         "MNPCA-69-0375-00-205", "MNPCA-69-0375-00-206", "MNPCA-69-0375-00-207", "MNPCA-69-0375-00-501",
         "USGS-471930092084501", "MNDNR_AGW-69-0375-00-502", "NALMS-F662793"]
WQP = "https://www.waterqualitydata.us/data/Result/search?mimeType=csv&zip=no&dataProfile=narrowResult" + "".join(f"&siteid={s}" for s in SITES)


def get(url, timeout=300):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def write_csv(path, rows, fields):
    with open(path, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fields)
        w.writeheader()
        w.writerows(rows)


def dnr(report):
    raw_path = os.path.join(D, "raw", "lakefinder_survey_69037500.json")
    old = json.load(open(raw_path))["result"] if os.path.exists(raw_path) else {"surveys": []}
    new = json.loads(get(LAKEFINDER))
    if new.get("status") != "SUCCESS":
        raise RuntimeError(new.get("message"))
    r = new["result"]
    added = sorted({s["surveyDate"] for s in r["surveys"]} - {s["surveyDate"] for s in old["surveys"]})
    report["dnr_new_surveys"] = added
    json.dump(new, open(raw_path, "w"))
    rows, lens = [], []
    for s in sorted(r["surveys"], key=lambda x: x["surveyDate"]):
        for c in s["fishCatchSummaries"]:
            rows.append(dict(date=s["surveyDate"], survey=s["surveySubType"], species=c["species"], gear=c["gear"],
                             nets=c["gearCount"], catch=c["totalCatch"], cpue=c["CPUE"], typical_range=c["quartileCount"],
                             avg_wt_lb=c["averageWeight"]))
        for sp, v in (s.get("lengths") or {}).items():
            for L, n in v["fishCount"]:
                lens.append(dict(date=s["surveyDate"], species=sp, length_in=L, count=n))
    P = os.path.join(D, "processed")
    write_csv(os.path.join(P, "dnr_catch_by_survey.csv"), rows, list(rows[0].keys()))
    write_csv(os.path.join(P, "dnr_length_frequency.csv"), sorted(lens, key=lambda x: (x["date"], x["species"], x["length_in"])),
              ["date", "species", "length_in", "count"])
    with open(os.path.join(P, "dnr_survey_narratives.md"), "w") as f:
        f.write("# Whiteface Reservoir: DNR survey narratives (69037500)\n\nSource: MN DNR LakeFinder, retrieved "
                f"{dt.date.today()}.\n\n")
        for s in sorted(r["surveys"], key=lambda x: x["surveyDate"]):
            f.write(f"## {s['surveyDate']} {s['surveySubType']}\n\n" +
                    re.sub(r"<br>\s*", "\n", re.sub(r"</?p>", "", s["narrative"] or "")).strip() + "\n\n")
    report["dnr_surveys_total"] = len(r["surveys"])


def wqp(report):
    raw_path = os.path.join(D, "raw", "wqp_whiteface_results.csv")
    old_ids = set()
    if os.path.exists(raw_path):
        old_ids = {r["ResultIdentifier"] for r in csv.DictReader(open(raw_path))}
    data = get(WQP, timeout=600)
    open(raw_path, "wb").write(data)
    rows = list(csv.DictReader(open(raw_path)))
    new = [r for r in rows if r["ResultIdentifier"] not in old_ids]
    report["wqp_new_results"] = len(new)
    report["wqp_new_by_type"] = {}
    for r in new:
        report["wqp_new_by_type"][r["CharacteristicName"]] = report["wqp_new_by_type"].get(r["CharacteristicName"], 0) + 1
    report["wqp_total_results"] = len(rows)

    out = []
    for r in rows:
        c = r["CharacteristicName"]
        try:
            v = float(r["ResultMeasureValue"])
        except ValueError:
            continue
        if c == "Depth, Secchi disk depth":
            u = r["ResultMeasure/MeasureUnitCode"]
            ft = v * 3.28084 if u == "m" else v if u in ("ft", "feet") else None
            if ft is not None:
                out.append(dict(date=r["ActivityStartDate"], site=r["MonitoringLocationIdentifier"], measure="secchi_ft", value=round(ft, 2)))
        elif c == "Temperature, water":
            m = re.search(r"\.(\d{3})F$", r["ActivityIdentifier"])
            z = int(m.group(1)) / 10 if m else None
            if z in (None, 0.0):
                f = v * 1.8 + 32 if r["ResultMeasure/MeasureUnitCode"].startswith("deg C") else v
                out.append(dict(date=r["ActivityStartDate"], site=r["MonitoringLocationIdentifier"], measure="surface_temp_f", value=round(f, 1)))
        elif c in ("True color", "Phosphorus", "Chlorophyll a, corrected for pheophytin"):
            out.append(dict(date=r["ActivityStartDate"], site=r["MonitoringLocationIdentifier"],
                            measure={"True color": "color_pcu", "Phosphorus": "phosphorus_mg_l",
                                     "Chlorophyll a, corrected for pheophytin": "chl_a_ug_l"}[c], value=v))
    out.sort(key=lambda x: (x["measure"], x["date"]))
    write_csv(os.path.join(D, "processed", "water_quality.csv"), out, ["date", "site", "measure", "value"])

    prof = {}
    for r in rows:
        if r["CharacteristicName"] not in ("Dissolved oxygen (DO)", "Temperature, water"):
            continue
        m = re.search(r"\.(\d{10})\.(\d{3})F$", r["ActivityIdentifier"])
        if not m:
            continue
        try:
            v = float(r["ResultMeasureValue"])
        except ValueError:
            continue
        z = int(m.group(2)) / 10
        k = (r["ActivityStartDate"], r["MonitoringLocationIdentifier"])
        e = prof.setdefault(k, {}).setdefault(z, {})
        if r["CharacteristicName"].startswith("Temp"):
            e["T"] = v if r["ResultMeasure/MeasureUnitCode"].startswith("deg C") else (v - 32) / 1.8
        else:
            e["DO"] = v
    prow = []
    for k in sorted(prof):
        if len(prof[k]) < 3:
            continue
        for z in sorted(prof[k]):
            T, DO = prof[k][z].get("T"), prof[k][z].get("DO")
            prow.append(dict(date=k[0], site=k[1], depth_m=z, depth_ft=round(z * 3.28084, 1),
                             temp_c=None if T is None else round(T, 2), temp_f=None if T is None else round(T * 1.8 + 32, 1), do_mg_l=DO))
    write_csv(os.path.join(D, "processed", "temp_oxygen_profiles.csv"), prow,
              ["date", "site", "depth_m", "depth_ft", "temp_c", "temp_f", "do_mg_l"])
    report["oxygen_profile_dates"] = sorted({r["date"] for r in prow})


def main():
    report = {"run": dt.datetime.now().isoformat(timespec="minutes"), "errors": []}
    for name, fn in (("dnr", dnr), ("wqp", wqp)):
        try:
            fn(report)
        except Exception as e:
            report["errors"].append(f"{name}: {e}")
            print(f"{name} failed: {e}", file=sys.stderr)
    try:
        subprocess.run([sys.executable, os.path.join(HERE, "fetch_ice_out.py")], check=True)
    except Exception as e:
        report["errors"].append(f"ice records: {e}")
    os.makedirs(os.path.join(D, "quality"), exist_ok=True)
    json.dump(report, open(os.path.join(D, "quality", "source_refresh.json"), "w"), indent=1)
    print(json.dumps(report, indent=1))
    sys.exit(1 if report["errors"] else 0)


if __name__ == "__main__":
    main()
