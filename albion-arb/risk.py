"""Risk-adjusted expected profit for an Albion trade.

Every risk becomes a probability, and the trade is valued as

    EV = (1 - p_die) * [ p_ok * profit + (1 - p_ok) * (fallback - cost) ] - p_die * cost

p_ok   chance the deal is still there when you arrive (instant trades), or that
       your listing sells within the waiting horizon (order trades).
p_die  chance of losing the cargo on the road, from minutes spent per zone colour.
fallback  what you get if the deal is gone: dump the items into the best other
       buy order you know of, net of tax (or a salvage fraction of cost if none).

All the numbers in RiskModel are assumptions, not measured facts. They are
deliberately simple and easy to change; tune them as you learn the game.
"""
from __future__ import annotations

import math
import re
from dataclasses import dataclass, field


@dataclass
class RiskModel:
    # Instant trades: a buy order's expected life in hours when nobody else is
    # selling that item there. More trading activity shortens it.
    quote_life_h: float = 12.0
    activity_ref: float = 20.0      # units/day at which a quote's life halves
    # In a liquid market other buyers keep re-posting at about the same price, so
    # the *price level* survives even when the order you saw is gone.
    liquid_ref: float = 200.0       # units/day at which the level is 50% likely to be held
    level_life_h: float = 12.0      # how long a price level typically holds
    # Order trades: share of daily volume your listing captures, and how long you'll wait.
    # The game's sales count includes sales into buy orders, which a listing never gets,
    # and other sellers undercut you, so a quarter (like bid_fill_share). Uncalibrated.
    fill_share: float = 0.25
    horizon_h: float = 48.0
    # Chance per minute of losing your cargo, by zone colour. Guesses: red/black
    # depend heavily on time of day, your gear and how much you carry.
    hazard: dict[str, float] = field(default_factory=lambda: {
        "blue": 0.0, "yellow": 0.0005, "red": 0.01, "black": 0.03})
    mists_minutes: float = 15.0     # Brecilien: no fixed road, assume red-zone time
    salvage: float = 0.5            # fallback value as a share of cost if no other buyer
    bait_ratio: float = 1.6         # bid this far above the usual price looks like bait
    bait_penalty: float = 0.5       # multiply p_ok by this when it does
    spike_ratio: float = 1.3        # a sell price this far above the 30-day usual price is a spike that may fall back
    # The sell orders you plan to buy from can be gone too (someone bought them).
    ask_life_h: float = 12.0
    # Silver tied up in a trip or an unsold listing can't be used for the next
    # trade. Charge it at this return per day (your bankroll has been growing much
    # faster than this, so it is a conservative hurdle).
    hurdle_day: float = 0.02
    # Buy orders: share of an item's daily sales that go into buy orders and reach
    # yours (you outbid the best one by a silver, but others re-outbid you).
    bid_fill_share: float = 0.25
    # Sellers only dump into buy orders near the going price. Your order gets the full
    # share while it is within bid_near of the city's recent sale price; beyond that the
    # share shrinks by e for every further bid_decay below it.
    # Fast travel (the cities' Travel Planner), per item stack:
    #   ceil(unit_weight x quantity x travel_factor x 150 x server_multiplier) x route_distance
    # teleport_scale is the server multiplier (1 until we know the Americas value). About
    # teleport_minutes at the planner and loading, and no road to die on.
    teleport_minutes: float = 3.0
    # A same-market trade (buy order, then list there): no ride, but placing the order,
    # coming back to collect and listing take about as long as a fast-travel trip.
    local_minutes: float = 3.0
    teleport_scale: float = 1.0
    bid_near: float = 0.05
    bid_decay: float = 0.05


def p_quote_alive(model: RiskModel, age_h: float, travel_min: float, daily_volume: float | None) -> float:
    """Chance you can still sell at the price seen `age_h` ago, after the trip.

    Two ways that works: the very order you saw is still there (less likely the
    more others trade it), or, in a liquid market, buyers have re-posted at
    about the same price.
    """
    activity = daily_volume or 0.0
    hours = max(age_h, 0.0) + max(travel_min, 0.0) / 60
    same_order = math.exp(-hours / (model.quote_life_h / (1.0 + activity / model.activity_ref)))
    liquid = activity / (activity + model.liquid_ref)
    same_level = liquid * math.exp(-hours / model.level_life_h)
    return same_order + (1 - same_order) * same_level


def expected_share(mean: float, units: int) -> float:
    """E[min(N, units)] / units for N ~ Poisson(mean): the share of `units` that
    sell (or fill) when `mean` units' worth of trades come your way. Unsold units
    fall back to salvage, so this is the right weight for the profit."""
    if units <= 0 or mean <= 0:
        return 0.0
    if mean > 400:   # normal approximation (the exact sum underflows)
        sd = math.sqrt(mean)
        z = (units - mean) / sd
        phi = math.exp(-z * z / 2) / math.sqrt(2 * math.pi)
        tail = sd * phi + (mean - units) * (1 - 0.5 * math.erfc(-z / math.sqrt(2)))
        return min(max((mean - tail) / units, 0.0), 1.0)
    pmf, cdf, total = math.exp(-mean), 0.0, 0.0
    for k in range(units):
        cdf += pmf
        total += 1 - cdf          # P(N > k)
        pmf *= mean / (k + 1)
        if cdf > 1 - 1e-12:
            break
    return min(max(total / units, 0.0), 1.0)


def p_listing_sells(model: RiskModel, units: int, daily_volume: float | None,
                    hours: float | None = None) -> float:
    """Expected share of your listed units that sell within `hours` (default the horizon):
    sales come as a Poisson process at your share (fill_share) of the market's daily volume.
    After a buy order, pass the horizon less the fill wait: you list only once it fills."""
    rate_per_h = model.fill_share * (daily_volume or 0.0) / 24
    hours = model.horizon_h if hours is None else max(hours, 0.0)
    return expected_share(rate_per_h * hours, units)


def p_lose_cargo(model: RiskModel, minutes_by_level: dict[str, float]) -> float:
    exposure = sum(model.hazard.get(level, 0.0) * m for level, m in minutes_by_level.items())
    return 1.0 - math.exp(-exposure)


def looks_like_spike(model: RiskModel, sell_price: float, usual_price: float | None) -> bool:
    """The sell price is far above the item's usual (30-day median) price in that city:
    often a short buy-out or demand spike that falls back before a listing sells."""
    return bool(usual_price) and sell_price > model.spike_ratio * usual_price


def looks_like_bait(model: RiskModel, bid: float, usual_price: float | None, units: int | None) -> bool:
    """A single unit bid far above the usual trading price is a classic hauler trap."""
    return bool(usual_price) and bid > model.bait_ratio * usual_price and (units or 1) <= 2


def expected_value(p_ok: float, p_die: float, profit: float, cost: float, fallback: float) -> float:
    survive = p_ok * profit + (1 - p_ok) * (fallback - cost)
    return (1 - p_die) * survive - p_die * cost


def p_ask_alive(model: RiskModel, age_h: float) -> float:
    """Chance the sell orders you plan to buy from are still listed."""
    return math.exp(-max(age_h or 0.0, 0.0) / model.ask_life_h)


BID_KINDS = ("bid", "bidlist")   # place a buy order, then sell to a buy order / list


def exit_hours(model: RiskModel, kind: str, units: int, daily_volume: float | None) -> float | None:
    """Expected hours to sell every unit: 0 when you sell into buy orders, units / fill rate for a listing."""
    if kind in ("instant", "bid"):
        return 0.0
    rate = model.fill_share * (daily_volume or 0.0) / 24
    return units / rate if rate > 0 else None


def bid_reach(model: RiskModel, price: float | None, recent: float | None) -> float:
    """Share multiplier for a buy order at `price` where the item recently sold at `recent`.
    No recent price means no evidence anyone sells near your price: 0."""
    if not price or not recent:
        return 0.0
    below = 1 - price / recent
    return 1.0 if below <= model.bid_near else math.exp(-(below - model.bid_near) / model.bid_decay)


def bid_rate(model: RiskModel, buy_volume: float | None, price: float | None = None,
             recent: float | None = None) -> float:
    """Units an hour your buy order collects."""
    return model.bid_fill_share * (buy_volume or 0.0) / 24 * bid_reach(model, price, recent)


def fill_hours(model: RiskModel, units: int, rate: float) -> float | None:
    """Expected hours for your buy order to collect `units` at `rate` units an hour."""
    return units / rate if rate > 0 else None


def p_bid_fills(model: RiskModel, units: int, rate: float) -> float:
    """Expected share of your buy order that fills within the horizon (as for listings)."""
    return expected_share(rate * model.horizon_h, units)


def timing(model: RiskModel, kind: str, units: int, sell_volume: float | None,
           fill_rate: float = 0.0) -> tuple[float, float]:
    """(hours of silver tied up beyond the ride, hours of exposure to the sale price moving)."""
    exit_h = exit_hours(model, kind, units, sell_volume)
    exit_h = model.horizon_h if exit_h is None else exit_h
    fill_h = 0.0
    if kind in BID_KINDS:
        f = fill_hours(model, units, fill_rate)
        fill_h = model.horizon_h if f is None else min(f, model.horizon_h)
    lock = fill_h + (exit_h if kind in ("order", "bidlist") else 0.0)
    # A listing's price is exposed from now until it sells: for a buy order first, that
    # includes the wait for the order to fill (the listing price is set only then).
    swing = fill_h + min(exit_h, model.horizon_h) if kind in ("order", "bidlist") else 0.0
    return lock, swing


def busy_minutes(minutes: float, lock_h: float, cost: float, bankroll: float | None) -> float:
    """Minutes a trip keeps you or your silver busy: the ranking divides by this.

    At least your own active minutes (the ride, or placing and collecting orders).
    But silver tied up waiting for a buy order to fill or a listing to sell can't be
    used for anything else either: a trip that uses share s of your silver for H
    hours costs s x H hours of your whole bankroll. With little silver that, not
    your time, is what limits how much you can make in a day.
    """
    share = min(1.0, cost / bankroll) if bankroll else 1.0
    return max(minutes, share * (minutes + 60 * lock_h), 1.0)


def rank_value(ce: float, busy: float, minutes: float) -> float:
    """The ranking key: worth after risk per minute busy. A losing trip is divided by
    your active minutes only, so waiting longer never makes a loss look smaller."""
    return ce / busy if ce >= 0 else ce / max(minutes, 1.0)


def score(model: RiskModel, bankroll: float, *, kind: str, units: int, cost: float, profit: float,
          p_ok: float, p_ask: float, p_die: float, fallback: float, minutes: float,
          lock_h: float, swing_h: float, volatility: float | None, miss_loss: float = 0.0) -> tuple[float, float]:
    """(expected silver, risk-adjusted silver) for one trip.

    Outcomes:
      the entry doesn't happen: the sell orders you came to buy are gone, or your
        buy order doesn't fill (p_ask)                -> -miss_loss (a buy order's setup fee)
      cargo lost on the road                          -> -cost
      the exit works                                  -> profit, and a listing's price can
                                                         drift by +-volatility*sqrt(days to sell)
      the exit is gone / doesn't sell                 -> fallback - cost
    minus the hurdle charge on the silver tied up for the ride plus `lock_h` hours.

    The risk-adjusted value is the certainty equivalent under log utility of your
    bankroll (the Kelly criterion): the sure amount you should value the trip at.
    It is close to the expectation for small bets and much lower when one bad
    outcome would wipe out a large share of your silver, so it never ranks a
    likely-but-ruinous trip above a safe one.
    """
    W = max(bankroll, cost, 1.0)
    days_locked = (max(minutes, 0.0) / 60 + lock_h) / 24
    charge = p_ask * cost * model.hurdle_day * days_locked
    swing = 0.0
    if swing_h > 0:
        swing = (volatility or 0.1) * math.sqrt(max(swing_h / 24, 1 / 24)) * (cost + profit)
    live = (1 - p_die)
    outcomes = [(1 - p_ask, -miss_loss), (p_ask * p_die, -cost),
                (p_ask * live * (1 - p_ok), fallback - cost)]
    if swing:
        outcomes += [(p_ask * live * p_ok / 2, profit + swing), (p_ask * live * p_ok / 2, profit - swing)]
    else:
        outcomes.append((p_ask * live * p_ok, profit))
    ev = sum(p * x for p, x in outcomes) - charge
    log_growth = sum(p * math.log(max(1 + x / W, 1e-9)) for p, x in outcomes if p > 0)
    ce = W * (math.exp(log_growth) - 1) - charge
    return ev, ce


# Royal cities sit in a ring: each neighbours two others (distance 1); the rest are distance 2.
ROYAL_RING = ["Thetford", "Fort Sterling", "Lymhurst", "Bridgewatch", "Martlock"]
TELEPORT_CITIES = set(ROYAL_RING) | {"Brecilien"}
# Resources, journals and luxury goods use a higher, tier-dependent travel factor. The scan reads
# it from the game data (items.xml fasttravelfactor); without that, their fee is unknown.
_UNKNOWN_FACTOR = re.compile(r"_(ORE|WOOD|HIDE|FIBER|ROCK|METALBAR|PLANKS|LEATHER|CLOTH|STONEBLOCK)"
                             r"(_LEVEL\d)?(@\d)?$|JOURNAL|TREASURE|ARTEFACT|_RELIC|_SOUL|_RUNE|_SHARD")


def teleport_distance(src: str, dst: str) -> int | None:
    if src not in TELEPORT_CITIES or dst not in TELEPORT_CITIES or src == dst:
        return None
    if src in ROYAL_RING and dst in ROYAL_RING:
        i, j = ROYAL_RING.index(src), ROYAL_RING.index(dst)
        return 1 if (i - j) % 5 in (1, 4) else 2
    return 2


def teleport_fee(model: RiskModel, item_id: str, unit_weight: float | None, units: int,
                 src: str, dst: str, factor: float | None = None) -> float | None:
    """Travel Planner fee for one stack of `units` from src to dst, or None if unknown:
    ceil(unit_weight x quantity x travel_factor x 150 x server_multiplier) x route_distance."""
    dist = teleport_distance(src, dst)
    factor = factor if factor is not None else travel_factor(item_id)
    if dist is None or factor is None or not unit_weight or unit_weight <= 0 or units <= 0:
        return None
    return math.ceil(unit_weight * units * factor * 150 * model.teleport_scale) * dist


def travel_factor(item_id: str) -> float | None:
    """Fallback when the game data's factor wasn't loaded: 1 for equipment and most items,
    None (unknown) for resources, journals and luxury goods."""
    return None if _UNKNOWN_FACTOR.search(item_id) else 1.0
