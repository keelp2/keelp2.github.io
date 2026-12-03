// ---- WHITE PHOSPHORUS (12-kill streak, MW-style): airbursts over the enemy's side of the map rain burning phosphorus — a wall
//      of white smoke for 20 s, enemies caught in it burn (damage over time) and stagger, and you see them through it: red
//      thermal boxes on screen and pips on your minimap. Bots inside can't see out (the smoke blocks sight like any smoke).
KS_DEFS.wp = { n: 12, name: 'WHITE PHOSPHORUS', desc: 'Airbursts blanket the enemy side in burning white smoke for 20 s: they burn and stagger, you see them through it' };
KS_ORDER.splice(KS_ORDER.indexOf('gunship'), 0, 'wp');
KS_ICON.wp = '<svg viewBox="0 0 24 24"><g fill="currentColor"><circle cx="12" cy="6" r="3"/><circle cx="7" cy="9" r="2.4"/><circle cx="17" cy="9" r="2.4"/><path d="M6 13l1 9M10 13l.5 8M14 13l-.5 8M18 13l-1 9" stroke="currentColor" stroke-width="1.6" fill="none"/></g></svg>';
KS_FEED.wp = 'WHITE PHOSPHORUS';
const WP = { on: false };
const _wpSup = supportStart; supportStart = function () { if (SURV.support[0] === 'wp' && supOn() && player.alive && game.state === 'play' && !(game.empT > 0)) { if (SURV.open) closeBuy(); SURV.support.shift(); return wpStart(); } return _wpSup(); };
/* by: a bot that called it (offline). An enemy bot's White Phosphorus comes down over YOUR side and burns you and your team. */
const wpHot = e => WP.hostile ? isAlly(PLAYER_T, e) : !isAlly(PLAYER_T, e);
function wpStart(by) { const hostile = !!(by && !isAlly(PLAYER_T, by)); WP.by = by || null; WP.hostile = hostile; const [x0, z0, x1, z1] = world.L.bounds, foes = enemies.filter(e => !e.dead && wpHot(e)); if (hostile && player.alive) foes.push(player, player, player);
  let cx, cz; if (foes.length) { cx = foes.reduce((a, e) => a + e.pos.x, 0) / foes.length; cz = foes.reduce((a, e) => a + e.pos.z, 0) / foes.length; } else { const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2; cx = 2 * mx - player.pos.x; cz = 2 * mz - player.pos.z; }
  cx = clamp(cx, x0 + 4, x1 - 4); cz = clamp(cz, z0 + 4, z1 - 4); const R = clamp(Math.max(x1 - x0, z1 - z0) * 0.22, 14, 30);
  Object.assign(WP, { on: true, t: 0, life: 20, cx, cz, R, dmgT: 0, bursts: 0 }); showHint(hostile ? 'ENEMY WHITE PHOSPHORUS INBOUND · ' + String(by.name || '').toUpperCase() : by ? 'FRIENDLY WHITE PHOSPHORUS · ' + String(by.name || '').toUpperCase() : 'WHITE PHOSPHORUS INBOUND', hostile ? '#ff6b5a' : '#ffcf6b'); sfx.play('wave');
  const W0 = world; KSFX.push(function wpTick(dt) { if (world !== W0 || game.state === 'menu' || game.state === 'mpover' || !WP.on) { wpEnd(); return false; } return wpStep(dt); }); }
function wpStep(dt) { WP.t += dt;
  /* five airbursts over the first 2.5 s, each seeding smoke and a shower of burning streaks */
  while (WP.bursts < 5 && WP.t > 0.4 + WP.bursts * 0.5) { const a = rand(0, 6.283), r = WP.R * Math.sqrt(Math.random()) * 0.8, x = WP.cx + Math.cos(a) * r, z = WP.cz + Math.sin(a) * r, y = TH(x, z); WP.bursts++;
    const sp = spatial(new V3(x, y + 30, z)); sfx.boom(sp.dist, sp.pan, 0.6); try { sparks.burst(x, y + 30, z, 60, 9, 1, 0.97, 0.85, 1.4, 1); spawnBoom(new V3(x, y + 30, z), 3); } catch (e) {}
    for (let k = 0; k < 2; k++) { const b = rand(0, 6.283), q = rand(2, 9); makeSmoke(new V3(x + Math.cos(b) * q, y, z + Math.sin(b) * q), { col: 0xf4f4f0, r: rand(7, 10), h: 6.5, t: WP.life - WP.t + rand(-1, 1), op: 0.9, n: 90, size: 7.5 }); } }
  /* the ground keeps burning: embers spit up out of the cloud */
  if (Math.random() < dt * 25) { const a = rand(0, 6.283), r = WP.R * Math.sqrt(Math.random()), x = WP.cx + Math.cos(a) * r, z = WP.cz + Math.sin(a) * r; try { sparks.emit(x, TH(x, z) + 0.2, z, rand(-0.5, 0.5), rand(2, 4), rand(-0.5, 0.5), 1, 0.9, 0.7, 0.6, 1); } catch (e) {} }
  WP.dmgT -= dt; if (WP.dmgT <= 0 && WP.t > 1.2) { WP.dmgT = 0.5;
    const by = WP.by && !WP.by.dead ? WP.by : WP.by ? null : 'player';
    for (const e of enemies) { if (e.dead || !wpHot(e) || !wpIn(e.pos)) continue; e.stunT = Math.max(e.stunT || 0, 0.7); e.protT = 0;
      game.ksKind = 'WHITE PHOSPHORUS'; game.ownSupport = !WP.by; try { e.damage(5, false, null, by || undefined); } finally { game.ksKind = null; game.ownSupport = false; } }
    if (WP.hostile && player.alive && wpIn(player.pos)) { game.ksKind = 'WHITE PHOSPHORUS'; try { damagePlayer(5, 'fire', by && by !== 'player' ? by : undefined); } finally { game.ksKind = null; } game.shake = Math.min(1.2, (game.shake || 0) + 0.15); } }
  wpMarks(); if (WP.t > WP.life) { showHint('WHITE PHOSPHORUS BURNED OUT', '#ffcf6b'); wpEnd(); return false; } return true; }
const wpIn = p => Math.hypot(p.x - WP.cx, p.z - WP.cz) < WP.R;
/* thermal boxes over every enemy inside the cloud */
function wpMarks() { let ov = $('wpmk'); if (!ov) { ov = document.createElement('div'); ov.id = 'wpmk'; $('hud').appendChild(ov); } let html = '';
  if (WP.on && player.alive && !WP.hostile) for (const e of enemies) { if (e.dead || isAlly(PLAYER_T, e) || !wpIn(e.pos)) continue; const v = new V3(e.pos.x, e.pos.y + 1, e.pos.z).project(camera); if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) continue;
    const d = e.pos.distanceTo(player.pos), w = clamp(900 / Math.max(4, d), 8, 60); html += `<i style="left:${((v.x * 0.5 + 0.5) * 100).toFixed(2)}%;top:${((-v.y * 0.5 + 0.5) * 100).toFixed(2)}%;width:${w.toFixed(0)}px;height:${(w * 2).toFixed(0)}px"></i>`; }
  if (ov._h !== html) { ov._h = html; ov.innerHTML = html; } }
function wpEnd() { WP.on = false; const ov = $('wpmk'); if (ov) { ov.innerHTML = ''; ov._h = ''; } }
function wpReset() { wpEnd(); }
const _wpPips = decoyPips; decoyPips = function (cb) { _wpPips(cb); if (WP.on && !WP.hostile) for (const e of enemies) if (!e.dead && !isAlly(PLAYER_T, e) && wpIn(e.pos)) cb(e.pos.x, e.pos.z); };
/* ---- CLUSTER STRIKE (7-kill streak, MW-style): mark a spot on the tablet; five cluster mortar rounds whistle in over 3 s in a tight
   pattern, each bursting into a ring of bomblets */
KS_DEFS.cluster = { n: 7, name: 'CLUSTER STRIKE', desc: 'Mark a spot on your tablet: five cluster mortar rounds saturate it over 3 s' };
KS_ORDER.splice(KS_ORDER.indexOf('air3'), 0, 'cluster');
KS_ICON.cluster = '<svg viewBox="0 0 24 24"><g fill="currentColor"><path d="M11 2h2l1 6h-4z"/><circle cx="12" cy="15" r="3"/><circle cx="6" cy="17" r="2"/><circle cx="18" cy="17" r="2"/><circle cx="9" cy="21" r="1.6"/><circle cx="15" cy="21" r="1.6"/></g></svg>';
KS_FEED.cluster = 'CLUSTER STRIKE';
const _clConfirm = tabletConfirm; tabletConfirm = function () { const T = SURV.tgt; if (T && T.id === 'cluster' && T.t >= 0.25) { SURV.support.shift(); supportCancel(); clusterStrike(new V3(T.x, 0, T.z), MP.active ? MP.myId : 'player'); sfx.play('pickup'); return; } return _clConfirm(); };
function clusterStrike(at, owner) { showHint(owner instanceof Enemy ? (isAlly(PLAYER_T, owner) ? 'FRIENDLY CLUSTER STRIKE · ' : 'ENEMY CLUSTER STRIKE INBOUND · ') + String(owner.name || '').toUpperCase() : 'CLUSTER STRIKE INBOUND', owner instanceof Enemy && isAlly(PLAYER_T, owner) ? '#7ac4ff' : '#ff6b5a'); const shells = []; for (let i = 0; i < 5; i++) { const a = rand(0, 6.283), r = i === 0 ? 0 : rand(2.5, 6.5); shells.push({ x: at.x + Math.cos(a) * r, z: at.z + Math.sin(a) * r, t: 1.6 + i * 0.6 + rand(-0.1, 0.1), wh: false, done: false }); }
  if (MP.active && owner === MP.myId) netSend({ t: 'clus', x: Math.round(at.x * 10) / 10, z: Math.round(at.z * 10) / 10, by: MP.myId });
  let t = 0; const W0 = world; KSFX.push(function clusterTick(dt) { if (world !== W0 || game.state === 'menu' || game.state === 'mpover') return false; t += dt; let left = 0;
    for (const s of shells) { if (s.done) continue; left++; const y = TH(s.x, s.z);
      if (!s.wh && t > s.t - 0.9) { s.wh = true; const sp = spatial(new V3(s.x, y + 2, s.z)); sfx.play('whiz', Object.assign({ vol: 1 }, sp)); }
      if (t > s.t - 0.25 && !s.tr) { s.tr = true; try { spawnTracer(new V3(s.x + 3, y + 40, s.z + 1), new V3(s.x, y + 0.2, s.z), 0xffe0a0, 250, 0.05); } catch (e) {} }
      if (t >= s.t) { s.done = true; const p = new V3(s.x, y + 0.3, s.z); game.ksKind = 'CLUSTER STRIKE'; game.ownSupport = owner === 'player' || owner === MP.myId;
        try { explosion(p, 5, 150, owner); for (let k = 0; k < 4; k++) { const b = k / 4 * 6.283 + rand(-0.4, 0.4), q = rand(2.2, 3.6), x = s.x + Math.cos(b) * q, z = s.z + Math.sin(b) * q; setTimeout(() => { if (world !== W0 || game.state === 'menu') return; game.ksKind = 'CLUSTER STRIKE'; game.ownSupport = owner === 'player' || owner === MP.myId; try { explosion(new V3(x, TH(x, z) + 0.2, z), 2.8, 70, owner); } finally { game.ksKind = null; game.ownSupport = false; } }, 120 + k * 70); } }
        finally { game.ksKind = null; game.ownSupport = false; } } }
    return left > 0; }); }
/* ---- bots call these offline (CoD): a bot on a 7-kill life marks a Cluster Strike — an enemy's lands on you, a teammate's on a
   bunch of enemies; a 12-kill life brings White Phosphorus (enemies roll it against their EMP) */
function botCluster(e) { const foe = !isAlly(PLAYER_T, e); let at = null;
  if (foe) { const tg = [player.alive ? player : null].concat(enemies.filter(o => !o.dead && isAlly(PLAYER_T, o))).filter(Boolean); const t = tg[Math.random() < 0.65 || tg.length < 2 ? 0 : 1 + Math.floor(Math.random() * (tg.length - 1))]; if (t) at = t.pos.clone(); }
  else { const tg = enemies.filter(o => !o.dead && !isAlly(PLAYER_T, o)); let best = null, bn = -1; for (const o of tg) { const n = tg.filter(q => q.pos.distanceTo(o.pos) < 8).length; if (n > bn) { bn = n; best = o; } } if (best) at = best.pos.clone(); }
  if (!at) return false; at.x += rand(-3, 3); at.z += rand(-3, 3); clusterStrike(at, e); return true; }
function botWP(e) { if (WP.on) return false; wpStart(e); return true; }
