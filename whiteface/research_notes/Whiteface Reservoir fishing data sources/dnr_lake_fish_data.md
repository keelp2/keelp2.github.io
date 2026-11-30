# Minnesota DNR Lake and Fish Data for Whiteface Reservoir (St. Louis County, MN)

Research method note (2026-11-30): The cloud session's network blocks every DNR and state host, so no endpoint could be fetched directly. curl via the agent proxy returned "HTTP 403 (agent proxy: no rule or network setting allows this host)" for `maps2.dnr.state.mn.us` and `www.dnr.state.mn.us`. curl also failed with no HTTP code (000) for `enterprise.gisdata.mn.gov`, `gisdata.mn.gov`, `resources.gisdata.mn.gov`, `arcgis.metc.state.mn.us`, `www.health.state.mn.us` and `www.recreation.gov`. WebFetch reported getaddrinfo ENOTFOUND (not in the session's allowed domains) for `maps2.dnr.state.mn.us`, `files.dnr.state.mn.us`, `www.lake-link.com` and `www.outdoornews.com`. Everything below therefore comes from web-search result snippets and the summaries the search tool wrote of them. None of it is a verified response from an endpoint. Numbers marked "secondary" come from aggregator sites quoting DNR data. Before the app relies on these numbers, someone should check them against the DNR originals once those hosts are allowed.

## Lake identity and morphometry (DOW ID, area, depth, shoreline, clarity, reservoir origin)

### Takeaway
Whiteface Reservoir's DNR DOW ID is very likely 69037500 (69-0375-00), but it could only be confirmed from secondary sources. It is a hydropower storage reservoir formed in about 1922–23 by earthen dams on the Whiteface River and Skunk Creek. Minnesota Power runs it as part of FERC Project 2360. Reported surface areas range from 3,592 to 4,980 acres and the maximum depth is about 35 ft. DNR mean depth, littoral acreage and Secchi clarity could not be retrieved.

### Cited Findings
- A third-party nautical-chart product is named "us_mn_69037500-whiteface-reservoir", which supports DOW 69037500 (secondary) — [GPS Nautical Charts](https://www.gpsnauticalcharts.com/main/nautical-chart/us_mn_69037500-whiteface-reservoir-nautical-chart.html)
- A DNR Standard Lake Survey for "Whitewater" carries DOW 69-0376-00, an adjacent number in the St. Louis County (69) sequence. Do not confuse the two lakes — [search result summary, Whiteface DOW query](https://www.onxmaps.com/fish/spots/o47zm3o996rj/whiteface-reservoir)
- Surface area is 4,567 acres at summer high water, maximum depth is 35 ft, shoreline is 93 mi (149.7 km), and much of the basin is flooded forest (secondary) — [Lake-Link](https://www.lake-link.com/minnesota-lakes/st-louis-county/whiteface-reservoir/9579/); [howsyourriver access site](https://howsyourriver.com/access_sites/whiteface-reservoir-south)
- Maximum depth is 10.67 m (about 35 ft) — [Lakemonster](https://lakemonster.com/lake/Minnesota/Whiteface-Reservoir-10060)
- onX lists 3,592 acres — [onX Maps](https://www.onxmaps.com/fish/fishing-spots/us/minnesota/whiteface-reservoir-o47zm3o996rj). Dam-registry records list 4,800 acres — [snoflo dam report](https://snoflo.org/reservoir/minnesota/mn00610s002-whiteface-lake-west-dike). Superior National Forest campground listings describe a "4,980-acre reservoir" — [Recreation.gov](https://www.recreation.gov/camping/campgrounds/232188). The sources conflict, which probably reflects different water levels and boundaries.
- One source says the reservoir was established in 1923, when earthen dams were built on the Whiteface River and Skunk Creek. Dam registries give a build year of 1922 and dam heights of about 35–39 ft (NW dike 36 ft). The registries name the structures "Whiteface Lake" West, Northwest and South Dikes (NID MN00610S002–S004) — [snoflo](https://snoflo.org/reservoir/minnesota/mn00610s004-whiteface-lake-northwest-dike); [recallcheck dam safety](https://recallcheck.net/dam-safety/73065)
- Minnesota Power (ALLETE) holds the FERC license for the St. Louis River Project (FERC No. 2360), which includes Whiteface Reservoir. Water levels are drawn down for hydro storage. Minnesota Power publishes reservoir levels at its "watertable" page — [Minnesota Power water levels](https://www.mnpower.com/environment/watertable); [FERC boundary application](https://minnesotapower.blob.core.windows.net/content/Content/Documents/Environment/Draft%20FERC%20Project%20Boundary%20Adjustment%20Application.pdf)
- The approximate location is 47°18′N, 92°10′W — [search summary of fishing listings](https://fishbrain.com/fishing-waters/rKpRumNV/whiteface-reservoir)
- The DNR Lake Mapping Unit computes surface area, littoral area (15 ft deep or less), volume, mean depth and shoreline length for each lake it maps — [DNR lake mapping description](https://dnr.state.mn.us/lakemapping/description.html)

### Inferences
- Because drawdowns change the area, an app should show the area as a range or a stated "full pool" value, and should pair any depth or contour display with Minnesota Power's current reservoir level.
- The canonical DNR values (mean depth, littoral acres, Secchi) would be in the LakeFinder "lake_survey" record for 69037500 under `result.lakeArea`, `result.littoralArea`, `result.maxDepth`, `result.meanDepth`, `result.averageWaterClarity` and `result.shoreLengthMiles`. Those field names come from my prior knowledge of the LakeFinder JSON and are unverified here.

### Gaps
- The official DNR area, mean depth, littoral area, Secchi and shoreline values were not retrieved because the DNR hosts are blocked.
- The DOW ID 69037500 is confirmed only by secondary sources.

## Fish surveys (years, catch rates, lengths, ages, trends)

### Takeaway
The DNR ran a standard survey in 2017 and a population assessment in summer 2022. A 2017–18 creel survey was also done. Walleye is the dominant species. In 2022 walleye ran 9.6 per gillnet (average for its lake class), with a mean length of 12.5 in and slow growth. The survey also found strong young year-classes. Other 2022 catch rates were northern pike 2.3 per gillnet, black crappie 1.4 per trapnet and bluegill 3.3 per trapnet (large, averaging 7.9 in). No smallmouth bass catch rate was found.

### Cited Findings
- **2022 survey (summer).** Results, as relayed by secondary sites quoting the DNR:
  - Walleye: 9.6 per gillnet lift, "average" for similar Minnesota lakes. Mean length 12.5 in. Growth slow compared with other Duluth-area lakes. Several strong year-classes of young walleye were sampled, suggesting good angling for the next few years — [Lake-Link](https://www.lake-link.com/minnesota-lakes/st-louis-county/whiteface-reservoir/9579/) (via search summary)
  - Northern pike: 2.3 per gillnet lift (average) — [Lake-Link](https://www.lake-link.com/minnesota-lakes/st-louis-county/whiteface-reservoir/9579/) (via search summary)
  - Black crappie: 1.4 per trapnet lift (average) — same source
  - Bluegill: 3.3 per trapnet lift (average). Average length "large" at 7.9 in, with fish over 10 in sampled — [Lake-Link photo-gallery page](https://www.lake-link.com/minnesota-lakes/st-louis-county/whiteface-reservoir/photo-gallery/9579/) (via search summary)
  - onX rates 2022 bluegill abundance below average and pumpkinseed low. This conflicts with Lake-Link's "average" rating for bluegill — [onX Maps](https://www.onxmaps.com/fish/spots/o47zm3o996rj/whiteface-reservoir)
- **Size structure (Outdoor News, April 2023, about the most recent survey).** Of about 200 walleye sampled, most were under 15 in and only 4 were over 20 in. The headline is "big numbers, small fish" — [Outdoor News](https://www.outdoornews.com/2023/04/12/the-walleyes-of-minnesotas-whiteface-reservoir-big-numbers-small-fish/) (via search summary; the page could not be fetched)
- **2017 standard survey.** Walleye was the most abundant species caught — [DNR "Update on Whiteface Reservoir Fisheries Management" PDF](https://files.dnr.state.mn.us/areas/fisheries/duluth/whiteface_management_update.pdf) (via search summary)
- **2017–18 creel survey.** Estimated walleye catch was 21,692 fish, and estimated walleye harvest was about 10,355 lb. The DNR described the harvest as "significant but sustainable". The same table lists 1,776 for black crappie and 582 for northern pike, but the snippet does not say whether those are catch or harvest — [DNR management update PDF](https://files.dnr.state.mn.us/areas/fisheries/duluth/whiteface_management_update.pdf)
- That PDF also contains unlabeled multi-year catch-rate values such as bluegill 0.07 and yellow perch 0.06. Their gear and year are unknown, so treat them as unverified — same source
- DNR Duluth fisheries staff (Wilfond) said a creel survey found most anglers harvesting walleye of 13–16 in. The article is undated — [Mesabi Tribune](https://www.mesabitribune.com/archives/a-quick-trip-to-whiteface-for-walleyes-always-a-good/article_cf45de46-b13a-5a63-b961-8797406a1fe5.html)
- An angler profile of the lake (Northern Wilds, November 2022, Joe Shead) is available — [Northern Wilds PDF](https://northernwilds.com/wp-content/uploads/2022/11/Whiteface-Reservoir.pdf)
- Species named on secondary sites: walleye, northern pike, yellow perch, bluegill, black crappie and pumpkinseed — [onX Maps](https://www.onxmaps.com/fish/fishing-spots/us/minnesota/whiteface-reservoir-o47zm3o996rj)
- The DNR publishes a statewide ArcGIS layer of lakes it has surveyed. The layer supports JSON and PBF queries and has `survey_id`, `survey date`, `status` and `survey_url` fields. Its metadata says it covers surveys from 1947–2006 and was last modified in 2022 — [ArcGIS REST: env_lakes_surveyed_by_mndnr](https://enterprise.gisdata.mn.gov/aghost/rest/services/us_mn_state_dnr/env_lakes_surveyed_by_mndnr/FeatureServer/layers); [Geospatial Commons dataset page](https://gisdata.mn.gov/id/dataset/env-lakes-surveyed-by-mndnr)

### Inferences
- The search results do not show the walleye trend clearly. The 2017 and 2022 surveys both found walleye abundant, and both describe a population with many fish, small sizes and slow growth. The app should present Whiteface as a high-numbers, small-size walleye lake with a bluegill quality bonus.
- No smallmouth bass data surfaced. Smallmouth may be absent or rare in the DNR survey.

### Gaps
- No per-species 2017 or 2022 CPUE tables, length-frequency tables, age data or lake-class quartile ranges were retrieved, apart from the four 2022 values above.
- Yellow perch CPUE is not known with confidence.
- Survey years before 2017 are not known.
- The full LakeFinder survey JSON, which should contain `surveys[].fishCatchSummaries` and `lengths`, could not be fetched.

## Stocking history

### Takeaway
According to secondary sources, the DNR has not stocked walleye in Whiteface since 1970, because natural reproduction sustains the population. No other stocking records were found.

### Cited Findings
- Walleye have not been stocked since 1970 because natural reproduction is considered sufficient to sustain the fishery (secondary) — [Lake-Link](https://www.lake-link.com/minnesota-lakes/st-louis-county/whiteface-reservoir/9579/) (via search summary)

### Inferences
- The LakeFinder stocking report for 69037500 (DNR "fish_stocking" type) would likely be empty or near-empty for recent years.

### Gaps
- The full stocking table (species, life stage, numbers and years) was not retrieved.

## Fish consumption advisories and special regulations

### Takeaway
No guidance specific to Whiteface was retrieved. The Minnesota Department of Health (MDH) issued new statewide and Northeast guidelines for mercury and PFAS in March 2026. The Northeast guidelines cover St. Louis County. MDH says LakeFinder links each lake to its fish consumption guidance.

### Cited Findings
- MDH released updated fish consumption guidelines for mercury and PFAS in a March 24, 2026 news release — [MDH news release 2026](https://www.health.state.mn.us/news/pressrel/2026/fish032426.html); [GovDelivery bulletin](https://content.govdelivery.com/accounts/MNMDH/bulletins/40fc7d5); [MDH update page](https://www.health.state.mn.us/communities/environment/fish/guidance/updatehgpfas.html)
- Fish from Northeast Minnesota waters generally have higher mercury than fish from elsewhere in the state. MDH directs users to LakeFinder for lake-specific guidance — [MDH Fish FAQ](https://health.state.mn.us/communities/environment/fish/faq.html)
- A statewide "eat fish often" list exists — [MDH PDF](https://www.health.state.mn.us/communities/environment/fish/docs/eatfishoftenstatewide.pdf)

### Inferences
- In the absence of special regulations, statewide inland regulations would apply. I found no evidence of a Whiteface special or experimental regulation, but its absence is not confirmed.

### Gaps
- The Whiteface-specific MDH meal advice (species and size bands) was not retrieved.
- The DNR special-regulations list could not be checked because the DNR hosts are blocked.

## Bathymetry and depth contour maps

### Takeaway
The DNR's statewide bathymetry is published on MN Geospatial Commons as "Lake Bathymetric Outlines, Contours, and DEM", with ArcGIS map services. It covers about 1,900 lakes, with per-lake fieldwork dates in the outline attributes. Whether Whiteface is included could not be verified.

### Cited Findings
- The "Lake Bathymetric Outlines, Contours, and DEM" dataset (DNR Fisheries) is published as a file geodatabase containing contour lines, a DEM and lake outlines. Metadata was modified 2025-08-01. It covers almost 1,900 lakes. The contours are derived from existing lake contour maps of variable dates. Per-lake fieldwork dates are in a text field on the outline polygons, and the date formats vary. The outlines come from 1991–92 1 m DOQs — [Geospatial Commons: water-lake-bathymetry](https://gisdata.mn.gov/ru/dataset/water-lake-bathymetry); [BTAA Geoportal record](https://geo.btaa.org/catalog/b2d38c7d-1f51-483b-b8b1-25b66d63fd1d)
- Related datasets: [Lake Bathymetric DEM Shaded Relief](https://gisdata.mn.gov/ru/dataset/water-lake-bathy-shaded-relief), [Lake Basin Littoral Zone](https://gisdata.mn.gov/ru/dataset/water-lake-basin-littoral-zones), [Lake Basin Morphology](https://gisdata.mn.gov/ru/dataset/water-lake-basin-morphology)
- ArcGIS REST services: [enterprise.gisdata.mn.gov water_lake_bathymetry MapServer](https://enterprise.gisdata.mn.gov/aghost/rest/services/us_mn_state_dnr/water_lake_bathymetry/MapServer/layers); [Met Council mirror DNR_water_lake_bathymetric_contours MapServer/FeatureServer](https://arcgis.metc.state.mn.us/server/rest/services/GDRS/DNR_water_lake_bathymetric_contours/FeatureServer/layers)
- The DNR says it retains copyright on LakeFinder lake maps — [LakeFinder](https://dnr.state.mn.us/lakefind/index.html); [LakeFinder help](https://dnr.state.mn.us/lakefind/help.html)
- Non-DNR depth maps exist: Lake-Link sells a downloadable PDF on its Pro tier — [Lake-Link travel page](https://www.lake-link.com/travel/lake/whiteface-reservoir-minnesota/9579/)

### Inferences
- Suggested query once the host is allowed: `.../water_lake_bathymetry/MapServer/<layer>/query?where=DOWLKNUM='69037500'&outFields=*&f=geojson`. The field name is a guess, so check the layer's field list first.
- DNR Fisheries maps are usually old, hand-sounded surveys. Because Whiteface is a fluctuating reservoir, contour depths will not match the current pool.

### Gaps
- It is not confirmed whether Whiteface (69037500) is in the bathymetry set.
- The survey date, contour interval and licensing text from the dataset page were not read.

## LakeFinder JSON endpoint (programmatic access)

### Takeaway
I could not verify the endpoint in this session. The DNR host refused the connection with a proxy 403 before any request reached it. The search found no public documentation of `detail.cgi`. The documented machine-readable route is the DNR ArcGIS REST services on enterprise.gisdata.mn.gov.

### Cited Findings
- An attempted call to `https://maps2.dnr.state.mn.us/cgi-bin/lakefinder/detail.cgi?type=lake_survey&id=69037500` returned proxy 403: "no rule or network setting allows this host". WebFetch returned ENOTFOUND. Both are network-policy failures, not DNR responses (tested 2026-11-30 in this session).
- The search found no documentation for `detail.cgi` or a `lake_survey` JSON API. The LakeFinder help page says survey reports appear under "Lake Reports" → Fisheries Lake Survey — [LakeFinder help](https://dnr.state.mn.us/lakefind/help.html)
- The human-readable report page is `https://www.dnr.state.mn.us/lakefind/showreport.html?downum=69037500`. This URL pattern is known; a working example of it is `lakefind/index.html?id=38000200` — [DNR LakeFinder example](https://www.dnr.state.mn.us/lakefind/index.html?id=38000200)
- The "surveyed lakes" ArcGIS layer supports JSON queries and has a `survey_url` field — [ArcGIS REST](https://enterprise.gisdata.mn.gov/aghost/rest/services/us_mn_state_dnr/env_lakes_surveyed_by_mndnr/MapServer/layers)

### Inferences
- From prior knowledge, which could not be verified here: `detail.cgi` returns JSON with `type` values such as `lake_survey`, `fish_stocking`, `ice_out` and `water_level`. The app uses this endpoint, but it is undocumented and has no stated license or service-level agreement, so the app should cache responses and degrade gracefully.

### Gaps
- No example response was captured. To capture one, `maps2.dnr.state.mn.us`, `www.dnr.state.mn.us` and `files.dnr.state.mn.us` must be allowed in the session's network settings.

## Ice-out and ice-in records

### Takeaway
DNR ice-out and ice-in pages exist and run back to the 1800s. The map only shows lakes with 20 or more years of record. No Whiteface record surfaced in the search, so a nearby long-record lake may be needed as a proxy.

### Cited Findings
- DNR ice-out page, with per-year views at `?year=YYYY` (for example 2025), and an ice-in page with the same structure — [DNR ice out](https://www.dnr.state.mn.us/ice_out/index.html?year=2025); [DNR ice in 2025](https://www.dnr.state.mn.us/ice_in/index.html?year=2025)
- DNR definition of ice-out: the lake is completely ice-free, or navigable from point to point, or about 90% clear. Medians are computed from 1950 to the present. Map markers appear only for lakes with a record of 20 or more years — [DNR ice out](https://dnr.state.mn.us/ice_out)
- The 2025–26 season had a cool April and early May that slowed ice breakup across northern Minnesota — [UMN/State Climatology lake ice trends](https://climate.umn.edu/lake-ice)

### Inferences
- If Whiteface has no 20-year record, candidate proxies include nearby St. Louis County lakes with long records, such as Lake Vermilion. This is unverified.

### Gaps
- Whether Whiteface has any ice-out entries, and their dates, is unknown.

## Accesses, campground, aquatic invasive species and vegetation

### Takeaway
The USFS Whiteface Reservoir Campground is on the north shore. It is reservable through Recreation.gov (facility 232188) and has a boat launch. Sources report three launches and a fish-cleaning house. No AIS listing or aquatic vegetation survey for Whiteface was found.

### Cited Findings
- Whiteface Reservoir Campground, Superior National Forest: Recreation.gov facility ID 232188, phone 218-453-8650. It is about 42 mi north of Duluth via US 53, County Road 16 and Forest Road 9236. The season is reported as May–November (The Dyrt) or May 1–September 30 (Good Sam). Site counts are reported as 40 (Hipcamp) or 52 including 12 long-term (AdventureGenie) — [Recreation.gov](https://www.recreation.gov/camping/campgrounds/232188); [Good Sam](https://www.goodsam.com/campgrounds-rv-parks/minnesota/aurora/superior-whiteface-reservoir-900000507); [Campendium](https://www.campendium.com/whiteface-reservoir-campground)
- Three boat launches are on the reservoir, with a fish-cleaning house near the main one. The ramp is at the north end, and boaters should watch for sandbars at low water — [The Dyrt](https://thedyrt.com/camping/minnesota/minnesota-whiteface-reservoir)
- A recreation-sites map PDF for Whiteface (Boulder Lake ELC) exists — [Whiteface rec sites PDF](https://boulderlake.org/sites/boulderlake.d.umn.edu/files/2021-02/Whiteface%20rec%20sites.pdf). A south access site is listed at [howsyourriver](https://howsyourriver.com/access_sites/whiteface-reservoir-south)
- AIS context: the DNR infested-waters list is the official record. A 2023 PDF copy of it exists, but the snippet did not show Whiteface. In September 2025 the DNR found low densities of zebra mussel larvae in Vermilion, Kabetogama, Crane and Namakan lakes, all in St. Louis County (other lakes, not Whiteface) — [1854 Treaty Authority 2023 infested waters](https://www.1854treatyauthority.org/images/2023InfestedWaters.pdf); [DNR news 2025-09-02](https://www.dnr.state.mn.us/news/2025/09/02/low-densities-zebra-mussel-larvae-found-vermilion-kabetogama-crane-and-namakan-lakes-st-louis-county); [St. Louis County AIS](https://www.stlouiscountymn.gov/ais)

### Inferences
- No source flagged Whiteface as infested, but that does not confirm it is clean. The current DNR infested-waters list has to be checked.

### Gaps
- DNR public water access IDs and coordinates were not found.
- Current AIS status is unknown.
- No DNR aquatic plant survey for Whiteface was found.
- Licensing terms for DNR GIS data (typically open on Geospatial Commons) were not confirmed.
