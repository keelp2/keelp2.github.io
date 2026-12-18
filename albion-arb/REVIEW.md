# Review of the ranking system (Dec 18)

A review of the scanner and pages from two angles: the engineering (is the data
right, does every part compute the same thing) and the trading (is the model of
the market right, and does the ranking order trades the way a careful trader would).

## The serious miss: buy orders

Until today the scanner only knew how to **take** liquidity: buy someone's sell
order, then sell into someone's buy order or list. It never considered **making**
it: placing your own buy order and waiting. That leaves out the main way safe-zone
traders earn, because taking pays the spread on the way in. In efficient royal-city
markets, an 8% tax on top of the spread wipes out almost every pure-taker trade.
That is why safe routes looked empty.

Root cause: the design started from "arbitrage = cross the spread in two
cities". It never listed the whole strategy space. Entry and exit can each be
taker or maker, so there are four trade kinds, and the scanner had two.

Now all four are scanned and scored the same way:

| kind | get in | get out |
|---|---|---|
| `instant` | buy sell orders | sell into buy orders |
| `order` | buy sell orders | list a sell order |
| `bid` | your buy order (+1 over the best) | sell into buy orders |
| `bidlist` | your buy order (+1 over the best) | list a sell order |

## Fixed today

1. **Buy-order trades** (above). Fill speed comes from the buy city's daily sales,
   at a 25% share (`bid_fill_share`). The share falls off once your price is more
   than 5% below that city's recent sales: sellers dump into buy orders near the
   going price, so a lowball order at a tenth of the price never fills. The first
   version missed this and ranked a 3,246 buy order on a 33k item as a 1,169% trade.
2. **Ruin was invisible.** The ranking used the plain expectation, so a likely trip
   that could wipe out your silver beat a safe one. It now uses the log-utility
   certainty equivalent of your bankroll (the Kelly criterion).
3. **Entry risk.** The sell orders you plan to buy can be gone (12 h half-life
   scale). Your buy order may not fill (a miss costs its 2.5% fee).
4. **Exit risk while you wait.** A buy order you plan to sell into is less
   likely to still be there the longer your own order takes to fill.
5. **Capital lock-up.** Silver tied up while riding, while your buy order fills and
   while a listing sells is charged 2%/day. The plan never spends silver that a
   listing or a buy order is still holding.
6. **Price risk on listings.** The sale price can drift ±volatility·√(days to sell).
7. **One formula everywhere.** `arb.score_trade` serves both the scan and the
   rankings history, and the page's `size()`/`score()` mirror it line for line.
   Before, the page and the scanner disagreed.
8. **A duplicated block** in the page re-ran the ranking history every 5 minutes
   and overwrote "since your last visit".
9. **Route danger.** Defaults were wrong for a low-level player who can't defend
   themselves. The live scan now uses safe roads only (blue/yellow).

## Open risks (honest list)

These are the places the ranking can still be wrong, roughly in order of impact.

- **Uncalibrated parameters.** `fill_share` 0.25 (was 0.5), `bid_fill_share` 0.25, the 5%
  near-market band, quote lives and zone hazards are reasoned guesses, not fits.
  They decide fill times, so they decide the ranking between maker and taker trades.
  *Next:* the scan runs every 30 minutes, so it can log order books and measure how
  long levels survive and how fast buy orders fill.
- **Winner's curse.** Ranking picks the maximum of noisy estimates. The top row is
  disproportionately often a stale quote or a misreport. Mitigations: max age
  4 h, superseded-level removal, bait check, live recheck, p_ask/p_ok. But
  **always check the price in game before buying**.
- **Competition.** Others will outbid your buy order and undercut your listing.
  The model assumes a fixed share; it does not simulate a price war, or the setup fee
  you pay again each time you change an order's price.
- **Sales history arrives late** (days), so recent volume is underestimated. That
  makes fill and sell times look slower than they are: conservative, but it can
  hide good trades.
- **Overlapping trips.** The plan takes one trip per item, but two trips can still
  sell into the same city's thin market.
- **Travel time** uses a default speed until you time a ride ("I rode ___ in ___").
  **Carry weight** is unknown until you enter it.
- **No track record yet.** There is no record of predicted vs. realized profit.
  Logging the trades you actually make would show whether the model is biased.
