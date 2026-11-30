# Remote sensing, elevation, and weather data sources for a Whiteface Reservoir fishing app

Research date: 2026-11-30. Method note: this cloud session's network blocked every live API host tried (api.open-meteo.com, archive-api.open-meteo.com, api.weather.gov, planetarycomputer.microsoft.com, earth-search.aws.element84.com, landsatlook.usgs.gov, catalogue.dataspace.copernicus.eu, mesonet.agron.iastate.edu, mngeo.state.mn.us, resources.gisdata.mn.gov). Both curl and WebFetch got a proxy 403 or DNS failure. **No live API responses could be recorded.** Everything below comes from web search results plus background knowledge, which is clearly marked. To actually run the API queries, those hosts must be allowed in the session's network settings. Ready-to-run example queries are listed under each question.

## 0. Location check

### Takeaway
The USGS monitoring site on the reservoir is at about 47.325 N, 92.146 W, so the brief's 47.33 N, 92.15 W is correct (both within about 0.5 km). The reservoir covers about 4,570 acres (about 18.5 km²), its maximum depth is about 35 ft, and it is drawn down about 4.2 ft every winter.

### Cited Findings
- USGS monitoring location ID 471930092084501 is on the reservoir. Its ID encodes 47°19'30" N, 92°08'45" W, which is 47.325 N, -92.146 W — [USGS Water Data](https://waterdata.usgs.gov/monitoring-location/471930092084501)
- About 34 miles north of Duluth, at about 1,450 ft (442 m) elevation. The Whiteface River flows from the outlet near Markham southwest to the St. Louis River — [Wikipedia: Whiteface River](https://en.wikipedia.org/wiki/Whiteface_River_(Minnesota)); [TopoZone](https://www.topozone.com/minnesota/st-louis-mn/reservoir/whiteface-reservoir/)
- Area estimates differ: 4,567 acres ([Lake-Link](https://www.lake-link.com/minnesota-lakes/st-louis-county/whiteface-reservoir/9579/)), 4,570.37 acres under DNR ID 69037500 ([GPS Nautical Charts](https://www.gpsnauticalcharts.com/main/us_mn_69037500-whiteface-reservoir-nautical-chart.html)), 4,980 acres ([Recreation.gov](https://www.recreation.gov/camping/campgrounds/232188)), and 3,592 acres in one onX listing ([onX](https://www.onxmaps.com/fish/spots/o47zm3o996rj/whiteface-reservoir)). Maximum depth is about 35 ft, and much of the basin is flooded forest ([Lake-Link](https://www.lake-link.com/minnesota-lakes/st-louis-county/whiteface-reservoir/9579/)).
- DNR aquatic plant survey file for lake 69037500 — [MN DNR PDF](https://files.dnr.state.mn.us/natural_resources/water/lakes/aquatic_plant_reports/69037500_0983.pdf)
- Water levels (Minnesota Power, St. Louis River hydro storage): full pool is 1453.92 ft. The reservoir is drafted each year to no lower than 1448.72 ft (about 4.2 ft below full pool, about 21,862 acre-ft) to supply winter generation, with drawdown typically starting near Nov 1. This is from a 2020 *draft* FERC filing — [Minnesota Power draft FERC Project Boundary Adjustment Application](https://minnesotapower.blob.core.windows.net/content/Content/Documents/Environment/Draft%20FERC%20Project%20Boundary%20Adjustment%20Application.pdf)
- Minnesota Power publishes a water-level table for its reservoirs. One snapshot found (Dec 2, 2021) listed Whiteface at 1452.09 ft against a 1452.92 ft summer target — [Minnesota Power Water Table](https://www.mnpower.com/Environment/WaterTable); [St. Louis River Basin water levels](https://www.mnpower.com/waterlevel)

### Inferences
- Use 47.325, -92.146 as the canonical point for weather API calls. For satellite searches, a bbox of roughly -92.25, 47.28, -92.05, 47.40 should cover the whole reservoir. This was not checked against the polygon; get the DNR lake polygon, e.g. the MN DNR "Lakes" or NHD dataset, to fix it.
- Minnesota Power's water-table page is a scrape-able, fishing-relevant "current water level" signal. Check its HTML structure and terms before scraping it in a scheduled job.

### Gaps
- An authoritative DNR LakeFinder area and littoral percentage could not be fetched.
- The reservoir's actual width profile (main basin vs. arms) was not measured, because the polygon could not be downloaded.

## 1. Landsat 8/9 Collection 2 Level-2 surface temperature (ST_B10) and ECOSTRESS

### Takeaway
Landsat C2 L2 surface temperature is free, needs no key on Microsoft Planetary Computer or AWS, and is accurate to about 1–1.5 °C over open-water pixels well away from shore. It is unreliable within about 1–2 thermal pixels of land. At about 18 km² the reservoir's main open basin should yield a usable number of clean pixels for a "lake surface temperature" value and a coarse spatial map. Narrow arms and bays will mostly be contaminated by shoreline pixels. Expect only a handful of cloud-free open-water scenes per month in summer, and none under ice.

### Cited Findings
- A multi-lake validation (Landsat 5/7, Water Quality Portal in situ data, 35 lakes and reservoirs) found a mean absolute error of 1.34 °C for lake pixels more than 180 m from land and 4.89 °C at the land–water boundary. Open-water pixels "performed well" — [Schaeffer et al., PMC9680865](https://pmc.ncbi.nlm.nih.gov/articles/PMC9680865); [USGS publication page](https://www.usgs.gov/publications/initial-validation-landsat-5-and-7-derived-surface-water-temperature-us-lakes)
- That validation kept only relatively cloud-free scenes within ±3 days of in situ measurements — [PMC9680865](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9680865/)
- lakeCoSTR (Lake Sunapee, NH) found that Collection 2 lake temperature estimates needed no calibration to in situ data. This is a single-lake study — [Herrick et al. 2023, Ecosphere](https://ui.adsabs.harvard.edu/abs/2023Ecosp..14E4357H)
- USGS C2 surface temperature product overview; C2 scaling factors and fill values differ from C1 — [USGS Landsat C2 Surface Temperature](https://www.usgs.gov/landsat-missions/landsat-collection-2-surface-temperature)
- Landsat 9 C2 data began reprocessing on March 1, 2023, using calibration from inland-water ground data — [Universitat de València repository (L9 TIRS-2 study)](https://roderic.uv.es/bitstreams/3aa9f382-6129-4a2e-8254-18810caf6afc/download)
- Background knowledge, not re-verified this session; doc at [USGS C2 ST page](https://www.usgs.gov/landsat-missions/landsat-collection-2-surface-temperature):
  - The TIRS thermal band is acquired at 100 m and delivered resampled to 30 m.
  - The ST_B10 DN converts to Kelvin as DN × 0.00341802 + 149.0.
  - ST_QA gives per-pixel uncertainty in Kelvin (× 0.01).
  - QA_PIXEL has cloud, cloud-shadow, snow and water bits.
  - Landsat 8 and 9 are each on a 16-day repeat, offset by 8 days, giving an 8-day combined revisit. Side-lap at this latitude often adds an adjacent path.
  - Whiteface should fall in WRS-2 path 27 and/or 28, rows 27. This is unverified; a STAC search would confirm it.
- Access, from background knowledge with STAC endpoints believed current:
  - Microsoft Planetary Computer STAC: `https://planetarycomputer.microsoft.com/api/stac/v1`, collection `landsat-c2-l2`, asset key `lwir11` for ST_B10. Searching is anonymous. Reading the COGs needs a free SAS token, obtained anonymously from `https://planetarycomputer.microsoft.com/api/sas/v1/token/landsat-c2-l2` (or via `planetary_computer.sign()`). No account is needed.
  - The USGS bucket `s3://usgs-landsat` on AWS is **requester-pays**, so it needs AWS credentials and costs egress. The USGS STAC is at `https://landsatlook.usgs.gov/stac-server`.
  - Element84 Earth Search v1 also indexes `landsat-c2-l2`, but its assets point to the requester-pays USGS bucket.
- ECOSTRESS, from background knowledge only (see [NASA LP DAAC ECOSTRESS](https://lpdaac.usgs.gov/data/get-started-data/collection-overview/missions/ecostress-overview/)):
  - It is a thermal radiometer on the ISS at about 70 m resolution. Its overpass time varies because of the ISS precessing orbit, which can include night and morning passes.
  - Coverage of a given point is irregular: often several passes a week, then gaps.
  - Data are on NASA Earthdata/LP DAAC (CMR-STAC). Download needs a free **Earthdata Login**, so it is not a no-key source.
  - The mission has been extended repeatedly, but its continued operation status in late 2026 was not verified.

### Inferences
- At 30 m output, the "true" information is about 100 m. With an approximate 180 m shoreline buffer, clean pixels exist only where the reservoir is more than about 400 m wide. A within-lake temperature *map* is mostly useful for the main basin and wide bays. It would show broad gradients, such as warmer shallow bays and wind-driven upwelling on the upwind shore, rather than fine structure. A per-scene "mean open-water surface temperature" time series is the most robust product.
- Landsat measures skin temperature, the top millimetre, around 10:30–11:00 local time. It can differ from bulk temperature at 1 m by about 1 °C or more on calm sunny days. Label it as "satellite surface (skin) temperature" in the app.
- Cloud filtering: use QA_PIXEL to mask cloud, cloud shadow and dilated cloud, plus ST_QA (for example, reject uncertainty above 2 K). Also erode the water mask by 2 thermal pixels (about 200 m).
- GitHub Actions feasibility: high. A daily or weekly job can:
  1. Query the Planetary Computer STAC for new scenes over the bbox.
  2. Sign the assets.
  3. Read only the bbox window from the COG with an HTTP range request (rasterio or rio-tiler), which is a few hundred KB per scene.
  4. Mask, compute stats, and write `lake_temp.json` plus a small PNG or COG overlay.
  
  Runtime is minutes and well within free Actions limits.

### Gaps
- No live STAC search could be run, so the actual number of 2026 open-water clear scenes and the path/row could not be recorded. The query to run:
  `curl "https://planetarycomputer.microsoft.com/api/stac/v1/search?collections=landsat-c2-l2&bbox=-92.25,47.28,-92.05,47.40&datetime=2026-05-01/2026-10-31&query=%7B%22eo:cloud_cover%22:%7B%22lt%22:40%7D%7D&limit=50"`
- No Collection-2-specific multi-lake accuracy number for small north-temperate tannic lakes was found.
- ECOSTRESS current operational status in 2026 was not verified.

## 2. Sentinel-2 L2A optical water quality, vegetation and water extent; Sentinel-1 SAR

### Takeaway
Sentinel-2 at 10–20 m resolution with a 5-day combined revisit is the best free optical source for Whiteface. It is reliable for water-extent and shoreline mapping (NDWI/MNDWI), ice-out, and emergent or floating vegetation on the shallows. Water clarity (Secchi) and especially CDOM can be estimated with Minnesota-calibrated empirical models from the University of Minnesota remote-sensing lab. However, dark, tannic, low-reflectance water like Whiteface's is the hardest case for atmospheric correction. Treat chlorophyll and turbidity outputs as relative or qualitative indicators. Sentinel-1 SAR gives cloud-independent water extent and possibly ice information.

### Cited Findings
- The University of Minnesota (Olmanson, Brezonik, Bauer, Finlay) has a harmonized Sentinel-2/MSI and Landsat 8 OLI workflow in Google Earth Engine for statewide Secchi-depth maps — [LCCMR 2016 RSE paper](https://www.lccmr.mn.gov/projects/2016/finals/2016_04i_RSE.pdf); [LCCMR brochure](https://www.lccmr.mn.gov/projects/2016/finals/2016_04i_RemoteSensing_Brochure.pdf)
- UMN also has a licensed Sentinel-2-based lake clarity method (Olmanson & Porter). Note the IP/licensing — [UMN Technology Commercialization](https://license.umn.edu/product/lake-water-quality-monitoring-using-satellite-imagery)
- Landsat 8 CDOM maps exist for more than 10,000 Minnesota lakes (2015, 2016), with CDOM as a proxy for dissolved organic carbon. The authors note that many standard atmospheric correction approaches give unreliable results for inland lakes — [Olmanson et al. 2020 (NOAA repository copy)](https://repository.library.noaa.gov/view/noaa/34252/noaa_34252_DS1.pdf); [LCCMR CDOM paper](https://www.lccmr.mn.gov/projects/2018/finals/2018_03b_olmanson_cdom_stoten_post.pdf)
- Landsat 7 and 8 both performed well for Secchi depth and CDOM — [Olmanson et al. comparison](https://repository.library.noaa.gov/view/noaa/33106/noaa_33106_DS1.pdf)
- A 2026 paper pre-classifies waterbodies into optical water types, which improved Secchi and CDOM predictions — [Brezonik & Olmanson 2026, Remote Sensing 18(11):1818](https://www.mdpi.com/2072-4292/18/11/1818)
- A 2018 LCCMR project built an automated near-real-time system for satellite-derived clarity, chlorophyll and CDOM feeding the Minnesota LakeBrowser. The app could link to or reuse this rather than reinventing it — [LCCMR 2018 abstract](https://www.lccmr.mn.gov/projects/2018/finals/2018_03b.pdf)
- Background knowledge, not re-verified this session:
  - Sentinel-2A/B/C (2C launched Sept 2024 and replaced 2A as operational in early 2025) give about 5-day revisit at the equator, more often at 47° N with orbit overlap.
  - Band resolutions are 10 m (B2/B3/B4/B8), 20 m (red-edge B5–B7, B8A, SWIR B11/B12) and 60 m (B1, B9).
  - The L2A SCL scene-classification band has water, cloud, shadow and snow classes.
- Access, from background knowledge:
  - Element84 Earth Search v1 (`https://earth-search.aws.element84.com/v1`, collection `sentinel-2-l2a`) points to the public, **no-key** AWS bucket `s3://sentinel-cogs` (COGs).
  - Microsoft Planetary Computer `sentinel-2-l2a` needs an anonymous SAS token.
  - Copernicus Data Space Ecosystem (STAC `https://stac.dataspace.copernicus.eu/v1` / catalogue) needs a free account for downloads; its Sentinel Hub APIs need OAuth.
  - Sentinel-1 GRD/RTC: the Planetary Computer `sentinel-1-rtc` collection (radiometrically terrain corrected, 10 m). Sentinel-1 revisit over the US was reduced after the 2021 Sentinel-1B failure and partly restored with Sentinel-1C (launched Dec 2024). Actual US coverage frequency in 2026 was not verified.

### Inferences
- Tannic, CDOM-rich water absorbs strongly in blue and green, so water-leaving reflectance is very low. Atmospheric-correction errors (Sen2Cor) and adjacency effects from dark conifer shoreline then dominate the signal. Chlorophyll band ratios (for example NDCI with red-edge B5/B4) will be noisy. Use a CDOM index (e.g. B3/B4 green/red ratio per the Landsat CDOM models) and a clarity index as *relative* season-to-season indicators, not absolute values.
- Vegetation: in the shallow, flooded-timber areas, NDVI or the floating algae index over water pixels reliably shows emergent and floating-leaf beds (wild rice, lilies) at 10 m in July–August. Submerged weeds are generally not detectable in stained water.
- Waterline bathymetry: with a 4.2 ft annual drawdown (Section 0), classify MNDWI or the SCL water mask on many dates. Pair each date with the Minnesota Power or USGS gauge stage on that date, so every shoreline position gets a known elevation. This gives contour lines within the drawdown zone, about 1448.7–1453.9 ft. Ice-free low-water dates are limited because drawdown happens mostly under ice (Nov–Apr), so open-water dates with low stage may be rare. LiDAR (Section 4) gives the exposed-zone elevation directly and is likely better.
- GitHub Actions feasibility: high for indices and masks. Read only bbox windows from COGs on `sentinel-cogs` (no key). That is about 1–5 MB per scene for 10 m bands over the reservoir. Output a PNG or COG overlay plus JSON stats.

### Gaps
- No published Sentinel-2 CDOM algorithm calibrated to Minnesota lakes was found; the CDOM work found is Landsat-based.
- No Whiteface-specific in situ Secchi or color data was retrieved for calibration. Check MPCA EQuIS or the Water Quality Portal.
- Sentinel-1 2026 revisit over northern Minnesota was not verified.

## 3. Satellite ice-out detection

### Takeaway
Ice-out (and ice-on) detection is feasible and well established with Sentinel-2. Published methods get within about 3 days of observed break-up dates. Combined Sentinel-2 + Landsat 8/9 optical gives a clear view every few days in April–May, but spring cloud can leave gaps of a week or more. Sentinel-1 SAR and MODIS/VIIRS daily imagery can fill gaps at coarser resolution.

### Cited Findings
- The Sentinel-2 Scene Classification Layer (20 m) was used to map the break-up end date for 45,532 Arctic lakes, matching in situ data and an existing ice phenology product — [Remote Sensing 2021, 13(13):2533](https://www.mdpi.com/2072-4292/13/13/2533)
- Sentinel-2 mapped ice-out for 145,955 Alaskan lakes (2018–2023). Breakup was detected typically within 2.8 days of observed dates, and small lakes broke up earlier — [University of Oregon thesis record](https://scholarsbank.uoregon.edu/xmlui/handle/1794/29795?show=full)
- A 2026 preprint (not peer-reviewed) found Sentinel-2 outperformed PlanetScope for ice phenology across 15,885 Alaskan lakes (2019–2025) — [EGUsphere 2026-6795](https://egusphere.copernicus.org/preprints/2026/egusphere-2026-6795/)
- PlanetScope ice-out estimates for 35 western North American lakes had an MAD of about 9 days — [Kuhn et al. 2021, Remote Sensing 13(14):2742](https://mdpi.com/2072-4292/13/14/2742)

### Inferences
- Practical algorithm: for each clear Sentinel-2 or Landsat scene, compute the fraction of the reservoir polygon classified as snow/ice (SCL class 11, or NDSI above 0.4 with high visible reflectance) versus water. Ice-out is the first date with ice fraction below about 10%, bracketed by the last ice date. Report "ice-out between X and Y".
- The MN DNR publishes ice-out dates for many lakes; check whether Whiteface is included, for ground truth.
- The app's value is mainly historical: ice-out dates by year, a running "days since ice-out", and early-ice and late-ice warnings. A scheduled job in April–May (and Nov–Dec for ice-on) is cheap.

### Gaps
- Landsat-specific small-lake ice studies did not appear in search results.
- No check was made of whether MN DNR's ice-out dataset includes Whiteface Reservoir.

## 4. Minnesota LiDAR (MN Elevation Mapping Project / MnTOPO / 3DEP)

### Takeaway
St. Louis County has first-generation LiDAR from the 2011 MN DNR "Arrowhead" collection, delivered 2011–2012, with 1 m DEMs. It is also in the second-generation statewide program (2021–2024, 3DEP QL2 or better), but the exact St. Louis County block and flight date could not be retrieved. The water level at flight time is the key unknown. Spring leaf-off flights are common, and Whiteface is usually still drawn down near ice-out, so a spring flight would likely have exposed part of the 4.2 ft drawdown zone. This must be confirmed from block metadata.

### Cited Findings
- Minnesota has two statewide collections: first generation 2008–2012 and second generation 2021–2024 — [MnGeo Lidar Data for Minnesota](https://mngeo.state.mn.us/chouse/elevation/lidar.html); [MnGeo Second Generation](https://mngeo.state.mn.us/chouse/elevation/lidar_gen2.html)
- The first-generation project covered Carlton, Cook, Lake and St. Louis counties, part of Itasca, and Voyageurs NP, with Arrowhead work completed in 2011–2012 — [MnGeo First Generation 2008–2012](https://mn.gov/mngeo/gis-data-and-maps/info-by-topic/elevation/lidar/lidar-2008-2012.jsp); [Legacy fund project](https://www.legacy.mn.gov/projects/minnesota-elevation-mapping-project-lidar-0); [Arrowhead delivery dates PDF](https://www.mngeo.state.mn.us/chouse/elevation/arrowhead_data_delivery_dates.pdf)
- The metadata record "2011 MN DNR Lidar: Arrowhead, MN" is in NOAA InPort — [NOAA InPort 68645](https://www.fisheries.noaa.gov/inport/item/68645)
- The second-generation program lists acquisition blocks with dates. A Gen2 flight-swath dataset shows when each area was flown — [Gen2 flight swaths (gisdata.mn.gov)](https://gisdata.mn.gov/sl/dataset/elev-flightlines-gen2)
- Second-generation data are accessed via the new MnTOPO, which has a help page on access — [MnTOPO access help](https://mntopo.gis.data.mn.gov/help-page/site/access/). The DNR notes that data were collected in phases with varying accuracy and products, so check per-block metadata — [MN DNR LiDAR](https://dnr.state.mn.us/maps/lidar/index.html)
- 3DEP QL2 specification: RMSEz ≤ 10 cm, nominal pulse spacing ≤ 0.71 m, ≥ 2 pulses/m². 3DEP baseline products include 1 m or finer DEMs and point clouds — [USGS FS 2023-3047, 3DEP in Minnesota](https://pubs.usgs.gov/publication/fs20233047/full)
- Background knowledge, not re-verified this session:
  - USGS 3DEP products are on AWS with no key: point clouds as Entwine/EPT and COPC at `s3://usgs-lidar-public` / `usgs-lidar-public.s3.amazonaws.com`; 1 m and 1/3 arc-second DEMs at `prd-tnm.s3.amazonaws.com`, via the TNM Access API `https://tnmaccess.nationalmap.gov/api/v1/products`.
  - Planetary Computer offers `3dep-lidar-*` derived collections (DSM, DTM, HAG) and `3dep-seamless`.
  - MnGeo historically distributed LAS/LAZ tiles, DEM tiles and contours by county via its FTP/"resources.gisdata.mn.gov" site.

### Inferences
- Lidar near-infrared pulses do not penetrate water, so the water surface at flight time is a flat void or hydro-flattened surface. Below-water bathymetry is not available. If the flight was during drawdown, the DEM shows the exposed shoreline zone down to the flight-day water level. That is valuable for fishing: drop-offs, points, old channel edges near shore, and stumps and flooded timber visible as returns.
- To determine stage at flight time, get the flight dates from the block metadata or Gen2 swath attributes. Then look up the Minnesota Power or USGS gauge for those dates, or simply read the hydro-flattened water-surface elevation from the DEM itself, which directly gives the flight-day pool level. A water surface well below 1453.9 ft means exposed drawdown zone.
- Shoreline slope: compute from the 1 m DEM. Steep banks suggest deep water close to shore.
- Canopy height for shading: CHM = DSM − DTM, from first returns minus ground, or Planetary Computer `3dep-lidar-hag`. Combined with SunCalc sun azimuth and altitude, this gives a "shaded shoreline at time T" layer. It is a one-off preprocessing step, not scheduled.
- Processing: a one-time local or Actions job (PDAL, GDAL) clips to the reservoir buffer and exports hillshade/slope tiles (PMTiles), shoreline contours (GeoJSON) and a CHM. The data volume for one county is too large for repeated Actions runs, but fine as a one-off with clipping by EPT/COPC range reads.

### Gaps
- The exact Gen2 block, flight dates, QL level, and flight-day water level for Whiteface were not retrieved, because mngeo.state.mn.us was unreachable from the session and search snippets lacked them.
- First-gen 2011 Arrowhead flight season and reservoir stage were not verified.

## 5. NAIP aerial imagery

### Takeaway
NAIP (USDA) gives public-domain, leaf-on 4-band (RGB + NIR) imagery of Minnesota about every 2 years. It is free with no key on the Planetary Computer (anonymous SAS) and AWS. At 0.6 m (2–3 ft) older and newer resolution, it is the best free source for seeing shallow structure, weed beds, stumps and rock bars in the clearer zones. Tannic water will limit visible depth to roughly the Secchi depth.

### Cited Findings
- I found no source this session listing the specific Minnesota NAIP years. From background knowledge, not verified: Minnesota has been flown roughly every other year, e.g. 2003–2010 at 1 m/2 m and 2013 onward at about 1 m; 2015, 2017, 2019, 2021 and 2023 at 0.6 m. MnGeo also hosts statewide spring leaf-off orthos via WMS. NAIP is on the [Planetary Computer `naip` collection](https://planetarycomputer.microsoft.com/dataset/naip) and an AWS requester-pays bucket.

### Inferences
- Display NAIP years as a time slider. The low-water years, if any summer flights coincided with low stage, are most useful.
- Licensing: NAIP is US government public domain, so it is safe to tile and host as static PMTiles. Each tile year for the reservoir area would be on the order of tens of MB.

### Gaps
- Exact Minnesota NAIP acquisition years and dates in 2024–2026 were not verified.
- No check was made of whether a summer NAIP date coincided with low pool.

## 6. Weather: Open-Meteo, NWS, ASOS/IEM, sun/moon

### Takeaway
Open-Meteo is the easiest source for a browser-based PWA: no key, CORS enabled, all needed variables, and a historical archive. Its free tier is limited to non-commercial use (under 10,000 calls/day) with CC BY 4.0 attribution. The NWS API is free and public domain, but browser use is awkward because browsers cannot set a custom User-Agent. Fetch NWS in a scheduled GitHub Action or a tiny proxy instead. Historical observations from nearby ASOS stations are available free from the Iowa Environmental Mesonet.

### Cited Findings
- The Open-Meteo free API is for non-commercial use, with limits of under 10,000 calls/day, 5,000/hour and 600/minute — [Open-Meteo Terms](https://open-meteo.com/en/terms)
- Open-Meteo data are licensed CC BY 4.0, with attribution required — [Open-Meteo Licence](https://open-meteo.com/en/license). A paid subscription gives a commercial license and a dedicated endpoint — [Open-Meteo Pricing](https://open-meteo.com/en/pricing)
- The Open-Meteo server is AGPLv3 open source and could be self-hosted. Its data are also mirrored on the AWS Open Data Registry — [GitHub README](https://github.com/open-meteo/open-meteo/blob/main/README.md); [AWS Open Data: Open-Meteo](https://registry.opendata.aws/open-meteo/)
- NWS API: a User-Agent identifying the application is required — [NWS Web API documentation](https://www.weather.gov/documentation/services-web-api). Gridpoint forecast URL pattern: `/gridpoints/{office}/{gridX},{gridY}/forecast` — same source
- Community reports say browser JavaScript cannot set a custom User-Agent and that NWS CORS preflight does not allow it. Browser apps may therefore need a server-side or CORS proxy. I found no official statement that this has been fixed — [weather-gov/api discussion #312](https://github.com/weather-gov/api/discussions/312); [discussion #806](https://github.com/weather-gov/api/discussions/806)
- Background knowledge, not verified live because the API host was blocked:
  - Open-Meteo forecast endpoint: `https://api.open-meteo.com/v1/forecast`. Hourly variables include `wind_speed_10m`, `wind_direction_10m`, `wind_gusts_10m`, `cloud_cover` (+ low/mid/high), `pressure_msl`, `surface_pressure`, `shortwave_radiation`, `precipitation`, `temperature_2m`, plus `daily` sunrise/sunset.
  - Historical archive: `https://archive-api.open-meteo.com/v1/archive`, ERA5 / ERA5-Land, 1940–present, with about a 5-day delay. The `historical-forecast-api` gives archived model runs.
  - Responses include `Access-Control-Allow-Origin: *`, so browser use works.
  - NWS `/points/47.325,-92.146` should resolve to the Duluth office (DLH) grid. Its `forecastGridData` gives hourly wind, gust, sky cover, QPF and more as raw time series.
  - Nearby ASOS stations (ICAO, approximate distance): Hibbing KHIB (~45 km NW), Eveleth-Virginia KEVM (~35 km N), Ely KELO (~75 km NNE), Duluth KDLH (~55 km S), Cook KCKC/Orr further north. IEM ASOS download: `https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?station=EVM&data=all&tz=America/Chicago&format=onlycomma&year1=...`. It is free, keyless and CORS-friendly, but please be gentle; IEM asks for reasonable use.
  - SunCalc (`suncalc` on npm, BSD-2-Clause) computes sun and moon position, rise/set times and moon illumination client-side, for solunar-style features with no API.

### Inferences
- Recommended pattern for the app:
  - (a) The browser calls Open-Meteo directly for the live forecast, with attribution text. This stays under the free limits.
  - (b) A GitHub Action every 1–3 hours fetches NWS gridpoint data (with a proper User-Agent), Open-Meteo, and the Minnesota Power water level. It writes `weather.json` to the static site, avoiding CORS and rate issues.
  - (c) A nightly Action appends IEM KEVM/KHIB observations to a history CSV, for a "pressure trend last 48 h" feature.
- Pressure trend (falling/rising over 3–12 h), wind direction relative to shorelines (windblown shores), cloud cover and shortwave radiation (light levels for walleye) are all directly derivable.
- GitHub Actions scheduled workflows can be delayed or dropped under load and are auto-disabled after 60 days of repo inactivity (background knowledge). Design the UI to show "data as of" timestamps.

### Gaps
- No live Open-Meteo or NWS response could be recorded: the hosts were blocked. The calls to run once allowed:
  - `curl "https://api.open-meteo.com/v1/forecast?latitude=47.325&longitude=-92.146&hourly=wind_speed_10m,wind_direction_10m,wind_gusts_10m,cloud_cover,surface_pressure,shortwave_radiation,precipitation&wind_speed_unit=mph&timezone=America/Chicago"`
  - `curl -A "whiteface-fishing-app (contact)" https://api.weather.gov/points/47.325,-92.146`
- The CORS headers on both APIs were not verified first-hand.
- Exact distances and IDs of ASOS stations were not verified.

## 7. Web map tech for an iPhone PWA

### Takeaway
MapLibre GL JS or Leaflet with self-hosted PMTiles on GitHub Pages is the most robust free stack. The National Map tile services are public domain (USGS), OSM is ODbL with attribution and a strict usage policy, and Esri tiles need an ArcGIS account and terms compliance. iOS supports web push only for Home Screen-installed web apps (iOS 16.4+), with permission requested from a user gesture. Offline caching via a Service Worker works. Data in Safari tabs can be evicted after 7 days of no use, but Home Screen apps use their own usage counter and share the same quota as Safari since iOS 17.

### Cited Findings
- Since iOS/iPadOS 16.4, Web Push works for Home Screen web apps only, through Push API + Notifications API + Service Worker. Permission must be requested in response to direct user interaction. If you control server push endpoints, allow `*.push.apple.com` — [WebKit blog: Web Push for Web Apps on iOS and iPadOS](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/); [MacRumors](https://www.macrumors.com/2023/02/16/ios-16-4-web-push-notifications/)
- The manifest `display` must be `standalone` or `fullscreen` for the icon to open as a web app (iOS 16.4–18) — [OneSignal iOS web push docs](https://documentation.onesignal.com/docs/web-push-for-ios)
- WebKit's 7-day cap on script-writable storage applies to Safari usage. Home Screen web apps have their own usage counter. Since iOS 17 / Safari 17, Home Screen apps get the same origin quota as Safari, and WebKit may grant persistent storage with Home Screen install as a heuristic — [WebKit: Updates to Storage Policy](https://webkit.org/blog/14403/updates-to-storage-policy/); [MDN storage quotas](https://developer.mozilla.org/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)
- Background knowledge, not re-verified:
  - The OSM tile.openstreetmap.org usage policy forbids bulk or offline prefetching and requires attribution and a valid User-Agent/Referer, so cache OSM tiles only as viewed.
  - USGS National Map basemaps (USGSTopo, USGSImageryOnly, USGSHydroCached at `basemap.nationalmap.gov/arcgis/rest/services/...`) are public domain.
  - Esri World Imagery and similar now require an ArcGIS Location Platform API key, with a free tier, plus attribution.
  - Protomaps/PMTiles allow a single static file with HTTP range requests, which works on GitHub Pages.
  - Web push needs a push-sending server (VAPID). A GitHub Action can send pushes on a schedule using the `web-push` library if subscriptions are stored somewhere. Pure static hosting has no place to store subscriptions, so it needs a tiny backend or store.

### Inferences
- For offline use on the water, pre-cache a small reservoir-only PMTiles extract (vector basemap + LiDAR hillshade + NAIP clip, tens of MB) in the Cache API on first launch, and call `navigator.storage.persist()`.
- Web push is optional. A simpler alternative is the Badging API and in-app "conditions" on open.

### Gaps
- iOS 26-era (2025–2026) changes to PWA, web push or storage were not checked; the latest WebKit storage post found is from 2023.
- Current Esri basemap free-tier terms were not verified.
