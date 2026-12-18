"""Data quality checks for Albion Online Data Project prices and history.

The data is crowdsourced: players running the data client upload what their
game shows them. That makes it patchy and sometimes wrong in known ways:

- Quotes go stale: an order seen hours ago may be gone. In the game a buy order
  priced at or above the cheapest sell order fills at once, so a "crossed" book
  (best bid >= best ask in one city) means one side is out of date.
- Troll and typo prices: listings like 99,999,995, or a sale of one unit at ten
  times the usual price, which drags a day's average with it.
- Broken records: zero or negative prices and counts, timestamps in the future,
  the same timestamp twice.

clean_quotes() and clean_history() fix or drop those, and return counts of
what they did, so every run can report what it threw away.
"""
from __future__ import annotations

import math
from collections import Counter
from datetime import datetime, timedelta

EMPTY = "0001-01-01T00:00:00"


def _date(s: str | None) -> datetime | None:
    if not s or s.startswith("0001"):
        return None
    try:
        return datetime.fromisoformat(s.replace("Z", ""))
    except ValueError:
        return None


# ------------------------------------------------------------------ quotes --
def clean_quotes(rows: list[dict], now: datetime, stats: Counter | None = None) -> list[dict]:
    """Fix price rows from /stats/prices in place and return them.

    - drops a side whose date is in the future or whose price is not positive
    - un-crosses a book: when the best bid >= the best ask in the same city and
      quality, the older of the two is stale and is dropped
    """
    stats = stats if stats is not None else Counter()
    soon = now + timedelta(hours=1)
    for r in rows:
        for side, date_key in (("sell_price_min", "sell_price_min_date"),
                               ("buy_price_max", "buy_price_max_date")):
            price, d = r.get(side) or 0, _date(r.get(date_key))
            if price and (price < 0 or d is None or d > soon):
                stats["quote_bad_date_or_price"] += 1
                r[side], r[date_key] = 0, EMPTY
        ask, bid = r.get("sell_price_min") or 0, r.get("buy_price_max") or 0
        if r.get("city") == "Black Market":
            continue  # its sell side is not a market players buy from
        if ask > 0 and bid > 0 and bid >= ask:
            da, db = _date(r.get("sell_price_min_date")), _date(r.get("buy_price_max_date"))
            stats["quote_crossed"] += 1
            if db is None or (da is not None and da >= db):
                r["buy_price_max"], r["buy_price_max_date"] = 0, EMPTY
            else:
                r["sell_price_min"], r["sell_price_min_date"] = 0, EMPTY
    return rows


def freshness(rows: list[dict], now: datetime) -> dict[str, dict]:
    """Per city: how many quotes there are and how recently they were seen."""
    ages: dict[str, list[float]] = {}
    for r in rows:
        for key in ("sell_price_min_date", "buy_price_max_date"):
            d = _date(r.get(key))
            if d is not None:
                ages.setdefault(r["city"], []).append((now - d).total_seconds() / 3600)
    out = {}
    for city, a in sorted(ages.items()):
        a.sort()
        n = len(a)
        out[city] = {"quotes": n,
                     "within_1h": round(sum(x <= 1 for x in a) / n, 3),
                     "within_6h": round(sum(x <= 6 for x in a) / n, 3),
                     "within_24h": round(sum(x <= 24 for x in a) / n, 3),
                     "median_age_h": round(a[n // 2], 1),
                     "newest_age_h": round(a[0], 2)}
    return out


def drop_superseded(levels: list[dict], better, stats: Counter, window_min: float = 10.0) -> list[dict]:
    """Drop levels a newer look at the market shows are gone.

    The order book keeps every level any player has seen until someone sees it
    again. The game lists the best prices first, so when the newest snapshot
    (levels seen within `window_min` of the latest update) starts at price P,
    any older level better than P was not there any more.
    """
    dated = [(l, _date(l.get("updated_at"))) for l in levels]
    times = [d for _, d in dated if d is not None]
    if not times:
        return levels
    newest = max(times)
    cut = newest - timedelta(minutes=window_min)
    snap = [l["price"] for l, d in dated if d is not None and d >= cut]
    edge = min(snap) if better(1, 2) else max(snap)
    out = []
    for l, d in dated:
        if (d is None or d < cut) and better(l["price"], edge):
            stats["book_superseded_level"] += 1
            continue
        out.append(l)
    return out


def apply_quote(levels: list[dict], price: float | None, seen: str | None, better, stats: Counter) -> list[dict]:
    """Bring one side of a book up to date with the price feed's best quote.

    The order-book feed often misses the newest look at a market that the price
    feed (/prices: sell_price_min, buy_price_max and when they were seen) has.
    At that look the best price was `price`, so any level seen before it and
    better than it was gone. If the book lacks the quote itself, it is added with
    an unknown amount (counted as 1 unit, flagged amount_known=False).
    """
    d = _date(seen)
    if not price or price <= 0 or d is None:
        return levels
    out = []
    for l in levels:
        ld = _date(l.get("updated_at"))
        if (ld is None or ld < d) and better(l["price"], price):
            stats["book_superseded_by_quote"] += 1
            continue
        out.append(l)
    if not any(l["price"] == price and (_date(l.get("updated_at")) or d) >= d - timedelta(minutes=10) for l in out):
        stats["book_quote_added"] += 1
        out.append({"price": price, "amount": 1, "updated_at": seen, "amount_known": False})
    return out


def clean_book(book: dict, now: datetime, stats: Counter | None = None, city: str | None = None,
               quote: dict | None = None) -> dict:
    """Clean one city's order book ({"sell": [...], "buy": [...]}); returns a new dict.

    - Black Market: only its buy orders are real trades for players, so the
      sell side is dropped.
    - Levels superseded by a newer snapshot are dropped (drop_superseded), and so
      are levels the price feed's newer best quote shows are gone (apply_quote;
      `quote` is that market's /prices row).
    - While the best buy level is at or above the best sell level, one of them
      is stale: drop whichever was seen longer ago.
    """
    stats = stats if stats is not None else Counter()
    sell = [] if city == "Black Market" else book.get("sell", [])
    sell = sorted(drop_superseded(sell, lambda a, b: a < b, stats), key=lambda l: l["price"])
    buy = drop_superseded(book.get("buy", []), lambda a, b: a > b, stats)
    if quote:
        if city != "Black Market":
            sell = apply_quote(sell, quote.get("sell_price_min"), quote.get("sell_price_min_date"), lambda a, b: a < b, stats)
        buy = apply_quote(buy, quote.get("buy_price_max"), quote.get("buy_price_max_date"), lambda a, b: a > b, stats)
    sell = sorted(sell, key=lambda l: l["price"])
    buy = sorted(buy, key=lambda l: -l["price"])
    while sell and buy and buy[0]["price"] >= sell[0]["price"]:
        stats["book_crossed_level"] += 1
        ds, db = _date(sell[0].get("updated_at")), _date(buy[0].get("updated_at"))
        if db is None or (ds is not None and ds >= db):
            buy.pop(0)
        else:
            sell.pop(0)
    return {**book, "sell": sell, "buy": buy}


# ----------------------------------------------------------------- history --
def clean_history(points: list[dict], now: datetime, stats: Counter | None = None, *,
                  k_mad: float = 5.0, min_ratio: float = 2.0) -> list[dict]:
    """Return a cleaned, time-sorted copy of one series' history points.

    Drops broken points (non-positive price or count, unparseable or future
    timestamps), keeps the last of duplicate timestamps, and drops price
    outliers: points whose log price is more than `k_mad` robust standard
    deviations (MAD x 1.4826) from the series median *and* more than
    `min_ratio` times away from it. The second test stops a quiet, stable
    series from losing ordinary days.
    """
    stats = stats if stats is not None else Counter()
    soon = now + timedelta(hours=1)
    by_time: dict[datetime, dict] = {}
    for p in points:
        d = _date(p.get("timestamp"))
        if d is None or d > soon or (p.get("avg_price") or 0) <= 0 or (p.get("item_count") or 0) <= 0:
            stats["history_broken"] += 1
            continue
        if d in by_time:
            stats["history_duplicate"] += 1
        by_time[d] = p
    pts = [by_time[d] for d in sorted(by_time)]
    if len(pts) < 5:
        return pts
    logs = [math.log(p["avg_price"]) for p in pts]
    med = sorted(logs)[len(logs) // 2]
    mad = sorted(abs(x - med) for x in logs)[len(logs) // 2] * 1.4826
    limit = max(k_mad * mad, math.log(min_ratio))
    out = []
    for p, x in zip(pts, logs):
        if abs(x - med) > limit:
            stats["history_outlier"] += 1
            continue
        out.append(p)
    return out
