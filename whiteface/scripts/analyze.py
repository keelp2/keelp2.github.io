#!/usr/bin/env python3
"""Round 3 analysis: Whiteface season calendar, climate trends, oxygen squeeze, fishable days,
habitat by depth, and fish survey trends. Writes data/analysis/*.json|csv|png for the report."""
import csv
import datetime as dt
import json
import os
import statistics as st
from collections import defaultdict

import numpy as np

D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")
A = os.path.join(D, "analysis")
os.makedirs(A, exist_ok=True)


def doy_to_md(doy, year=2001):
    return (dt.date(year, 1, 1) + dt.timedelta(days=int(round(doy)) - 1)).strftime("%b %d")


def slope_per_decade(xs, ys):
    xs, ys = np.array(xs, float), np.array(ys, float)
    b = np.polyfit(xs, ys, 1)[0]
    r = np.corrcoef(xs, ys)[0, 1]
    return round(b * 10, 2), round(r, 2)


def main():
    rows = [r for r in csv.DictReader(open(os.path.join(D, "derived", "daily_conditions.csv"))) if r["source"] == "observed"]
    by_year = defaultdict(list)
    for r in rows:
        by_year[int(r["date"][:4])].append(r)
    years = [y for y in sorted(by_year) if 1981 <= y <= 2026 and len(by_year[y]) >= 330]

    # ---- Season calendar per year
    cal = []
    for y in years:
        rs = by_year[y]
        def first(pred):
            x = next((r for r in rs if pred(r)), None)
            return dt.date.fromisoformat(x["date"]).timetuple().tm_yday if x else None
        iceout = first(lambda r: r["ice"] == "0" and r["date"][5:7] < "07")
        icein = first(lambda r: r["ice"] == "1" and r["date"][5:7] >= "10")
        row = {"year": y, "ice_out": iceout, "ice_in": icein,
               "walleye_spawn_start": first(lambda r: "walleye" in r["spawning"]),
               "summer_start": first(lambda r: r["season_stage"] == "summer"),
               "fall_start": first(lambda r: r["season_stage"] == "fall"),
               "max_water_f": max(float(r["water_temp_f"]) for r in rs),
               "days_over_75f": sum(float(r["water_temp_f"]) >= 75 for r in rs),
               "oxygen_high_days": sum(r["oxygen_squeeze"] == "high" for r in rs),
               "oxygen_moderate_days": sum(r["oxygen_squeeze"] == "moderate" for r in rs),
               "open_water_days": sum(r["ice"] == "0" for r in rs)}
        cal.append(row)
    with open(os.path.join(A, "season_calendar_by_year.csv"), "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=cal[0].keys())
        w.writeheader()
        w.writerows(cal)

    summary = {}
    for k in ["ice_out", "walleye_spawn_start", "summer_start", "fall_start", "ice_in"]:
        v = [c[k] for c in cal if c[k]]
        summary[k] = {"median": doy_to_md(st.median(v)), "earliest": doy_to_md(min(v)), "latest": doy_to_md(max(v)),
                      "trend_days_per_decade": slope_per_decade([c["year"] for c in cal if c[k]], v)[0]}
    for k in ["open_water_days", "max_water_f", "days_over_75f", "oxygen_high_days"]:
        v = [c[k] for c in cal]
        b, r = slope_per_decade([c["year"] for c in cal], v)
        summary[k] = {"median": st.median(v), "min": min(v), "max": max(v), "trend_per_decade": b, "r": r}

    # ---- Oxygen squeeze & stage by month (share of days, 1981-2025)
    month = defaultdict(lambda: defaultdict(int))
    for y in years:
        for r in by_year[y]:
            m = int(r["date"][5:7])
            month[m]["n"] += 1
            month[m]["oxy_" + r["oxygen_squeeze"]] += 1
            month[m]["stage:" + r["season_stage"]] += 1
            month[m]["wind_ok"] += float(r["wind_max_mph"] or 99) < 20
            month[m]["calm"] += float(r["wind_max_mph"] or 99) < 12
            month[m]["water_f_sum"] += float(r["water_temp_f"])
    monthly = {}
    for m in range(4, 12):
        n = month[m]["n"]
        stages = sorted(((k[6:], v) for k, v in month[m].items() if k.startswith("stage:")), key=lambda x: -x[1])
        monthly[dt.date(2001, m, 1).strftime("%b")] = {
            "avg_water_f": round(month[m]["water_f_sum"] / n, 1),
            "pct_oxygen_high": round(100 * month[m]["oxy_high"] / n), "pct_oxygen_moderate": round(100 * month[m]["oxy_moderate"] / n),
            "pct_days_wind_under_20mph": round(100 * month[m]["wind_ok"] / n),
            "pct_days_wind_under_12mph": round(100 * month[m]["calm"] / n),
            "main_stages": [f"{s} {round(100 * v / n)}%" for s, v in stages[:2]]}

    # ---- Habitat area by depth band (from depth grid)
    g = np.load(os.path.join(D, "gis", "depth_grid.npz"))
    dep = g["depth_ft"]
    cell_acres = float(g["cell_m"]) ** 2 / 4046.86
    lake_acres = np.sum(~np.isnan(dep)) * cell_acres
    bands = [(0, 4), (4, 8), (8, 13), (13, 20), (20, 25), (25, 40)]
    habitat = {f"{a}-{b} ft": round(float(np.sum((dep >= a) & (dep < b)) * cell_acres)) for a, b in bands}
    usable_high = float(np.sum(dep < 15) * cell_acres)
    habitat_note = {"lake_acres_grid": round(lake_acres), "acres_shallower_than_15ft": round(usable_high),
                    "pct_lake_usable_during_high_oxygen_squeeze": round(100 * usable_high / lake_acres)}

    # ---- Fish survey trends (gill net walleye, pike, perch; trap net bluegill, crappie)
    catch = list(csv.DictReader(open(os.path.join(D, "processed", "dnr_catch_by_survey.csv"))))
    trends = {}
    for sp, gear in [("WAE", "Standard gill nets"), ("NOP", "Standard gill nets"), ("YEP", "Standard gill nets"),
                     ("BLG", "Standard trap nets"), ("BLC", "Standard trap nets"), ("RKB", "Standard trap nets")]:
        pts = [(int(r["date"][:4]), float(r["cpue"])) for r in catch if r["species"] == sp and r["gear"] == gear]
        if len(pts) >= 4:
            b, r = slope_per_decade(*zip(*pts))
            trends[sp] = {"gear": gear, "first": pts[0], "last": pts[-1], "change_per_decade": b, "r": r, "n_surveys": len(pts)}

    # Walleye size structure over time
    lens = list(csv.DictReader(open(os.path.join(D, "processed", "dnr_length_frequency.csv"))))
    wsize = {}
    for y in sorted({r["date"][:4] for r in lens if r["species"] == "WAE"}):
        L = [(int(r["length_in"]), int(r["count"])) for r in lens if r["species"] == "WAE" and r["date"].startswith(y)]
        n = sum(c for _, c in L)
        if n >= 50:
            wsize[y] = {"n": n, "median_in": float(np.median(np.repeat([l for l, _ in L], [c for _, c in L]))),
                        "pct_15_plus": round(100 * sum(c for l, c in L if l >= 15) / n),
                        "pct_20_plus": round(100 * sum(c for l, c in L if l >= 20) / n)}

    # Does warmer water / longer season line up with walleye catch? (very small n: descriptive only)
    gdd = {c["year"]: c["days_over_75f"] for c in cal}
    out = {"season_summary_1981_2026": summary, "by_month": monthly, "habitat_acres_by_depth": habitat,
           "habitat_note": habitat_note, "survey_trends": trends, "walleye_size_by_survey": wsize,
           "n_years": len(years)}
    json.dump(out, open(os.path.join(A, "analysis_summary.json"), "w"), indent=1)

    # ---- Chart: season calendar over the years
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    fig, axes = plt.subplots(2, 1, figsize=(10, 7), dpi=110, sharex=True)
    yrs = [c["year"] for c in cal]
    for k, lab, col in [("ice_out", "Ice-out", "#1f77b4"), ("walleye_spawn_start", "Walleye spawn starts", "#2ca02c"),
                        ("summer_start", "Summer (68°F+)", "#ff7f0e"), ("fall_start", "Fall (<60°F)", "#8c564b"),
                        ("ice_in", "Freeze-up", "#7f7f7f")]:
        axes[0].plot(yrs, [c[k] for c in cal], marker="o", ms=3, lw=1, label=lab, color=col)
    ticks = [dt.date(2001, m, 1).timetuple().tm_yday for m in range(4, 13)]
    axes[0].set_yticks(ticks, [dt.date(2001, m, 1).strftime("%b") for m in range(4, 13)])
    axes[0].legend(fontsize=8, ncol=3)
    axes[0].set_title("Whiteface Reservoir season timing, modeled from weather (1981–2026)")
    axes[1].bar(yrs, [c["oxygen_high_days"] for c in cal], color="#d62728", label="High oxygen-squeeze days")
    axes[1].bar(yrs, [c["oxygen_moderate_days"] for c in cal], bottom=[c["oxygen_high_days"] for c in cal],
                color="#ff9896", label="Moderate")
    axes[1].set_ylabel("days per year")
    axes[1].legend(fontsize=8)
    fig.tight_layout()
    fig.savefig(os.path.join(A, "season_calendar.png"))
    print(json.dumps(out, indent=1))


if __name__ == "__main__":
    main()
