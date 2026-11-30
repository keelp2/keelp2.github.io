# Whiteface Reservoir: round 2, verified data

*Pulled from the original sources on 2026-11-30. Files are in [`../data/`](../data/README.md).*
Round 1 relied on secondary sources. This round checks those figures against the originals and corrects several.

## Corrections to round 1
| Round 1 said | Verified | Source |
|---|---|---|
| Clarity "~2 m (6.5 ft)", near the walleye light optimum | **Median ~4 ft (1.2 m)** across 825 readings, 1976–2025. **Darker than the walleye optimum.** USGS model uses 1.12 m. | Water Quality Portal; USGS |
| "Stained" water | **Heavily stained**: true color 70–160 PCU (over 40 counts as stained), organic carbon 14–37 mg/L | Water Quality Portal |
| Oxygen floor unknown, "probably mixes" | **Stratifies and loses oxygen in midsummer**: July 2019 oxygen fell below 4 mg/L at 13 ft and near 0 below 23 ft. It mixed again by late August. | MPCA profiles |
| Last survey 2017 or 2022? | Both. Surveys: 1968, 1996, 2001, 2007, 2012, 2017 (standard), **2021 (targeted panfish)**, **2022 (standard)** | DNR LakeFinder |
| Area 3,592–5,440 acres | **4,567 acres** (DNR), 2,934 littoral acres; DNR also says "98% littoral". Max depth 35 ft. Shoreline 93 mi | DNR LakeFinder |
| Smallmouth bass? | **Not present**: none in any survey since 1968 | DNR LakeFinder |
| Panfish limits (one source) | **Confirmed**: since 2021, 5 sunfish daily (20 possession), 5 black crappie daily (10 possession) | DNR 2022 narrative |
| Dam ~1922–23 | DNR says **1923**. Much of the basin is **flooded forest**. | DNR narrative |
| Water level | **1,452.82 ft on 2026-11-30**, outflow 81 cfs (target 1,452.92) | NWS Duluth RR1 (Minnesota Power) |

## The fishery (DNR surveys)

**Gill net catch per net (open-water species):**

| | 1968 | 1996 | 2001 | 2007 | 2012 | 2017 | 2022 |
|---|---|---|---|---|---|---|---|
| Walleye | 5.7 | 7.6 | 8.1 | 9.6 | 7.7 | 7.1 | **9.7** |
| Northern pike | 1.5 | 2.6 | 1.7 | 1.2 | 0.9 | 1.0 | 2.3 |
| Yellow perch | 2.7 | 2.7 | 2.4 | 1.6 | 1.8 | 1.4 | 1.5 |
| White sucker | 3.3 | 4.9 | 4.1 | 2.7 | 6.3 | 4.8 | 5.8 |

**Trap net catch per net (shallow-water species):**

| | 1996 | 2001 | 2007 | 2012 | 2017 | 2021* | 2022 |
|---|---|---|---|---|---|---|---|
| Bluegill | 1.2 | 3.1 | 2.9 | 2.7 | 5.2 | 16.6* | 3.3 |
| Black crappie | 1.1 | 1.4 | 2.9 | 3.1 | 1.8 | 2.1* | 1.4 |
| Rock bass | 0.5 | 0.9 | 0.5 | 0.3 | 0.8 | 1.4* | 1.7 |

\*2021 was a spring panfish survey with special trap nets, so it isn't directly comparable.

**What that means for Dad:**
- **Walleye is the best bet and holding steady or rising.** Natural reproduction only (no stocking since 1970). Lots of fish, small on average: in 2022, 42% were under 12 in, 21% were 15 in or more, and 2% were 20 in or more. Several strong young year-classes.
- **Bluegill and crappie are the quality fish.** Bluegill average 7.9–8.2 in, and 67–69% of adults are over 8 in. Crappie average 9.6–11 in, with half of adults over 10 in. The special limits exist to protect them.
- **Pike** are average in numbers and small (mean 19.5 in in 2022, a few up to 28 in).
- **Rock bass** are increasing. Perch are declining slowly (forage for walleye).
- Also present: burbot, pumpkinseed, channel catfish (one 35-in fish in 2022), and black bullhead. Forage fish: perch, white sucker, spottail and golden shiners, trout-perch, logperch.

## Water

**Clarity (Secchi, feet), median by month, all years:**
May 4.5 · Jun 4.1 · Jul 4.0 · Aug 3.6 · Sep 3.5 · Oct 3.2.
It darkens through the season. Recent years (2012–2025) run about 3.0–4.0 ft, versus 4.0–5.0 ft in 1995–2010.

**Oxygen and temperature by depth (2019, deep site 201):**
| Date | Surface | Layering | Oxygen below 4 mg/L starts at |
|---|---|---|---|
| May 28 | 57°F | Fully mixed | none |
| Jun 24 | 66°F | Starting (thermocline ~16–20 ft) | ~23 ft |
| **Jul 15** | **75°F** | **Strong** | **~13 ft** (near 0 by 23 ft) |
| Aug 27 | 67°F | Mixed to ~25 ft | only the last foot |
| Sep 23 | 64°F | Mixed | none |

**Lake area by depth (USGS):** 84% deeper than 3 ft · 56% deeper than 10 ft · 42% deeper than 13 ft · 22% deeper than 20 ft · 4% deeper than 26 ft · 1% deeper than 30 ft.

So in a July heat stretch like 2019, **the bottom across roughly 40% of the lake was too low in oxygen for walleye.** Fish get squeezed into the top ~13 ft. That directly shapes the recommendations: during calm, hot spells, fish 6–13 ft, on flats and edges, not the deep holes.

**Water temperature data for our own model:**
- 275 USGS training measurements (1986–2019).
- 74 surface temperatures (1976–2025), many recent (2022–2025, 65 readings).
- This is enough to calibrate an air-temperature-to-water-temperature model (air2water) against Open-Meteo weather.

## Light: what the dark water means
- At ~4 ft Secchi and 70–160 PCU color, Whiteface is **darker than the walleye optimum** (~2 m Secchi in the Lester et al. habitat model).
- In water this dark, walleye are less light-limited: expect **more daytime feeding and shallower fish** than in clear lakes. Dawn and dusk still help, but bright, sunny midday is less of a penalty here.
- Lure color: in dark tannic water, visible light shifts to yellow and red, so bright and high-contrast colors (chartreuse, orange, yellow, glow) are the physics-based choice. Evidence is mixed, as noted in round 1.

## Structure
- **DNR depth maps** (2 sheets + 1, `data/raw/dnr_lakemaps/`) show the **old Whiteface River channel** as tight, deep contours down the long northwest arm. There's no need to hunt for 1800s survey plats for the channel.
- The basin is **flooded forest**, which means timber, stumps and floating bogs (all marked on the map).
- **Boat accesses:** USFS campground (north), MN Power concrete ramp on Blais Road near the dam (south), plus an undeveloped back-in off North Whiteface Road.

## Satellite and models
- **Sentinel-2:** 24 clear days in May–Oct 2025. **Landsat:** 16 clear days. Catalogs searchable with no key; image files need a GitHub Action (blocked here).
- **USGS lake temperature model:** Whiteface is included and was a training lake, but predictions are only in 3.9–8.7 GB bundles.

## Still open
- Whether the 2019 oxygen pattern is typical. It's one summer, so we'll use weather (hot and calm vs windy) to estimate it each year.
- Water levels before today (no archive exists; logging starts now).
- Weather backfill 1986–present (the scheduled job continues it).
- Mean depth: the DNR map legend lists it, but at low resolution.
