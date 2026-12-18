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
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import zlib
from dataclasses import asdict, dataclass
from datetime import datetime, timezone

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


def http_get(url: str, retries: int = 4) -> str:
    # The Albion Data API throttles clients that do not accept compression
    # to 1 request per 5 minutes, so always ask for gzip.
    delay = 5.0
    for attempt in range(retries + 1):
        req = urllib.request.Request(url, headers={"User-Agent": UA,
                                                   "Accept-Encoding": "gzip, deflate"})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return _decode(r.read(), r.headers.get("Content-Encoding", ""))
        except urllib.error.HTTPError as e:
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


def fetch_daily_volume(host: str, pairs: list[tuple[str, str, int]], days: int,
                       pause: float) -> dict[tuple[str, str, int], float]:
    """Average items traded per day over the last `days` days, per (item, city, quality)."""
    by_city: dict[str, set[str]] = {}
    for item_id, city, _q in pairs:
        by_city.setdefault(city, set()).add(item_id)
    out: dict[tuple[str, str, int], float] = {}
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    for city, ids in by_city.items():
        for chunk in batches(sorted(ids)):
            q_ids = urllib.parse.quote(",".join(chunk), safe=",@")
            url = (f"{host}/api/v2/stats/history/{q_ids}.json"
                   f"?locations={urllib.parse.quote(city)}&time-scale=24")
            print(f"  volume {city} ({len(chunk)} items)", file=sys.stderr)
            for series in json.loads(http_get(url)):
                recent = [p for p in series.get("data", [])
                          if (now - parse_date(p["timestamp"])).days < days]
                key = (series["item_id"], series["location"], series["quality"])
                out[key] = sum(p["item_count"] for p in recent) / days
            time.sleep(pause)
    return out


# --------------------------------------------------------------- analysis --
def parse_date(s: str) -> datetime:
    return datetime.fromisoformat(s.replace("Z", ""))


def age_hours(s: str, now: datetime) -> float | None:
    if not s or s.startswith("0001"):
        return None
    return (now - parse_date(s)).total_seconds() / 3600


@dataclass
class Opportunity:
    kind: str          # "instant" = sell into a buy order, "order" = list a sell order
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


def walk_book(asks: list[dict], bids: list[dict], net_factor: float, *,
              max_units: int | None = None, budget: float | None = None) -> tuple[int, float, float]:
    """Match source sell orders (cheapest first) against destination prices.

    `bids` are destination buy-order levels (richest first) for instant trades;
    for listing trades pass a single synthetic level with your list price and the
    amount you expect to sell. Each unit is taken only while
    bid * net_factor > ask. Returns (units, cost, profit).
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
                now: datetime | None = None) -> None:
    now = now or datetime.now(timezone.utc).replace(tzinfo=None)
    for o in opps:
        src = books.get((o.item_id, o.buy_city, o.quality))
        dst = books.get((o.item_id, o.sell_city, o.quality))
        if not src or not dst:
            continue
        asks = fresh_levels(src.get("sell", []), max_age_h, now)
        if o.kind == "instant":
            bids = fresh_levels(dst.get("buy", []), max_age_h, now)
            net = 1 - fees.sales_tax
        else:
            # Listing: assume you can sell up to a day's volume at your list price.
            cap = int(o.daily_volume) if o.daily_volume else 1
            bids = [{"price": o.sell_price, "amount": max(cap, 1)}]
            net = 1 - fees.sales_tax - fees.setup_fee
        o.depth_units, o.depth_cost, o.depth_profit = walk_book(
            asks, bids, net, budget=budget, max_units=carry_cap(o.unit_weight, carry))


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
        o.route_zones = len(r.zones) - 2
        o.route_worst = r.worst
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
                        opps.append(Opportunity(
                            kind, item_id, names.get(item_id, ""), q, src, ask, dst,
                            int(price), round(profit, 1), round(roi, 4),
                            round(ask_age, 1), round(sell_age, 1), risky))
    opps.sort(key=lambda o: o.profit, reverse=True)
    return opps


# ------------------------------------------------------------------ output --
def print_table(opps: list[Opportunity], limit: int) -> None:
    if not opps:
        print("No opportunities matched the filters.")
        return
    hdr = (f"{'kind':7} {'item':34} {'q':>1} {'buy in':13} {'price':>9} "
           f"{'sell in':13} {'price':>9} {'profit':>8} {'roi':>5} {'age h':>7} {'vol/d':>5} "
           f"{'units':>5} {'total':>9} {'min':>4} {'route':>6} {'/min':>7}")
    print(hdr)
    print("-" * len(hdr))
    for o in opps[:limit]:
        label = (o.name or o.item_id)[:34]
        vol = "" if o.daily_volume is None else f"{o.daily_volume:.0f}"
        units = "" if o.depth_units is None else f"{o.depth_units}"
        total = "" if o.depth_profit is None else f"{o.depth_profit:,.0f}"
        mins = "" if o.route_min is None else f"{o.route_min:.0f}"
        route = o.route_worst or ("risky" if o.risky else "")
        per = "" if o.per_min is None else f"{o.per_min:,.0f}"
        print(f"{o.kind:7} {label:34} {o.quality:>1} {o.buy_city[:13]:13} {o.buy_price:>9,} "
              f"{o.sell_city[:13]:13} {o.sell_price:>9,} {o.profit:>8,.0f} "
              f"{o.roi:>5.0%} {o.buy_age_h:>3.0f}/{o.sell_age_h:<3.0f} {vol:>5} {units:>5} {total:>9} "
              f"{mins:>4} {route:>6} {per:>7}")
    print("\nmin = estimated one-way travel time. route = most dangerous zone on the way "
          "(red/black: you can lose your cargo; mists: no fixed road).\n"
          "/min = profit per minute of travel (whole order-book trip when --depth is used, else one unit).")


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
    p.add_argument("--sort", choices=["profit", "total", "per-min"], default=None,
                   help="ranking: per-unit profit (default), total trip profit, or profit per minute")
    p.add_argument("--no-route", action="store_true", help="skip route planning (no map download)")
    p.add_argument("--kind", choices=["instant", "order", "both"], default="both")
    p.add_argument("--max-age", type=float, default=6, help="max hours since each price was seen (default 6)")
    p.add_argument("--min-profit", type=float, default=2000, help="min silver profit per unit (default 2000)")
    p.add_argument("--min-roi", type=float, default=0.05, help="min profit / cost (default 0.05)")
    p.add_argument("--max-cost", type=float, help="skip items costing more than this per unit")
    p.add_argument("--volume", type=int, default=0, metavar="N",
                   help="look up 7-day average daily volume in the sell city for the top N results")
    p.add_argument("--depth", type=int, default=0, metavar="N",
                   help="check the live order book for the top N results and rank by total profit")
    p.add_argument("--budget", type=float, help="silver you can spend (caps cost and depth sizing)")
    p.add_argument("--top", type=int, default=40, help="rows to print (default 40)")
    p.add_argument("--csv", help="also write every match to this CSV file")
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
        if a.save_raw:
            with open(a.save_raw, "w", encoding="utf-8") as f:
                json.dump(rows, f)

    fees = Fees.for_account(premium=not a.no_premium)
    if a.budget:
        a.max_cost = min(a.max_cost or a.budget, a.budget)
    opps = find_opportunities(rows, names, fees, max_age_h=a.max_age, min_profit=a.min_profit,
                              min_roi=a.min_roi, max_cost=a.max_cost, allow_risky=a.risk != "safe")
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
            for o in opps:
                o.unit_weight = routing.weight_of(weights, o.item_id)

    if a.depth and opps and not a.from_raw:
        ranked = opps
        if a.sort == "per-min":
            ranked = sorted(opps, key=lambda o: o.per_min or 0, reverse=True)
        top = ranked[:a.depth]
        books = fetch_orderbooks(host, top, a.pause)
        apply_depth(top, books, fees, a.max_age, budget=a.budget, carry=a.carry)
        opps = [o for o in top if o.depth_profit]
        if planner:
            opps = apply_routes(opps, planner)  # refresh per-minute with real trip sizes
        a.sort = a.sort or "total"

    key = {"profit": lambda o: o.profit,
           "total": lambda o: o.depth_profit or 0,
           "per-min": lambda o: o.per_min or 0}[a.sort or "profit"]
    opps.sort(key=key, reverse=True)

    print_table(opps, a.top)
    if a.csv:
        write_csv(opps, a.csv)
        print(f"Wrote {len(opps)} rows to {a.csv}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
