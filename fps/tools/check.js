// Headless smoke test: loads the game and prints page errors. Must print "[] true".  Usage: node fps/tools/check.js
const { chromium } = require('playwright');
(async () => { const close = await require('./serve')(8790); const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' | ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
  await p.goto('http://127.0.0.1:8790/index.html'); await p.waitForTimeout(15000); console.log(errs.slice(0, 5), await p.evaluate(() => !!window.__bp)); await b.close(); close(); })();
