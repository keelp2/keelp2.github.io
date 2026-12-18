#!/usr/bin/env python3
"""Route planner for Albion Online cities.

Builds the zone graph from the community game-data dump
(ao-data/ao-bin-dumps, cluster/world.xml) and finds the fastest path between
two city markets that stays within a chosen danger level.

    python3 route.py Thetford Lymhurst            # safest (blue/yellow only)
    python3 route.py Martlock Caerleon --risk red  # allow red zones

Travel times are rough estimates: distance inside each zone (exit to exit)
divided by a movement speed, plus a few seconds per zone change. Time one
zone crossing in game and pass --speed to calibrate.
"""
from __future__ import annotations

import argparse
import heapq
import json
import math
import os
import re
import sys
import xml.etree.ElementTree as ET
from dataclasses import dataclass, field

WORLD_URL = "https://raw.githubusercontent.com/ao-data/ao-bin-dumps/master/cluster/world.xml"
ITEMS_XML_URL = "https://raw.githubusercontent.com/ao-data/ao-bin-dumps/master/items.xml"

# Market name (as the price API spells it) -> world cluster id.
CITY_CLUSTERS = {
    "Thetford": "0000",
    "Lymhurst": "1000",
    "Bridgewatch": "2000",
    "Martlock": "3004",
    "Fort Sterling": "4000",
    "Caerleon": "3003",
    "Black Market": "3003",  # inside Caerleon
    "Brecilien": "5000",     # in the mists: only random portals, no fixed road
}

# Danger levels, lowest first.
LEVELS = ["blue", "yellow", "red", "black"]
RISK_MODES = {"safe": 1, "red": 2, "any": 3}  # highest level allowed

# Zone kinds that are not part of the open road network.
SKIP = ("TUNNEL", "DUNGEON", "HELL", "ISLAND", "ARENA", "DEBUG", "HALL", "EXPEDITION")

# Rough movement speeds in map units per second (a typical zone is ~600 units
# exit to exit). Calibrate with --speed after timing a crossing in game.
SPEEDS = {"foot": 4.5, "mount": 6.5}
SPEED_FILE = "speed.json"  # next to this script (committed), written by `route.py --calibrate`
HERE = os.path.dirname(os.path.abspath(__file__))
ZONE_CHANGE_S = 8.0  # loading screen / portal transition


def zone_level(kind: str) -> str | None:
    """Map a cluster type to blue / yellow / red / black, or None if not road."""
    if not kind or any(s in kind for s in SKIP):
        return None
    if "SAFEAREA" in kind or "STARTAREA" in kind:
        return "blue"
    if "YELLOW" in kind:
        return "yellow"
    if "RED" in kind or kind.startswith("PLAYERCITY_BLACK_ROYAL"):
        return "red"  # Caerleon is a red-zone city
    if "BLACK" in kind:
        return "black"
    return None


@dataclass
class Zone:
    id: str
    name: str
    level: str
    kind: str = ""
    market: tuple[float, float] | None = None
    exits: list[tuple[str, tuple[float, float], str]] = field(default_factory=list)
    # (target zone id, position of this exit, id of the matching exit over there)
    exit_pos: dict[str, tuple[float, float]] = field(default_factory=dict)


@dataclass
class Route:
    start: str
    end: str
    zones: list[Zone]
    seconds: float
    zone_seconds: list[float] = field(default_factory=list)  # time spent in each zone

    def minutes_in(self, level: str) -> float:
        """Minutes spent in zones of this danger level."""
        return sum(t for z, t in zip(self.zones, self.zone_seconds) if z.level == level) / 60

    @property
    def worst(self) -> str:
        return max((z.level for z in self.zones), key=LEVELS.index)

    @property
    def minutes(self) -> float:
        return self.seconds / 60

    def describe(self) -> str:
        path = " > ".join(f"{z.name} ({z.level})" for z in self.zones)
        return (f"{self.start} -> {self.end}: {len(self.zones) - 2} zones between, "
                f"~{self.minutes:.0f} min, worst zone: {self.worst}\n  {path}")


def _pos(s: str) -> tuple[float, float]:
    x, y = s.split()
    return float(x), float(y)


def parse_world(xml_text: str) -> dict[str, Zone]:
    root = ET.fromstring(xml_text)
    zones: dict[str, Zone] = {}
    for c in root.find("clusters"):
        level = zone_level(c.get("type") or "")
        if level is None:
            continue
        z = Zone(c.get("id"), c.get("displayname") or c.get("id"), level, c.get("type") or "")
        exits = c.find("exits")
        for e in exits if exits is not None else []:
            p = _pos(e.get("pos", "0 0"))
            z.exit_pos[e.get("id")] = p
            if e.get("minimapicon") == "Marketplace" and z.market is None:
                z.market = p
            target = e.get("targetid") or ""
            if e.get("targettype") == "Cluster" and "@" in target:
                far_exit, far_zone = target.split("@", 1)
                z.exits.append((far_zone, p, far_exit))
        zones[z.id] = z
    # Keep only links between road zones.
    for z in zones.values():
        z.exits = [x for x in z.exits if x[0] in zones]
    return zones


def find_route(zones: dict[str, Zone], start: str, end: str, risk: str = "safe",
               speed: float = SPEEDS["mount"]) -> Route | None:
    """Fastest path between two market names within the allowed danger level."""
    a, b = CITY_CLUSTERS.get(start), CITY_CLUSTERS.get(end)
    if not a or not b or a not in zones or b not in zones:
        return None
    if a == b:
        return Route(start, end, [zones[a]], 0.0, [0.0])
    max_level = RISK_MODES[risk]
    # Never route *through* a city you did not ask for: they are slow detours,
    # and Caerleon/Brecilien would raise the risk.
    cities = set(CITY_CLUSTERS.values())

    def allowed(z: Zone) -> bool:
        if z.id in (a, b):
            return True
        return LEVELS.index(z.level) <= max_level and z.id not in cities

    # State: (zone, position you are standing at inside it).
    origin = zones[a].market or (0.0, 0.0)
    goal = zones[b].market
    best: dict[tuple[str, tuple[float, float]], float] = {}
    heap = [(0.0, a, origin, [a], [])]
    while heap:
        t, zid, here, path, spent = heapq.heappop(heap)
        key = (zid, here)
        if key in best and best[key] <= t:
            continue
        best[key] = t
        if zid == b:
            last = math.dist(here, goal) / speed if goal else 0.0
            return Route(start, end, [zones[i] for i in path], t + last, spent + [last])
        for far_zone, exit_p, far_exit in zones[zid].exits:
            nxt = zones[far_zone]
            if not allowed(nxt) or far_zone in path:
                continue
            arrive = nxt.exit_pos.get(far_exit, (0.0, 0.0))
            leg = math.dist(here, exit_p) / speed + ZONE_CHANGE_S
            heapq.heappush(heap, (t + leg, far_zone, arrive, path + [far_zone], spent + [leg]))
    return None


# ------------------------------------------------------------- item weights --
def parse_weights(xml_text: str) -> dict[str, float]:
    """{item_id: weight in kg} from items.xml. Enchanted ids share the base weight."""
    out: dict[str, float] = {}
    for m in re.finditer(r'<\w+\s[^>]*?\buniquename="([^"]+)"[^>]*?\sweight="([0-9.]+)"', xml_text):
        out[m.group(1)] = float(m.group(2))
    return out


def parse_travel_factors(xml_text: str) -> dict[str, float]:
    """{item_id: fast-travel factor} for items whose factor isn't 1 (resources, journals,
    luxury goods ...). Enchanted resources are their own entries, e.g. T5_ORE_LEVEL1."""
    out: dict[str, float] = {}
    for m in re.finditer(r'<\w+\s[^>]*?\buniquename="([^"]+)"[^>]*?\sfasttravelfactor="([0-9.]+)"', xml_text):
        out[m.group(1)] = float(m.group(2))
    return out


def load_travel_factors(cache_dir: str, fetch) -> dict[str, float]:
    return parse_travel_factors(_cached(ITEMS_XML_URL, os.path.join(cache_dir, "items.xml"), fetch))


def travel_factor_of(factors: dict[str, float], item_id: str) -> float:
    """The Travel Planner's factor for a market item id (1 unless the game data says otherwise).
    Market ids write enchanted resources as T5_ORE_LEVEL1@1; plain ids as T5_ORE."""
    base, _, ench = item_id.partition("@")
    journal = re.sub(r"_(FULL|EMPTY)$", "", base)   # T4_JOURNAL_WOOD_FULL -> T4_JOURNAL_WOOD
    for key in (base, f"{base}_LEVEL{ench}" if ench and "_LEVEL" not in base else None, journal):
        if key and key in factors:
            return factors[key]
    return 1.0


def weight_of(weights: dict[str, float], item_id: str) -> float | None:
    return weights.get(item_id) or weights.get(item_id.split("@")[0])


# ------------------------------------------------------------------ loading --
def _cached(url: str, path: str, fetch) -> str:
    if not os.path.exists(path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        print(f"  downloading {os.path.basename(path)} (one time)", file=sys.stderr)
        with open(path, "w", encoding="utf-8") as f:
            f.write(fetch(url))
    with open(path, encoding="utf-8") as f:
        return f.read()


def load_world(cache_dir: str, fetch) -> dict[str, Zone]:
    return parse_world(_cached(WORLD_URL, os.path.join(cache_dir, "world.xml"), fetch))


def load_weights(cache_dir: str, fetch) -> dict[str, float]:
    return parse_weights(_cached(ITEMS_XML_URL, os.path.join(cache_dir, "items.xml"), fetch))


# -------------------------------------------------------------- calibration --
def find_zone(zones: dict[str, Zone], name: str) -> Zone | None:
    key = name.lower().replace(" ", "")
    for z in zones.values():
        if z.name.lower().replace(" ", "") == key:
            return z
    return None


def crossing_distance(zones: dict[str, Zone], zone: str, came_from: str, going_to: str) -> float:
    """Map distance inside `zone` between the exit to `came_from` and the exit to `going_to`."""
    z = find_zone(zones, zone)
    if z is None:
        raise ValueError(f"unknown zone: {zone}")

    def exit_to(name: str) -> tuple[float, float]:
        n = find_zone(zones, name)
        for target, pos, _ in z.exits:
            if n is not None and target == n.id:
                return pos
        options = ", ".join(sorted({zones[t].name for t, _, _ in z.exits}))
        raise ValueError(f"{z.name} has no exit to {name}. Its exits lead to: {options}")

    return math.dist(exit_to(came_from), exit_to(going_to))


def save_speed(cache_dir: str, speed: float) -> None:
    os.makedirs(cache_dir, exist_ok=True)
    with open(os.path.join(cache_dir, SPEED_FILE), "w", encoding="utf-8") as f:
        json.dump({"mount": round(speed, 3)}, f)


def default_speed(cache_dir: str) -> float:
    """Your calibrated speed if you saved one, otherwise the rough built-in guess."""
    try:
        with open(os.path.join(cache_dir, SPEED_FILE), encoding="utf-8") as f:
            return float(json.load(f)["mount"])
    except (OSError, ValueError, KeyError):
        return SPEEDS["mount"]


class Planner:
    """Caches routes so a scan can look up hundreds of city pairs cheaply."""

    def __init__(self, zones: dict[str, Zone], risk: str, speed: float):
        self.zones, self.risk, self.speed = zones, risk, speed
        self._memo: dict[tuple[str, str], Route | None] = {}

    # Take a more dangerous road only if it is at least this much faster.
    RISK_SAVING = 0.25

    def route(self, start: str, end: str) -> Route | None:
        key = (start, end)
        if key not in self._memo:
            best = find_route(self.zones, start, end, self.risk, self.speed)
            # Step down through safer modes; keep the safer route unless the
            # riskier one saves a real chunk of time.
            modes = list(RISK_MODES)
            for safer in reversed(modes[:modes.index(self.risk)]):
                alt = find_route(self.zones, start, end, safer, self.speed)
                if alt and (best is None or best.seconds > (1 - self.RISK_SAVING) * alt.seconds):
                    best = alt
            self._memo[key] = best
        return self._memo[key]


def main(argv: list[str] | None = None) -> int:
    from arb import http_get  # same polite HTTP client

    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("start", nargs="?", help="e.g. Thetford")
    p.add_argument("end", nargs="?", help="e.g. Lymhurst")
    p.add_argument("--risk", choices=RISK_MODES, default="safe",
                   help="safe = blue/yellow only (default), red = allow red, any = allow black")
    p.add_argument("--speed", type=float,
                   help="map units per second (default: your calibrated speed, else 6.5)")
    p.add_argument("--calibrate", nargs=4, metavar=("ZONE", "FROM", "TO", "SECONDS"),
                   help="time one zone crossing and save your speed, e.g. "
                        "--calibrate 'Willowsigh Marsh' Thetford 'Sleetwater Basin' 75")
    p.add_argument("--cache", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), ".cache"))
    a = p.parse_args(argv)
    if a.calibrate:
        zone, came_from, going_to, seconds = a.calibrate
        zones = load_world(a.cache, http_get)
        try:
            dist = crossing_distance(zones, zone, came_from, going_to)
        except ValueError as e:
            print(e)
            return 1
        speed = dist / float(seconds)
        save_speed(HERE, speed)
        print(f"{zone}: {dist:.0f} map units in {float(seconds):.0f}s = {speed:.2f} units/s. "
              f"Saved as your default speed (was a guess of {SPEEDS['mount']}).")
        return 0
    if not a.start or not a.end:
        p.error("give a start and end city, or use --calibrate")
    a.speed = a.speed or default_speed(HERE)
    names = {n.lower().replace(" ", ""): n for n in CITY_CLUSTERS}
    start = names.get(a.start.lower().replace(" ", ""), a.start)
    end = names.get(a.end.lower().replace(" ", ""), a.end)
    zones = load_world(a.cache, http_get)
    r = find_route(zones, start, end, a.risk, a.speed)
    if r is None:
        print(f"No {a.risk} route from {start} to {end}."
              + (" Brecilien is only reachable through random mists portals." if "Brecilien" in (start, end) else "")
              + ("" if a.risk == "any" else " Try --risk red or --risk any."))
        return 1
    print(r.describe())
    return 0


if __name__ == "__main__":
    sys.exit(main())
