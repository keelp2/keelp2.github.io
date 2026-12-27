// Usage: node tools/page_check.js /abs/path/index.html BUDGET out.json, then
//        python3 tools/page_check.py index.html BUDGET out.json
// Needs Playwright.
// Compare the page's size()/score() with the scanner's report.at_budget, clock frozen at the scan.
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const html = fs.readFileSync(process.argv[2], 'utf8');
  const D = JSON.parse(html.match(/<script id="data" type="application\/json">([\s\S]*?)<\/script>/)[1].replace(/<\\\//g, '</'));
  const b = await chromium.launch(); const p = await b.newPage();
  await p.route(/albion-online-data\.com/, r => r.abort());
  await p.clock.install({time: Date.parse(D.meta.ages_at)});
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.argv[2]);
  await p.waitForFunction(() => window.ALBION);
  const out = await p.evaluate(budget => {
    const box = document.getElementById('tp'); box.checked = true;
    return window.ALBION.rows.map(r => { window.ALBION.size(r, budget); return [r.i, r.ce, r.ev, r.units, r.travel, r.p_ok, r.p_ask]; });
  }, +process.argv[3]);
  fs.writeFileSync(process.argv[4], JSON.stringify(out));
  console.log('rows', out.length, 'errors', errs);
  await b.close();
})();
