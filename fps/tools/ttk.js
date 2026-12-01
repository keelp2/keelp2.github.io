// Shots-to-kill and time-to-kill per weapon at the current health setting (body shots; head in brackets).  Usage: node fps/tools/ttk.js
const { chromium } = require('playwright');
(async () => { const close = await require('./serve')(8808); const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 320, height: 180 } });
  await p.goto('http://127.0.0.1:8808/index.html'); await p.waitForFunction(() => window.__bp, null, { timeout: 240000 });
  const r = await p.evaluate(() => { const HP = 100 * (({ hardcore: 30, core: 100, tough: 150, classic: 100 })[__bp.settings.health] || 100) / 100, out = [];
    for (const w of __bp.WEAPONS) { if (w.melee || w.launcher) continue; const [r0, r1, mn] = w.range, n = w.pellets || 1, iv = 60 / w.rpm;
      const stk = d => Math.ceil(HP / d), row = { id: w.id, cat: w.cat, dmg: w.dmg, rpm: w.rpm, head: w.head };
      if (n > 1) { row.pelletsToKillClose = Math.ceil(HP / w.dmg) + '/' + n; row.shotsFar = Math.ceil(HP / (w.dmg * mn * n * 0.6)); }
      else { const c = stk(w.dmg), f = stk(w.dmg * mn); row.close = c + ' (' + Math.ceil(HP / (w.dmg * w.head)) + 'h) ' + Math.round((c - 1) * iv * 1000) + 'ms'; row.far = f + ' ' + Math.round((f - 1) * iv * 1000) + 'ms @' + r1 + 'm'; }
      out.push(row); } return { HP, out }; });
  console.log('HP', r.HP); for (const x of r.out) console.log(JSON.stringify(x)); await b.close(); close(); })();
