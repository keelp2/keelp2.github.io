#!/usr/bin/env python3
"""Log Whiteface Reservoir conditions (run on a schedule by GitHub Actions).

1. Reservoir level + outflow from the NWS Duluth RR1 product (Minnesota Power
   data, station MRKM5). Nobody archives this, so history we don't record is lost.
2. Daily weather at the reservoir from Open-Meteo (CC BY 4.0), filled in up to
   yesterday.

Standard library only. Safe to re-run: rows are de-duplicated.
"""
import csv
import datetime as dt
import html
import json
import os
import re
import sys
import time
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
LOG_DIR = os.path.join(HERE, "..", "data", "log")
LAT, LON = 47.325, -92.146
UA = "whiteface-fishing-logger (github.com/keelp2/keelp2.github.io)"

RR1_URL = "https://forecast.weather.gov/product.php?site=NWS&product=RR1&issuedby=DLH"
DAILY_VARS = [
    "temperature_2m_max", "temperature_2m_min", "temperature_2m_mean",
    "precipitation_sum", "wind_speed_10m_max", "wind_gusts_10m_max",
    "wind_direction_10m_dominant", "shortwave_radiation_sum",
    "cloud_cover_mean", "pressure_msl_mean", "sunshine_duration",
]


def fetch(url, tries=4):
    for attempt in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=90) as r:
                return r.read().decode("utf-8", "replace")
        except Exception as e:
            if attempt == tries - 1:
                raise
            wait = 65 if "429" in str(e) else 10 * (attempt + 1)
            print(f"  retry in {wait}s ({e})")
            time.sleep(wait)


def read_csv(path):
    if not os.path.exists(path):
        return []
    with open(path, newline="") as f:
        return list(csv.DictReader(f))


def write_csv(path, rows, fields):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fields)
        w.writeheader()
        w.writerows(rows)


def parse_rr1(text):
    """Return (retrieved_at ISO local, head_ft, tail_ft, outflow_cfs) for Whiteface."""
    m = re.search(r"<pre[^>]*>(.*?)</pre>", text, re.S)
    body = html.unescape(m.group(1)) if m else text
    when = re.search(r"RETRIEVED AT\s+(.+?)\s*$", body, re.M)
    retrieved = None
    if when:
        try:
            retrieved = dt.datetime.strptime(when.group(1).strip(), "%B %d %Y %I:%M %p").isoformat()
        except ValueError:
            retrieved = when.group(1).strip()
    line = next((l for l in body.splitlines() if l.startswith("MRKM5")), None)
    if not line:
        raise RuntimeError("MRKM5 (Whiteface) line not found in RR1")
    parts = [p.strip() for p in line.split(":")[0].split("/")]
    num = lambda s: float(s) if s else None
    head, tail = num(parts[1]), num(parts[2])
    flow = num(parts[3])
    return retrieved, head, tail, (round(flow * 1000) if flow is not None else None)


NWS_API = "https://api.weather.gov/products/types/RR1/locations/DLH"


def rr1_texts():
    """Yield (issued_utc, text) for every RR1 bulletin the NWS API still holds (~7 days).
    Falls back to the single latest bulletin on the forecast.weather.gov page."""
    try:
        graph = json.loads(fetch(NWS_API))["@graph"]
        for item in graph:
            yield item["issuanceTime"], item["@id"]
    except Exception as e:
        print(f"  NWS API unavailable ({e}); using latest bulletin page")
        yield None, RR1_URL


def log_level():
    path = os.path.join(LOG_DIR, "reservoir_level.csv")
    fields = ["retrieved_local", "logged_utc", "head_elev_ft", "tail_elev_ft", "outflow_cfs"]
    rows = read_csv(path)
    have = {r["retrieved_local"] for r in rows}
    seen_issued = set()
    added = repeats = 0
    for issued, url in rr1_texts():
        if issued and issued in seen_issued:
            continue
        seen_issued.add(issued)
        try:
            raw = fetch(url)
            text = json.loads(raw)["productText"] if url.startswith("https://api.") else raw
            retrieved, head, tail, flow = parse_rr1(text)
        except Exception as e:
            print(f"  skip {issued}: {e}")
            continue
        if retrieved in have:
            repeats += 1
            if repeats >= 3:  # bulletins come newest first; the rest are already logged
                break
            continue
        repeats = 0
        have.add(retrieved)
        rows.append({
            "retrieved_local": retrieved,
            "logged_utc": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%MZ"),
            "head_elev_ft": head, "tail_elev_ft": tail, "outflow_cfs": flow,
        })
        added += 1
    if not added and not rows:
        raise RuntimeError("no RR1 bulletin could be parsed")
    rows.sort(key=lambda r: r["retrieved_local"])
    write_csv(path, rows, fields)
    print(f"level: +{added} readings, {len(rows)} total; latest {rows[-1]['retrieved_local']} "
          f"{rows[-1]['head_elev_ft']} ft {rows[-1]['outflow_cfs']} cfs")


def log_weather(start=None):
    path = os.path.join(LOG_DIR, "weather_daily.csv")
    rows = read_csv(path)
    have = {r["date"] for r in rows}
    end = dt.date.today() - dt.timedelta(days=1)
    if start is None:
        start = (max(dt.date.fromisoformat(d) for d in have) + dt.timedelta(days=1)) if have else end - dt.timedelta(days=30)
    if start > end:
        print("weather: up to date")
        return
    added = 0
    chunk_start = start
    while chunk_start <= end:  # ~3-year chunks keep each request small
        chunk_end = min(end, chunk_start + dt.timedelta(days=3 * 365))
        url = ("https://archive-api.open-meteo.com/v1/archive"
               f"?latitude={LAT}&longitude={LON}&start_date={chunk_start}&end_date={chunk_end}"
               f"&daily={','.join(DAILY_VARS)}&timezone=America%2FChicago"
               "&temperature_unit=fahrenheit&wind_speed_unit=mph&precipitation_unit=inch")
        d = json.loads(fetch(url))["daily"]
        for i, day in enumerate(d["time"]):
            if day in have:
                continue
            row = {"date": day, **{v: d[v][i] for v in DAILY_VARS}}
            if row["temperature_2m_mean"] is None:
                continue  # archive lags a few days; pick it up next run
            rows.append(row)
            have.add(day)
            added += 1
        rows.sort(key=lambda r: r["date"])
        write_csv(path, rows, ["date"] + DAILY_VARS)  # save progress per chunk
        chunk_start = chunk_end + dt.timedelta(days=1)
        if chunk_start <= end:
            time.sleep(int(os.environ.get("CHUNK_PAUSE", "15")))
    print(f"weather: +{added} days ({start}..{end})")


if __name__ == "__main__":
    ok = True
    for job in (log_level, log_weather):
        try:
            if job is log_weather and len(sys.argv) > 1:
                job(dt.date.fromisoformat(sys.argv[1]))
            else:
                job()
        except Exception as e:  # keep the other job running
            ok = False
            print(f"{job.__name__} failed: {e}", file=sys.stderr)
    sys.exit(0 if ok else 1)
