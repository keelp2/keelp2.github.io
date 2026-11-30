# Whiteface Reservoir data

Everything here was pulled from the original sources on 2026-11-30 (round 2), unless noted.
DNR lake ID **69037500** · USGS/NHD lake ID **nhdhr_120020456** · NWS/Minnesota Power station **MRKM5**.

## `processed/`: clean tables for analysis
| File | What | Source |
|---|---|---|
| `dnr_catch_by_survey.csv` | Catch per net by species, gear and survey (1968, 1996, 2001, 2007, 2012, 2017, 2021, 2022) | MN DNR LakeFinder |
| `dnr_length_frequency.csv` | Fish counts by inch length, by species and survey | MN DNR LakeFinder |
| `dnr_survey_narratives.md` | DNR biologists' written summaries for each survey | MN DNR LakeFinder |
| `water_quality.csv` | Secchi clarity (825 readings, 1976–2025), surface temperature, color, phosphorus, chlorophyll | Water Quality Portal (MPCA, DNR, USGS, NALMS) |
| `temp_oxygen_profiles.csv` | Temperature + dissolved oxygen by depth (2005, and monthly May–Sep 2019) | Water Quality Portal (MPCA site 201) |

## `log/`: logged automatically by `scripts/log_conditions.py`
| File | What | Notes |
|---|---|---|
| `reservoir_level.csv` | Pool elevation, tailwater, dam outflow | From the NWS Duluth RR1 bulletin (Minnesota Power data). **Not archived anywhere else**, so every reading we don't log is lost. |
| `weather_daily.csv` | Daily weather at the reservoir, 1980 → yesterday | Open-Meteo (CC BY 4.0). Backfill reached 1985 here before rate limits; the scheduled job continues it. |

The GitHub Action `.github/workflows/whiteface-log.yml` runs the logger every 6 hours.
Scheduled workflows only run from the repository's **default branch**, so it starts once this is merged.
It can also be run by hand from the Actions tab (`workflow_dispatch`) after merging.

## `raw/`: original downloads
| File | What |
|---|---|
| `lakefinder_survey_69037500.json` | Full DNR LakeFinder record: lake stats, 8 surveys, clarity, accesses |
| `wqp_whiteface_results.csv` | Every Water Quality Portal result for the 11 monitoring sites on the reservoir |
| `dnr_lakemaps/` *(not in git)* | DNR depth contour maps b0431010/11/21 (.pdf, .tif), © Minnesota DNR. Download from `https://files.dnr.state.mn.us/lakefind/data/lakemaps/<name>`. |
| `usgs/whiteface_obs.csv` | 275 water temperature measurements (1986–2019) used to train the USGS lake temperature model |
| `usgs/whiteface_hypsography.csv` | Lake area at each 1 m depth (USGS) |
| `usgs/whiteface_metadata.csv` | USGS model metadata for Whiteface |
| `*.html` *(not in git)* | Local snapshots of source pages |

## Not downloaded (and why)
- **USGS modeled daily water temperatures** (Corson-Dosch 2023): Whiteface is in the model, but the files are 3.9–8.7 GB and the server doesn't allow partial downloads. Get them with a one-off job if we decide we need them.
- **Satellite imagery files**: catalog searches work (2025 May–Oct: 24 clear Sentinel-2 days, 16 clear Landsat days). The files are on `sentinel-cogs.s3.us-west-2.amazonaws.com` and `landsateuwest.blob.core.windows.net`, which this session's network doesn't allow. A GitHub Action can fetch them.
- **DNR bathymetry GIS layer**: the MN Geospatial Commons moved to `gis.data.mn.gov` (not allowed yet). The DNR contour map scans above cover the same survey.
