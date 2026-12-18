import json
import os
import tempfile
import unittest

import arb
import report


def opp(item, ev_units=10, price=100, margin=50, route=10.0):
    o = arb.Opportunity("order", item, item.title(), 1, "Thetford", price, "Lymhurst", price * 2,
                        margin, 0.5, 1, 1, False)
    o.fills = [[ev_units, price, margin, price * 2]]
    o.daily_volume, o.p_die, o.route_min, o.fallback_net = 1000, 0.0, route, price * 0.9
    return o


class TestRankings(unittest.TestCase):
    def test_at_budget_caps_units(self):
        full = report.at_budget(opp("a"), 10_000, {})
        small = report.at_budget(opp("a"), 250, {})
        self.assertGreater(full[0], small[0])
        self.assertIsNone(report.at_budget(opp("a"), 50, {}))

    def test_rolling_file(self):
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "rankings.json")
            report.record_ranking(p, [opp("a"), opp("b", margin=80)], 10_000, {}, "2026-12-15T00:00:00Z")
            report.record_ranking(p, [opp("a", margin=90), opp("b")], 10_000, {}, "2026-12-18T00:00:00Z")
            data = json.load(open(p))
            self.assertEqual([s["t"] for s in data["scans"]], ["2026-12-15T00:00:00Z", "2026-12-18T00:00:00Z"])
            self.assertEqual(data["scans"][-1]["top"][0][0], "order|a|1|Thetford|Lymhurst")
            report.record_ranking(p, [opp("a")], 10_000, {}, "2026-12-19T01:00:00Z")
            self.assertEqual(len(json.load(open(p))["scans"]), 2)  # the Dec 15 scan aged out of 72 h


class Universe(unittest.TestCase):
    def test_history_restarts_when_routes_or_scoring_change(self):
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "rankings.json")
            report.record_ranking(p, [opp("a")], 10_000, {}, "2026-12-18T00:00:00Z", universe="risk=red")
            report.record_ranking(p, [opp("a")], 10_000, {}, "2026-12-18T00:30:00Z", universe="risk=red")
            self.assertEqual(len(report.record_ranking(p, [opp("a")], 10_000, {}, "2026-12-18T01:00:00Z",
                                                       universe="risk=red")["scans"]), 3)
            out = report.record_ranking(p, [opp("a")], 10_000, {}, "2026-12-18T01:30:00Z", universe="risk=safe")
            self.assertEqual(len(out["scans"]), 1)


if __name__ == "__main__":
    unittest.main()
