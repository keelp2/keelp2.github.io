#!/usr/bin/env python3
"""Keep our own copy of Albion market history.

The Albion Online Data Project keeps about six months of history. This saves
every tiered item's daily history, in every market and quality, so it lasts as
long as we keep it. Files are monthly gzip CSVs, history-YYYY-MM.csv.gz, in
`--store` (the GitHub workflow keeps them as assets of the "albion-history"
release, so the repo itself stays small), plus a small summary, archive.json.

    python3 archive.py                 # refresh the last few days (run daily)
    python3 archive.py --days 185      # backfill everything the API still has

History is uploaded by players and can arrive a day or more late, so each run
re-fetches the last `--days` days and replaces those days in the month files.
The API answers at most 30 days per request, so longer spans go in 30-day
windows. Broken points (non-positive price or count, future dates) are
dropped; price outliers are kept as recorded and filtered when the data is
used (qc.clean_history).

Requests go through the same rate limiter as arb.py (80/min, 250/5 min); each
30-day window over every item is about 100 requests.
"""
from __future__ import annotations

import argparse
import csv
import gzip
import io
import json
import os
import sys
import time
import urllib.parse
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone

import arb
import qc

HERE = os.path.dirname(os.path.abspath(__file__))
FIELDS = ["item_id", "city", "quality", "item_count", "avg_price"]  # after a leading date column


def fetch_window(host: str, ids: list[str], start: datetime, end: datetime, pause: float,
                 stats: Counter, by_day: dict[str, list]) -> None:
    """Add every point from `start` to `end` (at most 30 days) to by_day."""
    locs = urllib.parse.quote(",".join(arb.CITIES + [arb.BLACK_MARKET]))
    fmt = lambda d: f"{d.month}-{d.day}-{d.year}"
    soon = datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(hours=1)
    chunks = list(arb.batches(sorted(ids), max_chars=2500))
    for n, chunk in enumerate(chunks, 1):
        q_ids = urllib.parse.quote(",".join(chunk), safe=",@")
        url = (f"{host}/api/v2/stats/history/{q_ids}.json?locations={locs}&time-scale=24"
               f"&date={fmt(start)}&end_date={fmt(end)}")
        print(f"  {start:%Y-%m-%d}..{end:%Y-%m-%d} batch {n}/{len(chunks)}", file=sys.stderr)
        for s in json.loads(arb.http_get(url)):
            for p in s.get("data", []):
                d = qc._date(p.get("timestamp"))
                if d is None or d > soon or (p.get("avg_price") or 0) <= 0 or (p.get("item_count") or 0) <= 0:
                    stats["broken"] += 1
                    continue
                by_day[d.strftime("%Y-%m-%d")].append(
                    [s["item_id"], s["location"], s["quality"], p["item_count"], p["avg_price"]])
                stats["points"] += 1
        time.sleep(pause)


def fetch_all(host: str, ids: list[str], days: int, pause: float, stats: Counter) -> dict[str, list]:
    """{"YYYY-MM-DD": [row, ...]} for the last `days` days, in 30-day windows."""
    today = datetime.now(timezone.utc).replace(tzinfo=None, hour=0, minute=0, second=0, microsecond=0)
    by_day: dict[str, list] = defaultdict(list)
    start = today - timedelta(days=days - 1)
    while start <= today:
        end = min(start + timedelta(days=29), today + timedelta(days=1))
        fetch_window(host, ids, start, end, pause, stats, by_day)
        start = end + timedelta(days=1)
    return by_day


def month_path(store: str, month: str) -> str:
    return os.path.join(store, f"history-{month}.csv.gz")


def read_month(path: str) -> dict[str, list]:
    by_day: dict[str, list] = defaultdict(list)
    if os.path.exists(path):
        with gzip.open(path, "rt", newline="", encoding="utf-8") as f:
            r = csv.reader(f)
            next(r, None)
            for row in r:
                by_day[row[0]].append(row[1:])
    return by_day


def merge(store: str, fetched: dict[str, list], first_day: str) -> list[str]:
    """Replace the fetched days (from `first_day` on) in their month files."""
    os.makedirs(store, exist_ok=True)
    months = sorted({d[:7] for d in fetched if d >= first_day})
    written = []
    for month in months:
        path = month_path(store, month)
        days = read_month(path)
        for d, rows in fetched.items():
            if d[:7] == month and d >= first_day:
                days[d] = rows
        buf = io.StringIO()
        w = csv.writer(buf)
        w.writerow(["date"] + FIELDS)
        for d in sorted(days):
            for row in sorted(days[d], key=lambda r: (r[0], r[1], int(r[2]))):
                w.writerow([d] + list(row))
        with gzip.open(path, "wt", encoding="utf-8", newline="") as f:
            f.write(buf.getvalue())
        written.append(path)
    return written


def summarize(store: str, path: str, full: bool = False) -> dict:
    """archive.json: every day held, with rows, units and markets, for the health panel."""
    days = {}
    for name in sorted(os.listdir(store)):
        if name.startswith("history-") and name.endswith(".csv.gz"):
            for d, rows in read_month(os.path.join(store, name)).items():
                days[d] = {"rows": len(rows), "units": sum(int(r[3]) for r in rows),
                           "markets": len({r[1] for r in rows})}
    stamp = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    prev_full = None
    if os.path.exists(path):
        try:
            with open(path, encoding="utf-8") as f:
                prev_full = json.load(f).get("full_updated")
        except (OSError, ValueError):
            pass
    out = {"updated": stamp, "full_updated": stamp if full else prev_full,
           "first": min(days) if days else None, "last": max(days) if days else None,
           "day_count": len(days), "days": days}
    with open(path, "w", encoding="utf-8") as f:
        json.dump(out, f, separators=(",", ":"))
    return out


def _window(store: str, days: int) -> tuple[dict[str, list], list[str]]:
    """The saved days and the latest `days` of them that each hold at least half the
    median day's rows (players upload sales late, so the newest days are thin)."""
    by_day: dict[str, list] = {}
    if not os.path.isdir(store):
        return by_day, []
    for name in sorted(os.listdir(store))[-2:]:          # the last two months cover any 7-day window
        if name.startswith("history-") and name.endswith(".csv.gz"):
            by_day.update(read_month(os.path.join(store, name)))
    sizes = sorted(len(v) for v in by_day.values())
    if not sizes:
        return by_day, []
    floor = sizes[len(sizes) // 2] / 2
    return by_day, sorted(d for d, v in by_day.items() if len(v) >= floor)[-days:]


def volumes(store: str, days: int = 7) -> dict[tuple[str, str, int], tuple[float, float]]:
    """(item, city, quality) -> (units sold a day, average sale price) over the archive's
    latest full `days` days. Empty when there is no archive."""
    by_day, window = _window(store, days)
    acc: dict = defaultdict(lambda: [0, 0.0])
    for d in window:
        for item, city, q, n, price in by_day[d]:
            a = acc[(item, city, int(q))]
            a[0] += int(n)
            a[1] += int(n) * float(price)
    return {k: (n / len(window), v / n if n else 0.0) for k, (n, v) in acc.items()}


def activity(store: str, path: str, days: int = 7, top: int = 400) -> dict:
    """active.json: the most traded items, by silver changing hands per day.

    Players upload sales late, so the newest days are thin. The window is the
    latest `days` days that each hold at least half the median day's rows.
    For every item and quality: units and silver per day in each market, and the
    average sale price, over that window.
    """
    by_day, window = _window(store, days)
    if not window:
        return {}
    acc: dict = defaultdict(lambda: defaultdict(lambda: [0, 0.0]))
    for d in window:
        for item, city, q, n, price in by_day[d]:
            a = acc[(item, int(q))][city]
            a[0] += int(n)
            a[1] += int(n) * float(price)
    rows = []
    for (item, q), cities in acc.items():
        per = {c: [round(n / len(window), 1), round(v / len(window)), round(v / n) if n else None]
               for c, (n, v) in cities.items()}
        silver = sum(v[1] for v in per.values())
        units = sum(v[0] for v in per.values())
        rows.append({"item": item, "q": q, "silver": silver, "units": round(units, 1), "cities": per})
    rows.sort(key=lambda r: -r["silver"])
    city_tot: dict = defaultdict(lambda: [0.0, 0])
    for r in rows:
        for c, (n, v, _) in r["cities"].items():
            city_tot[c][0] += n
            city_tot[c][1] += v
    out = {"updated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
           "from": window[0], "to": window[-1], "days": len(window),
           "cities": {c: {"units": round(n), "silver": v} for c, (n, v) in city_tot.items()},
           "items": rows[:top]}
    with open(path, "w", encoding="utf-8") as f:
        json.dump(out, f, separators=(",", ":"))
    return out


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--days", type=int, default=21, help="days of history to (re)fetch (default 21; 185 = all)")
    p.add_argument("--server", choices=sorted(arb.HOSTS), default="west")
    p.add_argument("--store", default=os.path.join(HERE, "data"), help="folder of monthly files")
    p.add_argument("--summary", default=os.path.join(HERE, "archive.json"))
    p.add_argument("--pause", type=float, default=0.5)
    p.add_argument("--active", default=os.path.join(HERE, "active.json"),
                   help="where to write the most-traded items")
    p.add_argument("--active-only", action="store_true", help="only rebuild active.json from the store")
    p.add_argument("--cache", default=os.path.join(HERE, ".cache"))
    a = p.parse_args(argv)

    if a.active_only:
        activity(a.store, a.active)
        return 0
    names = arb.load_items(a.cache)
    ids = [i for i in names if i.startswith("T") and "_" in i]
    stats: Counter = Counter()
    print(f"Fetching {a.days} days of history for {len(ids)} items ...", file=sys.stderr)
    by_day = fetch_all(arb.HOSTS[a.server], ids, a.days, a.pause, stats)
    if stats["points"] < 1000:
        print(f"Only {stats['points']} points came back; not overwriting the archive.", file=sys.stderr)
        return 2
    first = (datetime.now(timezone.utc) - timedelta(days=a.days - 1)).strftime("%Y-%m-%d")
    written = merge(a.store, by_day, first)
    info = summarize(a.store, a.summary, full=a.days >= 180)
    activity(a.store, a.active)
    print(f"Updated {len(written)} month files ({stats['points']} points, {stats['broken']} broken dropped). "
          f"Archive covers {info['first']} to {info['last']} ({info['day_count']} days).", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
