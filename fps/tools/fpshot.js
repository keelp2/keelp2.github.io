// First-person screenshot in a real match.  Usage: W=ar15 OUT=/tmp/fp.jpg [Q=high] [ADS=1] node fps/tools/fpshot.js
// W is a weapon id from WEAPONS (omit for the class default). RL=0.2 [EMPTY=1] freezes the viewmodel at that point of a reload. FIRE=1 fires a burst and holds the muzzle flash. OPTIC=acog fits a sight first.
const { chromium } = require('playwright'); const fs = require('fs');
(async () => { const close = await require('./serve')(8792); const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(q => { localStorage.setItem('breachpoint', JSON.stringify({ intro: false, fullscreen: false, quality: q, qv: 2, hv: 3 })); }, process.env.Q || 'high');
  if (process.env.MAP) await p.addInitScript(m => { window._map = m; }, +process.env.MAP);
  await p.goto('http://127.0.0.1:8792/index.html'); await p.waitForFunction(() => window.__bp, null, { timeout: 240000 });
  await p.evaluate(() => { const B = __bp; Object.assign(B.settings, { cls: 'assault' }); if (window._map !== undefined) B.settings.map = window._map; B.startGame(); });
  await p.waitForFunction(() => __bp.game.state === 'play' && !document.getElementById('loading').classList.contains('on'), null, { timeout: 240000 }); await p.waitForFunction(() => !__bp.gunModels || __bp.gunModels().m4 && __bp.gunModels().lever && __bp.gunModels().deagle && __bp.gunModels().lee && __bp.gunModels().akm, null, { timeout: 120000 }).catch(() => {});
  const ids = await p.evaluate(([w, opt]) => { const B = __bp; B.player.protT = 1e9; for (const e of B.enemies()) e.group && (e.group.visible = false); if (w && opt) { B.settings.att[w] = Object.assign({}, B.settings.att[w], { optic: opt }); B.gunLab().applyAttachments(B.WEAPONS.find(x => x.id === w)); } if (w) B.equip(w); return B.WEAPONS.map(x => x.id); }, [process.env.W || '', process.env.OPTIC || '']);
  if (process.env.YAW || process.env.POS || process.env.PITCH) await p.evaluate(([yw, ps, pt]) => { const P = __bp.player; if (yw) { if (yw[0] === '=') P.yaw = +yw.slice(1); else P.yaw += +yw; } if (pt) P.pitch = +pt; if (ps) { const [x, z] = ps.split(',').map(Number); P.pos.x = x; P.pos.z = z; P.pos.y = __bp.TH(x, z); } }, [process.env.YAW || '', process.env.POS || '', process.env.PITCH || '']); /* YAW=radians to turn (=r for absolute), POS=x,z, MAP=index */
  if (process.env.ADS) await p.evaluate(() => __bp.setMouse(false, true));
  await p.waitForTimeout(+(process.env.WAIT || 9000));
  if (process.env.RL) { await p.evaluate(([rl, em]) => { const W = __bp.wst; W.reloading = true; W.reloadTotal = 1e4; W.reloadT = 1e4 * (1 - rl); W.rlEmpty = !!em; W.rlEv = 9; }, [+process.env.RL, process.env.EMPTY || '']); await p.waitForTimeout(5000); } /* frozen at that point of the reload */
  if (process.env.FIRE) { await p.evaluate(() => __bp.setMouse(true, !!0)); await p.waitForTimeout(6000); await p.evaluate(() => { __bp.setMouse(false, false); const v = __bp.vmState(), m = __bp.vmRef()[__bp.wst.cur]; v.flashT = 1e9; m.flash.visible = true; if (m.flame) m.flame.visible = true; }); await p.waitForTimeout(2500); } /* FIRE=1: hold the trigger, then freeze the flash on screen */
  await p.screenshot({ path: process.env.OUT || 'fp.jpg', quality: 88, type: 'jpeg', ...(process.env.CROP ? { clip: { x: 430, y: 260, width: 530, height: 280 } } : {}) });
  console.log(errs.slice(0, 3), process.env.W ? '' : ids.join(' ')); await b.close(); close(); })();
