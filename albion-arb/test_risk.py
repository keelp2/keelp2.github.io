"""Offline tests for risk.py and its use in arb.py. Run: python3 -m unittest test_risk.py"""
import math
import unittest

import arb
import risk


class Probabilities(unittest.TestCase):
    def setUp(self):
        self.m = risk.RiskModel()

    def test_quote_survival_falls_with_age_travel_and_activity(self):
        fresh = risk.p_quote_alive(self.m, 0, 0, 0)
        self.assertEqual(fresh, 1.0)
        old = risk.p_quote_alive(self.m, 6, 0, 0)
        self.assertAlmostEqual(old, math.exp(-0.5))
        travel = risk.p_quote_alive(self.m, 6, 60, 0)
        self.assertTrue(fresh > old > travel)
        # Some activity: the order you saw dies faster, few re-posts to save you.
        busy = risk.p_quote_alive(self.m, 6, 60, 20)
        self.assertLess(busy, travel)

    def test_liquid_markets_keep_their_price_level(self):
        thin = risk.p_quote_alive(self.m, 1, 10, 40)
        liquid = risk.p_quote_alive(self.m, 1, 10, 10_000)
        self.assertGreater(liquid, 0.85)
        self.assertGreater(liquid, thin)

    def test_listing_sells_faster_with_volume_and_fewer_units(self):
        none = risk.p_listing_sells(self.m, 5, 0)
        some = risk.p_listing_sells(self.m, 5, 10)
        fewer = risk.p_listing_sells(self.m, 1, 10)
        self.assertEqual(none, 0.0)
        self.assertTrue(0 < some < fewer < 1)

    def test_cargo_loss_by_zone(self):
        self.assertEqual(risk.p_lose_cargo(self.m, {"blue": 30}), 0.0)
        self.assertAlmostEqual(risk.p_lose_cargo(self.m, {"red": 10}), 1 - math.exp(-0.1))
        self.assertGreater(risk.p_lose_cargo(self.m, {"black": 10}),
                           risk.p_lose_cargo(self.m, {"red": 10}))

    def test_bait(self):
        self.assertTrue(risk.looks_like_bait(self.m, 4900, 3000, 2))
        self.assertFalse(risk.looks_like_bait(self.m, 4900, 3000, 20))   # deep: real demand
        self.assertFalse(risk.looks_like_bait(self.m, 3500, 3000, 1))    # close to usual
        self.assertFalse(risk.looks_like_bait(self.m, 4900, None, 1))    # no history

    def test_expected_value(self):
        # Certain deal, safe road: EV is the profit.
        self.assertEqual(risk.expected_value(1, 0, 500, 1000, 900), 500)
        # Deal gone for sure: you eat cost minus fallback.
        self.assertEqual(risk.expected_value(0, 0, 500, 1000, 900), -100)
        # Certain death: you lose the cost.
        self.assertEqual(risk.expected_value(1, 1, 500, 1000, 900), -1000)


class Scoring(unittest.TestCase):
    def opp(self, **kw):
        o = arb.Opportunity("instant", "T5_HEAD", "Helmet", 1, "Thetford", 1000, "Lymhurst", 2000,
                            840.0, 0.84, 1.0, 1.0, False)
        for k, v in kw.items():
            setattr(o, k, v)
        return o

    def test_safe_fresh_trade_keeps_most_of_its_profit(self):
        o = self.opp(route_min=10, route_worst="yellow", min_by_level={"yellow": 10},
                     fallback_net=900, depth_units=2, depth_cost=2000, depth_profit=1680)
        arb.apply_risk([o], risk.RiskModel())
        self.assertGreater(o.ev, 1000)
        self.assertLess(o.ev, 1680)
        self.assertAlmostEqual(o.ev_min, round(o.ce / 10, 1), places=0)
        self.assertLessEqual(o.ce, o.ev)

    def test_red_route_and_bait_cut_the_score(self):
        safe = self.opp(route_min=10, min_by_level={"yellow": 10}, fallback_net=900)
        red = self.opp(route_min=10, min_by_level={"red": 10}, fallback_net=900)
        bait = self.opp(route_min=10, min_by_level={"yellow": 10}, fallback_net=900,
                        usual_price=1000, depth_units=1, depth_cost=1000, depth_profit=840)
        arb.apply_risk([safe, red, bait], risk.RiskModel())
        self.assertTrue(bait.bait)
        self.assertGreater(safe.ev, red.ev)
        self.assertGreater(safe.ev, bait.ev)

    def test_fallback_is_where_you_stand_or_where_you_bought(self):
        now = arb.parse_date("2026-12-18T12:00:00")
        fresh = "2026-12-18T11:00:00"
        cities = {"Lymhurst": {"buy_price_max": 2000, "buy_price_max_date": fresh},
                  "Thetford": {"buy_price_max": 800, "buy_price_max_date": fresh},
                  "Martlock": {"buy_price_max": 3000, "buy_price_max_date": fresh},
                  "Black Market": {"buy_price_max": 5000, "buy_price_max_date": fresh}}
        # Instant: the target order is assumed gone, so only the source city counts.
        self.assertEqual(arb.fallback_bid(cities, "Thetford", "Lymhurst", "instant", now, 6), 800)
        # Listing: you can dump into the destination's own buy order.
        self.assertEqual(arb.fallback_bid(cities, "Thetford", "Lymhurst", "order", now, 6), 2000)
        # Never a third city or the Black Market.
        self.assertEqual(arb.fallback_bid(cities, "Thetford", "Black Market", "instant", now, 6), 800)

    def test_fallback_never_beats_the_plan(self):
        rows = [{"item_id": "T4_X", "city": "Lymhurst", "quality": 1,
                 "sell_price_min": 1000, "sell_price_min_date": "2026-12-18T11:00:00",
                 "buy_price_max": 5000, "buy_price_max_date": "2026-12-18T11:00:00"},
                {"item_id": "T4_X", "city": "Fort Sterling", "quality": 1,
                 "sell_price_min": 1300, "sell_price_min_date": "2026-12-18T11:00:00",
                 "buy_price_max": 0, "buy_price_max_date": arb.EMPTY_DATE}]
        opps = arb.find_opportunities(rows, {}, arb.Fees(0.04), max_age_h=6, min_profit=0, min_roi=0,
                                      max_cost=None, now=arb.parse_date("2026-12-18T12:00:00"))
        for o in opps:
            self.assertLessEqual(o.fallback_net, o.profit + o.buy_price + 1e-6)


class Score(unittest.TestCase):
    M = risk.RiskModel()

    def s(self, W=100_000, **kw):
        args = dict(kind="instant", units=1, cost=10_000, profit=2_000, p_ok=1.0, p_ask=1.0, p_die=0.0,
                    fallback=9_000, minutes=10, lock_h=0.0, swing_h=0.0, volatility=0.1)
        args.update(kw)
        return risk.score(self.M, W, **args)

    def test_sure_small_trade_is_worth_its_profit_less_hurdle(self):
        ev, ce = self.s()
        self.assertAlmostEqual(ev, ce, delta=1)
        self.assertAlmostEqual(ev, 2000 - 10_000 * 0.02 * 10 / 60 / 24, delta=0.01)

    def test_gone_asks_mean_no_trade(self):
        self.assertEqual(self.s(p_ask=0.0), (0.0, 0.0))

    def test_log_utility_ranks_ruin_below_safe_even_at_higher_ev(self):
        # Bet almost all your silver at 30% death for a big profit, vs a sure small one.
        risky = self.s(W=100_000, cost=95_000, profit=60_000, p_die=0.3)
        safe = self.s(W=100_000)
        self.assertGreater(risky[0], safe[0])      # higher plain expectation
        self.assertLess(risky[1], safe[1])         # but worth less to you

    def test_listing_price_swing_and_lockup_cost_more_than_instant(self):
        inst = self.s()
        lst = self.s(kind="order", lock_h=24.0, swing_h=24.0, volatility=0.2)
        self.assertLess(lst[1], inst[1])
        self.assertLess(lst[0], inst[0])


class BuyOrders(unittest.TestCase):
    rows = [
        # Martlock: best buy order 1,000, cheapest sell 1,300. Bridgewatch buys at 1,200.
        {"item_id": "T5_LEATHER", "city": "Martlock", "quality": 1, "sell_price_min": 1300,
         "sell_price_min_date": "2026-12-18T11:00:00", "buy_price_max": 1000, "buy_price_max_date": "2026-12-18T11:00:00"},
        {"item_id": "T5_LEATHER", "city": "Bridgewatch", "quality": 1, "sell_price_min": 1400,
         "sell_price_min_date": "2026-12-18T11:00:00", "buy_price_max": 1200, "buy_price_max_date": "2026-12-18T11:00:00"},
    ]
    now = arb.datetime(2026, 12, 18, 12, 0)

    def find(self):
        fees = arb.Fees.for_account(premium=False)
        return arb.find_opportunities(self.rows, {"T5_LEATHER": "Leather"}, fees, max_age_h=4, min_profit=1,
                                      min_roi=0.01, max_cost=None, now=self.now, allow_risky=False)

    def test_buy_order_trade_found_where_taking_the_ask_loses(self):
        opps = self.find()
        kinds = {(o.kind, o.buy_city, o.sell_city) for o in opps}
        self.assertIn(("bid", "Martlock", "Bridgewatch"), kinds)
        self.assertNotIn(("instant", "Martlock", "Bridgewatch"), kinds)   # 1,300 ask vs 1,104 net
        o = next(o for o in opps if o.kind == "bid")
        self.assertEqual(o.order_price, 1001)
        self.assertAlmostEqual(o.profit, 1200 * 0.92 - 1001 * 1.025, places=0)

    def test_no_volume_means_no_fill_and_no_value(self):
        o = next(o for o in self.find() if o.kind == "bid")
        o.route_min, o.min_by_level = 10, {"yellow": 10}
        o.buy_volume, o.daily_volume = 0, 100
        arb.apply_risk([o], risk.RiskModel(), 100_000)
        self.assertEqual(o.p_fill, 0)
        self.assertLessEqual(o.ce, 0)

    def test_slow_fill_ranks_below_fast_fill(self):
        fast, slow = [next(o for o in self.find() if o.kind == "bid") for _ in range(2)]
        for o, v in ((fast, 500), (slow, 5)):
            o.route_min, o.min_by_level, o.buy_volume, o.daily_volume = 10, {"yellow": 10}, v, 200
            o.buy_recent = 1050
            o.depth_units, o.depth_cost, o.depth_profit = 10, 10 * o.buy_price, 10 * o.profit
        arb.apply_risk([fast, slow], risk.RiskModel(), 100_000)
        self.assertGreater(fast.ev_min, slow.ev_min)
        self.assertLess(fast.fill_h, slow.fill_h)

    def test_depth_reprices_from_live_book_and_caps_by_fill_volume(self):
        o = next(o for o in self.find() if o.kind == "bid")
        o.buy_volume, o.buy_recent = 40, 1050   # 0.25 x 40 x 2 days = 20 units at most
        t = "2026-12-18T11:30:00"
        books = {("T5_LEATHER", "Martlock", 1): {"sell": [{"price": 1300, "amount": 5, "updated_at": t}],
                                                  "buy": [{"price": 1010, "amount": 50, "updated_at": t}]},
                 ("T5_LEATHER", "Bridgewatch", 1): {"sell": [], "buy": [{"price": 1200, "amount": 100, "updated_at": t}]}}
        arb.apply_depth([o], books, arb.Fees.for_account(premium=False), 4, now=self.now)
        self.assertEqual(o.order_price, 1011)
        self.assertEqual(o.depth_units, 20)


class BidReach(unittest.TestCase):
    M = risk.RiskModel()

    def test_near_market_gets_full_share_lowball_gets_none(self):
        self.assertEqual(risk.bid_reach(self.M, 990, 1000), 1.0)
        self.assertLess(risk.bid_reach(self.M, 800, 1000), 0.05)
        self.assertLess(risk.bid_reach(self.M, 3246, 33000), 1e-6)
        self.assertEqual(risk.bid_reach(self.M, 1000, None), 0.0)


class Teleport(unittest.TestCase):
    M = risk.RiskModel()

    def test_ring_distances(self):
        self.assertEqual(risk.teleport_distance("Martlock", "Bridgewatch"), 1)
        self.assertEqual(risk.teleport_distance("Martlock", "Thetford"), 1)
        self.assertEqual(risk.teleport_distance("Martlock", "Lymhurst"), 2)
        self.assertEqual(risk.teleport_distance("Lymhurst", "Brecilien"), 2)
        self.assertIsNone(risk.teleport_distance("Martlock", "Caerleon"))

    def test_fee_is_150_per_kg_times_distance_and_unknown_for_resources(self):
        self.assertEqual(risk.teleport_fee(self.M, "T5_HEAD_LEATHER_SET2", 2.0, 5, "Martlock", "Bridgewatch"), 1500)
        self.assertEqual(risk.teleport_fee(self.M, "T5_HEAD_LEATHER_SET2", 2.0, 5, "Martlock", "Lymhurst"), 3000)
        self.assertIsNone(risk.teleport_fee(self.M, "T6_LEATHER", 1.0, 5, "Martlock", "Bridgewatch"))
        self.assertIsNone(risk.teleport_fee(self.M, "T6_METALBAR@1", 1.0, 5, "Martlock", "Bridgewatch"))
        self.assertIsNone(risk.teleport_fee(self.M, "T5_BAG", None, 5, "Martlock", "Bridgewatch"))

    def test_teleport_chosen_when_it_ranks_higher_per_minute(self):
        o = arb.Opportunity("instant", "T5_HEAD", "Helmet", 1, "Thetford", 1000, "Martlock", 2000,
                            840.0, 0.84, 1.0, 1.0, False)
        o.route_min, o.min_by_level, o.unit_weight, o.fallback_net = 20, {"yellow": 20}, 1.0, 900
        arb.apply_risk([o], risk.RiskModel(), 100_000)
        self.assertEqual(o.travel, "teleport")
        self.assertEqual(o.tp_fee, 150)
        heavy = arb.Opportunity("instant", "T5_HEAD", "Helmet", 1, "Thetford", 1000, "Martlock", 2000,
                                840.0, 0.84, 1.0, 1.0, False)
        heavy.route_min, heavy.min_by_level, heavy.unit_weight, heavy.fallback_net = 20, {"yellow": 20}, 10.0, 900
        arb.apply_risk([heavy], risk.RiskModel(), 100_000)
        self.assertEqual(heavy.travel, "ride")     # 1,500 fee > 840 profit


if __name__ == "__main__":
    unittest.main()


class ExpectedShare(unittest.TestCase):
    def test_matches_poisson(self):
        import risk
        self.assertAlmostEqual(risk.expected_share(0.5, 1), 1 - math.exp(-0.5), places=6)
        self.assertAlmostEqual(risk.expected_share(20, 20), 0.911, places=2)
        self.assertEqual(risk.expected_share(0, 5), 0.0)
        # both branches agree near the switch
        self.assertAlmostEqual(risk.expected_share(399.9, 400), risk.expected_share(400.1, 400), places=2)

    def test_more_units_sell_a_smaller_share(self):
        import risk
        self.assertGreater(risk.expected_share(10, 5), risk.expected_share(10, 20))


class PriceSpike(unittest.TestCase):
    def test_spike_far_above_usual(self):
        m = risk.RiskModel()
        # Uncommon Cured Leather, Lymhurst Dec 2026: listed ~3,478 against a usual ~2,150.
        self.assertTrue(risk.looks_like_spike(m, 3478, 2150))
        self.assertFalse(risk.looks_like_spike(m, 2400, 2150))
        self.assertFalse(risk.looks_like_spike(m, 3478, None))


class BusyMinutes(unittest.TestCase):
    """Rank by minutes your silver is busy, not just your own minutes."""

    def test_all_your_silver_tied_up_counts_the_whole_wait(self):
        self.assertAlmostEqual(risk.busy_minutes(3, 10, 160_000, 160_000), 3 + 600)

    def test_a_small_trip_counts_only_its_share(self):
        self.assertAlmostEqual(risk.busy_minutes(3, 10, 16_000, 160_000), 0.1 * 603)

    def test_never_less_than_your_own_time(self):
        self.assertEqual(risk.busy_minutes(10, 0.1, 1_000, 160_000), 10)

    def test_quick_trip_beats_slow_one_for_similar_profit(self):
        slow = risk.rank_value(22_500, risk.busy_minutes(3, 11, 163_000, 164_000), 3)    # buy order, ~11 h
        quick = risk.rank_value(24_600, risk.busy_minutes(10, 0.7, 163_000, 164_000), 10)  # ride and list, ~1 h
        self.assertGreater(quick, slow)

    def test_a_loss_is_not_shrunk_by_waiting(self):
        self.assertEqual(risk.rank_value(-600, 600, 3), -200)
