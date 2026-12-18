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

## Buy-order trades

Besides buying listings, the scanner considers placing your own buy order one silver above the best one
(`bid`: then sell into buy orders; `bidlist`: then list). The fill rate is `bid_fill_share` (25%) of the
buy city's daily sales, shrinking once your price is more than `bid_near` (5%) below that city's recent
sale price, by a factor e per further `bid_decay` (5%). A buy order that doesn't fill within the 48 h
horizon costs its 2.5% setup fee. See REVIEW.md for the full review of the ranking.

## Routes

The first run downloads the game's world map and item list from the community
[ao-bin-dumps](https://github.com/ao-data/ao-bin-dumps) repo (about 24 MB, cached in `.cache/`).

- `--risk safe` keeps routes on blue/yellow zones (and skips Caerleon, the Black Market and Brecilien).
- `--risk red` (default for the CLI; the live page uses `safe`) allows red zones, which you need to reach Caerleon and the Black Market.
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

## Risk score

With `--depth` the default sort is `ev-min`: risk-adjusted silver per minute of riding
(`risk.score`; the page's `score()` is the same code in JavaScript).

Each trip has these outcomes: the sell orders you came to buy are gone (nothing happens; `ask_life_h`),
the cargo is lost (`-cost`), the deal works (profit, and a listing's price can drift by
`volatility x sqrt(days to sell)` either way), or the deal is gone (sell into the fallback buy order).
Silver tied up while riding and while a listing sells is charged a hurdle of `hurdle_day` (2%/day).

- `ev` is the plain expectation of those outcomes.
- `ce`, shown as "worth after risk", is the certainty equivalent under log utility of your silver
  (the Kelly criterion). It is close to `ev` for small trips and far lower when one bad outcome would
  take a large share of your silver. That way a trip that is likely to work but could ruin you is never
  ranked above a safe one. The ranking uses `ce` per minute.
- The page's plan treats a listing's silver as tied up until it sells, so later trips must fit in what is left.

- `ok%` is the chance the trade still works when you arrive. For instant trades it combines the chance
  the same buy order is still there (`--quote-life`, hours) with how liquid the item is. For listings it
  is the share of your units expected to sell within 48 hours (`risk.expected_share`: E[min(N, units)] /
  units with N Poisson), at `fill_share` (25%) of the market's units sold a day: the game's count
  includes sales into buy orders, which a listing never gets, and other sellers undercut you. Unsold
  units go to the fallback. A buy order's fill is modelled the same way. Listings are sized to at most
  what you can expect to sell in two days.
- Units sold a day (`arb.typical_volume`) is the lower of the last week's average and the 4-week
  average with spikes capped at 3x a usual trading day, so one dump day can't make a thin market look
  busy. Both windows end at the latest reported day, since history reaches the data site late.
- `die%` is the chance of losing the cargo on the road, from minutes spent in red and black zones
  (`--red-hazard`, `--black-hazard`, per minute). Brecilien trips through the mists count as red.
- `ev` is the expected profit of the whole trip, counting a fallback sale (the best real buy order in the
  sell or buy city) when the deal is gone. A `b` marks a likely bait buy order: far above the usual price
  for only one or two units.
- All of these are assumptions you can tune, not measured odds.

## The page

`--report report/index.html` writes a page with a map of the routes, the best trips that each fit
your budget (done one after another), and every scored trade in a table you can filter.

The page has a "Your silver" box. It re-plans in the browser from the order-book levels the scan
saved, so it is exact for any amount up to the scan's `--budget`; `--plan-budget` sets where it starts.

A copy is live at https://keelp2.github.io/albion-arb/. The workflow
`.github/workflows/albion-arb.yml` runs `loop.sh`: a full scan every 30 minutes and the history
archive once a day, for 5.5 hours per job, after which the job starts the next one (GitHub's own
scheduler starts runs hours late here, so it is only a fallback). Change the scan's flags in
`loop.sh`, or start it by hand from the Actions tab ("Run workflow"). Between scans the page
re-checks every listed trade's order books from your browser every 5 minutes, in one or two
grouped requests.

## Market view

`market.html` (https://keelp2.github.io/albion-arb/market.html) is a trading screen for any item:
search it, pick a quality, and it loads live from the API in your browser (3 requests per item,
at most 30 a minute across your tabs). It shows the order book for any city, daily and hourly
price history per city, units sold, and per-market stats: spread, the current cheapest sell
against the week's average sale, the 7-day trend, typical daily swing and how fresh the data is.

## Trends and listing prices

Listings are priced from history, not just the current book: the list price is capped at the
7-day average sale price plus a typical day's swing (`listing_start`), each extra unit is lower by
the square-root impact rule, and the price drifts with the 7-day trend over the days it takes to
sell (`price_trend`). Sales history is uploaded by players and can lag a few days.

On the page, "Carry (kg)" caps each trip by weight (item weights from the game files).

## Data quality

All prices go through `qc.py` before they are used, both in the scanner and on the market page:

- Quotes with bad dates or prices are dropped. A "crossed" quote (a buy order at or above a sell
  order in the same city) means one side is stale, since in game it would have filled; the older
  side is dropped.
- Order books keep every order anyone has seen until someone sees it again. The game lists the
  best prices first, so any older level better than the newest look's best price is gone and is
  dropped. The Black Market's sell side is ignored (players can only sell to it).
- The order-book feed sometimes misses the newest look at a market that the price feed has
  (`/prices`: best sell and buy and when each was seen). Levels seen before that look and better
  than its price are dropped, and the quote itself is added (amount unknown, counted as 1) if the
  book lacks it (`qc.apply_quote`). On the 120 busiest items this changed about 1% of best sells.
- Every price on both pages shows how long ago it was seen. Trades older than an hour say
  "check in game": prices only update when someone running the data client opens that market.
- History points that are broken, duplicated, or far outliers (more than 5 robust standard
  deviations and over 2x from the median) are dropped before trends, volatility and averages.

Every scan writes `status.json`: what was cleaned, and how fresh each market's prices are. The market
page shows it under "Data health", and both pages warn when the scan is more than 3 hours old.

## Checking the page against the scanner

The page re-scores every trade in JavaScript (`size()`, `score()`) when you change your silver.
`tools/page_check.js` loads a written page in a browser with its clock frozen at the scan and the
data site blocked, scores every row, and `tools/page_check.py` compares that with the scanner's
`report.at_budget`; any difference over 0.2% is listed. It needs Playwright:

    python3 arb.py ... --report /tmp/p/index.html
    node tools/page_check.js /tmp/p/index.html 164000 /tmp/p/js.json
    python3 tools/page_check.py /tmp/p/index.html 164000 /tmp/p/js.json

## Trade journal (P&L)

`journal.html` keeps your own record of trades, in your browser only (localStorage; export and import a
JSON file to back it up or move it). Each planned trip on the trade page has a "Log this trip" link that
opens the journal with the trip filled in and the scanner's numbers attached. Then record what happened:
sales (into a buy order, or your listing sold), lost cargo, extra costs.

- Costs: units x price, plus the 2.5% setup fee for a buy order, plus any fast-travel fee and extra costs.
  Sales: price x units after the sales tax (8%, 4% with Premium), minus the 2.5% setup fee for a listing.
- Realized profit is from sales and lost cargo (at average cost). Goods still held are valued at the
  best buy order in the sell city (else the buy city) after tax, live from the data site; with none
  known they count at cost.
- Silver in / out tracks your own and investors' silver like a fund: money put in buys units at the
  account's book value per unit at that moment, so each person shares only the profit made after their
  silver came in. "Check my silver" compares your real silver with what the journal says.
- "Is the scanner right?" sums what the scanner expected on finished logged trades (scaled to the units
  you actually traded) against what you made: the data for tuning its assumptions.

The maths is in `journal-calc.js`; `node test_journal.js` checks it.

## Deep markets

`arb.market_depth` measures how steadily a market trades over the last 4 weeks of reported history:
the share of days with any sales, and the median units and silver a day (no-sale days count as
zero). A market is deep when it sold on at least 80% of days and a typical day moved at least 10
units and 250k silver. The scanner looks at the history of twice as many candidates as it checks
in depth and checks deep ones first; `--deep-only` drops the rest. The page's "Deep markets only"
box (on by default) hides trades where either city is thin, and marks them "thin market" when off.

## History archive

`archive.py` saves daily history for every item, market and quality as monthly gzip CSVs, kept as
assets of the `albion-history` release (download them there). `loop.sh` re-fetches the last 21
days daily (history arrives when players open an item's history in game, often days late) and
everything the data site holds (about 6 months) on Sundays. `archive.json` summarizes what is held.

## Caveats

- The best price is often for only one or two units. Use `--depth` and check in game before buying a lot.
- Travel time is an estimate and ignores the trip back.
- Qualities are matched exactly (a quality-1 sell order is only compared with quality-1 buy orders).
- API limits: 100 requests per minute and 300 per 5 minutes. The script stays under 80 per minute and 250 per
  5 minutes, counted across runs in `.cache/ratelimit.json`; it requests gzip and, on HTTP 429, waits until
  `RateLimit-Reset` before retrying.
