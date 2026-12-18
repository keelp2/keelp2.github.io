"""Offline tests for route.py on a tiny made-up map. Run: python3 -m unittest test_route.py"""
import unittest

import arb
import route

# Thetford (0000) and Lymhurst (1000) connect two ways:
#   short:  0000 -> R1 (red) -> 1000
#   long:   0000 -> Y1 (yellow) -> Y2 (yellow) -> 1000
WORLD = """<?xml version="1.0"?>
<world><clusters>
  <cluster id="0000" displayname="Thetford" type="PLAYERCITY_SAFEAREA_01"><exits>
    <exit id="m0" targetid="x@0007" targettype="Cluster" pos="0 0" minimapicon="Marketplace"/>
    <exit id="t_r1" targetid="r1_t@R1" targettype="Cluster" pos="10 0" minimapicon="ClusterExit"/>
    <exit id="t_y1" targetid="y1_t@Y1" targettype="Cluster" pos="0 10" minimapicon="ClusterExit"/>
  </exits></cluster>
  <cluster id="R1" displayname="Redland" type="OPENPVP_RED"><exits>
    <exit id="r1_t" targetid="t_r1@0000" targettype="Cluster" pos="0 0"/>
    <exit id="r1_l" targetid="l_r1@1000" targettype="Cluster" pos="100 0"/>
  </exits></cluster>
  <cluster id="Y1" displayname="Yellow One" type="OPENPVP_YELLOW"><exits>
    <exit id="y1_t" targetid="t_y1@0000" targettype="Cluster" pos="0 0"/>
    <exit id="y1_y2" targetid="y2_y1@Y2" targettype="Cluster" pos="300 0"/>
  </exits></cluster>
  <cluster id="Y2" displayname="Yellow Two" type="OPENPVP_YELLOW"><exits>
    <exit id="y2_y1" targetid="y1_y2@Y1" targettype="Cluster" pos="0 0"/>
    <exit id="y2_l" targetid="l_y2@1000" targettype="Cluster" pos="300 0"/>
    <exit id="y2_d" targetid="d@DNG" targettype="Cluster" pos="5 5"/>
  </exits></cluster>
  <cluster id="DNG" displayname="Dungeon" type="DUNGEON_YELLOW"><exits>
    <exit id="d" targetid="y2_d@Y2" targettype="Cluster" pos="0 0"/>
  </exits></cluster>
  <cluster id="1000" displayname="Lymhurst" type="PLAYERCITY_SAFEAREA_02"><exits>
    <exit id="l_r1" targetid="r1_l@R1" targettype="Cluster" pos="0 0"/>
    <exit id="l_y2" targetid="y2_l@Y2" targettype="Cluster" pos="0 0"/>
    <exit id="m1" targetid="x@1002" targettype="Cluster" pos="0 20" minimapicon="Marketplace"/>
  </exits></cluster>
</clusters></world>"""


class Routing(unittest.TestCase):
    def setUp(self):
        self.zones = route.parse_world(WORLD)

    def test_zone_levels(self):
        self.assertEqual(route.zone_level("PLAYERCITY_SAFEAREA_01"), "blue")
        self.assertEqual(route.zone_level("OPENPVP_YELLOW"), "yellow")
        self.assertEqual(route.zone_level("OPENPVP_RED"), "red")
        self.assertEqual(route.zone_level("PLAYERCITY_BLACK_ROYAL"), "red")
        self.assertEqual(route.zone_level("OPENPVP_BLACK_3"), "black")
        self.assertIsNone(route.zone_level("DUNGEON_YELLOW"))
        self.assertNotIn("DNG", self.zones)

    def test_safe_mode_avoids_red(self):
        r = route.find_route(self.zones, "Thetford", "Lymhurst", "safe", speed=10)
        self.assertEqual([z.id for z in r.zones], ["0000", "Y1", "Y2", "1000"])
        self.assertEqual(r.worst, "yellow")

    def test_red_mode_takes_the_shortcut(self):
        r = route.find_route(self.zones, "Thetford", "Lymhurst", "red", speed=10)
        self.assertEqual([z.id for z in r.zones], ["0000", "R1", "1000"])
        self.assertEqual(r.worst, "red")
        # market->exit 10 + red zone 100 + exit->market 20 = 130 units at 10/s, plus 2 zone changes
        self.assertAlmostEqual(r.seconds, 13 + 2 * route.ZONE_CHANGE_S)

    def test_no_route(self):
        self.assertIsNone(route.find_route(self.zones, "Thetford", "Brecilien", "any"))


    def test_planner_prefers_safe_unless_much_faster(self):
        # Safe road here: 10 + 300 + 300 + 20 units vs red 130, so red is far faster.
        self.assertEqual(route.Planner(self.zones, "red", 10).route("Thetford", "Lymhurst").worst, "red")
        # Make the red zone almost as long as the safe road: planner should stay safe.
        slow = route.parse_world(WORLD.replace('pos="100 0"', 'pos="560 0"'))
        self.assertEqual(route.Planner(slow, "red", 10).route("Thetford", "Lymhurst").worst, "yellow")


class Calibration(unittest.TestCase):
    def test_crossing_distance_and_saved_speed(self):
        import tempfile
        zones = route.parse_world(WORLD)
        self.assertEqual(route.crossing_distance(zones, "Yellow Two", "Yellow One", "Lymhurst"), 300)
        with self.assertRaises(ValueError):
            route.crossing_distance(zones, "Yellow Two", "Thetford", "Lymhurst")
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(route.default_speed(d), route.SPEEDS["mount"])
            route.save_speed(d, 300 / 40)
            self.assertEqual(route.default_speed(d), 7.5)


class Weights(unittest.TestCase):
    def test_parse_weights_and_enchant_fallback(self):
        xml = ('<items><equipmentitem uniquename="T4_BAG" tier="4" weight="3.4" />'
               '<simpleitem uniquename="T4_PLANKS" weight="0.51" /></items>')
        w = route.parse_weights(xml)
        self.assertEqual(route.weight_of(w, "T4_BAG@2"), 3.4)
        self.assertEqual(w["T4_PLANKS"], 0.51)

    def test_carry_cap(self):
        self.assertEqual(arb.carry_cap(3.4, 100), 29)
        self.assertIsNone(arb.carry_cap(None, 100))
        self.assertIsNone(arb.carry_cap(3.4, None))


class ScannerIntegration(unittest.TestCase):
    def test_routes_drop_trades_outside_risk(self):
        zones = route.parse_world(WORLD)
        opp = arb.Opportunity("instant", "T4_BAG", "Bag", 1, "Thetford", 100, "Lymhurst", 200,
                              90.0, 0.9, 1.0, 1.0, False)
        safe = arb.apply_routes([opp], route.Planner(zones, "safe", 10))
        self.assertEqual(safe[0].route_worst, "yellow")
        caer = arb.Opportunity("instant", "T4_BAG", "Bag", 1, "Thetford", 100, "Caerleon", 200,
                               90.0, 0.9, 1.0, 1.0, True)
        self.assertEqual(arb.apply_routes([caer], route.Planner(zones, "safe", 10)), [])



class TravelFactors(unittest.TestCase):
    XML = ('<simpleitem uniquename="T5_ORE" tier="5" weight="0.76" fasttravelfactor="4">'
           '<simpleitem uniquename="T5_ORE_LEVEL1" weight="0.76" fasttravelfactor="8">'
           '<journalitem salvageable="false" uniquename="T4_JOURNAL_WOOD" weight="0.34" fasttravelfactor="154">'
           '<equipmentitem uniquename="T5_HEAD_LEATHER_SET2" weight="2.5">')

    def test_factors_by_market_id(self):
        f = route.parse_travel_factors(self.XML)
        self.assertEqual(route.travel_factor_of(f, "T5_ORE"), 4)
        self.assertEqual(route.travel_factor_of(f, "T5_ORE_LEVEL1@1"), 8)
        self.assertEqual(route.travel_factor_of(f, "T4_JOURNAL_WOOD_FULL"), 154)
        self.assertEqual(route.travel_factor_of(f, "T5_HEAD_LEATHER_SET2@1"), 1)

    def test_weights_when_name_is_not_the_first_attribute(self):
        self.assertEqual(route.parse_weights(self.XML)["T4_JOURNAL_WOOD"], 0.34)

if __name__ == "__main__":
    unittest.main()
