// Headless smoke test: loads the game, starts a match, plays a few seconds past the intro, and reports page errors AND in-game frame
// errors (the main loop catches those and logs "frame error ..." to the console). Must print "[] true".  Usage: node fps/tools/check.js
const { chromium } = require('playwright');
(async () => { const close = await require('./serve')(8790); const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 480, height: 270 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' | ' + (e.stack || '').split('\n').slice(1, 3).join(' '))); p.on('console', m => { if (m.type() === 'error' && /frame error/.test(m.text())) errs.push(m.text().split('\n').slice(0, 2).join(' ')); });
  await p.addInitScript(() => { localStorage.setItem('breachpoint', JSON.stringify({ intro: false, fullscreen: false, quality: 'low', qv: 2, hv: 4 })); });
  await p.goto('http://127.0.0.1:8790/index.html'); await p.waitForTimeout(8000); const ok = await p.evaluate(() => !!window.__bp);
  if (ok && !process.env.NOPLAY) { try { await p.evaluate(() => __bp.startGame()); await p.waitForFunction(() => __bp.game.state === 'play' && !(__bp.game.introT > 0), null, { timeout: 180000 });
      await p.evaluate(() => { const P = __bp.player; P.protT = 1e9; const x = P.pos.x - Math.sin(P.yaw) * 9, z = P.pos.z - Math.cos(P.yaw) * 9; for (const k of ['frag', 'smoke', 'flash', 'molotov']) __bp.detonate(k, x, __bp.TH(x, z) + 0.2, z); const K = __bp.ksLab(), at = new THREE.Vector3(x + 30, __bp.TH(x + 30, z), z); K.callAirstrike(at, 'air'); K.callAirstrike(at.clone().setX(at.x + 20), 'air3'); __bp.game.uavT = 8; }); /* exercise the effect paths too: grenades, jets + bomber with contrails, UAV */ /* exercise the effect paths too */
      await p.waitForTimeout(6000); } catch (e) { errs.push('match did not start: ' + e.message.split('\n')[0]); } }
  console.log(errs.slice(0, 5), ok); await b.close(); close(); })();
