import os
import tempfile
import unittest

import archive


class TestMerge(unittest.TestCase):
    def test_fetched_days_replace_old_ones_and_others_stay(self):
        with tempfile.TemporaryDirectory() as d:
            archive.merge(d, {"2026-12-01": [["T4_BAG", "Lymhurst", 1, 5, 100]],
                              "2026-12-02": [["T4_BAG", "Lymhurst", 1, 6, 110]]}, "2026-12-01")
            archive.merge(d, {"2026-12-02": [["T4_BAG", "Lymhurst", 1, 9, 120]],
                              "2026-11-30": [["T4_BAG", "Lymhurst", 1, 1, 1]]}, "2026-12-02")
            days = archive.read_month(archive.month_path(d, "2026-12"))
            self.assertEqual(days["2026-12-01"], [["T4_BAG", "Lymhurst", "1", "5", "100"]])
            self.assertEqual(days["2026-12-02"], [["T4_BAG", "Lymhurst", "1", "9", "120"]])
            self.assertFalse(os.path.exists(archive.month_path(d, "2026-11")))  # before first_day
            info = archive.summarize(d, os.path.join(d, "archive.json"))
            self.assertEqual((info["first"], info["last"], info["day_count"]), ("2026-12-01", "2026-12-02", 2))


if __name__ == "__main__":
    unittest.main()
