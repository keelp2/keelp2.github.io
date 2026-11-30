# Whiteface Reservoir Fishing Project: Ideas & Data Sources

A data-driven fishing helper for Dad at Whiteface Reservoir (St. Louis County, MN).

**Guiding rule:** every recommendation has to show *why*, and we measure whether
the recommendations actually work. If an idea doesn't hold up in his data, we
drop it.

Status key: 💡 idea · 🔍 needs verifying (does the data exist / cover Whiteface?) · ✅ verified · 🛠️ built

---

## 1. Core product

| Status | Piece | Notes |
|---|---|---|
| 💡 | **Catch log (phone web app)** | Huge buttons, one tap on "FISH" auto-records GPS, time and conditions. Must work offline (spotty cell signal on the lake). Details optional: species, length, lure, depth, water temp. |
| 💡 | **Effort tracking** | Log *where and how long he fished*, including skunk trips, not just catches. Without this, a catch map only shows where he happens to fish. Catch per hour is the real metric. Auto-record the boat's GPS track while a trip is running. |
| 💡 | **Conditions dashboard** | Wind, clouds, light, temperature trend, sunrise/sunset, and the best windows for today. |
| 💡 | **Recommendation engine** | Rules based on solid fish biology, updated by his own data (Bayesian: biology is the starting point, his catches adjust it). Output: area type + depth range + presentation + reasons. |
| 💡 | **Scorekeeping for the engine** | Record what the app recommended each trip against what actually happened. A running hit rate keeps us honest. |
| 💡 | **Custom map** | Layer the DNR contours, his sonar data, the old river channel, structure, and his catches/effort. |

## 2. What the biology supports (rules engine inputs)

**Strong:**
- Water temperature → seasonal phase (spawn, post-spawn, summer, fall, ice).
- Light: walleye feed in low light (dawn, dusk, clouds, chop, stained water).
- Wind: windblown shorelines concentrate food, then baitfish, then predators.
- Structure and edges: breaklines, weed edges, hard-to-soft bottom transitions.
- Presentation matched to water temperature (slow and small when cold).

**Weak or mixed. Show these, log them, let his data decide:**
- Barometric pressure.
- Lure color (contrast matters somewhat in stained water).

**Mostly folklore. Log it only to test it:**
- Solunar tables and moon phase.

## 3. Data sources

### Lake and fish basics
| Status | Source | What it gives us |
|---|---|---|
| 🔍 | MN DNR LakeFinder | Depth contour map, lake stats, fishing regulations |
| 🔍 | MN DNR fish survey reports | Netting catch rates by species, size and age structure, year-class strength ("lots of 15–18 in walleye right now") |
| 🔍 | MN DNR stocking records | Fry/fingerling stocking years, so we can predict which year classes reach keeper size |
| 🔍 | MN Geospatial Commons | Downloadable lake depth contours (GIS) |
| 🔍 | DNR historical ice-in/ice-out dates | Season calibration, spawn-timing model |

### Water temperature (the big gap)
| Status | Source | Notes |
|---|---|---|
| 🔍 | **USGS modeled lake temperatures** (process-guided deep learning, thousands of MN lakes) | Daily temperature at every depth. Is Whiteface included? How current is it? |
| 🔍 | **USGS walleye thermal-optical habitat estimates** | How much of the lake has walleye-preferred temperature *and* light |
| 🔍 | Landsat 8/9 thermal band | Free surface-temperature map about every 8 days (~100 m pixels). Warm bays in spring. |
| 💡 | His fish finder's temp reading | Most accurate. He types it into the log, or we OCR a photo of the screen. |
| 💡 | Estimate from air temperature | Fallback model using recent air temps |
| 💡 | DIY temperature string | Loggers at several depths on a buoy ($50–100). Real temperature-by-depth all season. |

### Structure and the bottom
| Status | Source | Notes |
|---|---|---|
| 🔍 | **Pre-reservoir USGS historical topo maps / old aerial photos** | The original river channel, creeks, roads and building sites now underwater. Classic reservoir structure most anglers never find. When was the dam built? |
| 💡 | **Drawdown shorelines from satellite** | Shoreline at each known water level = a depth contour. Stack many dates to map the shallows. |
| 🔍 | MN statewide LiDAR | Bank steepness above water predicts drop-offs below it |
| 💡 | Sonar logs: depth + bottom hardness | Rock vs mud vs weeds; hard-to-soft transitions |
| 💡 | Sonar logs: fish marks | Auto-detect fish arches along his tracks, so we know where fish are even when they aren't biting |
| 💡 | Fish finder auto-mapping (Garmin Quickdraw / Humminbird AutoChart / Lowrance Genesis) | His unit may build contours itself. Depends on his model. |
| 💡 | Sentinel-2 imagery | Weed bed extent in the shallows, seasonal weed growth |

### Water conditions
| Status | Source | Notes |
|---|---|---|
| 🔍 | MPCA water quality data | Historical Secchi clarity readings, temperature and oxygen profiles: does it stratify? Is there an oxygen floor in summer? |
| 💡 | Sentinel-2 imagery | Algae blooms, mud lines and clarity, ice-out date |
| 🔍 | Reservoir water level / dam outflow (Minnesota Power?) | Level changes, current near the dam and channel |
| 🔍 | USGS stream gauges on inflows | Inflow mouths after rain = current, warmer and stained water, food |
| 💡 | Rainfall history (Open-Meteo) | Runoff, staining, and inflow activity |

### Weather and light
| Status | Source | Notes |
|---|---|---|
| 💡 | Open-Meteo (forecast + historical) | Wind, gusts, cloud cover, temperature, pressure, rain. Free. |
| 💡 | National Weather Service API | Forecast backup, alerts |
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
| 💡 | **Oxygen floor** | Estimate the depth below which summer oxygen is too low; rule those depths out |
| 💡 | **Ice safety (winter)** | Freezing degree-days → estimated ice thickness. Useful safety feature for ice fishing. |
| 💡 | **"Days like today"** | Find his past trips with similar conditions and show what worked |

## 5. Human and community data

| Status | Source | Notes |
|---|---|---|
| 💡 | **Backfill from his camera roll** | Old fish photos carry GPS and time. Rebuild years of catch history and match it to historical weather. Could estimate species and length from the photo. |
| 💡 | **Interview Dad** | Record his known spots and patterns as a starting knowledge base |
| 💡 | Fishing reports | Bait shops, DNR, forums, local Facebook groups. Pull out species, depth and bait with an LLM. Include similar nearby reservoirs. |
| 💡 | Ice-house clusters in winter imagery | Where the locals fish. Free imagery is likely too low-resolution; check Google Earth historical. |
| 💡 | Bird activity (eBird: gulls, cormorants, loons, eagles) | Possible baitfish proxy. Probably weak. |

## 6. Hardware options

| Status | Idea | Notes |
|---|---|---|
| 💡 | DIY sonar logger | Blue Robotics Ping2 (~$300–400) + Raspberry Pi/ESP32 + GPS. Logs automatically whenever the boat is powered, so there's nothing for him to remember. |
| 💡 | Temperature string on a buoy | See water temperature above |
| 💡 | Cheap underwater camera | Check bottom type and weeds at spots the map flags |

## 7. Make it easy for Dad

- One-tap logging; everything else optional.
- Laminated card taped to the console for the fish finder's record button.
- A trip out together to set up the sonar recording the first time.
- Big text, readable in sunlight, works with gloves on.

---

## Open questions
- [ ] Dad's fish finder brand and model
- [ ] Main target species (walleye? pike? crappie? smallmouth?)
- [ ] Open water only, or ice fishing too?
- [ ] Does he have years of fish photos on his phone?

## Next research steps
1. Pre-reservoir maps: dam date, available historical topos and aerial photos.
2. USGS modeled temperature and walleye habitat data: is Whiteface covered, and how current is it?
3. DNR survey, stocking and contour data for Whiteface.
4. MPCA water quality records for Whiteface.
5. Reservoir level and outflow data source.
