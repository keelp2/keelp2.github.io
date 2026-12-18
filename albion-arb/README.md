# Albion arbitrage scanner

Finds buy-in-one-city / sell-in-another trades in Albion Online, after market fees.
Prices come from the community [Albion Online Data Project](https://west.albion-online-data.com/api-docs),
which crowdsources them from players' market windows, so they can be stale or missing.
The tool only reads data. It never touches the game client.

## Run

Python 3.10+, standard library only.

```bash
python3 arb.py                                   # Americas server, tiers 4-8, premium fees
python3 arb.py --safe-only                       # skip Caerleon, Black Market, Brecilien
python3 arb.py --include 'BAG|CAPE' --volume 20  # bags and capes; check daily volume of top 20
python3 arb.py --kind instant --max-age 2        # sell straight into buy orders, prices < 2h old
python3 arb.py --safe-only --budget 3000 --depth 30  # fit your wallet; check real order-book depth
python3 arb.py --risk safe --budget 3000 --depth 30 --sort per-min  # best silver per minute, safe roads
python3 arb.py --carry 150 --depth 30            # cap units per trip by weight (kg)
python3 route.py Thetford Lymhurst               # zone-by-zone path between two markets
python3 route.py Martlock Caerleon --risk red
python3 arb.py --save-raw raw.json               # keep the snapshot...
python3 arb.py --from-raw raw.json --min-roi 0.2 # ...and re-filter it offline
python3 -m unittest test_arb.py test_route.py    # offline tests
```

## The two kinds of trade

| kind | you buy | you sell | fees |
|---|---|---|---|
| `instant` | cheapest sell order in city A | fill the best buy order in city B | sales tax |
| `order` | cheapest sell order in city A | list 1 silver under city B's cheapest sell order, then wait | sales tax + 2.5% setup fee |

Sales tax is 4% with Premium, 8% without (`--no-premium`). These rates are assumptions, so check them in game.

## Routes

The first run downloads the game's world map and item list from the community
[ao-bin-dumps](https://github.com/ao-data/ao-bin-dumps) repo (about 24 MB, cached in `.cache/`).

- `--risk safe` keeps routes on blue/yellow zones (and skips Caerleon, the Black Market and Brecilien).
- `--risk red` (default) allows red zones, which you need to reach Caerleon and the Black Market.
  Between royal cities it still takes the safe road unless the red one is at least 25% faster.
- `--risk any` also allows black zones.
- Brecilien has no fixed road (only random mists portals), so it shows as `mists` with no time.
- Times come from exit-to-exit distance in each zone divided by your speed, plus a few seconds per
  zone change. Until you calibrate, the speed is a rough guess (6.5 map units/s).

### Calibrating your speed

Time yourself crossing one zone on the mount you trade with, then:

```bash
python3 route.py --calibrate "Willowsigh Marsh" Thetford "Sleetwater Basin" 64
```

That is: the zone, the zone you entered from, the zone you left to, and the seconds from the
moment the zone finished loading to the moment you touched the exit. Your speed is saved in
`speed.json` and used by both `route.py` and `arb.py` (override any time with `--speed`).
- `--carry KG` limits each trip to what you can carry, using item weights from the game files.

## Reading the results

- `profit` is silver per unit after fees. `roi` is profit / cost.
- `age h` is how many hours ago each side's price was seen (buy / sell).
- `min` is the estimated one-way travel time, and `route` is the most dangerous zone on the way.
- `/min` is profit per minute of travel: the whole order-book trip with `--depth`, else one unit.
- `vol/d` (with `--volume`) is the 7-day average number of units traded per day in the sell city.
- `units` / `total` (with `--depth N`) come from the live order book: how many units you can
  actually buy and sell at a profit, and the total profit on them. Results are then ranked by total.
- Listing (`order`) trades are dropped when the list price is far above the typical ask across
  cities or more than 2x the best real buy order, which filters out joke listings like 99,999,995.

## Caveats

- The best price is often for only one or two units. Use `--depth` and check in game before buying a lot.
- Travel time is an estimate and ignores the trip back.
- Qualities are matched exactly (a quality-1 sell order is only compared with quality-1 buy orders).
- API limits: 100 requests per minute and 300 per 5 minutes. The script requests gzip and waits on HTTP 429.
