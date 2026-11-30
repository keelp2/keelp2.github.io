# Evidence behind the app

Every claim the app uses, its source, and whether it was checked against a primary source (Dec 2026).
✅ verified (primary source or its abstract) · 🟡 partly / secondary source · ⚪ approximate, not verified

## Whiteface data (measured)
| Claim used | Value | Source | Status |
|---|---|---|---|
| Fish abundance and sizes | 8 standard surveys 1968–2022 | [MN DNR LakeFinder](https://www.dnr.state.mn.us/lakefind/showreport.html?downum=69037500) | ✅ |
| Catch rates (targeted anglers) | walleye 0.43/h, bluegill 0.74, crappie 0.29, pike 0.24 | [DNR 2017–18 creel, 1,300 interviews](https://files.dnr.state.mn.us/areas/fisheries/duluth/whiteface_management_update-2019.pdf) | ✅ |
| Walleye: no stocking since 1970, natural reproduction | | DNR survey narratives + creel deck | ✅ |
| Water clarity | median 4 ft Secchi, 825 readings 1976–2025 | [Water Quality Portal](https://www.waterqualitydata.us) (MPCA) | ✅ |
| Stained water | color 70–160 PCU | Water Quality Portal | ✅ |
| Summer layering / low oxygen at depth | 2019 profiles; 23 temp profiles 1986–2019 | MPCA; USGS (Corson-Dosch 2023) training data | ✅ (2 years of oxygen data) |
| Depth map | 1997 DNR survey; outline from 1991 aerial photos | [MN Geospatial Commons bathymetry](https://gis.data.mn.gov) | ✅ areas vs USGS ≤1.8 pts; position vs 8 Sentinel-2 scenes: best-fit shift 10 m (1 pixel), so no correction applied |
| Depth map water level | ~1452.9 ft pool | Map legend: outlet gauge 32.9 on 1998-10-07; read with a 1420 ft gauge zero (matches the 1452.92 ft summer target) | 🟡 inference; depths shown are adjusted by today's level minus 1452.9 |
| Ice-out / freeze-up dates | Whiteface + Loon Lake records | [DNR ice-out](https://www.dnr.state.mn.us/ice_out/index.html) | ✅ |
| Water level | hourly | Minnesota Power via NWS Duluth RR1 | ✅ |
| Fish abundance, older years | 1955, 1978, 1985 (2 nets only), 1986, 1989 | [DNR 2019 management update](https://files.dnr.state.mn.us/areas/fisheries/duluth/whiteface_management_update-2019.pdf) | ✅ |
| Seasons and limits | walleye & pike May 9, 2026 – Feb 28, 2027; walleye 6 (1 over 20"); pike NE zone 2 (release 30–40", 1 over 40"); Whiteface crappie 5 and sunfish 5 daily, open all year | [2026 MN Fishing Regulations](https://files.dnr.state.mn.us/rlp/regulations/fishing/fishing_regs.pdf) pp. 29–31, 60; Minn. R. 6264.0400 subp. 148 | ✅ |
| Openers 2026–2030 | May 9, 2026 · May 15, 2027 · May 13, 2028 · May 12, 2029 · May 11, 2030 | [DNR fishing seasons](https://www.dnr.state.mn.us/fishing/seasons.html) | ✅ |

| Weather alerts | live | [NWS API](https://api.weather.gov) active alerts for the lake point, every 2 h | ✅ |
| Floating/emergent weed beds | 16 beds ≥0.5 acre, 39 acres; 94% in water <8 ft | Sentinel-2 NDVI > 0.2 in ≥60% of 12 late-summer scenes (2021–2026) | 🟡 plausible (shallow), no field survey to validate; submerged weeds not visible |
| Ice-out window (2017–) | last icy → first open scene | Sentinel-2 scene classification over open water | ✅ window contains the DNR date (±1 d) in 4 of 4 years; used to clamp the model (2019–21 corrected 3–5 d earlier) |
| Pressure, moon phase/transits | logged daily | Open-Meteo; Schlyter low-precision lunar ephemeris (checked vs known 2025–26 full/new moons) | ✅ logged, not scored |

## Models (tested on data they weren't fitted to)
| Model | Method | Accuracy | Status |
|---|---|---|---|
| Water temperature | [air2water, Piccolroaz et al. 2013](https://hess.copernicus.org/articles/17/3323/2013/) + ice | **±3.0 °C (±5.4 °F) vs measured** (held-out years) | ✅ |
| (consistency check) | vs 175 Landsat passes 2013–2026 | ±1.8 °C, bias 0.1 °C. Landsat itself errs ~3.7 °C on lakes ([28-lake study](https://par.nsf.gov/servlets/purl/10573340)), so this is agreement, not accuracy | ✅ |
| Ice-out date | degree-day model | ±2.9 days (held-out years) | ✅ |
| Freeze-up date | from the water-temp model | ±5.0 days (35 years) | ✅ |
| Oxygen squeeze | surface ≥68 °F → layered in 11 of 12 profiles | Whiteface profiles | ✅ (small sample) |

## Fish behavior (research)
| Claim used | Source | Status |
|---|---|---|
| Walleye spawn best at 45–50 °F (7.2–10 °C) | [USFWS 1993 compilation (DTIC ADA322591)](https://apps.dtic.mil/sti/tr/pdf/ADA322591.pdf) | ✅ |
| Pike spawn starts ~46 °F, done by ~55 °F | [USFWS HSI: northern pike (Inskip 1982)](https://pubs.usgs.gov/publication/fwsobs82_10_17) | ✅ |
| Perch spawn 45–52 °F (7–11 °C) | [Krieger et al. 1983](https://pubs.usgs.gov/publication/fwsobs82_10_55), via secondary citation | 🟡 |
| Crappie spawn peaks 61–68 °F | [Wisconsin DNR](https://dnr.Wisconsin.gov/sites/default/files/topic/Fishing/Species_crappie.pdf) | 🟡 not peer-reviewed |
| Bluegill spawn ~65–75 °F | angling/extension sources disagree (60–80 °F) | ⚪ |
| Walleye avoid oxygen below ~3–5 mg/L | [Movement Ecology 2025](https://doaj.org/article/7293312d72c640bb9b98899a8cd31d0e) and studies it reviews | ✅ |
| Low light favors walleye feeding; dawn/dusk | Ryder 1977 (J. Fish. Res. Board Can. 34:1481); [Shaw et al. 2021](https://doi.org/10.1371/journal.pone.0257882): lower light raised walleye catch | 🟡 Ryder via citation; Shaw ✅ |
| Walleye sit shallower / feed well in stained water | [Metcalfe 2006 thesis](https://knowledgecommons.lakeheadu.ca/handle/2453/3679); [TAFS 1991](https://informahealthcare.com/doi/abs/10.1577/1548-8659%281991%29120%3C0382%3ARBTPAD%3E2.3.CO%3B2): larger walleye ate more in turbid water | 🟡 qualitative only |
| Recent heavy fishing lowers catch | [Kuparinen et al. 2010, Fisheries Research](https://doi.org/10.1016/j.fishres.2010.03.011) (pike) | ✅ pike only |
| Release deaths: ~0% below 68 °F, 12% at 68 °F+ | [Reeves & Bruesewitz 2007, Mille Lacs](https://core.ac.uk/works/100958470) | ✅ |
| Release deaths: 15% from 30+ ft vs 1.5% shallower | [Lyon et al. 2022](https://pubs.usgs.gov/publication/70262032) (ice fishing, SD) | ✅ |
| Lake habitat best near ~2 m Secchi | [Lester et al. 2004 TAFS](https://informahealthcare.com/doi/abs/10.1577/T02-111.1) | ✅ |
| Hour-by-hour depth from light ("8–68 lux") | field tests: walleye inside that range only 6.4% of the time ([dissertation](https://minds.wisc.edu/items/700d88aa-e751-45ea-8222-e92ec7fa49e3)) | ❌ rejected, not used |

## Not used, and why
| Factor | Evidence | Decision |
|---|---|---|
| Wind / "walleye chop" | no peer-reviewed test found; a 1978 Iowa telemetry study found no significant effect | not scored |
| Barometric pressure | same 1978 study: no effect; nothing peer-reviewed found | not scored |
| Moon | Shaw et al. 2021: small positive effect (full/gibbous, moon overhead/underfoot) in one Wisconsin lake | not scored yet; candidate once we have Dad's trip data to test it |
| Lure color | mixed (best color shifts with clarity) | not scored |

## What no public data covers
Where on Whiteface fish are actually caught. That's what Dad's spots and trip notes add (see DAD_INTERVIEW.md).
