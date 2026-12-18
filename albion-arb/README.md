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
python3 arb.py --save-raw raw.json               # keep the snapshot...
python3 arb.py --from-raw raw.json --min-roi 0.2 # ...and re-filter it offline
python3 -m unittest test_arb.py                  # offline tests
```

## The two kinds of trade

| kind | you buy | you sell | fees |
|---|---|---|---|
| `instant` | cheapest sell order in city A | fill the best buy order in city B | sales tax |
| `order` | cheapest sell order in city A | list 1 silver under city B's cheapest sell order, then wait | sales tax + 2.5% setup fee |

Sales tax is 4% with Premium, 8% without (`--no-premium`). These rates are assumptions, so check them in game.

## Reading the results

- `profit` is silver per unit after fees. `roi` is profit / cost.
- `age h` is how many hours ago each side's price was seen (buy / sell).
- `!` marks routes through red or black zones or the mists, where you can lose the cargo.
- `vol/d` (with `--volume`) is the 7-day average number of units traded per day in the sell city.
- `units` / `total` (with `--depth N`) come from the live order book: how many units you can
  actually buy and sell at a profit, and the total profit on them. Results are then ranked by total.
- Listing (`order`) trades are dropped when the list price is far above the typical ask across
  cities or more than 2x the best real buy order, which filters out joke listings like 99,999,995.

## Caveats

- The best price is often for only one or two units. Use `--depth` and check in game before buying a lot.
- Item weight and mount capacity are not modelled yet.
- Qualities are matched exactly (a quality-1 sell order is only compared with quality-1 buy orders).
- API limits: 100 requests per minute and 300 per 5 minutes. The script requests gzip and waits on HTTP 429.
