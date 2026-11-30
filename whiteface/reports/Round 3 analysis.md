# Whiteface Reservoir: round 3, models and analysis

*Built 2026-11-30. Code in [`../scripts/`](../scripts/), outputs in [`../data/`](../data/README.md).*
Everything here comes from data, and each model reports how well it holds up on data it wasn't fitted to.
**Nothing has been checked against real catches yet.** That needs Dad's trip results.

## 1. What's running now (automatic, every 6 hours)
GitHub Action `whiteface conditions log`:
1. **Logs** every hourly reservoir-level bulletin (NWS API keeps ~7 days, so gaps self-heal) and daily weather.
2. **Builds** daily conditions from 1980 to 16 days ahead: estimated water temperature, ice, season stage, spawning species, oxygen squeeze.
3. **Recommends** for today and each forecast day: rating, species, where, depth, what to use, best hours, flags, all with reasons.
4. **Checks** data quality (33 checks: ranges, duplicates, gaps, freshness, model accuracy, recommendation sanity) → `data/quality/report.md`.
5. **Commits** the results. The app will read one small file: `data/app/conditions.json` (~12 KB).

## 2. Models and how good they are
| Model | Method | Accuracy on data it wasn't fitted to | Trained on |
|---|---|---|---|
| **Surface water temperature** | air2water-style (air temperature → lake temperature) + ice | **RMSE 2.4–3.0 °C (4–5 °F)** out of sample; 78% of days within 2 °C (3.6 °F) | 90 days of measured surface temps, 1986–2025 |
| **Ice-out date** | degree-day model (thicker ice needs more warm days) | **±2.9 days** (trained before 2005, tested after); 88% of years within 5 days | 41 years: Whiteface's own records (6 years) + Loon Lake, 11 km away |
| **Oxygen squeeze** | rule from surface temperature | Surface ≥68 °F → layered in **11 of 12** profiles; 63–68 °F → 6 of 7 | 23 temperature profiles (1986–2019), oxygen in 2005 + 2019 |
| **Depth grid** | interpolated DNR contours, 20 m cells | Area-by-depth within **1.8 points** of the independent USGS curve at every depth | 646 DNR contour lines (1997 map) |

**What didn't work (and is left out):**
- **Wind does not predict when the lake mixes.** The best wind rule was right 78% of the time, but "always layered in summer" is right 74%. Not worth using.
- **Exact mixing depth** can't be predicted from weather (leave-one-out error 2.3 m vs 2.4 m spread). The app uses a depth limit (~15 or ~20 ft) instead of a precise number.
- **Freeze-up date** is not calibrated (no fall ice records were used). Treat the November dates as rough.

## 3. Whiteface's year (modeled, 1981–2026)
| Event | Typical (median) | Range | Trend |
|---|---|---|---|
| Ice-out | **Apr 22** | Mar 24 – May 9 | ~0.5 days earlier per decade |
| Walleye spawn starts (42 °F+) | **Apr 26** | Apr 2 – May 11 | before the opener most years |
| MN walleye/pike opener | Saturday before Mother's Day (May 9 in 2026) | | |
| Summer (68 °F+) | **Jun 16** | May 28 – Jul 3 | ~1 day earlier per decade |
| Fall (below 60 °F) | **Sep 26** | Sep 15 – Oct 15 | ~2 days later per decade |
| Freeze-up | ~Nov 20 *(rough)* | Nov 5 – Dec 4 | |

- **Open water:** median 211 days a year, up about 2 days per decade (weak trend, r = 0.19).
- **Peak water temperature:** median 79 °F, range 74–84 °F.
- **Oxygen squeeze:** median 75 "high" days a year, nearly all of July and August, plus ~half of June.

**By month (1981–2025):**
| Month | Avg water | Main stage | Oxygen squeeze (high / moderate) | Days with wind under 12 mph |
|---|---|---|---|---|
| May | 55 °F | post-spawn (57%), spawn (19%) | 0 / 0% | 55% |
| Jun | 68 °F | summer 51%, early summer 46% | 47 / 41% | 63% |
| Jul | 74 °F | summer | 99 / 1% | 75% |
| Aug | 73 °F | summer | 94 / 6% | 73% |
| Sep | 65 °F | late summer / early fall | 0 / 61% | 61% |
| Oct | 51 °F | fall | 0 / 0% | 54% |

*Note: "high" oxygen squeeze means the conditions under which the lake was layered in 11 of 12 measured profiles. Windy spells can still mix it (as on Aug 27, 2019), so it means likely, not certain.*

## 4. Habitat: how much of the lake is fishable
| Depth | Acres | Share |
|---|---|---|
| 0–4 ft | 872 | 19% |
| 4–8 ft | 847 | 19% |
| 8–13 ft | 968 | 21% |
| 13–20 ft | 1,049 | 23% |
| 20–25 ft | 585 | 13% |
| 25–40 ft | 214 | 5% |

During the midsummer oxygen squeeze, **about 69% of the lake (3,100 acres shallower than 15 ft) stays usable**, and the fish are concentrated in it. That's why the summer advice is "6–13 ft, flat edges and hump tops."

**Structure found automatically** (`data/gis/structure.geojson`, map in `data/gis/depth_map.png`):
- **173 drop-offs:** the steepest 10% of edges in the 6–22 ft walleye zone.
- **34 humps:** at least 4 ft shallower than the water around them.
- **4 deep channel / hole areas:** the flooded Whiteface River bed in the lower basins.
- **5 large flats** (20+ acres, 4–10 ft).
- **185 islands** (flooded forest and bogs).

## 5. The fish: 54 years of DNR surveys
| Species | Trend (catch per net per decade) | Strength |
|---|---|---|
| **Walleye** (gill net) | **+0.55**, from 5.7 (1968) to 9.7 (2022) | r = 0.70, rising |
| Bluegill (trap net) | +0.77, from 0.06 to 3.3 | r = 0.85, rising |
| Black crappie (trap net) | +0.39, from 0.06 to 1.4 | r = 0.66, rising |
| Rock bass (trap net) | +0.12 | r = 0.47 |
| Northern pike (gill net) | flat | r = −0.09 |
| **Yellow perch** (gill net) | **−0.26**, from 2.7 to 1.5 | r = −0.83, falling |

**Walleye size:** the median fish was 10–14 in across surveys; 12–38% were 15 in or more and 1–5% were 20 in or more. There's no clear trend; it cycles with strong year-classes (2017 was the bigger-fish survey).

*Caution:* 7 surveys is a small sample. The trends are real in the DNR data but say nothing about cause. Fewer perch could mean more walleye predation, a change in habitat, or chance.

## 6. Recommendation engine v1
`scripts/wf_recommend.py`. Rules by season stage, adjusted by the strength of evidence:
- **Strong:** season stage from water temperature, light (cloud cover, dawn/dusk), oxygen squeeze depth limit.
- **Moderate:** weekend and holiday fishing pressure.
- **Weak/excluded:** wind direction ("walleye chop"), barometric pressure, moon.

Whiteface-specific choices:
- Dark water (Secchi ~4 ft): the bright-sun penalty is small, and walleye are expected shallower and feeding more in daytime than in a clear lake.
- Midsummer: never sends him deeper than ~15 ft (oxygen).
- Fall/late fall: old river channel edges and deep holes.
- Walleye and pike show as closed before the opener.
- Safety flags: wind 18+ mph (fish the lee side), 25+ mph (consider another day), near-freezing water.
- Release-care flag when water is 68 °F+.

Example (summer, overcast, 72 °F water): *"Best bet: walleye (4/5): flat edges and hump tops, staying shallow, 6–13 ft. Crawler harness, leech rigs, or trolled crankbaits. Best hours 8–10 AM, 3–5 PM. Oxygen squeeze: stay shallower than ~15 ft."*

## 7. Gaps and next steps
1. **Dad's interview** (`DAD_INTERVIEW.md`): his spots become map layers, and his experience checks these rules. Highest value.
2. **Outcome data:** even a few "how'd it go" notes per season let us score the engine.
3. **Spot picker:** connect recommendations to specific structure points (nearest drop-offs and humps in the recommended depth, near his launch).
4. **Satellite:** Landsat surface temperature to check the water model in-season; Sentinel-2 for ice-out and weed beds.
5. **Hourly wind history**, to test "windblown shoreline" against his reports.
6. **The app** (phone + laptop) reading `data/app/conditions.json` and `structure.geojson`.
