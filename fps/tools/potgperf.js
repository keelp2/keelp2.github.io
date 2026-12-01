// Play-of-the-game CPU cost per replay frame (finds stalls).  Usage: node fps/tools/potgperf.js
const { chromium } = require('playwright');
(async () => { const close = await require('./serve')(8812); const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 480, height: 270 } }); const errs = []; p.on('pageerror', e => errs.push(e.message + (e.stack || '').split('\n')[1]));
  await p.addInitScript(() => { localStorage.setItem('breachpoint', JSON.stringify({ intro: false, fullscreen: false, quality: 'medium', qv: 2, hv: 4 })); });
  await p.goto('http://127.0.0.1:8812/index.html'); await p.waitForFunction(() => window.__bp, null, { timeout: 240000 });
  await p.evaluate(() => __bp.startBotMatch()); await p.waitForFunction(() => __bp.game.mode === 'botdm' && __bp.enemies().length > 1, null, { timeout: 300000 });
  const r = await p.evaluate(() => { const B = __bp, L = B.potgLab(), P = B.player; P.protT = 1e9; const step = 1 / 30;
    for (let i = 0; i < 240; i++) { B.game.time += step; L.potgRecord(step); for (const e of B.enemies().slice()) if (!e.dead) e.update(step); P.yaw += 0.03; }
    const e = B.enemies().find(x => !x.dead); e.protT = 0; e.damage(9999, true, null, 'player'); for (let i = 0; i < 30; i++) { B.game.time += step; L.potgRecord(step); }
    const pick = L.potgPick(); if (!pick) return { err: 'no pick', frames: L.POTG.frames.length };
    L.startPotg(() => {}, pick, false); const times = [], yaws = [], ys = []; const cam = B.cam(), fw = new THREE.Vector3(); for (let i = 0; i < 200 && B.game.potg; i++) { const t0 = performance.now(); L.updatePotg(1 / 60); times.push(performance.now() - t0); cam.getWorldDirection(fw); yaws.push(Math.atan2(fw.x, fw.z)); ys.push(cam.position.y); }
    const dy = []; for (let i = 1; i < yaws.length; i++) { let d = yaws[i] - yaws[i - 1]; d = Math.atan2(Math.sin(d), Math.cos(d)); dy.push(d); } const active = dy.slice(20, -20), mean = active.reduce((a, b) => a + b, 0) / active.length, dev = Math.sqrt(active.reduce((a, b) => a + (b - mean) ** 2, 0) / active.length);
    const hy = []; for (let i = 1; i < ys.length; i++) hy.push(Math.abs(ys[i] - ys[i - 1]));
    var smooth = { turnPerFrame: +mean.toFixed(4), jitterSD: +dev.toFixed(4), worstStep: +Math.max(...active.map(Math.abs)).toFixed(4), camYJumpMax: +Math.max(...hy).toFixed(3) };
    times.sort((a, b) => a - b); return { frames: L.POTG.frames.length, n: times.length, med: +times[times.length >> 1].toFixed(2), p95: +times[Math.floor(times.length * 0.95)].toFixed(2), max: +times[times.length - 1].toFixed(1), over16: times.filter(t => t > 16).length, smooth }; });
  console.log(JSON.stringify(r), errs.slice(0, 3)); await b.close(); close(); })();
