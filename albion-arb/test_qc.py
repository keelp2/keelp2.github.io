import unittest
from collections import Counter
from datetime import datetime

import qc

NOW = datetime(2026, 12, 18, 12)


def pt(day, price, n=10, hour=0):
    return {"timestamp": f"2026-12-{day:02d}T{hour:02d}:00:00", "avg_price": price, "item_count": n}


class TestQuotes(unittest.TestCase):
    def test_crossed_book_drops_the_older_side(self):
        rows = [{"city": "Lymhurst", "sell_price_min": 100, "sell_price_min_date": "2026-12-18T10:00:00",
                 "buy_price_max": 150, "buy_price_max_date": "2026-12-17T10:00:00"}]
        st = Counter()
        qc.clean_quotes(rows, NOW, st)
        self.assertEqual(rows[0]["buy_price_max"], 0)
        self.assertEqual(rows[0]["sell_price_min"], 100)
        self.assertEqual(st["quote_crossed"], 1)

    def test_future_date_dropped(self):
        rows = [{"city": "X", "sell_price_min": 100, "sell_price_min_date": "2027-01-01T00:00:00",
                 "buy_price_max": 0, "buy_price_max_date": qc.EMPTY}]
        qc.clean_quotes(rows, NOW)
        self.assertEqual(rows[0]["sell_price_min"], 0)

    def test_freshness(self):
        rows = [{"city": "A", "sell_price_min_date": "2026-12-18T11:30:00", "buy_price_max_date": "2026-12-17T12:00:00"}]
        f = qc.freshness(rows, NOW)["A"]
        self.assertEqual(f["quotes"], 2)
        self.assertEqual(f["within_1h"], 0.5)

    def test_book_uncrossed(self):
        book = {"sell": [{"price": 100, "amount": 1, "updated_at": "2026-12-18T10:00:00"},
                         {"price": 120, "amount": 1, "updated_at": "2026-12-18T10:00:00"}],
                "buy": [{"price": 110, "amount": 1, "updated_at": "2026-12-17T10:00:00"},
                        {"price": 90, "amount": 1, "updated_at": "2026-12-18T10:00:00"}]}
        out = qc.clean_book(book, NOW)
        self.assertEqual([l["price"] for l in out["buy"]], [90])
        self.assertEqual([l["price"] for l in out["sell"]], [100, 120])

    def test_superseded_levels_dropped(self):
        # 3793 was seen yesterday; a look at 01:21 today starts at 4182, so 3793 is gone.
        book = {"sell": [{"price": 3793, "amount": 2, "updated_at": "2026-12-17T19:59:57"},
                         {"price": 4182, "amount": 1, "updated_at": "2026-12-18T01:21:18"},
                         {"price": 4400, "amount": 9, "updated_at": "2026-12-17T19:59:57"}],
                "buy": [{"price": 2100, "amount": 5, "updated_at": "2026-12-18T01:21:18"},
                        {"price": 2200, "amount": 5, "updated_at": "2026-12-17T10:00:00"}]}
        out = qc.clean_book(book, NOW)
        self.assertEqual([l["price"] for l in out["sell"]], [4182, 4400])  # deeper old level kept
        self.assertEqual([l["price"] for l in out["buy"]], [2100])

    def test_black_market_has_no_sell_side(self):
        book = {"sell": [{"price": 100, "amount": 1, "updated_at": "2026-12-18T10:00:00"}],
                "buy": [{"price": 150, "amount": 1, "updated_at": "2026-12-17T10:00:00"}]}
        out = qc.clean_book(book, NOW, city="Black Market")
        self.assertEqual(out["sell"], [])
        self.assertEqual([l["price"] for l in out["buy"]], [150])


class TestHistory(unittest.TestCase):
    def test_outlier_dropped_and_normal_days_kept(self):
        pts = [pt(d, 1000 + 20 * (d % 3)) for d in range(1, 15)] + [pt(15, 9000, n=1)]
        st = Counter()
        out = qc.clean_history(pts, NOW, st)
        self.assertEqual(len(out), 14)
        self.assertEqual(st["history_outlier"], 1)

    def test_broken_and_duplicate(self):
        pts = [pt(1, 100), pt(1, 110), pt(2, 0), {"timestamp": "bad", "avg_price": 5, "item_count": 1},
               pt(30, 100)]  # Dec 30 is in the future
        st = Counter()
        out = qc.clean_history(pts, NOW, st)
        self.assertEqual([p["avg_price"] for p in out], [110])
        self.assertEqual(st["history_duplicate"], 1)
        self.assertEqual(st["history_broken"], 3)

    def test_quiet_stable_series_keeps_small_moves(self):
        pts = [pt(d, 1000) for d in range(1, 12)] + [pt(12, 1300)]
        self.assertEqual(len(qc.clean_history(pts, NOW)), 12)


if __name__ == "__main__":
    unittest.main()


class QuoteSupersedes(unittest.TestCase):
    """The price feed's newer best quote removes book levels it shows are gone."""

    def test_stale_cheaper_listing_dropped_and_quote_added(self):
        now = datetime(2026, 12, 18, 16, 0)
        book = {"sell": [{"price": 3480, "amount": 109, "updated_at": "2026-12-17T19:00:00"},
                         {"price": 4400, "amount": 5, "updated_at": "2026-12-17T19:00:00"}], "buy": []}
        quote = {"sell_price_min": 4275, "sell_price_min_date": "2026-12-18T15:00:00",
                 "buy_price_max": 0, "buy_price_max_date": "0001-01-01T00:00:00"}
        out = qc.clean_book(book, now, city="Fort Sterling", quote=quote)
        self.assertEqual([l["price"] for l in out["sell"]], [4275, 4400])
        self.assertFalse(out["sell"][0]["amount_known"])

    def test_older_quote_changes_nothing(self):
        now = datetime(2026, 12, 18, 16, 0)
        book = {"sell": [], "buy": [{"price": 2506, "amount": 37, "updated_at": "2026-12-17T19:00:00"}]}
        quote = {"buy_price_max": 2506, "buy_price_max_date": "2026-12-17T18:55:00"}
        out = qc.clean_book(book, now, quote=quote)
        self.assertEqual(out["buy"], book["buy"])
