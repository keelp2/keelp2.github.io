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
        self.assertAlmostEqual(o.ev_min, round(o.ev / 10, 1), places=0)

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


if __name__ == "__main__":
    unittest.main()
