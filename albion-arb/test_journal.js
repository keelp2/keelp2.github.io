// node test_journal.js — checks the journal's P&L maths (journal-calc.js).
const assert = require('assert');
const J = require('./journal-calc.js');
const near = (a, b, msg) => assert(Math.abs(a - b) < 1e-6, `${msg}: ${a} != ${b}`);

// Buy 10 from listings at 1,000, fast travel 300; sell 6 into a buy order at 1,300 (8% tax),
// list 3 at 1,400 (tax + 2.5% setup), lose 1.
const tr = {type: 'trade', id: 'a', t: 1, units: 10, price: 1000, buy_order: false, travel_fee: 300,
  sales: [{t: 2, units: 6, price: 1300, listed: false, tax: 0.08}, {t: 3, units: 3, price: 1400, listed: true, tax: 0.08}],
  lost: [{t: 4, units: 1}], fees: []};
const s = J.tradeStats(tr, null);
near(s.cost, 10300, 'cost');
near(s.proceeds, 6 * 1300 * 0.92 + 3 * 1400 * (0.92 - 0.025), 'proceeds');
near(s.realized, s.proceeds - 10300, 'realized (everything gone)');
assert.strictEqual(s.held, 0); assert.strictEqual(s.open, false); assert.strictEqual(s.closedAt, 4);

// A buy order pays the setup fee; held units marked to market.
const bo = {type: 'trade', id: 'b', t: 1, units: 4, price: 500, buy_order: true, travel_fee: 0,
  sales: [{t: 2, units: 1, price: 700, listed: false, tax: 0.04}], lost: [], fees: [{t: 2, amount: 20}]};
const b = J.tradeStats(bo, 600);
near(b.cost, 4 * 500 * 1.025 + 20, 'buy-order cost');
near(b.realized, 700 * 0.96 - b.cost / 4, 'buy-order realized');
near(b.unrealized, 3 * 600 - 3 * b.cost / 4, 'unrealized');
assert.strictEqual(J.tradeStats(bo, null).unrealized, null);

// Account: I start with 100k; a friend adds 100k after I made 20k (book 120k -> NAV 1.2).
const ev = [
  {type: 'capital', id: 'c1', t: 0, amount: 100000, who: 'me'},
  {type: 'trade', id: 't1', t: 1, units: 10, price: 5000, buy_order: false, travel_fee: 0,
    sales: [{t: 2, units: 10, price: 7608.695652173913, listed: false, tax: 0.08}], lost: [], fees: []},
  {type: 'capital', id: 'c2', t: 3, amount: 100000, who: 'Ceres'},
  {type: 'balance', id: 'b1', t: 3.5, silver: 219000},
];
const A = J.account(ev);
near(A.realized, 20000, 'realized');
near(A.cash, 220000, 'cash');
near(A.equity, 220000, 'equity');
near(A.pnl, 20000, 'pnl');
const me = A.holders.find(h => h.who === 'me'), ce = A.holders.find(h => h.who === 'Ceres');
near(me.value, 120000, 'my stake'); near(ce.value, 100000, "friend's stake (joined after the profit)");
near(A.check.diff, -1000, 'balance check');
// A later 22k profit is shared by units: me 120/220, Ceres 100/220.
ev.push({type: 'trade', id: 't2', t: 4, units: 1, price: 100000, buy_order: false, travel_fee: 0,
  sales: [{t: 5, units: 1, price: 122000 / 0.92, listed: false, tax: 0.08}], lost: [], fees: []});
const B = J.account(ev);
near(B.holders.find(h => h.who === 'me').pnl, 20000 + 22000 * 120 / 220, 'my share');
near(B.holders.find(h => h.who === 'Ceres').pnl, 22000 * 100 / 220, "friend's share");
// Paying the friend out redeems their units at the current value.
ev.push({type: 'capital', id: 'c3', t: 6, amount: -110000, who: 'Ceres'});
const C = J.account(ev);
near(C.holders.find(h => h.who === 'Ceres').value, 0, 'paid out');
near(C.holders.find(h => h.who === 'me').value, 132000, 'my stake unchanged by the payout');

console.log('journal maths: all checks passed');

// The scanner's plan scales to the units you actually traded.
const plan = {type: 'trade', id: 'p', t: 1, units: 5, price: 100, buy_order: false, travel_fee: 0,
  plan: {units: 10, ce: 400, profit_t: 600}, sales: [{t: 2, units: 5, price: 200, listed: false, tax: 0.08}], lost: [], fees: []};
const mc = J.modelCheck(J.account([plan]).trades);
near(mc.worth, 200, 'plan scaled to half'); near(mc.ifWorks, 300, 'if-works scaled'); assert.strictEqual(mc.n, 1);
console.log('plan scaling: ok');
