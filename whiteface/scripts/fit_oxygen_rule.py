#!/usr/bin/env python3
"""Derive the oxygen-squeeze rule from Whiteface temperature and oxygen profiles.

Finding (documented in data/models/oxygen_rule.json):
  * Wind does NOT predict mixing usefully here (best wind rule 78% vs 74% "always layered").
  * Surface temperature does: >=68F -> layered 11/12 profiles; 63-68F -> 6/7; <63F -> 2/4.
  * 2019 oxygen: below 4 mg/L from ~13 ft (Jul 15, surface 75F) and ~23 ft (Jun 24, surface 66F).
"""
import collections
import csv
import json
import os

D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")


def main():
    prof = collections.defaultdict(dict)
    for site, date, depth, temp, src in csv.reader(open(os.path.join(D, "raw", "usgs", "whiteface_obs.csv"))):
        prof[date][float(depth)] = float(temp)
    bands = [(20, 99), (17, 20), (0, 17)]
    counts = {}
    for lo, hi in bands:
        n = k = 0
        for p in prof.values():
            zs = sorted(p)
            if len(zs) < 4 or zs[-1] < 6:
                continue
            if lo <= p[zs[0]] < hi:
                n += 1
                k += (p[zs[0]] - p[zs[-1]]) >= 2
        counts[f"{lo*1.8+32:.0f}F+" if hi == 99 else f"{lo*1.8+32:.0f}-{hi*1.8+32:.0f}F"] = f"{k}/{n} layered"
    rule = {
        "evidence": {"stratification_by_surface_temp": counts,
                     "oxygen_2019": "DO < 4 mg/L from 13 ft on 2019-07-15 (surface 75F); from 23 ft on 2019-06-24 (66F); "
                                    "mixed to ~25 ft on 2019-08-27 (67F, after windy days)",
                     "wind_skill": "best wind threshold 78% accuracy vs 74% base rate: not used",
                     "n_temperature_profiles": sum(int(v.split('/')[1].split()[0]) for v in counts.values())},
        "bands": [
            {"min_surface_f": 68, "months": [6, 7, 8], "level": "high", "max_depth_ft": 15,
             "note": "Lake is almost surely layered; water deeper than ~13-15 ft likely low in oxygen. Fish shallower."},
            {"min_surface_f": 63, "months": [6, 7, 8, 9], "level": "moderate", "max_depth_ft": 20,
             "note": "Lake probably layered; skip the deepest holes (over ~20 ft)."},
        ],
        "confidence": "low-moderate: oxygen measured in only two summers (2005, 2019)",
    }
    json.dump(rule, open(os.path.join(D, "models", "oxygen_rule.json"), "w"), indent=2)
    print(json.dumps(rule, indent=2))


if __name__ == "__main__":
    main()
