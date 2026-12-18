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
    fill_share: float = 0.5
    horizon_h: float = 48.0
    # Chance per minute of losing your cargo, by zone colour. Guesses: red/black
    # depend heavily on time of day, your gear and how much you carry.
    hazard: dict[str, float] = field(default_factory=lambda: {
        "blue": 0.0, "yellow": 0.0005, "red": 0.01, "black": 0.03})
    mists_minutes: float = 15.0     # Brecilien: no fixed road, assume red-zone time
    salvage: float = 0.5            # fallback value as a share of cost if no other buyer
    bait_ratio: float = 1.6         # bid this far above the usual price looks like bait
    bait_penalty: float = 0.5       # multiply p_ok by this when it does
    # The sell orders you plan to buy from can be gone too (someone bought them).
    ask_life_h: float = 12.0
    # Silver tied up in a trip or an unsold listing can't be used for the next
    # trade. Charge it at this return per day (your bankroll has been growing much
    # faster than this, so it is a conservative hurdle).
    hurdle_day: float = 0.02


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


def p_listing_sells(model: RiskModel, units: int, daily_volume: float | None) -> float:
    """Chance your listed units sell within the horizon, treating sales as a Poisson process."""
    rate_per_h = model.fill_share * (daily_volume or 0.0) / 24
    if units <= 0:
        return 0.0
    return 1.0 - math.exp(-rate_per_h * model.horizon_h / units)


def p_lose_cargo(model: RiskModel, minutes_by_level: dict[str, float]) -> float:
    exposure = sum(model.hazard.get(level, 0.0) * m for level, m in minutes_by_level.items())
    return 1.0 - math.exp(-exposure)


def looks_like_bait(model: RiskModel, bid: float, usual_price: float | None, units: int | None) -> bool:
    """A single unit bid far above the usual trading price is a classic hauler trap."""
    return bool(usual_price) and bid > model.bait_ratio * usual_price and (units or 1) <= 2


def expected_value(p_ok: float, p_die: float, profit: float, cost: float, fallback: float) -> float:
    survive = p_ok * profit + (1 - p_ok) * (fallback - cost)
    return (1 - p_die) * survive - p_die * cost


def p_ask_alive(model: RiskModel, age_h: float) -> float:
    """Chance the sell orders you plan to buy from are still listed."""
    return math.exp(-max(age_h or 0.0, 0.0) / model.ask_life_h)


def exit_hours(model: RiskModel, kind: str, units: int, daily_volume: float | None) -> float | None:
    """Expected hours to sell every unit: 0 for an instant trade, units / fill rate for a listing."""
    if kind == "instant":
        return 0.0
    rate = model.fill_share * (daily_volume or 0.0) / 24
    return units / rate if rate > 0 else None


def score(model: RiskModel, bankroll: float, *, kind: str, units: int, cost: float, profit: float,
          p_ok: float, p_ask: float, p_die: float, fallback: float, minutes: float,
          exit_h: float | None, volatility: float | None) -> tuple[float, float]:
    """(expected silver, risk-adjusted silver) for one trip.

    Outcomes:
      the sell orders you came to buy are gone  -> 0 (you just don't trade)
      cargo lost on the road                     -> -cost
      deal there (instant) / listing sells       -> profit, and for a listing the price can
                                                    drift by +-volatility*sqrt(days to sell)
      deal gone / listing doesn't sell           -> fallback - cost
    minus the hurdle charge on the silver tied up while riding and selling.

    The risk-adjusted value is the certainty equivalent under log utility of your
    bankroll (the Kelly criterion): the sure amount you should value the trip at.
    It is close to the expectation for small bets and much lower when one bad
    outcome would wipe out a large share of your silver, so it never ranks a
    likely-but-ruinous trip above a safe one.
    """
    W = max(bankroll, cost, 1.0)
    days_locked = (max(minutes, 0.0) / 60 + (exit_h if exit_h is not None else model.horizon_h)
                   * (kind != "instant")) / 24
    charge = p_ask * cost * model.hurdle_day * days_locked
    swing = 0.0
    if kind != "instant":
        days = min(exit_h if exit_h is not None else model.horizon_h, model.horizon_h) / 24
        swing = (volatility or 0.1) * math.sqrt(max(days, 1 / 24)) * (cost + profit)
    live = (1 - p_die)
    outcomes = [(1 - p_ask, 0.0), (p_ask * p_die, -cost),
                (p_ask * live * (1 - p_ok), fallback - cost)]
    if swing:
        outcomes += [(p_ask * live * p_ok / 2, profit + swing), (p_ask * live * p_ok / 2, profit - swing)]
    else:
        outcomes.append((p_ask * live * p_ok, profit))
    ev = sum(p * x for p, x in outcomes) - charge
    log_growth = sum(p * math.log(max(1 + x / W, 1e-9)) for p, x in outcomes if p > 0)
    ce = W * (math.exp(log_growth) - 1) - charge
    return ev, ce
