// Two-tab online smoke test (host + client in one browser, linked by fakepeer.js instead of the PeerJS cloud server).
// usage: MODE=tdm|ffa|kc|dom|sd|hp|hq|gun|inf|surv node fps/tools/online/online-test.js   (prints both clients' state before/after a kill, and any page errors)
const { chromium } = require('playwright'); const fs = require('fs');
const MODE = process.env.MODE || 'tdm', PORT = +(process.env.PORT || 8970), BOTS = +(process.env.BOTS || 0);
(async () => { const close = await require('../serve')(PORT); const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 800, height: 450 } }); const fake = fs.readFileSync(__dirname + '/fakepeer.js', 'utf8');
  await ctx.addInitScript(fake); await ctx.addInitScript(() => localStorage.setItem('breachpoint', JSON.stringify({ intro: false, fullscreen: false, quality: 'low', qv: 2, hv: 4 })));
  const H = await ctx.newPage(), C = await ctx.newPage(); const errs = []; for (const [n, p] of [['H', H], ['C', C]]) { p.on('pageerror', e => errs.push(n + ' E ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load|ERR_|404/.test(m.text())) errs.push(n + ' CE ' + m.text().slice(0, 160)); }); }
  for (const p of [H, C]) { await p.goto('http://127.0.0.1:' + PORT + '/index.html'); await p.waitForFunction(() => window.__bp, null, { timeout: 240000 }); }
  const code = await H.evaluate(async ([mode, bots]) => { const M = __bp.mpLab(); M.hostLobby(false, bots); await new Promise(r => setTimeout(r, 800)); const MP = M.MP; const v = mode; MP.obj = ['kc', 'dom', 'sd', 'hp', 'hq', 'gun', 'inf'].includes(v) ? v : null; MP.mode = v === 'gun' ? 'ffa' : MP.obj ? 'tdm' : v; MP.map = 11; MP.limit = 30; if (bots) { MP.botN = bots; } return MP.code; }, [MODE, BOTS]);
  await C.evaluate(async code => { __bp.mpLab().joinLobby(code); }, code);
  await H.waitForFunction(() => { const MP = __bp.mpLab().MP; return Object.keys(MP.players).some(k => k !== MP.myId && !MP.players[k].bot); }, null, { timeout: 120000 }); /* wait for the human client, not just bots */
  await H.evaluate(() => __bp.mpLab().hostStartMatch());
  for (const p of [H, C]) await p.waitForFunction(() => __bp.game.state === 'play' && !document.getElementById('loading').classList.contains('on'), null, { timeout: 600000, polling: 1000 });
  await H.waitForTimeout(8000);
  const st = async p => p.evaluate(() => { const M = __bp.mpLab(), MP = M.MP; return { me: MP.myId && MP.myId.slice(0, 6), mode: MP.mode, obj: MP.obj, team: (MP.players[MP.myId] || {}).team, remotes: M.remoteList().length, rpos: M.remoteList().map(r => r.pos.toArray().map(v => +v.toFixed(1)).join(',')).join(' | '), ts: MP.teamScore, hud: (document.getElementById('objhud') || {}).textContent, top: document.getElementById('leftl').textContent + ' ' + document.getElementById('left').textContent + ' / ' + document.getElementById('scorel').textContent + ' ' + document.getElementById('score').textContent, alive: __bp.player.alive, gun: M.WEAPONS[M.wst.cur].id }; });
  console.log('MODE', MODE, 'H', JSON.stringify(await st(H))); console.log('MODE', MODE, 'C', JSON.stringify(await st(C)));
  // client kills host (direct damage path): the client fires at the host; we simulate via host taking damage from client id
  const kill = await H.evaluate(() => { const M = __bp.mpLab(), MP = M.MP; const cid = Object.keys(MP.players).find(k => k !== MP.myId && !MP.players[k].bot); const P = __bp.player; P.protT = 0; try { __bp.spawnLab().damagePlayer(500, null, cid); } catch (e) { return 'err ' + e.message; } return 'host alive ' + P.alive; });
  await H.waitForTimeout(3000);
  console.log('MODE', MODE, 'after kill', kill, 'H', JSON.stringify(await st(H))); console.log('MODE', MODE, 'C', JSON.stringify(await st(C)));
  console.log('ERRS', JSON.stringify(errs.slice(0, 8)));
  await b.close(); close(); })();
