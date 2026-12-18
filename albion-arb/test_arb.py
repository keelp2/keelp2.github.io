"""Offline tests for arb.py. Run: python3 -m unittest test_arb.py"""
import unittest
from datetime import datetime

import arb

NOW = datetime(2026, 12, 18, 12, 0, 0)
FRESH = "2026-12-18T11:00:00"
STALE = "2026-12-17T00:00:00"
EMPTY = arb.EMPTY_DATE


def row(city, sell_min=0, sell_date=EMPTY, buy_max=0, buy_date=EMPTY, item="T4_BAG", q=1):
    return {"item_id": item, "city": city, "quality": q,
            "sell_price_min": sell_min, "sell_price_min_date": sell_date,
            "buy_price_max": buy_max, "buy_price_max_date": buy_date}


def find(rows, **kw):
    opts = dict(max_age_h=6, min_profit=0, min_roi=0, max_cost=None, now=NOW)
    opts.update(kw)
    return arb.find_opportunities(rows, {"T4_BAG": "Adept's Bag"}, arb.Fees(0.04), **opts)


class FeeMath(unittest.TestCase):
    def test_instant_profit_after_sales_tax(self):
        rows = [row("Martlock", sell_min=10_000, sell_date=FRESH),
                row("Lymhurst", buy_max=12_000, buy_date=FRESH)]
        [o] = [o for o in find(rows) if o.kind == "instant"]
        self.assertEqual((o.buy_city, o.sell_city), ("Martlock", "Lymhurst"))
        self.assertAlmostEqual(o.profit, 12_000 * 0.96 - 10_000)  # 1520

    def test_order_profit_includes_setup_fee_and_undercut(self):
        rows = [row("Martlock", sell_min=10_000, sell_date=FRESH),
                row("Lymhurst", sell_min=13_001, sell_date=FRESH)]
        rows.append(row("Thetford", buy_max=9_000, buy_date=FRESH))
        [o] = [o for o in find(rows) if o.kind == "order" and o.sell_city == "Lymhurst"]
        self.assertEqual(o.sell_price, 13_000)
        self.assertAlmostEqual(o.profit, round(13_000 * (1 - 0.04 - 0.025) - 10_000, 1))

    def test_joke_listings_are_ignored(self):
        rows = [row("Martlock", sell_min=10_000, sell_date=FRESH),
                row("Thetford", sell_min=10_500, sell_date=FRESH),
                row("Bridgewatch", sell_min=11_000, sell_date=FRESH),
                row("Lymhurst", sell_min=99_999_995, sell_date=FRESH),
                row("Thetford", buy_max=9_000, buy_date=FRESH)]
        self.assertTrue(all(o.sell_city != "Lymhurst" for o in find(rows)))

    def test_non_premium_tax(self):
        self.assertEqual(arb.Fees.for_account(premium=False).sales_tax, 0.08)


class Filters(unittest.TestCase):
    def test_stale_prices_are_skipped(self):
        rows = [row("Martlock", sell_min=10_000, sell_date=STALE),
                row("Lymhurst", buy_max=20_000, buy_date=FRESH)]
        self.assertEqual(find(rows), [])

    def test_missing_prices_are_skipped(self):
        rows = [row("Martlock"), row("Lymhurst", buy_max=20_000, buy_date=FRESH)]
        self.assertEqual(find(rows), [])

    def test_cannot_buy_from_black_market_or_list_orders_there(self):
        rows = [row("Black Market", sell_min=1, sell_date=FRESH, buy_max=50_000, buy_date=FRESH),
                row("Martlock", sell_min=10_000, sell_date=FRESH)]
        opps = find(rows)
        self.assertTrue(all(o.buy_city != "Black Market" for o in opps))
        self.assertEqual([(o.kind, o.sell_city, o.risky) for o in opps],
                         [("instant", "Black Market", True)])

    def test_safe_only_drops_risky_routes(self):
        rows = [row("Martlock", sell_min=10_000, sell_date=FRESH),
                row("Black Market", buy_max=50_000, buy_date=FRESH)]
        self.assertEqual(find(rows, allow_risky=False), [])

    def test_qualities_are_not_mixed(self):
        rows = [row("Martlock", sell_min=10_000, sell_date=FRESH, q=1),
                row("Lymhurst", buy_max=20_000, buy_date=FRESH, q=4)]
        self.assertEqual(find(rows), [])

    def test_min_roi_and_max_cost(self):
        rows = [row("Martlock", sell_min=10_000, sell_date=FRESH),
                row("Lymhurst", buy_max=11_000, buy_date=FRESH)]
        self.assertEqual(find(rows, min_roi=0.10), [])
        self.assertEqual(find(rows, max_cost=5_000), [])


class Items(unittest.TestCase):
    def test_parse_and_filter(self):
        text = ("   1: UNIQUE_HIDEOUT     : Hideout Construction Kit\n"
                "   2: T4_BAG             : Adept's Bag\n"
                "   3: T4_BAG@1           : Adept's Bag\n"
                "   4: T3_BAG             : Journeyman's Bag\n"
                "   5: T5_SKIN_X          : Skin\n")
        items = arb.parse_items(text)
        self.assertEqual(items["T4_BAG"], "Adept's Bag")
        self.assertEqual(arb.filter_items(items, {4, 5}, None, arb.DEFAULT_EXCLUDE),
                         ["T4_BAG", "T4_BAG@1"])

    def test_batches_respect_length(self):
        ids = [f"T4_ITEM_{i:04d}" for i in range(1000)]
        chunks = list(arb.batches(ids, max_chars=300))
        self.assertEqual(sum(len(c) for c in chunks), 1000)
        self.assertTrue(all(len(",".join(c)) <= 300 for c in chunks))


class Depth(unittest.TestCase):
    def test_walk_book_stops_when_margin_gone(self):
        asks = [{"price": 100, "amount": 3}, {"price": 120, "amount": 5}, {"price": 200, "amount": 9}]
        bids = [{"price": 150, "amount": 4}, {"price": 130, "amount": 10}]
        units, cost, profit = arb.walk_book(asks, bids, 1.0)
        # 3 @100 vs 150, 1 @120 vs 150, 4 @120 vs 130; 200 > 130 stops it
        self.assertEqual((units, cost, profit), (8, 3 * 100 + 5 * 120, 3 * 50 + 30 + 4 * 10))

    def test_walk_book_budget(self):
        asks = [{"price": 1000, "amount": 10}]
        bids = [{"price": 2000, "amount": 10}]
        self.assertEqual(arb.walk_book(asks, bids, 0.96, budget=3000)[0], 3)


class Limits(unittest.TestCase):
    def test_limiter_waits_when_window_is_full(self):
        import json, os, tempfile, time
        from unittest import mock
        with tempfile.TemporaryDirectory() as d:
            lim = arb.RateLimiter(os.path.join(d, "rl.json"))
            now = time.time()
            # 80 calls in the last minute: the next one must wait for the oldest to age out.
            with open(lim.path, "w") as f:
                json.dump([now - 30 + i * 0.1 for i in range(80)], f)
            slept = []
            with mock.patch.object(arb.time, "sleep", side_effect=lambda s: slept.append(s) or
                                   mock.patch.object(arb.time, "time", return_value=now + 100).start()):
                lim.acquire()
            mock.patch.stopall()
            self.assertTrue(slept and 29 <= slept[0] <= 32)

    def test_limiter_records_calls(self):
        import json, os, tempfile
        with tempfile.TemporaryDirectory() as d:
            lim = arb.RateLimiter(os.path.join(d, "rl.json"))
            for _ in range(3):
                lim.acquire()
            self.assertEqual(len(json.load(open(lim.path))), 3)


class Http(unittest.TestCase):
    def test_decodes_gzip_and_deflate(self):
        import gzip, zlib
        self.assertEqual(arb._decode(gzip.compress(b"[1]"), "gzip"), "[1]")
        self.assertEqual(arb._decode(zlib.compress(b"[2]"), "deflate"), "[2]")
        self.assertEqual(arb._decode(b"[3]", ""), "[3]")




class TestFills(unittest.TestCase):
    def test_fills_replay_to_the_same_totals(self):
        fills = []
        asks = [{"price": 100, "amount": 3}, {"price": 120, "amount": 5}]
        bids = [{"price": 200, "amount": 4}, {"price": 150, "amount": 10}]
        units, cost, profit = arb.walk_book(asks, bids, 0.9, fills=fills)
        self.assertEqual(sum(f[0] for f in fills), units)
        self.assertAlmostEqual(sum(f[0] * f[1] for f in fills), cost)
        self.assertAlmostEqual(sum(f[0] * f[2] for f in fills), profit, places=0)




class TestListingSlippage(unittest.TestCase):
    def test_ladder_falls_with_size_and_stops_at_your_two_days(self):
        lv = arb.listing_ladder(1000, 200, 0.1)
        prices = [l["price"] for l in lv]
        self.assertEqual(prices, sorted(prices, reverse=True))
        self.assertLess(prices[-1], 1000)
        # stops at your share (0.25) of two days' volume: 100 units
        self.assertEqual(sum(l["amount"] for l in lv), 100)
        # last unit (q = V/2) is about 0.1 * sqrt(0.5) below
        self.assertAlmostEqual(prices[-1] / 1000, 1 - 0.1 * (0.5 ** 0.5), delta=0.01)

    def test_no_volume_means_one_unit(self):
        self.assertEqual(arb.listing_ladder(1000, 0, 0.1), [{"price": 1000, "amount": 1}])

    def test_no_impact_keeps_list_price(self):
        self.assertTrue(all(l["price"] == 1000 for l in arb.listing_ladder(1000, 30, 0.2, impact=0)))

    def test_slippage_shrinks_the_listing_trip(self):
        asks = [{"price": 700, "amount": 1000}]
        flat = arb.walk_book(asks, arb.listing_ladder(1000, 100, 0.2, impact=0, fill_share=1), 0.895)
        slip = arb.walk_book(asks, arb.listing_ladder(1000, 100, 0.2, fill_share=1), 0.895)
        self.assertLess(slip[0], flat[0])
        self.assertLess(slip[2], flat[2])

    def test_volatility(self):
        now = arb.datetime(2026, 12, 18)
        flat = [{"timestamp": f"2026-12-{d:02d}T00:00:00", "avg_price": 100} for d in range(1, 15)]
        self.assertEqual(arb.price_volatility(flat, now), 0.02)
        self.assertEqual(arb.price_volatility(flat[:2], now), arb.DEFAULT_VOLATILITY)


class TestTrend(unittest.TestCase):
    def test_rising_and_falling(self):
        now = arb.datetime(2026, 12, 18)
        up = [{"timestamp": f"2026-12-{d:02d}T00:00:00", "avg_price": 100 * 1.02 ** d, "item_count": 10}
              for d in range(11, 18)]
        self.assertAlmostEqual(arb.price_trend(up, now), 0.02, places=3)
        down = [dict(p, avg_price=10000 / p["avg_price"]) for p in up]
        self.assertAlmostEqual(arb.price_trend(down, now), 1 / 1.02 - 1, places=3)
        self.assertIsNone(arb.price_trend(up[:2], now))

    def test_falling_market_lowers_later_listings(self):
        flat = arb.listing_ladder(1000, 20, 0.1)
        down = arb.listing_ladder(1000, 20, 0.1, trend=-0.03)
        self.assertLess(down[-1]["price"], flat[-1]["price"])


class TestListingStart(unittest.TestCase):
    def test_capped_by_recent_sales(self):
        self.assertAlmostEqual(arb.listing_start(4957, 3331, 0.2), 3331 * 1.2)
        self.assertEqual(arb.listing_start(3000, 3331, 0.2), 3000)
        self.assertEqual(arb.listing_start(3000, None, 0.2), 3000)

    def test_recent_price_is_volume_weighted(self):
        now = arb.datetime(2026, 12, 18)
        pts = [{"timestamp": "2026-12-16T00:00:00", "avg_price": 100, "item_count": 3},
               {"timestamp": "2026-12-17T00:00:00", "avg_price": 200, "item_count": 1},
               {"timestamp": "2026-11-01T00:00:00", "avg_price": 999, "item_count": 50}]
        self.assertAlmostEqual(arb.recent_price(pts, now), 125)

if __name__ == "__main__":
    unittest.main()


class MarketDepth(unittest.TestCase):
    def test_steady_market_is_deep(self):
        from datetime import datetime, timedelta
        now = datetime(2026, 12, 18)
        pts = [{"timestamp": (now - timedelta(days=d + 1)).isoformat(), "item_count": 50, "avg_price": 10000}
               for d in range(28)]
        d = arb.market_depth(pts, now)
        self.assertGreaterEqual(d["days"], 0.9)
        self.assertEqual(d["units"], 50)
        self.assertTrue(arb.is_deep(d))

    def test_sporadic_market_is_thin(self):
        from datetime import datetime, timedelta
        now = datetime(2026, 12, 18)
        pts = [{"timestamp": (now - timedelta(days=d + 1)).isoformat(), "item_count": 400, "avg_price": 10000}
               for d in range(0, 28, 3)]
        d = arb.market_depth(pts, now)
        self.assertEqual(d["units"], 0)
        self.assertFalse(arb.is_deep(d))
        self.assertFalse(arb.is_deep(None))


class TypicalVolume(unittest.TestCase):
    def pts(self, counts):
        from datetime import datetime, timedelta
        now = datetime(2026, 12, 18)
        return now, [{"timestamp": (now - timedelta(days=k + 1)).isoformat(), "item_count": c, "avg_price": 100}
                     for k, c in enumerate(counts) if c]

    def test_one_dump_day_is_capped(self):
        now, pts = self.pts([10] * 6 + [500] + [10] * 21)   # 500 in the last week
        v = arb.typical_volume(pts, now)
        self.assertLess(v, 15)       # the plain 7-day mean would be ~80

    def test_steady_market_unchanged(self):
        now, pts = self.pts([40] * 28)
        self.assertAlmostEqual(arb.typical_volume(pts, now), 40)

    def test_no_history(self):
        self.assertEqual(arb.typical_volume([], arb.datetime(2026, 12, 18)), 0.0)


class Freshness(unittest.TestCase):
    def test_todays_partial_day_is_left_out(self):
        from datetime import datetime, timedelta
        now = datetime(2026, 12, 18, 16)
        pts = [{"timestamp": (datetime(2026, 12, 18) - timedelta(days=k)).isoformat(), "item_count": 40, "avg_price": 100}
               for k in range(0, 29)]
        pts[0]["item_count"] = 3          # today so far
        self.assertAlmostEqual(arb.typical_volume(pts, now), 40)

    def test_stale_history_is_not_deep(self):
        from datetime import datetime, timedelta
        now = datetime(2026, 12, 18, 16)
        old = [{"timestamp": (datetime(2026, 12, 1) - timedelta(days=k)).isoformat(), "item_count": 50, "avg_price": 10000}
               for k in range(28)]
        d = arb.market_depth(old, now)
        self.assertGreater(d["age_d"], 4)
        self.assertFalse(arb.is_deep(d))


class DepthReprices(unittest.TestCase):
    def test_trade_takes_the_live_books_prices_and_ages(self):
        from datetime import datetime
        now = datetime(2026, 12, 18, 16)
        o = arb.Opportunity("instant", "T4_BAG", "Bag", 1, "Martlock", 1000, "Lymhurst", 1300, 196, 0.196,
                            3.0, 3.0, False)
        books = {("T4_BAG", "Martlock", 1): {"sell": [{"price": 1010, "amount": 5, "updated_at": "2026-12-18T15:30:00"}], "buy": []},
                 ("T4_BAG", "Lymhurst", 1): {"sell": [], "buy": [{"price": 1250, "amount": 9, "updated_at": "2026-12-18T15:00:00"}]}}
        arb.apply_depth([o], books, arb.Fees.for_account(premium=False), 4, now=now)
        self.assertEqual((o.buy_price, o.buy_age_h, o.sell_price, o.sell_age_h), (1010, 0.5, 1250, 1.0))
        self.assertEqual(o.depth_units, 5)
        self.assertAlmostEqual(o.profit, 1250 * 0.92 - 1010)


class SameMarket(unittest.TestCase):
    """Buy order, then list in the same market (market making)."""

    def rows(self):
        # Martlock: buy orders at 1,000, listings at 1,400 (wide spread); other cities for a sane listing price.
        return [row("Martlock", sell_min=1_400, sell_date=FRESH, buy_max=1_000, buy_date=FRESH),
                row("Thetford", sell_min=1_380, sell_date=FRESH, buy_max=950, buy_date=FRESH),
                row("Lymhurst", sell_min=1_420, sell_date=FRESH)]

    def test_only_buy_order_then_list_is_offered_in_one_market(self):
        same = [o for o in find(self.rows()) if o.buy_city == o.sell_city]
        self.assertEqual({(o.kind, o.buy_city) for o in same}, {("bidlist", "Martlock"), ("bidlist", "Thetford")})
        o = next(o for o in same if o.buy_city == "Martlock")
        self.assertEqual((o.order_price, o.sell_price), (1_001, 1_399))
        self.assertAlmostEqual(o.profit, round(1_399 * (1 - 0.04 - 0.025) - round(1_001 * 1.025), 1), places=0)

    def test_narrow_spread_is_not_offered(self):
        rows = [row("Martlock", sell_min=1_090, sell_date=FRESH, buy_max=1_000, buy_date=FRESH),   # 1,089 x 0.935 < 1,026
                row("Thetford", sell_min=1_085, sell_date=FRESH), row("Lymhurst", sell_min=1_120, sell_date=FRESH)]
        self.assertFalse([o for o in find(rows) if o.buy_city == o.sell_city == "Martlock"])

    def test_same_market_takes_handling_time_and_no_road_risk(self):
        import risk
        m = risk.RiskModel()
        o = next(o for o in find(self.rows()) if o.buy_city == o.sell_city == "Martlock")
        o.route_min, o.daily_volume, o.buy_volume, o.buy_recent, o.volatility = 0.0, 500, 500, 1_300, 0.05
        r = arb.score_trade(o, m, 100_000, 10, 10 * o.buy_price, 10 * o.profit)
        self.assertEqual(r["mins"], m.local_minutes)
        self.assertIsNone(r["tp_fee"])


class SequentialBuyThenList(unittest.TestCase):
    """A listing can only start once the buy order has filled."""

    def test_listing_window_shrinks_by_the_fill_wait(self):
        import risk
        m = risk.RiskModel()
        full = risk.p_listing_sells(m, 50, 40)
        later = risk.p_listing_sells(m, 50, 40, hours=m.horizon_h - 30)
        self.assertLess(later, full)
        self.assertEqual(risk.p_listing_sells(m, 50, 40, hours=-5), 0.0)

    def test_price_exposure_includes_the_fill_wait(self):
        import risk
        m = risk.RiskModel()
        _, swing_order = risk.timing(m, "order", 10, 100)
        _, swing_bidlist = risk.timing(m, "bidlist", 10, 100, fill_rate=1.0)   # ~10 h to fill
        self.assertAlmostEqual(swing_bidlist - swing_order, 10.0)


class MakerPick(unittest.TestCase):
    """Which buy-order trades get a full check: by what they could make, not paper profit."""

    def test_liquid_market_beats_a_lowball_order_on_a_dead_item(self):
        import gzip, os, tempfile, risk
        d = tempfile.mkdtemp()
        with gzip.open(os.path.join(d, "history-2026-12.csv.gz"), "wt") as f:
            f.write("date,item_id,city,quality,item_count,avg_price\n")
            for day in range(1, 8):
                f.write(f"2026-12-0{day},T6_STONEBLOCK,Fort Sterling,1,19000,1450\n")
                f.write(f"2026-12-0{day},T8_ROBE,Lymhurst,1,1,600000\n")
        stone = arb.Opportunity("bidlist", "T6_STONEBLOCK", "Stone", 1, "Fort Sterling", 1037, "Fort Sterling",
                                1563, 362, 0.35, 1, 1, False)
        stone.order_price = 1012
        robe = arb.Opportunity("bidlist", "T8_ROBE", "Robe", 1, "Lymhurst", 10, "Lymhurst",
                               799_992, 700_000, 70_000, 1, 1, False)
        robe.order_price = 10
        key = arb.maker_key([stone, robe], risk.RiskModel(), 164_000, store=d)
        self.assertGreater(key(stone), key(robe))
        self.assertLess(key(robe), 1.0)   # a 10-silver order on a 600k item all but never fills

    def test_without_an_archive_falls_back_to_profit(self):
        import risk, tempfile
        o = arb.Opportunity("bid", "X", "X", 1, "A", 100, "B", 150, 30, 0.3, 1, 1, False)
        self.assertEqual(arb.maker_key([o], risk.RiskModel(), None, store=tempfile.mkdtemp())(o), 30)


class ArchiveDownload(unittest.TestCase):
    def test_fetches_missing_months_and_keeps_fresh_ones(self):
        import gzip, os, tempfile
        src, dst = tempfile.mkdtemp(), tempfile.mkdtemp()
        for m in ("2026-11", "2026-12"):
            with gzip.open(os.path.join(src, f"history-{m}.csv.gz"), "wt") as f:
                f.write("date,item_id,city,quality,item_count,avg_price\n")
        url = "file://" + src + "/history-{month}.csv.gz"
        self.assertEqual(arb.ensure_archive(dst, url=url, now=NOW), ["2026-11", "2026-12"])
        self.assertEqual(arb.ensure_archive(dst, url=url, now=NOW), [])

    def test_a_bad_download_keeps_nothing(self):
        import os, tempfile
        src, dst = tempfile.mkdtemp(), tempfile.mkdtemp()
        open(os.path.join(src, "history-2026-12.csv.gz"), "w").write("<html>not found</html>")
        arb.ensure_archive(dst, url="file://" + src + "/history-{month}.csv.gz", now=NOW)
        self.assertEqual([f for f in os.listdir(dst) if not f.endswith(".part")], [])
