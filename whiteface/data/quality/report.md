# Data quality report

Run 2026-12-15 11:28: 0 errors, 0 warnings, 43 passed.

| | Dataset | Check | Detail |
|---|---|---|---|
| ✅ | `app/conditions.json` | at least 7 days of recommendations | 15 |
| ✅ | `app/conditions.json` | every recommendation has rating 0-5 and summary |  |
| ✅ | `app/conditions.json` | no recommended depth deeper than the lake |  |
| ✅ | `app/conditions.json` | NWS alerts checked this run | 0 active |
| ✅ | `app/conditions.json` | generated within 30 h | 2026-12-15T11:28 |
| ✅ | `app/conditions.json` | depth adjustment for water level within -6..+2 ft | -0.49 ft vs map pool 1452.9 |
| ✅ | `app/lake.json` | displayed lake/fish stats match raw sources | 4 facts, 58 survey values, creel rates |
| ✅ | `derived/daily_conditions.csv` | no duplicate date |  |
| ✅ | `derived/daily_conditions.csv` | water_temp_f in [32, 90] |  |
| ✅ | `derived/daily_conditions.csv` | freeze-up date within 7 days (MAE) | 5.0 days over 35 years |
| ✅ | `gis/depth_grid.npz` | area-by-depth within 5 points of USGS | max diff 1.8 points |
| ✅ | `gis/whiteface_outline.geojson` | depth map position vs Sentinel-2 within 20 m | best-fit shift 10 m over 8 scenes |
| ✅ | `log/reservoir_level.csv` | no duplicate retrieved_local |  |
| ✅ | `log/reservoir_level.csv` | head_elev_ft in [1440, 1460] |  |
| ✅ | `log/reservoir_level.csv` | outflow_cfs in [0, 5000] |  |
| ✅ | `log/reservoir_level.csv` | fresh (latest within 1 day, 6:00:00) | latest 2026-12-15 05:15 |
| ✅ | `log/reservoir_level.csv` | no level jump > 0.3 ft within 2 h |  |
| ✅ | `log/reservoir_level.csv` | no gap > 8 h between readings |  |
| ✅ | `log/weather_daily.csv` | no duplicate date |  |
| ✅ | `log/weather_daily.csv` | continuous daily record | 1980-01-01 .. 2026-12-14 |
| ✅ | `log/weather_daily.csv` | fresh (latest within 6 days, 0:00:00) | latest 2026-12-14 00:00 |
| ✅ | `log/weather_daily.csv` | temperature_2m_mean in [-50, 95] |  |
| ✅ | `log/weather_daily.csv` | temperature_2m_max in [-45, 110] |  |
| ✅ | `log/weather_daily.csv` | temperature_2m_min in [-60, 90] |  |
| ✅ | `log/weather_daily.csv` | precipitation_sum in [0, 10] |  |
| ✅ | `log/weather_daily.csv` | wind_speed_10m_max in [0, 80] |  |
| ✅ | `log/weather_daily.csv` | pressure_msl_mean in [960, 1060] |  |
| ✅ | `log/weather_daily.csv` | min temp <= max temp |  |
| ✅ | `models/ice_params.json` | ice-out holdout error <= 5 days | 2.9 days |
| ✅ | `models/water_temp_params.json` | water temp vs Landsat RMSE <= 3 C | 1.82 C over 175 scenes (2013-2026) |
| ✅ | `models/water_temp_params.json` | out-of-sample RMSE <= 3.0 C | 2.98 C |
| ✅ | `processed/dnr_catch_by_survey.csv` | cpue in [0, 500] |  |
| ✅ | `processed/dnr_catch_by_survey.csv` | catch in [0, 100000] |  |
| ✅ | `processed/dnr_catch_by_survey.csv` | no duplicate ['date', 'species', 'gear'] |  |
| ✅ | `processed/ice_out_satellite.csv` | satellite ice-out window contains the DNR date (±2 d) | 4 of 4 years |
| ✅ | `processed/temp_oxygen_profiles.csv` | temp_c in [0, 35] |  |
| ✅ | `processed/temp_oxygen_profiles.csv` | do_mg_l in [0, 20] |  |
| ✅ | `processed/temp_oxygen_profiles.csv` | depth_ft in [0, 40] |  |
| ✅ | `processed/water_quality.csv` | value in [0.3, 20] |  |
| ✅ | `processed/water_quality.csv` | value in [32, 90] |  |
| ✅ | `quality/source_refresh.json` | monthly DNR / water-quality refresh ran | 11 days ago |
| ✅ | `regulations.json` | regulations cover today | valid through 2027-02-28 |
| ✅ | `regulations.json` | opener known for 2027 | 2027-05-15 |
