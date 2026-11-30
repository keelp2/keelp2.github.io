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

Status key: 💡 idea · 🔍 needs verifying (does the data exist / cover Whiteface?) · ✅ verified · 🛠️ built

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
| 💡 | **Multi-species** | Walleye is the headline, plus a card for each other species in the lake (from DNR surveys: likely pike, smallmouth, crappie, perch, panfish). Includes "what's biting best today" across species. |
| 💡 | **Optimize for action, not keepers** | He releases most fish, so rank by expected catch rate, not size or harvest |
| 💡 | **Release-care tips** | Real science: release mortality rises with warm water and when fish come up from deep water (barotrauma, ~25–30 ft+). Flag it on hot days or deep bites. |
| 💡 | **Regulations** | Show limits and slots for reference; less central since he rarely keeps fish |
| 💡 | **Recommendation engine** | Rules based on solid fish biology plus public data. Output: area type + depth range + presentation + best hours + reasons. Works with no personal data. |
| 💡 | **Personal tuning (optional)** | If we get any of his data (see section 5), it adjusts the rules: biology is the starting point, his results shift it. |
| 💡 | **Scorekeeping** | Harder without his input. Options: one optional 👍/👎 after a trip, or someone asks him "how'd you do?" and enters it. Even a few results per season help. |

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
| 💡 | Fish finder companion apps (e.g. Garmin ActiveCaptain) | Some sync contours and waypoints to a phone automatically. Could mean zero effort for him. Depends on his model. |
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
| 💡 | Fishing reports | Bait shops, DNR, forums, local Facebook groups. Pull out species, depth and bait with an LLM. Include similar nearby reservoirs. |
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

## Next research steps
1. Pre-reservoir maps: dam date, available historical topos and aerial photos.
2. USGS modeled temperature and walleye habitat data: is Whiteface covered, and how current is it?
3. DNR survey, stocking and contour data for Whiteface.
4. MPCA water quality records for Whiteface.
5. Reservoir level and outflow data source.
