# Whiteface Reservoir Fishing Project: Ideas & Data Sources

A data-driven fishing helper for Dad at Whiteface Reservoir (St. Louis County, MN).

**Guiding rule:** every recommendation has to show *why*, and we measure whether
the recommendations actually work. If an idea doesn't hold up in the data, we
drop it.

## About Dad (design constraints)
- **Little or no data entry.** The app has to be useful even if he never types anything.
- **Doesn't photograph his catches.**
- **Open water only, no ice fishing.**
- **One place for everything:** a single UI that works on his phone *and* a laptop.
- **iPhone.**
- **Targets walleye first, but fishes for everything.**
- **Mostly catch-and-release.** Success means catching fish, not keeping them.

Status key: 💡 idea · 🔍 needs verifying · 📄 found in research, not yet checked against the original source · ✅ verified · 🛠️ built · ❌ ruled out

**Research:**
- Round 1 (secondary sources): [`reports/Whiteface Reservoir fishing data sources.md`](reports/Whiteface%20Reservoir%20fishing%20data%20sources.md), notes in [`research_notes/`](research_notes/).
- **Round 2 (verified from original sources):** [`reports/Round 2 verified data.md`](reports/Round%202%20verified%20data.md). Data in [`data/`](data/README.md).

## Key facts (✅ verified 2026-11-30 unless marked)
- ✅ **DNR lake ID 69037500**, USGS lake nhdhr_120020456, NWS/MN Power station MRKM5.
- ✅ **4,567 acres**, max depth 35 ft, 2,934 littoral acres ("98% littoral"), 93 mi of shoreline.
- ✅ **Built 1923** (dams on the Whiteface River and Skunk Creek), mostly **flooded forest**. 📄 Minnesota Power, FERC Project 2360.
- ✅ **Water level 1,452.82 ft** on 2026-11-30 (target 1,452.92), outflow 81 cfs. No public archive, so we log it from now on.
- ✅ **Walleye: plentiful, small, natural reproduction.** 9.7 per gill net in 2022 (5.7 in 1968, rising). 21% of fish ≥15 in, 2% ≥20 in. No stocking since 1970.
- ✅ **Quality bluegill and crappie** (bluegill ~8 in average, crappie ~10 in). Special limits since 2021: 5 sunfish daily (20 possession), 5 crappie daily (10 possession).
- ✅ Pike average and small. Rock bass rising. Perch slowly declining. **No smallmouth bass** in any survey since 1968.
- ✅ **Dark, tea-stained water:** Secchi median ~4 ft (not 2 m), color 70–160 PCU. Darkens through the summer.
- ✅ **Midsummer oxygen squeeze:** July 2019 oxygen fell below 4 mg/L at ~13 ft (bottom of ~40% of the lake). Mixed again by late August.
- ✅ **DNR depth maps show the old river channel** down the northwest arm.
- ✅ Boat ramps: USFS campground (north) and MN Power ramp on Blais Road by the dam (south).

---

## 1. Core product

The core is a **lake intelligence app**: everything about Whiteface in one place,
fed by public data, and useful with **zero input from Dad**. Anything he adds is a bonus.

### One UI, phone + laptop
| Status | Piece | Notes |
|---|---|---|
| 💡 | **Responsive web app (PWA) on this GitHub Pages site** | Same URL on phone and laptop. Installs to his home screen like an app. Phone layout: big text, quick glance. Laptop layout: big map plus panels for digging in. |
| 💡 | **iPhone install** | Safari → Share → "Add to Home Screen". Runs full-screen like an app. |
| 💡 | **"Good day to go" alerts** | iOS allows push notifications for home-screen web apps (iOS 16.4+). He gets a heads-up when the next few days look great, with zero input. |
| 💡 | **Offline mode** | Cache the map and today's plan before he leaves, so it works with no signal on the lake. |
| 💡 | **Data pipeline** | Live data like weather is fetched in the browser. Heavy data (satellite, USGS models, DNR files) is processed on a schedule (GitHub Actions) into static files the app loads. No server to maintain. |

### Screens
| Status | Screen | Notes |
|---|---|---|
| 💡 | **Today** | "Best bets" for today: where, what depth, what to use, best hours, and why. Plus wind, light, temperatures and the water level. |
| 💡 | **Map** | One layered map: DNR contours, sonar contours, old river channel, drop-offs, weeds, today's wave exposure, recommended zones. Layers toggle on and off. |
| 💡 | **Lake** | Fish populations and size structure from DNR surveys, stocking, clarity, temperature by depth, and the season stage (spawn, summer, fall). |
| 💡 | **Forecast** | Rating for the next several days, so he can pick which day to go. |

### Recommendations
| Status | Piece | Notes |
|---|---|---|
| 💡 | **Multi-species** | Walleye is the headline, plus cards for pike, crappie, bluegill and perch. **Smallmouth only if a DNR survey confirms them.** Includes "what's biting best today" across species. |
| 💡 | **Optimize for action, not keepers** | He releases most fish, so rank by expected catch rate, not size or harvest |
| 💡 | **Release-care tips** | Real science: release mortality rises with warm water and when fish come up from deep water (barotrauma, ~25–30 ft+). Flag it on hot days or deep bites. |
| 💡 | **Regulations** | Show limits and slots for reference; less central since he rarely keeps fish |
| 💡 | **Recommendation engine** | Rules based on solid fish biology plus public data. Output: area type + depth range + presentation + best hours + reasons. Works with no personal data. |
| 💡 | **Personal tuning (optional)** | If we get any of his data (see section 5), it adjusts the rules: biology is the starting point, his results shift it. |
| 💡 | **Scorekeeping** | Harder without his input. Options: one optional 👍/👎 after a trip, or someone asks him "how'd you do?" and enters it. Even a few results per season help. |

## 2. What the biology supports (rules engine inputs)

*Revised after the research (see report). Some of my earlier picks were too confident.*

**Strong:**
- **Water temperature → seasonal phase and spawn timing.** Walleye spawn ~42–50°F, grow best ~68–75°F. Spawn order: pike → walleye → perch → smallmouth → crappie → bluegill.
- **Light.** Clarity, time of day and cloud cover. Walleye habitat is best near ~2 m Secchi. ✅ Whiteface is *darker* (~4 ft Secchi), so walleye are less light-limited: more daytime feeding, shallower fish. Keep the midday penalty small.
- **Oxygen (Whiteface-specific).** ✅ In hot, calm midsummer spells, water deeper than ~13 ft can be too low in oxygen. Steer to 6–13 ft then.
- **Recent fishing pressure.** Strong for pike (catch rate drops after heavy pressure), plausible for walleye. New factor: weekends and holidays vs weekdays.
- **Release mortality vs water temperature and depth.** Mille Lacs walleye: 0% below 68°F, 12% above. Barotrauma risk deeper than ~30 ft (only Whiteface's deepest hole).

**Mixed. Use a small weight:**
- Structure and edges (sensible, but thin direct evidence on catch rates).
- Moon phase/position: a small positive effect for walleye in one large Wisconsin study.
- Lure color: the best color shifts with clarity (Lake Erie app data).

**Weak. Show it, don't lean on it:**
- ~~Strong~~ Wind / "walleye chop": no direct test, one tracking study found no effect.
- ~~Strong~~ Presentation matched to temperature: common practice, little hard evidence.
- Barometric pressure: no peer-reviewed walleye effect found.
- Mayfly hatches: real prey, but catch effects aren't quantified.

## 3. Data sources

### Lake and fish basics
| Status | Source | What it gives us |
|---|---|---|
| ✅ | MN DNR LakeFinder (JSON: `maps.dnr.state.mn.us/cgi-bin/lakefinder/detail.cgi?type=lake_survey&id=69037500`) | Depth contour map, lake stats, fishing regulations |
| ✅ | MN DNR fish surveys: 1968, 1996, 2001, 2007, 2012, 2017, 2021 (panfish), 2022 → `data/processed/dnr_*.csv` | Netting catch rates by species, size and age structure, year-class strength ("lots of 15–18 in walleye right now") |
| ✅ | MN DNR stocking records | No walleye stocking since 1970 (natural reproduction), so year-class strength comes from surveys, not stocking |
| ✅ | DNR depth contour maps | 3 sheets (PDF + 300 dpi TIF) in `data/raw/dnr_lakemaps/`. The GIS version moved to `gis.data.mn.gov` (host not allowed yet). |
| 📄 | DNR historical ice-out/ice-in dates | No Whiteface record found yet; may need a nearby long-record lake, or detect ice-out from Sentinel-2 (proven within ~3 days) |

### Water temperature (the big gap)
| Status | Source | Notes |
|---|---|---|
| ✅ | **USGS modeled lake temperatures** | Whiteface is in Corson-Dosch 2023 (a training lake: 275 measurements pulled). Predictions only in 3.9–8.7 GB bundles; not downloaded. Hypsography (area by depth) pulled. |
| 📄 | **USGS walleye thermal-optical habitat (TOHA)** | 881 MN lakes, 1980–2018. Is Whiteface one of them? |
| 📄 | Landsat 8/9 thermal band | ~1.3°C error in open water, ~4.9°C near shore. Main basin and wide bays only. No-key access via Planetary Computer. |
| 💡 | His fish finder's temp reading | Most accurate. He types it into the log, or we OCR a photo of the screen. |
| 💡 | **Estimate from air temperature (air2water)** | **Main plan for current water temp:** calibrate on USGS 1980–2022, drive with Open-Meteo, check against Landsat |
| 💡 | DIY temperature string | Loggers at several depths on a buoy ($50–100). Real temperature-by-depth all season. |

### Structure and the bottom
| Status | Source | Notes |
|---|---|---|
| ✅ | **Pre-reservoir maps** | Dam ~1922–23, so **all USGS topos and aerials (oldest 1939–40) are after flooding.** Only the 1800s General Land Office survey plats and notes (BLM GLO Records / MN DNR) show the river before it. Still worth georeferencing for the old channel. |
| 📄 | **Drawdown shorelines from satellite** | Limited: most of the drawdown happens under ice. Open-water range is small. |
| 📄 | MN statewide LiDAR | 2011 Arrowhead collection + 2021–24 statewide refresh. Doesn't see underwater; gives bank slope, canopy height (shading) and the pool level on the flight date. |
| 💡 | Sonar logs: depth + bottom hardness | Rock vs mud vs weeds; hard-to-soft transitions |
| 💡 | Sonar logs: fish marks | Auto-detect fish arches along his tracks, so we know where fish are even when they aren't biting |
| 💡 | Fish finder auto-mapping (Garmin Quickdraw / Humminbird AutoChart / Lowrance Genesis) | His unit may build contours itself. Depends on his model. |
| 💡 | Fish finder companion apps (e.g. Garmin ActiveCaptain) | Some sync contours and waypoints to a phone automatically. Could mean zero effort for him. Depends on his model. |
| 💡 | Sentinel-2 imagery | Weed bed extent in the shallows, seasonal weed growth |

### Water conditions
| Status | Source | Notes |
|---|---|---|
| ✅ | MPCA / Water Quality Portal | 825 Secchi readings (1976–2025), 74 surface temps, color, phosphorus, and **temp/oxygen profiles (2005, May–Sep 2019)** → `data/processed/` |
| 💡 | Sentinel-2 imagery | Algae blooms, mud lines and clarity, ice-out date |
| 🛠️ | Reservoir water level (NWS Duluth RR1, station MRKM5) | Logger built (`scripts/log_conditions.py`, every 6 h). Not archived anywhere (checked the Iowa Mesonet archive). |
| ❌ | USGS stream gauges | Whiteface River gauges are discontinued; no real-time flow. Use rainfall instead. |
| 💡 | Rainfall history (Open-Meteo) | Runoff, staining, and inflow activity |

### Weather and light
| Status | Source | Notes |
|---|---|---|
| ✅ | Open-Meteo (forecast + historical) | Free, no key, non-commercial, <10k calls/day, CC BY 4.0 attribution |
| 📄 | National Weather Service API | Needs a User-Agent header browsers can't set, so fetch it from a scheduled job |
| 💡 | Sun position (computed) | Exact |

## 4. Derived signals (computed by us)

| Status | Signal | How |
|---|---|---|
| 💡 | **Wave exposure per shoreline** | Wind direction × open-water distance across the lake ("fetch") → wave height on every bank. Tells which points are getting pounded today. |
| 💡 | **Multi-day wind history** | Wind over the past 2–3 days, not just today. Sustained wind sets up currents and mud lines. |
| 💡 | **Light at depth** | Water clarity × cloud cover × sun angle → where light levels suit walleye today |
| 💡 | **Shoreline shading** | Sun angle + LiDAR tree and terrain heights → which banks are shaded at a given hour |
| 💡 | **Spawn-timing model** | Degree-days after ice-out → walleye, crappie (~62°F), smallmouth, and panfish spawn windows |
| 💡 | **Mayfly hatch prediction** | Water degree-days → Hexagenia emergence. The bite often slows while fish gorge. |
| 💡 | **Oxygen floor** | ✅ Real: July 2019 floor at ~13 ft. Model it each year from heat and calm-wind stretches, check against the 2019 profiles. |
| 💡 | **"Days like today"** | Find past days with similar conditions (his trips if we have them, fishing reports otherwise) and show what worked |
| 💡 | **Day rating** | Combine the signals into a simple rating for each upcoming day |

## 5. Human and community data

Personal data is optional. It has to come from things he already does, or from someone else doing the entry.

| Status | Source | Notes |
|---|---|---|
| 💡 | **Waypoints already on his fish finder** | Many anglers mark spots on the unit. Export them once and we have his spots without any new habit. |
| 💡 | **Fish finder logs/sync** | If his unit records or syncs automatically, his trips come in with no typing |
| 💡 | **Interview Dad (one-time, you do it)** | His known spots and patterns become a starting knowledge base the data can confirm or correct |
| 💡 | **Post-trip check-in by family** | You ask "how'd you do, where, on what?" and enter it for him |
| 💡 | **Optional one-tap "fish" button** | There if he ever wants it; nothing depends on it |
| 📄 | Fishing reports | No regular Whiteface report exists. Explore Minnesota weekly updates are scrapeable. DNR regional outlooks. Bait shops/forums still to check. Fishbrain has no public API. |
| 💡 | **Fishing pressure proxy** | Weekends, holidays, campground occupancy (Recreation.gov) as a pressure signal |
| 💡 | Bird activity (eBird: gulls, cormorants, loons, eagles) | Possible baitfish proxy. Probably weak. |

## 6. Hardware options

| Status | Idea | Notes |
|---|---|---|
| 💡 | DIY sonar logger | Blue Robotics Ping2 (~$300–400) + Raspberry Pi/ESP32 + GPS. Logs automatically whenever the boat is powered, so there's nothing for him to remember. |
| 💡 | Temperature string on a buoy | See water temperature above |
| 💡 | Cheap underwater camera | Check bottom type and weeds at spots the map flags |

## 7. Make it easy for Dad

- Zero required input. Open it and it tells him something useful.
- One link that works on phone and laptop; install to his home screen.
- Big text, high contrast, readable in sunlight.
- If we use his fish finder data: a laminated card taped to the console for the record button, and a trip out together to set it up.

## Dropped (don't fit Dad)
- ~~Rebuilding history from his camera roll~~: he doesn't take catch photos.
- ~~Ice safety / ice thickness~~ and ~~ice-house clusters~~: he doesn't ice fish. (Ice-out dates still matter for spring timing.)
- ~~Catch log as the core~~: now optional, not required.

---

## Open questions
- [ ] Dad's fish finder brand and model → **unknown.** Next time someone is at the boat, snap a photo of the unit (brand is usually on the bezel). The app works without it.
- [x] Main target species → **walleye first, but everything; mostly catch-and-release**
- [x] Open water only, or ice fishing too? → **Open water only**
- [x] Does he have years of fish photos on his phone? → **No**
- [ ] Does he mark waypoints on his fish finder?
- [x] iPhone or Android? → **iPhone**

## Next steps
**Done in round 2:** DNR surveys ✅, water level logger 🛠️, water quality and oxygen ✅, USGS coverage ✅, depth maps ✅, satellite catalogs ✅.

1. **Merge to the default branch** so the scheduled logger starts (water level history is lost every day it isn't running). It will also finish the weather backfill (1986 → now).
2. Calibrate the air2water water-temperature model (weather log + 349 measured temperatures).
3. Oxygen-squeeze model: when does the deep water go bad? (heat + calm stretches, checked against 2019).
4. Digitize the DNR depth maps (georeference the TIFs, trace contours, old river channel, bogs, timber).
5. GitHub Action for satellite: Landsat surface temperature over the main basin, Sentinel-2 ice-out dates.
6. Allow `gis.data.mn.gov` for the DNR bathymetry GIS layer (may save digitizing).
7. **Deep analysis:** first recommendation model (season stage, light, oxygen, pressure proxy, structure).
8. Then build the app.
