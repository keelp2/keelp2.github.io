// P&L maths for the trade journal (journal.html). Plain functions, no page code, so they can be
// tested with node (test_journal.js). All amounts are silver.
//
// The journal is a list of events:
//   {type:'capital', id, t, amount, who, note}     amount > 0 puts silver in, < 0 takes it out
//   {type:'trade', id, t, item_id, name, q, kind, buy_city, sell_city,
//    units, price, buy_order, travel_fee, note, plan, sales:[], fees:[], lost:[]}
//       price: silver per unit you paid (a buy order's price, before its 2.5% setup fee)
//       buy_order: true when you bought with your own buy order (pays the setup fee)
//       sales: {id, t, units, price, listed, tax}  listed = sold through your own listing (setup fee)
//       fees:  {id, t, amount, note}               e.g. relisting a listing, repairs for the trip
//       lost:  {id, t, units}                      cargo lost on the road
//   {type:'balance', id, t, silver, note}           your silver in game, to check the journal
(function (root) {
  const SETUP = 0.025;

  function tradeCost(tr) {
    return tr.units * tr.price * (1 + (tr.buy_order ? SETUP : 0)) + (tr.travel_fee || 0)
      + (tr.fees || []).reduce((s, f) => s + (f.amount || 0), 0);
  }
  const saleNet = s => s.units * s.price * (1 - s.tax) - (s.listed ? s.units * s.price * SETUP : 0);

  // Everything about one trade; mark = what one held unit would fetch now, after tax (or null).
  function tradeStats(tr, mark) {
    const cost = tradeCost(tr), unitCost = tr.units > 0 ? cost / tr.units : 0;
    const sold = (tr.sales || []).reduce((s, x) => s + x.units, 0);
    const lost = (tr.lost || []).reduce((s, x) => s + x.units, 0);
    const held = Math.max(0, tr.units - sold - lost);
    const proceeds = (tr.sales || []).reduce((s, x) => s + saleNet(x), 0);
    const realized = proceeds - unitCost * (sold + lost);
    const value = held ? (mark != null ? held * mark : null) : 0;         // what the held units would fetch
    const unrealized = held ? (mark != null ? value - held * unitCost : null) : 0;
    const times = [...(tr.sales || []), ...(tr.lost || [])].map(x => x.t);
    return {cost, unitCost, sold, lost, held, proceeds, realized, value, unrealized,
      open: held > 0, closedAt: held > 0 || !times.length ? null : Math.max(...times),
      total: unrealized == null ? null : realized + unrealized};
  }

  // Silver that left or came back to your purse, with times: for the curve and for the fund units.
  function flows(events) {
    const out = [];
    for (const e of events) {
      if (e.type === 'capital') out.push({t: e.t, cash: e.amount, capital: e.amount, realized: 0, who: e.who || 'me', e});
      if (e.type !== 'trade') continue;
      const unit = e.units > 0 ? tradeCost(e) / e.units : 0;
      out.push({t: e.t, cash: -tradeCost(e), capital: 0, realized: 0});
      for (const s of e.sales || []) out.push({t: s.t, cash: saleNet(s), capital: 0, realized: saleNet(s) - unit * s.units});
      for (const l of e.lost || []) out.push({t: l.t, cash: 0, capital: 0, realized: -unit * l.units});
    }
    return out.sort((a, b) => a.t - b.t);
  }

  // The whole account. marks: {trade id: silver per held unit now}. Equity = silver in hand + held
  // goods (at today's best buy order after tax, else at cost). Investors own units, like a fund:
  // money put in buys units at the book value per unit at that moment (silver + goods at cost),
  // so everyone shares profit from when their silver joined.
  function account(events, marks = {}) {
    const trades = events.filter(e => e.type === 'trade').map(tr => ({tr, s: tradeStats(tr, marks[tr.id])}));
    const fl = flows(events);
    let capital = 0, realized = 0, cash = 0, units = 0;
    const holders = {}, curve = [];
    for (const f of fl) {
      if (f.capital) {
        const book = capital + realized;                     // silver + goods at cost
        const nav = units > 0 && book > 0 ? book / units : 1;
        const u = f.capital / nav;
        const h = holders[f.who] = holders[f.who] || {who: f.who, units: 0, put: 0};
        h.units += u; h.put += f.capital; units += u;
      }
      capital += f.capital; realized += f.realized; cash += f.cash;
      curve.push({t: f.t, capital, realized, book: capital + realized});
    }
    const atCost = trades.reduce((s, x) => s + x.s.held * x.s.unitCost, 0);
    const atMarket = trades.reduce((s, x) => s + (x.s.held ? (x.s.value ?? x.s.held * x.s.unitCost) : 0), 0);
    const unpriced = trades.filter(x => x.s.held && x.s.value == null).length;
    const equity = cash + atMarket;
    const nav = units > 0 ? equity / units : 1;
    for (const h of Object.values(holders)) { h.value = h.units * nav; h.pnl = h.value - h.put; h.share = units > 0 ? h.units / units : 0; }
    const bal = events.filter(e => e.type === 'balance').sort((a, b) => a.t - b.t).pop() || null;
    // Your in-game silver should equal the journal's silver in hand at that moment.
    const cashAt = t => fl.filter(f => f.t <= t).reduce((s, f) => s + f.cash, 0);
    const check = bal ? {t: bal.t, silver: bal.silver, expected: cashAt(bal.t), diff: bal.silver - cashAt(bal.t)} : null;
    return {trades, capital, realized, cash, atCost, atMarket, unpriced, equity, pnl: equity - capital,
      unrealized: atMarket - atCost, units, nav, holders: Object.values(holders), curve, check};
  }

  // How the scanner's expectations compare with what happened, on finished trades that came from a plan.
  // The plan was sized for plan.units; if you traded a different amount, scale its numbers to match.
  const planScale = tr => tr.plan && tr.plan.units > 0 ? tr.units / tr.plan.units : 1;
  function modelCheck(trades) {
    const done = trades.filter(x => !x.s.open && x.tr.plan && x.s.sold + x.s.lost > 0);
    const sum = (f) => done.reduce((s, x) => s + f(x), 0);
    return {n: done.length, actual: sum(x => x.s.realized), worth: sum(x => (x.tr.plan.ce || 0) * planScale(x.tr)),
      ifWorks: sum(x => (x.tr.plan.profit_t || 0) * planScale(x.tr)), wins: done.filter(x => x.s.realized > 0).length, rows: done};
  }

  const api = {SETUP, planScale, tradeCost, saleNet, tradeStats, flows, account, modelCheck};
  if (typeof module !== 'undefined') module.exports = api; else root.JCalc = api;
})(this);
