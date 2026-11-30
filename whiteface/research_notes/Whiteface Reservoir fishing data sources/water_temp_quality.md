# Whiteface Reservoir: water temperature and water quality data sources

Research date: 2026-11-30. **Important limitation:** in this session, the network proxy blocked all direct data hosts: waterqualitydata.us, sciencebase.gov, data.usgs.gov, pca.state.mn.us, dnr.state.mn.us, files.dnr.state.mn.us, lakes.rs.umn.edu and lrl.mn.gov. Each returned an HTTP 403 CONNECT refusal from curl or ENOTFOUND from WebFetch. As a result, **no API query could actually be run and no record counts were retrieved**. Every finding below comes from web-search result snippets and indexed pages. The API URLs are listed as the queries to run once those hosts are allowed. They have not been tested here.

## Lake identity (verify DOW ID)

### Takeaway
The MN DNR DOW ID for Whiteface Reservoir is **69037500** (short form 69-0375). The DNR's own lake-details URL uses that ID.

### Cited Findings
- The MN DNR "WHAF lakes" lake-details page for Whiteface Reservoir sits at `/lakedetails/69037500`. This confirms DOW 69-0375-00. — [MN DNR WHAF lake details](https://whaf-lakes.dnr.state.mn.us/lakedetails/69037500)
- The reservoir is located at about 47.3279, -92.1474 and has one public access. — [How's Your River](https://www.howsyourriver.com/water_bodies/whiteface-reservoir)
- It covers about 4,567 acres (7.14 sq mi) with a maximum depth of about 10.67 m (35 ft), near Markham in St. Louis County. — [LakeMonster](https://lakemonster.com/lake/Minnesota/Whiteface-Reservoir-10060) (a commercial aggregator)
- It was created in 1923 as a hydropower storage reservoir, and much of its basin is flooded forest. — via search summary of [Lake-Link](https://www.lake-link.com/minnesota-lakes/st-louis-county/whiteface-reservoir/9579/) / [Wikipedia](https://en.wikipedia.org/wiki/Whiteface_Reservoir,_Minnesota)

### Inferences
- The USGS modeled datasets identify lakes by NHD High-Resolution permanent ID (`nhdhr_<id>`). Their lake metadata files usually include a crosswalk to the MN DOW number (for example, a "MNDOW_69037500" style ID). Use 69037500 as the lookup key.

### Gaps
- The NHDHR permanent identifier for Whiteface could not be retrieved, because the NHD and ScienceBase hosts were blocked.

## USGS modeled lake temperature datasets: is Whiteface included, coverage, formats, recency

### Takeaway
Four USGS releases may cover Whiteface. Two are near-certain: the 185,549-lake surface-temperature release (all CONUS lakes over 4 ha) and the Corson-Dosch 2023 Midwest water-column release (33,646 lakes in one file). Whiteface's actual inclusion in the 881-lake walleye TOHA release and the 68-lake PGDL release could not be checked. All four are static releases. None found is updated in near-real time, and the newest modeled date found is 2022-04-11.

### Cited Findings
**Corson-Dosch et al. 2023, "Daily water column temperature predictions for thousands of Midwest U.S. lakes between 1979-2022 and under future climate scenarios"**
- Authors are Corson-Dosch, McAliley, Platt, Padilla and Read. Published 2023-06-13 under DOI 10.5066/P9EQQER7. The license is public domain, and the release is hosted on ScienceBase. — [USGS data catalog](https://data.usgs.gov/datacatalog/data/USGS:6206d3c2d34ec05caca53071); [data.gov](https://catalog.data.gov/dataset/daily-water-column-temperature-predictions-for-thousands-of-midwest-u-s-lakes-between-1979)
- It uses two frameworks: an EA-LSTM machine-learning model and the GLM process-based model. EA-LSTM contemporary predictions run 1979-04-12 to 2022-04-11. GLM contemporary predictions run 1980-01-01 to 2021-12-31. GLM future scenarios cover 1981–2000, 2040–2059 and 2080–2099, using 6 dynamically downscaled GCMs. — [USGS data catalog](https://data.usgs.gov/datacatalog/data/USGS:6206d3c2d34ec05caca53071)
- Lake counts differ by file: one EA-LSTM file has 33,646 lakes across 9 states, another has 29,320 lakes across 12 states, and the GLM contemporary file has 11,715 lakes across 11 states. — same source

**Willard et al. 2022, "Daily surface temperatures for 185,549 lakes in the conterminous United States estimated using deep learning (1980–2020)"**
- The paper is in Limnology & Oceanography Letters 7(4):287–301, DOI 10.1002/lol2.10249. The data release is DOI 10.5066/P9CEMS0M, released 2022-10-10 under CC0 1.0. — [USGS pubs](https://pubs.usgs.gov/publication/70237346); [USGS data release page](https://www.usgs.gov/data/daily-surface-temperature-predictions-185549-us-lakes-associated-observations-and)
- It covers every CONUS lake larger than 4 ha, with daily surface temperatures for 1980–2020 plus lake metadata and daily weather. The model is an LSTM. On held-out lakes, the median per-lake error is 1.24 °C and the overall RMSE is 1.61 °C. — [USGS pubs](https://pubs.usgs.gov/publication/70237346)
- In-situ training observations came from 12,227 lakes. — [data.gov](https://catalog.data.gov/dataset/daily-surface-temperature-predictions-for-185549-u-s-lakes-with-associated-observatio-1980-a6a7a)

**Walleye Thermal Optical Habitat Area (TOHA) of selected Minnesota lakes**
- DOI 10.5066/P9PPHJE2, published July 2021. Authors are Read, Hansen, Corson-Dosch, Appling, Vitense, Oliver and Platt. Winslow is not listed as an author. — [USGS data release page](https://usgs.gov/data/data-release-walleye-thermal-optical-habitat-area-toha-selected-minnesota-lakes)
- It covers 881 Minnesota lakes for 1980–2018. Its items are: 1 lake information (881 lakes), 2 water temperature observations, model configurations, inputs, predictions, evaluation, and 7 thermal and optical habitat estimates. These include daily TOHA and more than 172 annual thermal metrics. Temperature observations came from the Water Quality Portal, NTL-LTER and digitized MN DNR records. The license is CC0 1.0 or public domain. — [USGS](https://usgs.gov/data/data-release-walleye-thermal-optical-habitat-area-toha-selected-minnesota-lakes); [data.gov item 1](https://catalog.data.gov/dataset/walleye-thermal-optical-habitat-area-toha-of-selected-minnesota-lakes-1-lake-information-f); [data.gov item 7](https://catalog.data.gov/dataset/walleye-thermal-optical-habitat-area-toha-of-selected-minnesota-lakes-7-thermal-and-optica)

**Process-based predictions of lake water temperature in the Midwest US (the earlier Read et al. "process-based/PGDL" releases)**
- A USGS data release of process-based (GLM) Midwest lake temperature predictions exists. — [USGS](https://usgs.gov/data/data-release-process-based-predictions-lake-water-temperature-midwest-us); [data.gov](https://catalog.data.gov/dataset/data-release-process-based-predictions-of-lake-water-temperature-in-the-midwest-us-36d1e)

**App-derived "current" temperature**
- LakeMonster shows a Whiteface "water temperature" page. These figures are app-generated, not measured. — [LakeMonster](https://lakemonster.com/lake/MN/Whiteface%20Reservoir-10060)

### Inferences
- Whiteface is about 1,850 ha, far above the 4 ha cutoff, so it is almost certainly in the Willard 2022 dataset. It is also very likely in the 9-state, 33,646-lake EA-LSTM file of Corson-Dosch 2023, since MN is a core state. It is plausible but unconfirmed in the 881-lake TOHA set, which favored walleye lakes with DNR data; Whiteface is a major walleye lake.
- Recency as of late 2026: the newest USGS modeled daily temperature found ends **2022-04-11**. For 2023–2026 temperatures, you must either run the model yourself or use a fallback (air2water, below).
- Access pattern: each release is a ScienceBase item. Files are typically large CSV or zip bundles grouped by lake tile or state, or NetCDF for the 2023 release. Find the lake's `site_id` in the lake-metadata file by DOW or NHDHR ID, then pull that lake's file. The ScienceBase JSON API is `https://www.sciencebase.gov/catalog/item/<id>?format=json`. Formats inside each item were not verified here because the host was blocked.

### Gaps
- Whether Whiteface (nhdhr ID / MNDOW 69037500) appears in the TOHA 881-lake list or the Read et al. 2019 68-lake PGDL set. The lake-metadata CSVs on ScienceBase could not be downloaded.
- Exact file formats (NetCDF vs CSV) and file sizes for each release.
- No near-real-time USGS lake-temperature forecast product for Minnesota lakes was found in searches.

## MPCA / MN DNR measured water quality (Secchi, TP, chl-a, color, DO/temperature profiles)

### Takeaway
DNR summaries put Whiteface at about a 2 m five-year mean Secchi and TP of about 25 µg/L (grade B), with a stable clarity trend per MPCA. That fits a moderately clear, low-to-moderate productivity lake. Color and stratification or DO data specific to Whiteface were not found. Measured records sit in MPCA EQuIS, which can be reached through the Environmental Data Access (EDA) tool, the MPCA Surface Water API, or the WQP. Counts and years could not be retrieved.

### Cited Findings
- DNR WHAF lake page: five-year mean water clarity about 2 m, with a regional goal of 2 m. The status reads "Below Goal" with a -5% deviation. TP is 25 µg/L against a 30 µg/L regional goal. The Lake Health Score is 70 (grade B). The predicted P load is 8,500 lb/yr, with a reduction or protection goal of 430 lb/yr. — [MN DNR WHAF lake details](https://whaf-lakes.dnr.state.mn.us/lakedetails/69037500)
- MPCA's St. Louis River Watershed report (August 2022) says "An additional 14 lakes had stable water clarity trends, including the Whiteface Reservoir." — [MPCA wq-ws3-04010201c](https://www.pca.state.mn.us/sites/default/files/wq-ws3-04010201c.pdf)
- The MPCA St. Louis River Watershed Monitoring and Assessment Report (March 2013) is an earlier assessment covering the watershed. It describes the Whiteface River, which is downstream of the reservoir, as softer and "considerably darker" than the St. Louis River. This hints at tannin-stained water, but it describes the river, not the reservoir. — [MPCA wq-ws3-04010201b](https://www.pca.state.mn.us/sites/default/files/wq-ws3-04010201b.pdf)
- MPCA names the Upper Whiteface subwatershed as a protection priority and describes Whiteface Reservoir as a regional recreational resource in the Superior National Forest. — search summary of [MPCA WRAPS summary wq-ws4-46b](https://www.pca.state.mn.us/sites/default/files/wq-ws4-46b.pdf)
- St. Louis River WRAPS report approval dates are listed as 2009 and 2018. — [MN Legislative Reference Library table](https://www.lrl.mn.gov/docs/2022/mandated/221170/Table.pdf)
- The MPCA notes that CDOM (color) affects Secchi readings. Its coldwater-standards dataset excluded lakes above 25 Pt-Co units. — [MPCA wq-bsm4-04 (Dec 2025)](https://www.pca.state.mn.us/sites/default/files/wq-bsm4-04.pdf)
- Mercury context: more than 500 NE Minnesota lakes are impaired for mercury in fish (2024 Impaired Waters List). MPCA is developing a St. Louis River Watershed mercury TMDL covering 2,926 sq mi. Whiteface's specific listing was not confirmed. — [MPR News 2025](https://www.mprnews.org/story/2025/08/05/mercury-pollution-minnesota-lake-country); [MPCA mercury TMDL](https://www.pca.state.mn.us/water/st-louis-river-watershed-mercury-tmdl)
- Fishery-relevant productivity: DNR's 2019 Whiteface management update reports a 2017 gillnet walleye catch rate several times the statewide median. Another source attributes slow walleye growth to low productivity. — [MN DNR Whiteface management update 2019](https://files.dnr.state.mn.us/areas/fisheries/duluth/whiteface_management_update-2019.pdf)
- **Access:** the MPCA Surface Water API, listed on the MN Geospatial Commons, gives public access to water bodies, assessments and impairments, monitoring stations, and analytical results. It also has a route listing. EQuIS holds MN lake and stream data back to 1926. Other access routes are the EDA tool, EPA's warehouse (WQP) and custom reports. Newly submitted data is marked preliminary until reviewed. — [MN Geospatial Commons: MPCA Surface Water API](https://gisdata.mn.gov/ru/dataset/surface-water-api-pca); [MPCA submitting surface water data](https://www.pca.state.mn.us/business-with-us/submitting-surface-water-data)
- MPCA volunteer (CLMP) Secchi monitoring asks for readings at least twice a month in summer, and MPCA found volunteer data agreed well with agency data. — [MPCA news](https://www.pca.state.mn.us/news-and-stories/volunteer-observers-have-a-keen-eye-for-lake-health-mpca-study-finds)

### Inferences
- A 10.7 m maximum depth, a large surface area (about 1,850 ha) and wind exposure suggest Whiteface is mostly polymictic or weakly stratified. Short-lived stratification with possible bottom-water hypoxia could occur in the deepest pockets during calm, hot spells. **This is an inference from morphometry and has not been verified with profiles.**
- A Secchi depth of about 2 m with TP at about 25 µg/L, plus the dark Whiteface River outflow, suggests clarity is partly limited by tannin color rather than algae alone. It is likely "moderately stained." Not verified.
- MN DNR lake survey reports, reachable through LakeFinder (`https://www.dnr.state.mn.us/lakefind/showreport.html?downum=69037500`), typically list Secchi depth and water color for each survey date. They are a likely source for color and occasional temperature/DO profiles.

### Gaps
- Counts and years of Secchi, TP, chl-a, color and DO/temperature profile records in EQuIS/EDA. The MPCA host was blocked.
- Whether Whiteface has an active CLMP volunteer, and the most recent sampling year.
- Measured water color (Pt-Co) and any DO profiles, so stratification and hypoxia remain unconfirmed.
- Exact MPCA Surface Water API route names. Untested candidate: the route listing is linked from the Geospatial Commons page above.

## Water Quality Portal (waterqualitydata.us) records

### Takeaway
The queries could not be run because www.waterqualitydata.us was blocked by the session's network policy. The intended queries are recorded below so they can be run once the host is allowed.

### Cited Findings
- The TOHA release used the Water Quality Portal as a temperature-observation source for Minnesota lakes. This confirms that WQP carries MN lake temperature data, likely including MPCA/EQuIS uploads. — [USGS TOHA data release](https://usgs.gov/data/data-release-walleye-thermal-optical-habitat-area-toha-selected-minnesota-lakes)

### Inferences
These queries were not executed. They follow standard WQP REST syntax:
- Stations within 4 miles: `https://www.waterqualitydata.us/data/Station/search?lat=47.33&long=-92.15&within=4&mimeType=csv&zip=no`
- Period-of-record summary by characteristic for St. Louis County: `https://www.waterqualitydata.us/data/summary/monitoringLocation/search?statecode=US:27&countycode=US:27:137&dataProfile=periodOfRecord&summaryYears=all&mimeType=csv`. Filter rows by MonitoringLocationName containing "Whiteface".
- Results by site: `https://www.waterqualitydata.us/data/Result/search?siteid=<MNPCA-69-0375-00-xxx>&mimeType=csv&zip=no`. MPCA lake sites in WQP usually follow the pattern `MNPCA-69-0375-00-<site#>`. This pattern is an inference.
- The newer WQX3 endpoint is `https://www.waterqualitydata.us/wqx3/Result/search?...&dataProfile=basicPhysChem`.

### Gaps
- All record counts by characteristic and years. The queries failed with an HTTP 403 proxy refusal.

## Satellite-derived clarity / CDOM (UMN RSGAL, Minnesota LakeBrowser)

### Takeaway
The UMN LakeBrowser has statewide Landsat clarity going back to 1975 and Sentinel-2 clarity, chlorophyll and CDOM since 2017 for the open season (May–Oct). It should cover Whiteface, which is large and easy to resolve from satellite, but the lake-specific values could not be retrieved.

### Cited Findings
- The LakeBrowser (lakes.rs.umn.edu, first available 2002) maps statewide clarity, chlorophyll and CDOM. Since 2017 an automated pipeline has processed all Sentinel-2 imagery for May–October. Recent years show monthly values, plus daily values when clear imagery exists. — [UMN RS water resources](https://rs.umn.edu/research/remote-sensing-water-resources); [LakeBrowser](https://water.rs.umn.edu/lakebrowser); [Near real-time monitoring 2018–present](https://water.rs.umn.edu/present)
- The historical Landsat record classifies clarity for more than 10,500 lakes at 9 time points from 1975 to 2015. The 2017–2020 dataset holds 603,678 lake measurements each of chlorophyll, clarity and CDOM. — [LCCMR 2018 project final](https://www.lccmr.mn.gov/projects/2018/finals/2018_03b.pdf); [Legacy.mn.gov project](https://www.legacy.mn.gov/projects/remote-sensing-technology-monitor-minnesota-lakes)
- CDOM methods are described in Olmanson et al. 2020 (Environmental Science & Technology). — via [UMN RS](https://rs.umn.edu/research/remote-sensing-water-resources)

### Inferences
- The UMN "near real-time" page title ("2018 – present") suggests ongoing Sentinel-2 processing, so 2025 and possibly 2026 open-water values may exist. Not verified. CDOM from this product is the best available proxy for Whiteface's tannin color.

### Gaps
- Whiteface-specific satellite Secchi or CDOM values, and whether a downloadable API or CSV exists. The host was blocked.
- The latest year processed. One source mentions a 2017–2022 database, and the coverage through 2024–2026 is unverified.

## Fallback: estimating water temperature from air temperature (air2water)

### Takeaway
air2water is a well-established lumped model that predicts lake surface temperature from air temperature alone, with 4–8 calibrated parameters. Calibrated against the USGS modeled series for Whiteface (1980–2022), it could extend estimates to 2023–2026 using station or reanalysis air temperature.

### Cited Findings
- air2water (Piccolroaz, Toffolon and Majone 2013, HESS 17:3323) is an ODE-based model of epilimnion temperature driven only by air temperature, with simplified exchange to the hypolimnion. It has 4–8 parameters calibrated on paired air and water records. — [HESS 2013](https://hess.copernicus.org/articles/17/3323/2013/)
- The 2013 paper validated it on Lake Superior using 27 years of data (18 for calibration, 9 for validation). — [UNITN IRIS](https://iris.unitn.it/handle/11572/33172)
- Mean depth strongly controls the response of surface temperature to air temperature, per Toffolon et al. — [Toffolon et al.](https://kops.uni-konstanz.de/server/api/core/bitstreams/b5aaaa89-d30b-401c-8688-5e8c4bb0668d/content)
- Guidelines on practical use and limitations are in Piccolroaz 2016. — [UNITN IRIS](https://iris.unitn.it/handle/11572/143187)

### Inferences
- Practical plan: (1) extract Whiteface daily surface temperature from Willard 2022 (1980–2020) or Corson-Dosch 2023 EA-LSTM (to April 2022). (2) Calibrate air2water, or a simple lagged regression or logistic air-to-water model, against nearby air temperature such as ERA5/gridMET or the NWS station at Hibbing or Duluth. (3) Run forward through 2026. Whiteface is shallow (10.7 m max), so it should track air temperature closely, with short lags.

### Gaps
- No Whiteface-specific calibration exists. Expected error is unknown, though Willard's LSTM median error of 1.24 °C is a reasonable benchmark.
