#!/usr/bin/env python3
"""Albion Online cross-city arbitrage scanner.

Pulls crowdsourced market prices from the Albion Online Data Project
(https://www.albion-online-data.com) and ranks buy-here / sell-there trades
after market fees. Read-only: it never touches the game client.

Standard library only. Run `python3 arb.py --help` for options.
"""
from __future__ import annotations

import argparse
import csv
import gzip
import json
import math
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import zlib
from dataclasses import asdict, dataclass
from datetime import datetime, timedelta, timezone

HOSTS = {
    "west": "https://west.albion-online-data.com",    # Americas
    "europe": "https://europe.albion-online-data.com",
    "east": "https://east.albion-online-data.com",    # Asia
}
ITEMS_URL = "https://raw.githubusercontent.com/ao-data/ao-bin-dumps/master/formatted/items.txt"

ROYAL_CITIES = ["Bridgewatch", "Fort Sterling", "Lymhurst", "Martlock", "Thetford"]
CITIES = ROYAL_CITIES + ["Caerleon", "Brecilien"]
BLACK_MARKET = "Black Market"
# Cities you can only reach through red/black zones or the mists.
RISKY = {"Caerleon", BLACK_MARKET, "Brecilien"}

# Item families that are untradable, cosmetic or otherwise noise.
DEFAULT_EXCLUDE = (
    r"UNIQUE_|QUESTITEM|SKIN|LOOTBAG|RANDOM|PLAYERISLAND|TOKEN|KILL|TREASURE|"
    r"NONTRADABLE|JOURNAL|LABOURER|SKILLBOOK|FURNITUREITEM|TUTORIAL|VANITY"
)
EMPTY_DATE = "0001-01-01T00:00:00"
UA = "albion-arb-scanner/0.1 (personal research tool)"


# ---------------------------------------------------------------- fees ----
@dataclass(frozen=True)
class Fees:
    """Market fees as fractions. Premium halves the sales tax."""
    sales_tax: float
    setup_fee: float = 0.025  # charged when you *place* a buy or sell order

    @classmethod
    def for_account(cls, premium: bool) -> "Fees":
        return cls(sales_tax=0.04 if premium else 0.08)


# ---------------------------------------------------------------- items ---
def parse_items(text: str) -> dict[str, str]:
    """Parse ao-bin-dumps formatted/items.txt into {item_id: name}."""
    items: dict[str, str] = {}
    for line in text.splitlines():
        parts = [p.strip() for p in line.split(":", 2)]
        if len(parts) < 2 or not parts[1]:
            continue
        items[parts[1]] = parts[2] if len(parts) > 2 else ""
    return items


def filter_items(items: dict[str, str], tiers: set[int], include: str | None,
                 exclude: str | None) -> list[str]:
    inc = re.compile(include) if include else None
    exc = re.compile(exclude) if exclude else None
    out = []
    for item_id in items:
        m = re.match(r"T(\d)_", item_id)
        if not m or int(m.group(1)) not in tiers:
            continue
        if exc and exc.search(item_id):
            continue
        if inc and not inc.search(item_id):
            continue
        out.append(item_id)
    return sorted(out)


def load_items(cache_dir: str, refresh: bool = False) -> dict[str, str]:
    path = os.path.join(cache_dir, "items.txt")
    if refresh or not os.path.exists(path):
        os.makedirs(cache_dir, exist_ok=True)
        text = http_get(ITEMS_URL)
        with open(path, "w", encoding="utf-8") as f:
            f.write(text)
    with open(path, encoding="utf-8") as f:
        return parse_items(f.read())


# ------------------------------------------------------------------ http ---
def _decode(body: bytes, encoding: str) -> str:
    encoding = (encoding or "").lower()
    if encoding == "gzip":
        body = gzip.decompress(body)
    elif encoding == "deflate":
        try:
            body = zlib.decompress(body)
        except zlib.error:
            body = zlib.decompress(body, -zlib.MAX_WBITS)
    return body.decode("utf-8")


def _retry_wait(e: urllib.error.HTTPError, fallback: float) -> float:
    """Seconds to wait after a 429, from the API's RateLimit-Reset (epoch seconds)."""
    reset = e.headers.get("RateLimit-Reset")
    if reset:
        try:
            value = float(reset)
            # Epoch timestamp per the docs; tolerate a relative "seconds left" value too.
            wait = value - time.time() if value > 1e9 else value
            return max(wait, 1.0) + 1.0
        except ValueError:
            pass
    return float(e.headers.get("Retry-After") or fallback)


class RateLimiter:
    """Keeps every run of this tool, together, under the API's limits.

    The API allows 100 requests per minute and 300 per 5 minutes per IP, and
    bans clients that keep going after a 429. We stay below both with a margin,
    and remember recent request times in a shared file so that back-to-back or
    parallel runs count against the same budget.
    """

    WINDOWS = ((60.0, 80), (300.0, 250))  # (seconds, max requests), ~20% under the limits

    def __init__(self, state_path: str):
        self.path = state_path

    def _load(self, f) -> list[float]:
        f.seek(0)
        try:
            return [float(t) for t in json.loads(f.read() or "[]")]
        except ValueError:
            return []

    def acquire(self) -> None:
        import fcntl
        os.makedirs(os.path.dirname(self.path), exist_ok=True)
        with open(self.path, "a+", encoding="utf-8") as f:
            fcntl.flock(f, fcntl.LOCK_EX)
            while True:
                now = time.time()
                stamps = [t for t in self._load(f) if now - t < 300]
                wait = 0.0
                for span, limit in self.WINDOWS:
                    inside = sorted(t for t in stamps if now - t < span)
                    if len(inside) >= limit:
                        wait = max(wait, inside[len(inside) - limit] + span - now + 0.5)
                if wait <= 0:
                    stamps.append(now)
                    f.seek(0)
                    f.truncate()
                    f.write(json.dumps(stamps))
                    f.flush()
                    return
                print(f"  rate limit: pausing {wait:.0f}s", file=sys.stderr)
                time.sleep(wait)

    def honor_headers(self, headers) -> None:
        """If the server says we're nearly out, wait for its reset."""
        remaining, reset = headers.get("RateLimit-Remaining"), headers.get("RateLimit-Reset")
        try:
            if remaining is not None and int(remaining) <= 2 and reset:
                value = float(reset)
                wait = value - time.time() if value > 1e9 else value
                if wait > 0:
                    print(f"  server budget low, pausing {wait:.0f}s", file=sys.stderr)
                    time.sleep(wait + 1)
        except ValueError:
            pass


LIMITER = RateLimiter(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".cache", "ratelimit.json"))


def http_get(url: str, retries: int = 4) -> str:
    # The Albion Data API throttles clients that do not accept compression
    # to 1 request per 5 minutes, so always ask for gzip.
    delay = 5.0
    limited = "albion-online-data.com" in url
    for attempt in range(retries + 1):
        req = urllib.request.Request(url, headers={"User-Agent": UA,
                                                   "Accept-Encoding": "gzip, deflate"})
        if limited:
            LIMITER.acquire()
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                body = _decode(r.read(), r.headers.get("Content-Encoding", ""))
                if limited:
                    LIMITER.honor_headers(r.headers)
                return body
        except urllib.error.HTTPError as e:
            if e.code == 429 and limited:
                # Never retry early after a 429: repeat offenders get a 5-minute ban.
                wait = _retry_wait(e, 60.0)
                print(f"  HTTP 429, waiting {wait:.0f}s for the server's reset", file=sys.stderr)
                time.sleep(wait)
                if attempt < retries:
                    continue
                raise
            if e.code in (429, 500, 502, 503, 504) and attempt < retries:
                wait = _retry_wait(e, delay) if e.code == 429 else delay
                print(f"  HTTP {e.code}, waiting {wait:.0f}s", file=sys.stderr)
                time.sleep(wait)
                delay *= 2
                continue
            raise
        except urllib.error.URLError:
            if attempt < retries:
                time.sleep(delay)
                delay *= 2
                continue
            raise
    raise RuntimeError("unreachable")


def batches(item_ids: list[str], max_chars: int = 3000):
    """Split item IDs so each request URL stays well under server limits."""
    batch: list[str] = []
    size = 0
    for item_id in item_ids:
        if batch and size + len(item_id) + 1 > max_chars:
            yield batch
            batch, size = [], 0
        batch.append(item_id)
        size += len(item_id) + 1
    if batch:
        yield batch


def fetch_prices(host: str, item_ids: list[str], locations: list[str],
                 pause: float) -> list[dict]:
    rows: list[dict] = []
    loc = urllib.parse.quote(",".join(locations))
    chunks = list(batches(item_ids))
    for i, chunk in enumerate(chunks, 1):
        ids = urllib.parse.quote(",".join(chunk), safe=",@")
        url = f"{host}/api/v2/stats/prices/{ids}.json?locations={loc}"
        print(f"  prices batch {i}/{len(chunks)} ({len(chunk)} items)", file=sys.stderr)
        rows.extend(json.loads(http_get(url)))
        if i < len(chunks):
            time.sleep(pause)
    return rows


def history_since(days: int, now: datetime | None = None) -> str:
    """The API's `date` parameter (M-D-YYYY) for `days` ago. Without it the API
    returns about 30 days; with it, up to the ~6 months it keeps."""
    d = (now or datetime.now(timezone.utc)) - timedelta(days=days)
    return f"{d.month}-{d.day}-{d.year}"


def fetch_history(host: str, pairs: list[tuple[str, str, int]], pause: float,
                  days: int | None = None, scale: int = 24) -> dict:
    """History for each (item, city, quality): {key: [points]}, `scale` hours per point.

    One request covers a batch of items in all the cities involved. `days`
    asks for that much history (the API keeps about 180 days).
    """
    items = sorted({i for i, _c, _q in pairs})
    cities = sorted({c for _i, c, _q in pairs})
    out: dict[tuple[str, str, int], list[dict]] = {}
    for chunk in batches(items, max_chars=2500):
        q_ids = urllib.parse.quote(",".join(chunk), safe=",@")
        url = (f"{host}/api/v2/stats/history/{q_ids}.json"
               f"?locations={urllib.parse.quote(','.join(cities))}&time-scale={scale}"
               # A `date` alone returns only the 30 days after it, so always give the end too.
               + (f"&date={history_since(days)}&end_date={history_since(-1)}" if days else ""))
        print(f"  history ({len(chunk)} items, {len(cities)} cities)", file=sys.stderr)
        for series in json.loads(http_get(url)):
            out[(series["item_id"], series["location"], series["quality"])] = series.get("data", [])
        time.sleep(pause)
    return out


def complete_days(points: list[dict], now: datetime) -> list[dict]:
    """Drop today's point (UTC): the day isn't over, so its sales count is partial."""
    today = now.replace(hour=0, minute=0, second=0, microsecond=0)
    return [p for p in points if parse_date(p["timestamp"]) < today]


def history_anchor(points: list[dict], now: datetime) -> datetime:
    """End of the latest reported day, or `now` if that is later than now."""
    if not points:
        return now
    return min(now, max(parse_date(p["timestamp"]) for p in points) + timedelta(days=1))


def day_index(end: datetime, timestamp: str) -> int:
    """Days back from `end` (the end of the latest reported day, history_anchor):
    the latest day is 0."""
    return math.ceil((end - parse_date(timestamp)).total_seconds() / 86400) - 1


def summarize_history(points: list[dict], now: datetime, days: int = 7) -> tuple[float, float | None]:
    """(average units sold per day over the last `days` days, median daily average price).

    History reaches the data site only when a player opens the item's history
    graph in game (which also fills in the days before), so the latest days are
    often missing rather than zero. The window therefore ends at the latest
    day we have (history_anchor), not at `now`.
    """
    points = complete_days(points, now)
    now = history_anchor(points, now)
    recent = [p for p in points if 0 <= day_index(now, p["timestamp"]) < days]
    volume = sum(p["item_count"] for p in recent) / days
    prices = sorted(p["avg_price"] for p in points if p.get("avg_price"))
    usual = prices[len(prices) // 2] if prices else None
    return volume, usual


def market_depth(points: list[dict], now: datetime, days: int = 28) -> dict:
    """How steadily a market trades: over the last `days` reported days, the share of
    days with any sales, and the median units and silver a day (days with no sales
    count as zero). The window ends at the latest reported day (history_anchor),
    because history reaches the data site days late.
    """
    points = complete_days(points, now)
    end = history_anchor(points, now)
    units, silver = [0.0] * days, [0.0] * days
    for p in points:
        k = day_index(end, p["timestamp"])
        if 0 <= k < days and p.get("item_count"):
            units[k] += p["item_count"]
            silver[k] += p["item_count"] * (p.get("avg_price") or 0)
    med = lambda xs: sorted(xs)[len(xs) // 2]
    return {"days": round(sum(1 for u in units if u > 0) / days, 2),
            "units": med(units), "silver": round(med(silver)),
            "to": (end - timedelta(days=1)).strftime("%Y-%m-%d") if points else None,
            "age_d": round((now - end).total_seconds() / 86400, 1) if points else None}


# A market is deep when it traded on at least DEEP_DAYS of the last 4 weeks and a
# typical (median) day moved at least DEEP_UNITS units and DEEP_SILVER silver, and
# its sales history reaches within DEEP_FRESH_D days of now (else we can't tell).
DEEP_DAYS, DEEP_UNITS, DEEP_SILVER, DEEP_FRESH_D = 0.8, 10, 250_000, 4.0


def is_deep(d: dict | None) -> bool:
    return (bool(d) and d["days"] >= DEEP_DAYS and d["units"] >= DEEP_UNITS and d["silver"] >= DEEP_SILVER
            and d.get("age_d") is not None and d["age_d"] <= DEEP_FRESH_D)


def typical_volume(points: list[dict], now: datetime, days: int = 28, week: int = 7) -> float:
    """Units a day you can count on: the lower of the last week's average and the
    last `days` days' average with spikes capped at 3x a usual trading day's units
    (no-sale days count as zero). One dump day can't make a thin market look busy.
    Both windows end at the latest reported day (history_anchor)."""
    points = complete_days(points, now)
    if not points:
        return 0.0
    end = history_anchor(points, now)
    daily = [0.0] * days
    for p in points:
        k = day_index(end, p["timestamp"])
        if 0 <= k < days and p.get("item_count"):
            daily[k] += p["item_count"]
    traded = sorted(u for u in daily if u > 0)
    if not traded:
        return 0.0
    cap = 3 * traded[len(traded) // 2]
    robust = sum(min(u, cap) for u in daily) / days
    return min(sum(daily[:week]) / week, robust)


DEFAULT_VOLATILITY = 0.10


def price_volatility(points: list[dict], now: datetime, days: int = 30) -> float:
    """Standard deviation of day-to-day log changes in the average price.

    Albion's daily averages are noisy and thin, so the result is clamped to
    2%..30%, with DEFAULT_VOLATILITY when there are fewer than four days.
    """
    daily = sorted((parse_date(p["timestamp"]), p["avg_price"]) for p in points
                   if p.get("avg_price") and (now - parse_date(p["timestamp"])).days < days)
    rets = [math.log(b / a) for (_, a), (_, b) in zip(daily, daily[1:]) if a > 0 and b > 0]
    if len(rets) < 3:
        return DEFAULT_VOLATILITY
    mean = sum(rets) / len(rets)
    sd = math.sqrt(sum((r - mean) ** 2 for r in rets) / (len(rets) - 1))
    return min(max(sd, 0.02), 0.30)


def recent_price(points: list[dict], now: datetime, days: int = 8) -> float | None:
    """Volume-weighted average sale price over the last `days` days."""
    pts = [p for p in points if p.get("avg_price") and p.get("item_count")
           and (now - parse_date(p["timestamp"])).days < days]
    n = sum(p["item_count"] for p in pts)
    return sum(p["avg_price"] * p["item_count"] for p in pts) / n if n else None


def listing_start(ask: float, recent: float | None, volatility: float | None) -> float:
    """Where a listing realistically sells: the current cheapest sell order,
    but no more than a typical day's swing above what the item actually sold
    for this week. Listings far above recent sales sit unsold."""
    if not recent:
        return ask
    return min(ask, recent * (1 + (volatility or DEFAULT_VOLATILITY)))


def price_trend(points: list[dict], now: datetime, days: int = 8) -> float | None:
    """Average daily price change over the last week: a least-squares fit of
    log price on day, weighting each day by the square root of units sold.
    Clamped to +-5% a day; None with fewer than three days."""
    pts = [(parse_date(p["timestamp"]), p["avg_price"], p.get("item_count") or 1) for p in points
           if p.get("avg_price") and (now - parse_date(p["timestamp"])).days < days]
    if len(pts) < 3:
        return None
    sw = sx = sy = sxx = sxy = 0.0
    for t, price, n in pts:
        w, x, y = math.sqrt(n), (t - now).total_seconds() / 86400, math.log(price)
        sw += w; sx += w * x; sy += w * y; sxx += w * x * x; sxy += w * x * y
    d = sw * sxx - sx * sx
    if not d:
        return None
    return min(max(math.exp((sw * sxy - sx * sy) / d) - 1, -0.05), 0.05)


def listing_ladder(price: float, daily_volume: float | None, volatility: float, *,
                   impact: float = 1.0, horizon_days: float = 2.0, steps: int = 12,
                   trend: float | None = None, fill_share: float = 0.25) -> list[dict]:
    """Price levels for listing more and more units, by the square-root impact law.

    Selling q units into a market that trades V a day moves the price you can get
    for the last unit down by about impact * volatility * sqrt(q / V). The ladder
    stops at what you can expect to sell in `horizon_days` (your `fill_share` of
    the market's daily volume V); with no volume known you get
    one unit at the list price. With a `trend` (daily price change), each chunk
    also drifts by the trend over the days it takes to sell at `fill_share` of
    the daily volume.
    """
    v = daily_volume or 0.0
    total = int(fill_share * v * horizon_days)
    if total <= 1:
        return [{"price": price, "amount": 1}]
    chunk = max(1, -(-total // steps))
    levels, done = [], 0
    while done < total:
        n = min(chunk, total - done)
        mid = done + n / 2
        level = price * (1 - impact * volatility * math.sqrt(mid / v))
        if trend:
            level *= (1 + trend) ** (mid / (fill_share * v))
        if level <= 0:
            break
        levels.append({"price": round(level), "amount": n})
        done += n
    return levels


def fetch_daily_volume(host: str, pairs: list[tuple[str, str, int]], days: int,
                       pause: float) -> dict[tuple[str, str, int], float]:
    """Average items traded per day over the last `days` days, per (item, city, quality)."""
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    hist = fetch_history(host, pairs, pause)
    return {k: summarize_history(v, now, days)[0] for k, v in hist.items()}


# --------------------------------------------------------------- analysis --
def parse_date(s: str) -> datetime:
    return datetime.fromisoformat(s.replace("Z", ""))


def age_hours(s: str, now: datetime) -> float | None:
    if not s or s.startswith("0001"):
        return None
    return (now - parse_date(s)).total_seconds() / 3600


@dataclass
class Opportunity:
    kind: str          # how you get in and out:
                       #   "instant" = buy sell orders, sell into buy orders
                       #   "order"   = buy sell orders, list a sell order
                       #   "bid"     = place a buy order, sell into buy orders
                       #   "bidlist" = place a buy order, list a sell order
    item_id: str
    name: str
    quality: int
    buy_city: str
    buy_price: int     # cheapest sell order where you buy
    sell_city: str
    sell_price: int    # price you sell at in the destination
    profit: float      # silver per unit after fees
    roi: float         # profit / cost
    buy_age_h: float
    sell_age_h: float
    risky: bool
    daily_volume: float | None = None
    depth_units: int | None = None     # units you can move at a profit, from the order book
    depth_cost: float | None = None    # silver needed to buy them
    depth_profit: float | None = None  # total profit on them after fees
    unit_weight: float | None = None   # kg per unit
    route_min: float | None = None     # estimated one-way travel time
    route_zones: int | None = None     # zones crossed between the two cities
    route_worst: str | None = None     # most dangerous zone on the route
    per_min: float | None = None       # profit per minute of travel for one trip
    fallback_net: float | None = None  # per unit, if the deal is gone: best other buy order, after tax
    usual_price: float | None = None   # median daily price in the sell city (30-day history)
    volatility: float | None = None    # daily log-price volatility in the sell city
    trend: float | None = None         # average daily price change in the sell city, last 7 days
    recent_price: float | None = None  # volume-weighted average sale price in the sell city, last 7 days
    history_age_d: float | None = None # days since the sell city's latest reported history day
    min_by_level: dict | None = None   # minutes on the road per zone colour
    bait: bool = False                 # bid far above the usual price, for 1-2 units
    p_ok: float | None = None          # chance the deal is there / the listing sells
    p_die: float | None = None         # chance of losing the cargo on the road
    ev: float | None = None            # risk-adjusted expected profit for the trip
    ev_min: float | None = None        # risk-adjusted value (ce) per minute busy (risk.busy_minutes): the ranking key
    ce: float | None = None            # risk-adjusted value: log-utility certainty equivalent
    p_ask: float | None = None         # chance the sell orders you buy from are still there
    exit_h: float | None = None        # expected hours to sell everything (0 = instant)
    route_ids: list | None = None      # zone ids along the route, for the map
    fills: list | None = None          # [[units, ask, margin per unit], ...] from the order-book walk
    p_ok_base: float | None = None     # p_ok before any bait penalty (instant trades)
    buy_volume: float | None = None    # units sold a day in the buy city (feeds buy-order fill time)
    buy_recent: float | None = None    # recent average sale price in the buy city (how near your buy order is)
    fill_h: float | None = None        # expected hours for your buy order to fill (bid kinds)
    p_fill: float | None = None        # chance your buy order fills within the horizon (bid kinds)
    travel: str | None = None          # "ride" or "teleport" (the Travel Planner), whichever ranks higher
    tp_fee: float | None = None        # Travel Planner fee for the trip as sized, if known
    travel_factor: float | None = None # the Travel Planner's per-item factor (game data; 1 for most gear)
    order_price: int | None = None     # your buy order's price (bid kinds); buy_price includes its 2.5% fee
    buy_depth: dict | None = None      # market_depth() of the buy city: {days, units, silver}
    sell_depth: dict | None = None     # market_depth() of the sell city
    deep: bool | None = None           # both cities trade steadily (is_deep); None if not checked


def walk_book(asks: list[dict], bids: list[dict], net_factor: float, *,
              max_units: int | None = None, budget: float | None = None,
              fills: list | None = None) -> tuple[int, float, float]:
    """Match source sell orders (cheapest first) against destination prices.

    `bids` are destination buy-order levels (richest first) for instant trades;
    for listing trades pass a single synthetic level with your list price and the
    amount you expect to sell. Each unit is taken only while
    bid * net_factor > ask. Returns (units, cost, profit). If `fills` is given,
    each matched chunk is appended to it as [units, ask, margin per unit], so a
    smaller budget can be replayed later without the book.
    """
    asks = [dict(l) for l in sorted(asks, key=lambda l: l["price"])]
    bids = [dict(l) for l in sorted(bids, key=lambda l: -l["price"])]
    units, cost, profit = 0, 0.0, 0.0
    i = j = 0
    while i < len(asks) and j < len(bids):
        ask, bid = asks[i], bids[j]
        margin = bid["price"] * net_factor - ask["price"]
        if margin <= 0:
            break
        n = min(ask["amount"], bid["amount"])
        if max_units is not None:
            n = min(n, max_units - units)
        if budget is not None:
            n = min(n, int((budget - cost) // ask["price"]))
        if n <= 0:
            break
        if fills is not None:
            fills.append([n, ask["price"], round(margin, 1), bid["price"]])
        units += n
        cost += n * ask["price"]
        profit += n * margin
        ask["amount"] -= n
        bid["amount"] -= n
        if ask["amount"] == 0:
            i += 1
        if bid["amount"] == 0:
            j += 1
    return units, cost, round(profit, 1)


def fetch_orderbooks(host: str, opps: list["Opportunity"], pause: float) -> dict:
    """{(item, city, quality): {"sell": [...], "buy": [...]}} for both legs of each opp."""
    by_item: dict[str, set[str]] = {}
    for o in opps:
        by_item.setdefault(o.item_id, set()).update({o.buy_city, o.sell_city})
    # One request per group of items sharing a city set keeps URLs short and calls few.
    groups: dict[tuple[str, ...], list[str]] = {}
    for item, cities in by_item.items():
        groups.setdefault(tuple(sorted(cities)), []).append(item)
    out: dict = {}
    for cities, items in groups.items():
        for chunk in batches(sorted(items), max_chars=2500):
            ids = urllib.parse.quote(",".join(chunk), safe=",@")
            url = (f"{host}/api/v2/stats/orderbook/{ids}.json"
                   f"?locations={urllib.parse.quote(','.join(cities))}")
            print(f"  order book {len(chunk)} items in {', '.join(cities)}", file=sys.stderr)
            for r in json.loads(http_get(url)):
                out[(r["item_id"], r["city"], r["quality"])] = r
            time.sleep(pause)
    return out


def fresh_levels(levels: list[dict], max_age_h: float, now: datetime) -> list[dict]:
    return [l for l in levels
            if (a := age_hours(l.get("updated_at", EMPTY_DATE), now)) is not None and a <= max_age_h]


def carry_cap(weight: float | None, carry: float | None) -> int | None:
    """Units of an item that fit in `carry` kg, or None when there is no limit."""
    if not carry or not weight:
        return None
    return int(carry // weight)


def apply_depth(opps: list["Opportunity"], books: dict, fees: Fees, max_age_h: float, *,
                budget: float | None = None, carry: float | None = None,
                impact: float = 1.0, now: datetime | None = None, stats=None,
                model=None, quotes: dict | None = None) -> None:
    """Size each trade from the live order books (both cities) and record its fills.

    Bid kinds: your buy order sits one silver above the best fresh buy order in the
    buy city (re-priced from the live book) and can collect at most what it is
    expected to fill over the horizon (risk.bid_rate).
    """
    now = now or datetime.now(timezone.utc).replace(tzinfo=None)
    for o in opps:
        src = books.get((o.item_id, o.buy_city, o.quality))
        dst = books.get((o.item_id, o.sell_city, o.quality))
        if not src or not dst:
            continue
        import qc
        q = quotes or {}
        src = qc.clean_book(src, now, stats, city=o.buy_city, quote=q.get((o.item_id, o.buy_city, o.quality)))
        dst = src if o.sell_city == o.buy_city else qc.clean_book(
            dst, now, stats, city=o.sell_city, quote=q.get((o.item_id, o.sell_city, o.quality)))
        asks = fresh_levels(src.get("sell", []), max_age_h, now)
        dst_ask = fresh_levels(dst.get("sell", []), max_age_h, now)
        if o.kind in ("bid", "bidlist"):
            live_bids = fresh_levels(src.get("buy", []), max_age_h, now)
            if not live_bids:
                continue
            price = max(l["price"] for l in live_bids) + 1
            if asks and price >= min(l["price"] for l in asks):
                continue  # the spread is closed: just buy the sell order instead
            import risk as rk
            m = model or rk.RiskModel()
            cap = int(rk.bid_rate(m, o.buy_volume, price, o.buy_recent) * m.horizon_h)
            if cap < 1:
                continue
            o.order_price = price
            o.buy_price = round(price * (1 + fees.setup_fee))
            asks = [{"price": price * (1 + fees.setup_fee), "amount": cap}]
        if o.kind in ("instant", "bid"):
            bids = fresh_levels(dst.get("buy", []), max_age_h, now)
            net = 1 - fees.sales_tax
        else:
            # Listing: just under the cheapest fresh listing there (the live book, else the
            # price feed), no higher than recent sales support (listing_start), each extra
            # unit a little lower (listing_ladder), up to what you can expect to sell in two days.
            top = dst_ask[0]["price"] - 1 if dst_ask else o.sell_price
            start = round(listing_start(top, o.recent_price, o.volatility))
            bids = listing_ladder(start, o.daily_volume, o.volatility or DEFAULT_VOLATILITY,
                                  impact=impact, trend=o.trend,
                                  fill_share=model.fill_share if model else 0.25)
            net = 1 - fees.sales_tax - fees.setup_fee
        o.fills = []
        o.depth_units, o.depth_cost, o.depth_profit = walk_book(
            asks, bids, net, budget=budget, max_units=carry_cap(o.unit_weight, carry), fills=o.fills)
        # Show and score the prices the book walk actually used, with their ages
        # (the price feed's best quote can differ from the cleaned live book).
        if o.fills:
            if o.kind not in ("bid", "bidlist"):
                o.buy_price = round(asks[0]["price"]) if asks else o.buy_price
                o.buy_age_h = round(max(0.0, age_hours(asks[0]["updated_at"], now)), 1)
            o.profit = o.fills[0][2]
            o.roi = round(o.fills[0][2] / o.fills[0][1], 4)
            if o.kind in ("instant", "bid"):
                o.sell_price = bids[0]["price"]
                o.sell_age_h = round(max(0.0, age_hours(bids[0]["updated_at"], now)), 1)
            elif dst_ask:
                o.sell_price = dst_ask[0]["price"] - 1
                o.sell_age_h = round(max(0.0, age_hours(dst_ask[0]["updated_at"], now)), 1)


ARCHIVE_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data")
ARCHIVE_URL = "https://github.com/keelp2/keelp2.github.io/releases/download/albion-history/history-{month}.csv.gz"


def ensure_archive(store: str = ARCHIVE_DIR, max_age_h: float = 20, url: str = ARCHIVE_URL,
                   now: datetime | None = None) -> list[str]:
    """Download this month's and last month's sales archive (loop.sh publishes them as a
    GitHub release) when missing or older than `max_age_h`. Keeps any old copy on failure.
    Returns the months fetched."""
    import urllib.request
    now = now or datetime.now(timezone.utc).replace(tzinfo=None)
    first = now.replace(day=1)
    prev = (first - timedelta(days=1)).replace(day=1)
    got = []
    os.makedirs(store, exist_ok=True)
    for month in (prev.strftime("%Y-%m"), now.strftime("%Y-%m")):
        path = os.path.join(store, f"history-{month}.csv.gz")
        if os.path.exists(path) and time.time() - os.path.getmtime(path) < max_age_h * 3600:
            continue
        try:
            with urllib.request.urlopen(url.format(month=month), timeout=60) as r:
                body = r.read()
            gzip.decompress(body)   # must be a real gzip file, not an error page
            with open(path + ".part", "wb") as f:
                f.write(body)
            os.replace(path + ".part", path)
            got.append(month)
        except Exception as e:  # no archive just means the cruder buy-order ranking
            print(f"  sales archive {month}: not downloaded ({e})", file=sys.stderr)
    return got


def maker_key(makers: list["Opportunity"], model, bankroll: float | None, store: str = ARCHIVE_DIR):
    """Ranking key to pick which buy-order trades get a full check, before their history is fetched.

    Profit per unit alone picks junk: a 10-silver buy order on an item that sells for
    500k, in a market that trades once a week. With the saved sales archive, rank by
    what the trade could make in the horizon: profit per unit x the units your order
    can collect (risk.bid_rate: its share of the buy market's sales, less the further
    it sits below the going price), and for a listing the units you can sell there.
    Without an archive, fall back to profit scaled by return.
    """
    import archive
    import risk as rk
    vols = archive.volumes(store)
    if not vols:
        return lambda o: o.profit * min(1.0, o.roi / 0.1)

    def key(o: "Opportunity") -> float:
        v_buy, p_buy = vols.get((o.item_id, o.buy_city, o.quality), (0.0, 0.0))
        units = rk.bid_rate(model, v_buy, o.order_price, p_buy or None) * model.horizon_h
        if o.kind == "bidlist":
            v_sell = vols.get((o.item_id, o.sell_city, o.quality), (0.0, 0.0))[0]
            units = min(units, model.fill_share * v_sell * model.horizon_h / 24)
        if bankroll and o.buy_price > 0:
            units = min(units, bankroll / o.buy_price)
        return o.profit * units
    return key


def apply_routes(opps: list["Opportunity"], planner, keep_unrouted: bool = True) -> list["Opportunity"]:
    """Attach travel time and danger. Drops trades whose route breaks the risk limit.

    Brecilien has no fixed road (random mists portals), so those trades are kept
    without a time when `keep_unrouted` is set.
    """
    out = []
    for o in opps:
        r = planner.route(o.buy_city, o.sell_city)
        if r is None:
            if keep_unrouted and "Brecilien" in (o.buy_city, o.sell_city):
                o.route_worst = "mists"
                out.append(o)
            continue
        o.route_min = round(r.minutes, 1)
        o.route_zones = max(0, len(r.zones) - 2)
        o.route_worst = r.worst
        o.route_ids = [z.id for z in r.zones]
        o.min_by_level = {lvl: round(r.minutes_in(lvl), 2) for lvl in ("yellow", "red", "black")
                          if r.minutes_in(lvl) > 0}
        trip = o.depth_profit if o.depth_profit is not None else o.profit
        o.per_min = round(trip / max(r.minutes, 1.0), 1)
        out.append(o)
    return out


def find_opportunities(rows: list[dict], names: dict[str, str], fees: Fees, *,
                       max_age_h: float, min_profit: float, min_roi: float,
                       max_cost: float | None, now: datetime | None = None,
                       allow_risky: bool = True,
                       max_list_ratio: float = 1.5) -> list[Opportunity]:
    """Rank cross-city trades.

    instant: pay the cheapest sell order in city A, immediately fill the best
             buy order in city B. Fees: sales tax only.
    order:   pay the cheapest sell order in city A, list just under the
             cheapest sell order in city B and wait. Fees: sales tax + setup fee.
             (Not possible at the Black Market, which only has buy orders.)
             Skipped when city B's ask is over `max_list_ratio` x the median ask
             across cities, or over 2x the best buy order anywhere (or there is
             no buy order at all), since such listings rarely sell.
    """
    now = now or datetime.now(timezone.utc).replace(tzinfo=None)
    book: dict[tuple[str, int], dict[str, dict]] = {}
    for r in rows:
        book.setdefault((r["item_id"], r["quality"]), {})[r["city"]] = r

    opps: list[Opportunity] = []
    for (item_id, q), cities in book.items():
        # Typical asking price across cities, to spot joke listings like 99,999,995.
        asks_seen = sorted(
            c["sell_price_min"] for name, c in cities.items()
            if name != BLACK_MARKET and (c.get("sell_price_min") or 0) > 0
            and (h := age_hours(c.get("sell_price_min_date", EMPTY_DATE), now)) is not None
            and h <= max_age_h)
        typical = asks_seen[len(asks_seen) // 2] if len(asks_seen) >= 3 else None
        # Best real buy order anywhere: silver someone has actually put up.
        best_bid = max((c.get("buy_price_max") or 0 for c in cities.values()
                        if (h := age_hours(c.get("buy_price_max_date", EMPTY_DATE), now)) is not None
                        and h <= max_age_h), default=0)
        for src, a in cities.items():
            if src == BLACK_MARKET:
                continue  # you cannot buy from the Black Market
            opps.extend(_bid_trades(item_id, q, src, a, cities, names, fees, now, max_age_h, min_profit,
                                    min_roi, max_cost, allow_risky, typical, best_bid, max_list_ratio))
            ask = a.get("sell_price_min") or 0
            ask_age = age_hours(a.get("sell_price_min_date", EMPTY_DATE), now)
            if ask <= 0 or ask_age is None or ask_age > max_age_h:
                continue
            if max_cost and ask > max_cost:
                continue
            for dst, b in cities.items():
                if dst == src:
                    continue
                risky = src in RISKY or dst in RISKY
                if risky and not allow_risky:
                    continue
                legs = []
                bid = b.get("buy_price_max") or 0
                bid_age = age_hours(b.get("buy_price_max_date", EMPTY_DATE), now)
                if bid > 0 and bid_age is not None and bid_age <= max_age_h:
                    legs.append(("instant", bid, bid * (1 - fees.sales_tax), bid_age))
                if dst != BLACK_MARKET:
                    dst_ask = b.get("sell_price_min") or 0
                    dst_age = age_hours(b.get("sell_price_min_date", EMPTY_DATE), now)
                    # Only trust a listing price that is close to the typical ask and
                    # to what buyers are actually bidding somewhere.
                    sane = (best_bid > 0 and dst_ask <= 2 * best_bid
                            and (typical is None or dst_ask <= max_list_ratio * typical))
                    if dst_ask > 1 and sane and dst_age is not None and dst_age <= max_age_h:
                        price = dst_ask - 1  # undercut by one silver
                        net = price * (1 - fees.sales_tax - fees.setup_fee)
                        legs.append(("order", price, net, dst_age))
                for kind, price, net, sell_age in legs:
                    profit = net - ask
                    roi = profit / ask
                    if profit >= min_profit and roi >= min_roi:
                        o = Opportunity(
                            kind, item_id, names.get(item_id, ""), q, src, ask, dst,
                            int(price), round(profit, 1), round(roi, 4),
                            round(ask_age, 1), round(sell_age, 1), risky)
                        # Capped at the planned sale: a fallback can't beat the plan.
                        o.fallback_net = min(net, fallback_bid(cities, src, dst, kind, now, max_age_h)
                                             * (1 - fees.sales_tax))
                        opps.append(o)
    opps.sort(key=lambda o: o.profit, reverse=True)
    return opps


def _exit_legs(b: dict, dst: str, fees: Fees, now: datetime, max_age_h: float, typical, best_bid,
               max_list_ratio: float) -> list[tuple[str, float, float, float]]:
    """Ways to sell in `dst`: ("sell", bid, net, age) into its best buy order, and
    ("list", price, net, age) just under its cheapest sell order when that price is sane."""
    legs = []
    bid = b.get("buy_price_max") or 0
    bid_age = age_hours(b.get("buy_price_max_date", EMPTY_DATE), now)
    if bid > 0 and bid_age is not None and bid_age <= max_age_h:
        legs.append(("sell", bid, bid * (1 - fees.sales_tax), bid_age))
    if dst != BLACK_MARKET:
        dst_ask = b.get("sell_price_min") or 0
        dst_age = age_hours(b.get("sell_price_min_date", EMPTY_DATE), now)
        sane = (best_bid > 0 and dst_ask <= 2 * best_bid
                and (typical is None or dst_ask <= max_list_ratio * typical))
        if dst_ask > 1 and sane and dst_age is not None and dst_age <= max_age_h:
            price = dst_ask - 1
            legs.append(("list", price, price * (1 - fees.sales_tax - fees.setup_fee), dst_age))
    return legs


def _bid_trades(item_id, q, src, a, cities, names, fees, now, max_age_h, min_profit, min_roi,
                max_cost, allow_risky, typical, best_bid, max_list_ratio) -> list["Opportunity"]:
    """Trades that start with your own buy order in `src`, one silver above the best one.

    `dst` may be `src` itself for a listing exit: buy order, then list in the same
    market once it fills (market making, no travel).

    Your cost per unit is that price plus the 2.5% setup fee. Only when `src` has a
    fresh buy order to price from, and your price stays below its cheapest sell
    order (otherwise just buy the sell order).
    """
    out = []
    bid = a.get("buy_price_max") or 0
    bid_age = age_hours(a.get("buy_price_max_date", EMPTY_DATE), now)
    if bid <= 0 or bid_age is None or bid_age > max_age_h:
        return out
    price = bid + 1
    ask = a.get("sell_price_min") or 0
    ask_age = age_hours(a.get("sell_price_min_date", EMPTY_DATE), now)
    if ask > 0 and ask_age is not None and ask_age <= max_age_h and price >= ask:
        return out
    cost = price * (1 + fees.setup_fee)
    if max_cost and cost > max_cost:
        return out
    for dst, b in cities.items():
        risky = src in RISKY or dst in RISKY
        if risky and not allow_risky:
            continue
        for how, sell, net, sell_age in _exit_legs(b, dst, fees, now, max_age_h, typical, best_bid,
                                                   max_list_ratio):
            if dst == src and how != "list":
                continue  # same market: only "buy order, then list" can make money (market making)
            profit = net - cost
            if profit >= min_profit and profit / cost >= min_roi:
                kind = "bid" if how == "sell" else "bidlist"
                o = Opportunity(kind, item_id, names.get(item_id, ""), q, src, round(cost), dst,
                                int(sell), round(profit, 1), round(profit / cost, 4),
                                round(bid_age, 1), round(sell_age, 1), risky)
                o.order_price = price
                o.fallback_net = min(net, fallback_bid(cities, src, dst, "instant" if kind == "bid" else "order",
                                                       now, max_age_h) * (1 - fees.sales_tax))
                out.append(o)
    return out


def fallback_bid(cities: dict[str, dict], src: str, dst: str, kind: str, now: datetime,
                 max_age_h: float) -> float:
    """Best fresh buy order you could realistically dump into if the plan falls through.

    That is where you stand (the destination's buy order, for a listing trade;
    for an instant trade that order is the one assumed gone) or back where you
    bought. Never somewhere new, which would be a different, riskier trip.
    """
    best = 0.0
    for name in (dst, src):
        c = cities.get(name)
        if c is None or name == BLACK_MARKET or (name == dst and kind == "instant"):
            continue
        h = age_hours(c.get("buy_price_max_date", EMPTY_DATE), now)
        if h is not None and h <= max_age_h:
            best = max(best, c.get("buy_price_max") or 0)
    return best


LISTING_FEE = 0.025   # setup fee on a sell order, lost if it doesn't sell (Fees.setup_fee)


def score_trade(o: "Opportunity", model, bankroll: float, units: int, cost: float,
                profit: float) -> dict:
    """Every risk number for `o` sized at `units` (shared by the scan and the rankings;
    the page's size() and score() mirror it).

    Entry: sell orders you buy (instant/order) can be gone (p_ask from their age);
    your buy order (bid kinds) may not fill within the horizon (p_ask = p_fill, and
    a miss costs its setup fee). Exit: a buy order you sell into can be gone by the
    time you arrive (more likely the longer you wait for your own order to fill);
    a listing may not sell within the horizon.
    """
    import risk as rk
    mins = o.route_min if o.route_min is not None else model.mists_minutes
    if o.buy_city == o.sell_city:
        mins = max(mins, model.local_minutes)   # no ride, but placing, collecting and listing take time
    out = {"bait": False, "p_ok_base": None, "fill_h": None, "p_fill": None}
    rate = 0.0
    if o.kind in rk.BID_KINDS:
        rate = rk.bid_rate(model, o.buy_volume, o.order_price, o.buy_recent)
        out["fill_h"] = rk.fill_hours(model, units, rate)
        out["p_fill"] = p_ask = rk.p_bid_fills(model, units, rate)
        wait = min(out["fill_h"] if out["fill_h"] is not None else model.horizon_h, model.horizon_h)
        miss = cost - cost / 1.025   # the setup fee, gone if you cancel
    else:
        wait, miss = 0.0, 0.0
        p_ask = rk.p_ask_alive(model, o.buy_age_h)
    if o.kind in ("instant", "bid"):
        base = rk.p_quote_alive(model, o.sell_age_h + wait, mins, o.daily_volume)
        out["p_ok_base"] = base
        out["bait"] = rk.looks_like_bait(model, o.sell_price, o.usual_price, units)
        p_ok = base * (model.bait_penalty if out["bait"] else 1.0)
    else:
        # You can only list once you hold the goods: a buy order's fill time eats into the window.
        p_ok = rk.p_listing_sells(model, units, o.daily_volume, hours=model.horizon_h - wait)
    lock_h, swing_h = rk.timing(model, o.kind, units, o.daily_volume, rate)
    p_die = o.p_die or 0.0
    fallback = units * (o.fallback_net or model.salvage * o.buy_price)
    if o.kind in ("order", "bidlist"):
        fallback -= units * o.sell_price * LISTING_FEE   # an unsold listing's setup fee is gone
    W = bankroll or max(cost, 1.0)
    ev, ce = rk.score(model, W, kind=o.kind, units=units, cost=cost,
                      profit=profit, p_ok=p_ok, p_ask=p_ask, p_die=p_die, fallback=fallback,
                      minutes=mins, lock_h=lock_h, swing_h=swing_h, volatility=o.volatility,
                      miss_loss=miss)
    out.update(p_ok=p_ok, p_ask=p_ask, ev=ev, ce=ce, mins=mins, travel="ride", tp_fee=None, p_die=p_die,
               exit_h=rk.exit_hours(model, o.kind, units, o.daily_volume), lock_h=lock_h,
               busy=rk.busy_minutes(mins, lock_h, cost, bankroll))
    # Fast travel instead: pay the Travel Planner, skip the road (no cargo risk, a few minutes).
    # The exit chances barely change (they were computed with the ride time, slightly conservative).
    fee = rk.teleport_fee(model, o.item_id, o.unit_weight, units, o.buy_city, o.sell_city, o.travel_factor)
    # The fee is paid on top of the goods, so it has to fit in your silver too.
    if fee is not None and bankroll and cost + fee > bankroll:
        fee = None
    if fee is not None:
        tmin = model.teleport_minutes
        tev, tce = rk.score(model, W, kind=o.kind, units=units, cost=cost + fee, profit=profit - fee,
                            p_ok=p_ok, p_ask=p_ask, p_die=0.0, fallback=fallback - fee, minutes=tmin,
                            lock_h=lock_h, swing_h=swing_h, volatility=o.volatility, miss_loss=miss)
        out["tp_fee"] = fee
        tbusy = rk.busy_minutes(tmin, lock_h, cost + fee, bankroll)
        if rk.rank_value(tce, tbusy, tmin) > rk.rank_value(ce, out["busy"], mins):
            out.update(ev=tev, ce=tce, mins=tmin, travel="teleport", p_die=0.0, busy=tbusy)
    return out


def apply_risk(opps: list["Opportunity"], model, bankroll: float | None = None) -> None:
    """Fill p_ok, p_ask, p_die, ev, ce and ev_min (see score_trade and risk.score).

    ev is the plain expectation; ce the risk-adjusted (log-utility) value for a
    bankroll of `bankroll` silver; ev_min = ce per minute busy (risk.busy_minutes), the ranking key.
    """
    import risk as rk
    for o in opps:
        units = o.depth_units or 1
        cost = o.depth_cost if o.depth_units else o.buy_price
        profit = o.depth_profit if o.depth_units else o.profit
        minutes = o.min_by_level or ({"red": model.mists_minutes} if o.route_worst == "mists" else {})
        o.p_die = rk.p_lose_cargo(model, minutes)
        r = score_trade(o, model, bankroll, units, cost, profit)
        o.p_ok, o.p_ask, o.p_ok_base, o.bait = r["p_ok"], r["p_ask"], r["p_ok_base"], r["bait"]
        o.fill_h, o.p_fill, o.exit_h = r["fill_h"], r["p_fill"], r["exit_h"]
        o.travel, o.tp_fee = r["travel"], r["tp_fee"]
        o.ev, o.ce = round(r["ev"], 1), round(r["ce"], 1)
        o.ev_min = round(rk.rank_value(r["ce"], r["busy"], r["mins"]), 1)


# ------------------------------------------------------------------ output --
def print_table(opps: list[Opportunity], limit: int) -> None:
    if not opps:
        print("No opportunities matched the filters.")
        return
    hdr = (f"{'kind':7} {'item':34} {'q':>1} {'buy in':13} {'price':>9} "
           f"{'sell in':13} {'price':>9} {'profit':>8} {'roi':>5} {'age h':>7} {'vol/d':>5} "
           f"{'units':>5} {'total':>9} {'min':>4} {'route':>6} {'ok%':>4} {'die%':>4} "
           f"{'ev':>9} {'ev/min':>7}")
    print(hdr)
    print("-" * len(hdr))
    for o in opps[:limit]:
        label = (o.name or o.item_id)[:34]
        vol = "" if o.daily_volume is None else f"{o.daily_volume:.0f}"
        units = "" if o.depth_units is None else f"{o.depth_units}"
        total = "" if o.depth_profit is None else f"{o.depth_profit:,.0f}"
        mins = "" if o.route_min is None else f"{o.route_min:.0f}"
        route = o.route_worst or ("risky" if o.risky else "")
        ok = "" if o.p_ok is None else f"{o.p_ok:.0%}" + ("b" if o.bait else "")
        die = "" if o.p_die is None else f"{o.p_die:.0%}"
        ev = "" if o.ev is None else f"{o.ev:,.0f}"
        evm = "" if o.ev_min is None else f"{o.ev_min:,.0f}"
        print(f"{o.kind:7} {label:34} {o.quality:>1} {o.buy_city[:13]:13} {o.buy_price:>9,} "
              f"{o.sell_city[:13]:13} {o.sell_price:>9,} {o.profit:>8,.0f} "
              f"{o.roi:>5.0%} {o.buy_age_h:>3.0f}/{o.sell_age_h:<3.0f} {vol:>5} {units:>5} {total:>9} "
              f"{mins:>4} {route:>6} {ok:>4} {die:>4} {ev:>9} {evm:>7}")
    print("\nmin = estimated one-way travel time. route = most dangerous zone on the way "
          "(red/black: you can lose your cargo; mists: no fixed road).\n"
          "ok% = chance the deal is still there (instant) or your listing sells in 48h (order); "
          "b = looks like bait.\n"
          "die% = chance of losing the cargo on the way. ev = risk-adjusted expected profit for the "
          "trip; ev/min = per minute of travel.\n"
          "Probabilities come from adjustable assumptions in risk.py, not measured facts.")


def write_csv(opps: list[Opportunity], path: str) -> None:
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(asdict(opps[0]).keys()) if opps else ["kind"])
        w.writeheader()
        for o in opps:
            w.writerow(asdict(o))


# -------------------------------------------------------------------- cli ---
def parse_tiers(s: str) -> set[int]:
    if "-" in s:
        lo, hi = s.split("-")
        return set(range(int(lo), int(hi) + 1))
    return {int(t) for t in s.split(",")}


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--server", choices=HOSTS, default="west", help="west = Americas (default)")
    p.add_argument("--tiers", default="4-8", help="item tiers, e.g. 4-8 or 5,6 (default 4-8)")
    p.add_argument("--include", help="regex an item ID must match, e.g. 'BAG|CAPE' or 'PLANKS|METALBAR'")
    p.add_argument("--exclude", default=DEFAULT_EXCLUDE, help="regex of item IDs to skip")
    p.add_argument("--no-enchanted", action="store_true", help="skip enchanted (@1-@4) items")
    p.add_argument("--no-premium", action="store_true", help="use the non-premium 8%% sales tax")
    p.add_argument("--safe-only", action="store_true", help="same as --risk safe")
    p.add_argument("--risk", choices=["safe", "red", "any"], default="red",
                   help="most dangerous zones a route may cross: safe = blue/yellow, "
                        "red (default, needed for Caerleon/Black Market), any = black too")
    p.add_argument("--carry", type=float, metavar="KG", help="weight you can carry (caps units per trip)")
    p.add_argument("--speed", type=float,
                   help="travel speed in map units/s (default: your calibrated speed from "
                        "`route.py --calibrate`, else a rough 6.5)")
    p.add_argument("--sort", choices=["profit", "total", "per-min", "ev", "ev-min"], default=None,
                   help="ranking (default: ev-min with --depth, else profit)")
    p.add_argument("--quote-life", type=float, default=12.0,
                   help="hours a buy order typically survives with no trading activity (default 12)")
    p.add_argument("--red-hazard", type=float, default=0.01,
                   help="chance per minute of losing cargo in red zones (default 0.01 = 1%%/min)")
    p.add_argument("--black-hazard", type=float, default=0.03,
                   help="chance per minute of losing cargo in black zones (default 0.03)")
    p.add_argument("--no-route", action="store_true", help="skip route planning (no map download)")
    p.add_argument("--kind", choices=["instant", "order", "bid", "bidlist", "both"], default="both",
                   help="instant/order buy from sell orders; bid/bidlist start with your own buy order "
                        "(default both = all four)")
    p.add_argument("--max-age", type=float, default=6, help="max hours since each price was seen (default 6)")
    p.add_argument("--min-profit", type=float, default=2000, help="min silver profit per unit (default 2000)")
    p.add_argument("--min-roi", type=float, default=0.05, help="min profit / cost (default 0.05)")
    p.add_argument("--max-cost", type=float, help="skip items costing more than this per unit")
    p.add_argument("--volume", type=int, default=0, metavar="N",
                   help="look up 7-day average daily volume in the sell city for the top N results")
    p.add_argument("--depth", type=int, default=0, metavar="N",
                   help="check the live order book for the top N results and rank by total profit")
    p.add_argument("--deep-only", action="store_true",
                   help="only trades between markets that traded steadily over the last 4 weeks "
                        "(80%% of days, median day >= 10 units and 250k silver)")
    p.add_argument("--budget", type=float, help="silver you can spend (caps cost and depth sizing)")
    p.add_argument("--impact", type=float, default=1.0,
                   help="listing slippage: price drop for the last unit is IMPACT x volatility x "
                        "sqrt(units / daily volume) (default 1.0; 0 = no slippage)")
    p.add_argument("--plan-budget", type=float, metavar="SILVER",
                   help="the page's starting budget, when --budget is set higher so the page "
                        "can re-plan for any amount up to it (default: --budget)")
    p.add_argument("--top", type=int, default=40, help="rows to print (default 40)")
    p.add_argument("--csv", help="also write every match to this CSV file")
    p.add_argument("--report", metavar="HTML", help="also write a page of the best trades, with a map")
    p.add_argument("--save-raw", help="save the raw price JSON here (for offline re-runs)")
    p.add_argument("--from-raw", help="analyse a saved raw price JSON instead of calling the API")
    p.add_argument("--pause", type=float, default=1.2, help="seconds between API calls (default 1.2; the API allows 300 per 5 min)")
    p.add_argument("--cache", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), ".cache"))
    a = p.parse_args(argv)
    if a.safe_only:
        a.risk = "safe"

    host = HOSTS[a.server]
    names = load_items(a.cache)
    if a.from_raw:
        with open(a.from_raw, encoding="utf-8") as f:
            rows = json.load(f)
    else:
        ids = filter_items(names, parse_tiers(a.tiers), a.include, a.exclude)
        if a.no_enchanted:
            ids = [i for i in ids if "@" not in i]
        locations = CITIES + [BLACK_MARKET]
        if a.risk == "safe":
            locations = [c for c in locations if c not in RISKY]
        print(f"Fetching prices for {len(ids)} items from {host} ...", file=sys.stderr)
        rows = fetch_prices(host, ids, locations, a.pause)
        if len(rows) < 1000:
            # The API normally returns tens of thousands of rows; a near-empty
            # answer means it is down or refusing us. Fail loudly rather than
            # publish an empty page.
            print(f"Only {len(rows)} price rows came back; not trusting this run.", file=sys.stderr)
            return 2
        if a.save_raw:
            with open(a.save_raw, "w", encoding="utf-8") as f:
                json.dump(rows, f)

    import qc
    from collections import Counter
    qc_stats: Counter = Counter()
    now0 = datetime.now(timezone.utc).replace(tzinfo=None)
    rows = qc.clean_quotes(rows, now0, qc_stats)
    fresh = qc.freshness(rows, now0)

    fees = Fees.for_account(premium=not a.no_premium)
    if a.budget:
        a.max_cost = min(a.max_cost or a.budget, a.budget)
    # Every price age in this scan is measured at now0 (meta "ages_at"), so the page can keep them right.
    opps = find_opportunities(rows, names, fees, max_age_h=a.max_age, min_profit=a.min_profit,
                              min_roi=a.min_roi, max_cost=a.max_cost, allow_risky=a.risk != "safe",
                              now=now0)
    if a.kind != "both":
        opps = [o for o in opps if o.kind == a.kind]

    if a.volume and opps and not a.from_raw:
        top = opps[:a.volume]
        vols = fetch_daily_volume(host, [(o.item_id, o.sell_city, o.quality) for o in top
                                         if o.sell_city != BLACK_MARKET], 7, a.pause)
        for o in top:
            o.daily_volume = vols.get((o.item_id, o.sell_city, o.quality))

    planner = None
    if not a.no_route:
        import route as routing
        speed = a.speed or routing.default_speed(routing.HERE)
        planner = routing.Planner(routing.load_world(a.cache, http_get), a.risk, speed)
        opps = apply_routes(opps, planner)
        if a.carry or a.depth:
            weights = routing.load_weights(a.cache, http_get)
            factors = routing.load_travel_factors(a.cache, http_get)
            for o in opps:
                o.unit_weight = routing.weight_of(weights, o.item_id)
                o.travel_factor = routing.travel_factor_of(factors, o.item_id)

    import risk as rk
    model = rk.RiskModel(quote_life_h=a.quote_life)
    model.hazard["red"], model.hazard["black"] = a.red_hazard, a.black_hazard
    apply_risk(opps, model, a.plan_budget or a.budget)  # rough first pass on price data alone, to pick candidates

    if a.depth and opps and not a.from_raw:
        pre = {"per-min": lambda o: o.per_min or 0, "ev-min": lambda o: o.ev_min or 0,
               "ev": lambda o: o.ev or 0}.get(a.sort or "ev-min", lambda o: o.profit)
        # Without volume data a first pass can't rank buy-order trades (they all look
        # unfillable), so half the slots go to the best of them by profit per unit.
        import risk as _rk
        takers = [o for o in opps if o.kind not in _rk.BID_KINDS]
        makers = [o for o in opps if o.kind in _rk.BID_KINDS]
        # Look at the trading history of a wider pool, then check the order books of
        # the best `depth` trades, those between steadily-traded (deep) markets first.
        ensure_archive()
        pool = (sorted(takers, key=pre, reverse=True)[:2 * (a.depth - a.depth // 2)]
                + sorted(makers, key=maker_key(makers, model, a.plan_budget or a.budget),
                         reverse=True)[:2 * (a.depth // 2)])
        # Trading activity and usual prices in both cities feed the risk score.
        hist = fetch_history(host, [(o.item_id, c, o.quality) for o in pool
                                    for c in (o.sell_city, o.buy_city)], a.pause)  # the API's default: the last ~30 days
        now = datetime.now(timezone.utc).replace(tzinfo=None)
        for o in pool:
            pts = qc.clean_history(hist.get((o.item_id, o.sell_city, o.quality)) or [], now, qc_stats)
            o.usual_price = summarize_history(pts, now)[1] if pts else None
            o.daily_volume = typical_volume(pts, now)
            anchor = history_anchor(pts, now)
            o.history_age_d = round((now - anchor).total_seconds() / 86400, 1) if pts else None
            o.volatility = price_volatility(pts, anchor) if pts else DEFAULT_VOLATILITY
            o.trend = price_trend(pts, anchor) if pts else None
            o.recent_price = recent_price(pts, anchor) if pts else None
            bpts = qc.clean_history(hist.get((o.item_id, o.buy_city, o.quality)) or [], now, qc_stats)
            o.buy_volume = typical_volume(bpts, now)
            o.buy_recent = recent_price(bpts, history_anchor(bpts, now)) if bpts else None
            o.sell_depth = market_depth(pts, now) if o.sell_city != BLACK_MARKET else None
            o.buy_depth = market_depth(bpts, now)
            o.deep = is_deep(o.buy_depth) and (o.sell_city == BLACK_MARKET or is_deep(o.sell_depth))
        if a.deep_only:
            pool = [o for o in pool if o.deep]
        nt = a.depth - a.depth // 2
        pick = lambda xs: sorted(xs, key=lambda o: not o.deep)  # stable: deep first, rank kept
        top = (pick([o for o in pool if o.kind not in _rk.BID_KINDS])[:nt]
               + pick([o for o in pool if o.kind in _rk.BID_KINDS])[:a.depth - nt])
        books = fetch_orderbooks(host, top, a.pause)
        apply_depth(top, books, fees, a.max_age, budget=a.budget, carry=a.carry, impact=a.impact, stats=qc_stats,
                    model=model, quotes={(r["item_id"], r["city"], r["quality"]): r for r in rows}, now=now0)
        opps = [o for o in top if o.depth_profit]
        if planner:
            opps = apply_routes(opps, planner)  # refresh per-minute with real trip sizes
        apply_risk(opps, model, a.plan_budget or a.budget)
        a.sort = a.sort or "ev-min"

    key = {"profit": lambda o: o.profit,
           "total": lambda o: o.depth_profit or 0,
           "per-min": lambda o: o.per_min or 0,
           "ev": lambda o: o.ev or 0,
           "ev-min": lambda o: o.ev_min or 0}[a.sort or "profit"]
    opps.sort(key=key, reverse=True)
    if (a.sort or "") == "ev-min" and a.plan_budget and a.budget and a.plan_budget < a.budget:
        # Rank as the page will for the starting budget: trips sized and scored for that silver.
        import report
        from dataclasses import asdict as _asdict
        m = _asdict(model)
        opps.sort(key=lambda o: (report.at_budget(o, a.plan_budget, m) or (0, float("-inf")))[1], reverse=True)

    print_table(opps, a.top)
    if a.report:
        if not planner:
            print("--report needs routes; drop --no-route", file=sys.stderr)
        else:
            import report
            cmd = "python3 arb.py " + " ".join(
                x if x.replace("-", "").replace(".", "").replace("_", "").isalnum() else repr(x)
                for x in (argv if argv is not None else sys.argv[1:]))
            report.write(a.report, opps, planner.zones, {
                "rows": len(rows), "freshness": fresh, "qc": dict(qc_stats),
                "ages_at": now0.strftime("%Y-%m-%dT%H:%M:%SZ"),
                "budget": a.plan_budget or a.budget, "max_budget": a.budget,
                "command": cmd, "risk": a.risk, "model": asdict(model),
                "fees": {"tax": fees.sales_tax, "setup": fees.setup_fee}, "max_age": a.max_age,
                "impact": a.impact,
                "assumptions": (f"Assumes {'no Premium (8%' if a.no_premium else 'Premium (4%'} sales tax), "
                                f"travel speed {planner.speed:.1f} map units/s, buy orders last about "
                                f"{a.quote_life:g} h untouched, and a {a.red_hazard:.0%}/min chance of "
                                f"losing cargo in red zones ({a.black_hazard:.0%} in black). "
                                f"Listings sell lower the more you list: the last unit by about "
                                f"{a.impact:g} x daily volatility x sqrt(units / daily volume)."),
            }, a.cache)
            report.write_items(os.path.join(os.path.dirname(os.path.abspath(a.report)), "items.json"), names)
            print(f"Wrote {a.report}", file=sys.stderr)
    if a.csv:
        write_csv(opps, a.csv)
        print(f"Wrote {len(opps)} rows to {a.csv}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
