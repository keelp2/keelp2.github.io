// ============================================================ PLAY OF THE GAME
// Every client records its own view of the match (~20 snapshots/s: everyone's position, facing, aim, alive) plus tracers,
// explosions and kills. At the end the best ~8 s is scored from the kill feed (which every client shares, so everyone picks
// the same hero) and replayed over the hero's shoulder before the results. Nothing extra goes over the network.
const POTG = { on: false, t: 0, acc: 0, frames: [], ev: [], actors: {}, names: {}, nid: 0 };
function potgReset() { const on = game.mode === 'botdm' || (MP.active && MP.mode !== 'surv'); Object.assign(POTG, { on, t: 0, acc: 0, frames: [], ev: [], actors: {}, names: {}, nid: 0, hasHit: false }); }
function potgActor(id, info) { if (!POTG.actors[id]) { POTG.actors[id] = info; for (const n of info.names) POTG.names[n] = id; } }
function potgRecord(dt) {
  if (!POTG.on || game.outro || game.introT > 0) return; POTG.t += dt; POTG.acc += dt; if (POTG.acc < 1 / 60) return; POTG.acc -= 1 / 60; if (POTG.acc > 0.1) POTG.acc = 0; /* 60 Hz, like the screen: replays move exactly like play */
  if (POTG.frames.length > 60 * 600) POTG.frames.splice(0, 60 * 60); // keep at most 10 minutes
  const a = [], myTeam = MP.active && MP.mode === 'tdm' ? mpTeamOf(PLAYER_T) : 0;
  potgActor('me', { names: ['You', cleanName(settings.name)], name: cleanName(settings.name) + '#' + PROFILE.tag, kind: cls().model, faction: myTeam, seed: PROFILE.id, human: true });
  a.push(['me', player.pos.x, player.pos.y, player.pos.z, player.yaw + Math.PI, player.pitch || 0, player.alive ? 1 : 0, FIN.on ? finWeapon() : WEAPONS[wst.cur].id, Math.round(wst.ads * 10) / 10, Math.round((player.crouch || 0) * 10) / 10, player.sliding ? 1 : 0, myActBits()]);
  for (const e of enemies) { if (!e._pid) e._pid = 'e' + (POTG.nid++); potgActor(e._pid, { names: [e.T && e.T.name, e.netId && MP.players[e.netId] && MP.players[e.netId].name].filter(Boolean), name: (e.T && e.T.name) || 'Bot', kind: e.kind, faction: e.look ? e.look.faction : 1, seed: e.T && e.T.name, human: false, troop: e.troop });
    const gp = e.group && !e.dead ? e.group.position : e.pos; a.push([e._pid, gp.x, gp.y, gp.z, (e.aimYaw !== undefined ? e.aimYaw + (e.errX || 0) : e.yaw), (e.aimPitch || 0) + (e.errY || 0) + (e.recoilP || 0), e.dead ? 0 : 1, e.W ? e.W.id : 'rifle', botAds(e), Math.round((e.crouchK || 0) * 10) / 10, e.sliding ? 1 : 0, botActBits(e)]); }
  for (const r of remoteList) { const id = 'r' + r.id; potgActor(id, { names: [r.name], name: r.name, kind: r.kind, faction: r.look ? r.look.faction : 0, seed: r.name, look: r.look, human: !(MP.players[r.id] && MP.players[r.id].bot), troop: r.troop });
    const rs = r.recState && r.recState(); a.push([id, rs ? rs.x : r.pos.x, rs ? rs.y : r.pos.y, rs ? rs.z : r.pos.z, (rs ? rs.yaw : r.yaw) + Math.PI, rs ? rs.pitch : r.pitch || 0, r.dead ? 0 : 1, r.weaponId || 'rifle', r.lastAd || 0, r.lastH ? clamp((1.75 - r.lastH) / 0.6, 0, 1) : 0, r.lastSl || 0, r.acBits | 0]); }
  { const A = POTG.actors.me; (A.att || (A.att = {}))[WEAPONS[wst.cur].id] = Object.assign({}, settings.att[WEAPONS[wst.cur].id]); }
  for (const r of remoteList) if (r.att && r.weaponId) { const A = POTG.actors['r' + r.id]; if (A) (A.att || (A.att = {}))[r.weaponId] = r.att; }
  const k = []; if (HELI.on) k.push(['h', HELI.pos.x, HELI.pos.y, HELI.pos.z, HELI.g.rotation.y]); for (const id in HELI.ghosts) { const G = HELI.ghosts[id].g; k.push(['h', G.position.x, G.position.y, G.position.z, G.rotation.y]); } if (PRED.on && !GS.on && !DR.on && PRED.pos) k.push(['p', PRED.pos.x, PRED.pos.y, PRED.pos.z, PRED.yaw, PRED.pitch]);
  POTG.frames.push(k.length ? { t: POTG.t, a, k } : { t: POTG.t, a });
}
/* #291 a hit lands: who shot (replay actor id) and whether it was a headshot, so replays show every marker the shooter saw */
const potgHit = (ka, kv, h) => { if (ka && POTG.on) { POTG.hasHit = true; potgEvent('hit', { ka, kv, h: h ? 1 : 0 }); } };
const potgEvent = (type, o) => { if (POTG.on && !game.outro && game.state === 'play' && !game.potg) POTG.ev.push(Object.assign({ t: POTG.t, type }, o)); };
function potgPick() { // CoD-style scoring: kills, headshots, kill chains, long shots, the match winner; online, real players beat bots
  const posAt = (id, t) => { let best = null, bd = 1e9; for (let i = Math.max(0, Math.floor(POTG.frames.length * t / Math.max(POTG.t, 1)) - 40); i < POTG.frames.length; i++) { const f = POTG.frames[i], d = Math.abs(f.t - t); if (d < bd) { bd = d; best = f; } else if (f.t > t) break; } const a = best && best.a.find(x => x[0] === id); return a ? new V3(a[1], a[2], a[3]) : null; };
  const kills = POTG.ev.filter(e => e.type === 'kill' && e.k && POTG.names[e.k] && POTG.names[e.k] !== POTG.names[e.v]), last = kills[kills.length - 1];
  const byHero = {}; for (const e of kills) (byHero[POTG.names[e.k]] || (byHero[POTG.names[e.k]] = [])).push(e);
  const anyHuman = Object.keys(byHero).some(id => POTG.actors[id] && POTG.actors[id].human); let best = null;
  for (const id in byHero) { if (MP.active && anyHuman && !POTG.actors[id].human) continue; const ks = byHero[id];
    for (let i = 0; i < ks.length; i++) { let j = i; while (j + 1 < ks.length && ks[j + 1].t - ks[j].t < 4.5 && ks[j + 1].t - ks[i].t < 9) j++; // a chain of kills, each within 4.5 s of the last
      const win = ks.slice(i, j + 1), n = win.length; let sc = 0;
      for (const k of win) { const ksk = !!KS_FEED[k.w]; let ks1 = 100 + (k.h ? 50 : 0); const a = posAt(id, k.t), v = posAt(POTG.names[k.v], k.t - 0.1); if (a && v && a.distanceTo(v) > 30) ks1 += 40; if (k === last) ks1 += 80; if (k.lowHp) ks1 += 40; sc += ksk ? ks1 * 0.6 : ks1; } /* streak kills count, but less than gunplay */
      sc += n > 1 ? 150 * (n - 1) * (1 + 0.25 * (n - 2)) : 0; if (id === 'me' && !MP.active) sc += 30;
      for (const o of POTG.ev) if (o.type === 'obj' && POTG.names[o.k] === id && o.t >= win[0].t - 6 && o.t <= win[n - 1].t + 2) sc += o.big ? 260 : 180; /* playing the objective: plants, defuses, captures, rescues */
      if (game.potgRes === 'win' || game.potgRes === 'loss') { const e = id === 'me' ? null : enemies.find(q => q._pid === id), ally = id === 'me' || (e ? isAlly(PLAYER_T, e) : false); if ((game.potgRes === 'win') === ally) sc *= 1.15; } /* the winners' play edges a tie */
      if (!best || sc > best.sc) best = { id, sc, n, t0: Math.max(win[0].t - 3.0, POTG.frames[0] ? POTG.frames[0].t : 0), t1: Math.min(win[n - 1].t + 1.8, win[0].t - 3 + 12), kills: win }; } }
  return best && POTG.frames.length > 10 ? best : null;
}
/* Final Killcam (CoD): a match that ends on a kill replays that kill through the killer's eyes before the victory screen */
function finalKillcam(then) { return then(); /* #172 the match ends on the outro, then PLAY OF THE GAME — one replay, not two */ try { if (!POTG.on || game.potg || game.finalKC || !POTG.frames.length) return then();
    const kills = POTG.ev.filter(e => e.type === 'kill' && e.k && POTG.names[e.k] && POTG.names[e.k] !== POTG.names[e.v] && POTG.actors[POTG.names[e.k]]), last = kills[kills.length - 1];
    if (!last || POTG.t - last.t > 4) return then(); game.finalKC = true; if (document.pointerLockElement) {} const t1 = Math.min(last.t + 1.2, POTG.t);
    startPotg(() => { game.finalKC = false; then(); }, { id: POTG.names[last.k], sc: 0, n: 1, t0: Math.max(0, last.t - 3.4), t1, kills: [last] }, false, true); if (!game.potg) game.finalKC = false; } catch (e) { game.finalKC = false; then(); } }
// Killcam: when you die, replay the last few seconds through your killer's eyes while you wait to respawn
function potgKillcam(id) { if (!(MP.active || game.mode === 'botdm') || !POTG.on || !id || !POTG.actors[id]) return; game.killcamQ = { id, t: POTG.t, at: game.time + 0.8 }; MP.respawnT = Math.max(MP.respawnT, 4.4); } // online and Bot Deathmatch
function killcamTick(dt) {
  const Q = game.killcamQ; if (Q && !game.potg && !player.alive && game.time >= Q.at) { game.killcamQ = null; const t1 = Math.min(Q.t + 0.9, POTG.t), ev = POTG.ev.filter(e => e.type === 'kill' && e.t >= Q.t - 0.5 && e.t <= Q.t + 0.5);
    /* #291 CoD: the killcam starts where the fight started — just before the killer's first hit on you in this engagement (hits <3 s apart), up to 7 s back */
    let f = Q.t; for (let i = POTG.ev.length - 1; i >= 0; i--) { const e = POTG.ev[i]; if (e.t > Q.t + 0.1) continue; if (e.t < Q.t - 7 || e.t < f - 3) break; if (e.type === 'hit' && e.ka === Q.id && e.kv === 'me') f = e.t; }
    startPotg(() => {}, { id: Q.id, sc: 0, n: 1, t0: Math.max(0, Math.min(t1 - 3.4, f - 0.6)), t1, kills: ev }, true); }
  if (game.potg && game.potg.killcam) { if (player.alive) endPotg(); else updatePotg(dt); }
}
/* #202 was this blood the hero's? Find one of the hero's tracers within 0.15 s either side whose line passes within 0.7 m of the hit (tracers end at the wall behind, and the blood can be logged before its tracer) */
function potgHeroHit(G, e) { const H = G.hero; if (!H) return false; const ev = POTG.ev, i0 = Math.max(0, G.ei - 40), i1 = Math.min(ev.length - 1, G.ei + 40);
  for (let i = i0; i <= i1; i++) { const t = ev[i]; if (t.type !== 'tr' || Math.abs(t.t - e.t) > 0.15 || Math.hypot(t.a[0] - H.x, t.a[2] - H.z) > 2.2) continue;
    const ax = t.a[0], ay = t.a[1], az = t.a[2], dx = t.b[0] - ax, dy = t.b[1] - ay, dz = t.b[2] - az, L2 = dx * dx + dy * dy + dz * dz || 1, u = clamp(((e.p[0] - ax) * dx + (e.p[1] - ay) * dy + (e.p[2] - az) * dz) / L2, 0, 1);
    if (Math.hypot(ax + dx * u - e.p[0], ay + dy * u - e.p[1], az + dz * u - e.p[2]) < 0.7) return true; }
  return false; }
function startPotg(done, Bk, killcam, final) {
  const B = Bk || potgPick(); if (!killcam && !final) POTG.on = false; if (!B) return done();
  const A = POTG.actors[B.id], fr = POTG.frames.filter(f => f.t >= B.t0 - 0.2 && f.t <= B.t1 + 0.2); if (fr.length < 4) return done();
  const ghosts = {}, hidden = [];
  for (const o of [...enemies, ...remoteList]) if (o.group && o.group.visible) { o.group.visible = false; hidden.push(o); } if (avatar) { avatar.group.visible = false; hidden.push(avatar); }
  const ids = new Set(); for (const f of fr) for (const a of f.a) ids.add(a[0]);
  for (const id of ids) { const I = POTG.actors[id]; if (!I) continue; const ch = makeCharacter(I.kind || 'knight', { weapon: (fr[0].a.find(a => a[0] === id) || [])[7] || 'rifle', faction: I.faction, seed: I.seed, byClass: I.human, troop: I.troop }); ch.group.visible = false; world.group.add(ch.group); ghosts[id] = ch; }
  const ov = $('potgov') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'potgov' }));
  ov.innerHTML = (killcam || final) ? `<div class="ptitle"><small>${final ? 'FINAL KILLCAM' : 'KILLCAM'}</small><b>${esc(A.name.toUpperCase())}</b><i>${(() => { const k = B.kills[B.kills.length - 1]; const ha = (fr[fr.length - 1].a.find(x => x[0] === B.id) || [])[7], W = k && (WEAPONS.find(x => x.id === k.w) || (k.w !== 'nade' && !KS_FEED[k.w] && WEAPONS.find(x => x.id === ha)) || WEAPONS.find(x => x.short === k.w)); return k && k.w ? esc(String(W ? W.name : KS_FEED[k.w] || k.w).toUpperCase()) + (k.h ? ' · HEADSHOT' : '') : 'HOW YOU WENT DOWN'; })()}</i>${potgKD(B.id, A)}</div>${potgMyKD(B.id)}<div class="pcall" id="potgCall"></div><div class="pscope" id="potgScope"></div><div class="pskip">${gp.on ? 'A' : 'SPACE / CLICK'} — SKIP</div>` : `<div class="ptitle"><small>PLAY OF THE GAME</small><b>${esc(A.name.toUpperCase())}</b><i>${B.n > 1 ? ['', '', 'DOUBLE KILL', 'TRIPLE KILL', 'QUAD KILL', 'RAMPAGE'][Math.min(5, B.n)] : 'CLUTCH ELIMINATION'}</i>${potgKD(B.id, A)}</div>${potgMyKD(B.id)}<div class="pcall" id="potgCall"></div><div class="pscope" id="potgScope"></div><div class="pskip">${gp.on ? 'A' : 'SPACE / CLICK'} — SKIP</div>`;
  ov.className = 'on' + (killcam || final ? ' kc' : ''); if (killcam || final) $('hud').classList.add('kcmode'); else { $('hud').classList.add('potgmode'); $('feed').innerHTML = ''; } $('hint').textContent = ''; hud.hintT = 0; // killcam keeps the score bar up
  game.potg = { t: B.t0, B, fr, ghosts, hidden, done, ei: POTG.ev.findIndex(e => e.t >= B.t0), cam: null, kc: 0, skip: false, real: 0, killcam: !!killcam };
  if (!killcam) { game.state = 'potg'; sfx.play(final ? 'cd' : 'levelup'); }
  const sk = e => { if (game.potg && (e.type !== 'keydown' || e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape')) game.potg.skip = true; }; addEventListener('keydown', sk); addEventListener('mousedown', sk); game.potg.unbind = () => { removeEventListener('keydown', sk); removeEventListener('mousedown', sk); };
}
function updatePotg(dt) {
  const G = game.potg; if (!G) return; G.real += dt; if (gp.on && gp.pressed && gp.pressed('a')) G.skip = true;
  if (G.killcam) for (const o of [...enemies, ...remoteList]) if (o.group && o.group.visible) { o.group.visible = false; G.hidden.includes(o) || G.hidden.push(o); }
  const lastK = G.B.kills[G.B.kills.length - 1], dk = lastK ? G.t - lastK.t : -9; G.sl = damp(G.sl || 0, dk > -0.45 && dk < 0.9 ? 1 : 0, 7, dt); const slow = lerp(1, 0.32, G.sl); G.t += dt * slow; // slow-mo only for the final kill
  if (G.t >= G.B.t1 || G.skip || G.real > 16) return endPotg();
  let i = G.fi || 0; if (G.fr[i] && G.fr[i].t > G.t) i = 0; while (i < G.fr.length - 2 && G.fr[i + 1].t < G.t) i++; G.fi = i; const f0 = G.fr[i], f1 = G.fr[i + 1] || f0, fm = G.fr[i - 1] || f0, f2 = G.fr[i + 2] || f1, k = clamp((G.t - f0.t) / Math.max(1e-3, f1.t - f0.t), 0, 1);
  /* Catmull-Rom through the 20 Hz samples (straight lines between them read as jitter, worst on the camera); falls back to linear across a teleport */
  const CR = (p0, p1, p2, p3, u) => 0.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u * u * u);
  for (const id in G.ghosts) { const ch = G.ghosts[id], a0 = f0.a.find(a => a[0] === id), a1 = f1.a.find(a => a[0] === id) || a0;
    if (!a0) { ch.group.visible = false; continue; }
    if (!a0[6]) { if (!ch._seen) { ch.group.visible = false; continue; } /* died in the clip: drop where they stood, the same fall as in game */
      if (ch._deadT == null) { ch._deadT = 0; ch._fallDir = Math.random() < 0.5 ? -1 : 1; const kh = G.B.kills.find(k => POTG.names[k.v] === id); ch.deathType = kh && kh.h ? 'crumple' : ch._fallDir > 0 ? 'back' : 'front'; ch.deathSide = Math.random() < 0.5 ? 1 : -1; ch._dpSnap = null; ch.group.rotation.order = 'YXZ'; } ch._deadT += dt * slow; const fk = smooth(ch.deathType === 'crumple' ? 0.3 : 0.12, ch.deathType === 'crumple' ? 1.0 : 0.65, ch._deadT);
      ch.group.rotation.x = -ch._fallDir * fk * (ch.deathType === 'crumple' ? 1.25 : 1.5); ch.group.position.y = ch._ly - 0.05 * fk; if (ch.mixer) ch.mixer.update(0); deathPose(ch, smooth(0, 0.45, ch._deadT)); continue; } /* same death poses as live play */
    if (ch._deadT != null) { ch._deadT = null; ch.group.rotation.x = 0; } ch._seen = true; ch.group.visible = true;
    let am = fm.a.find(a => a[0] === id) || a0, a2 = f2.a.find(a => a[0] === id) || a1; const jump = (p, q) => Math.abs(p[1] - q[1]) + Math.abs(p[3] - q[3]) > 3 || !p[6] !== !q[6];
    if (jump(am, a0)) am = a0; if (jump(a1, a2)) a2 = a1; const lin = jump(a0, a1);
    const P = j => lin ? lerp(a0[j], a1[j], k) : CR(am[j], a0[j], a1[j], a2[j], k), Y0 = a0[4] + angDiff(a0[4], am[4]), Y2 = a0[4] + angDiff(a0[4], a1[4]), Y3 = Y2 + angDiff(a1[4], a2[4]);
    const x = P(1), y = P(2), z = P(3), yaw = lin ? a0[4] + angDiff(a0[4], a1[4]) * k : CR(Y0, a0[4], Y2, Y3, k), pitch = clamp(P(5), -1.5, 1.5);
    const sp0 = Math.hypot(a1[1] - a0[1], a1[3] - a0[3]) / Math.max(1e-3, f1.t - f0.t), sp = ch._sp = lin ? 0 : damp(ch._sp == null ? sp0 : ch._sp, sp0, 6, dt * slow);
    ch.group.position.set(x, y, z); ch._ly = y; ch.group.rotation.y = yaw; ch.sliding = !!a0[10]; ch.acBits = a0[11] | 0; ch.acAds = a0[8] || 0; if (ch.weaponId !== a0[7] && a0[7]) { try { setCharWeapon(ch, a0[7]); ch.weaponId = a0[7]; } catch (e) {} } animChar(ch, dt * slow, sp, a0[5]);
    if (id === G.B.id) { G.hero = { x, y, z, yaw, pitch, snap: lin, ads: lerp(a0[8] || 0, a1[8] || 0, k), crouch: lerp(a0[9] || 0, a1[9] || 0, k), slide: G.slK = damp(G.slK || 0, a0[10] ? 1 : 0, 10, dt) }; G.spd = sp; if (G.vmId !== a0[7] && a0[7]) potgViewmodel(G, a0[7], ((POTG.actors[id] || {}).att || {})[a0[7]]); } }
  for (; G.ei >= 0 && G.ei < POTG.ev.length && POTG.ev[G.ei].t <= G.t; G.ei++) { const e = POTG.ev[G.ei]; if (e.t < G.B.t0) continue; const cp = camera.position;
    if (e.type === 'tr') { const mine = G.hero && Math.hypot(e.a[0] - G.hero.x, e.a[2] - G.hero.z) < 1.6; if (mine) { G.lastTr = { t: e.t, b: e.b }; G.kick = 1; if (G.vm && G.vm.userData.flash) { G.vm.userData.flash.visible = true; setTimeout(() => { if (G.vm) G.vm.userData.flash.visible = false; }, 50); } }
      spawnTracer(mine && G.vm ? camera.localToWorld(G.vm.localToWorld(new V3(0, 0.03, -0.75))) : new V3(...e.a), new V3(...e.b), 0xffd890, 700, 0.016); const d = Math.hypot(e.a[0] - cp.x, e.a[2] - cp.z); sfx.gun(e.g || 'rifle', { dist: d, pos: { x: e.a[0], y: e.a[1], z: e.a[2] }, vol: 0.9 }); }
    else if (e.type === 'blood') { bloodHit(new V3(...e.p), new V3(...e.d), !!e.h); if (!POTG.hasHit && potgHeroHit(G, e)) hitMarker(false, !!e.h); }
    else if (e.type === 'hit') { if (e.ka === G.B.id) hitMarker(false, !!e.h); } /* #202 every hit the hero lands shows its marker, not just the last */
    else if (e.type === 'imp') impactFx(new V3(...e.p), e.n[0], e.n[1], e.n[2], e.b, false);
    else if (e.type === 'ks') { const pts = e.pts.map(q => new V3(q[0], q[1], q[2])), dir = new V3(e.h[0], 0, e.h[1]), mid = pts[Math.floor(pts.length / 2)], carpet = e.k === 'air3';
      if (e.k === 'air' || carpet) { const t0 = carpet ? 3.2 : 2.6, st = carpet ? 0.22 : 0.16; if (carpet) flyover(mid, dir, t0 + st * (pts.length - 1) / 2, 46, 55, true); else [-9, 0, 9].forEach((sd, j) => flyover(mid, dir, t0 - 0.9 + j * 0.12, 34 + j * 2, 110, false, sd)); pts.forEach((p, i) => dropBomb(p, t0 + i * st, !carpet, dir)); } }
    else if (e.type === 'boom') { sfx.boom(Math.hypot(e.p[0] - cp.x, e.p[2] - cp.z), 0, 1, { x: e.p[0], y: e.p[1], z: e.p[2] }); debris.burst(e.p[0], e.p[1] + 0.3, e.p[2], 24, 9, 1, 0.75, 0.4, 0.9, 1); }
    else if (e.type === 'kill' && e.vn != null && !(POTG.names[e.k] === G.B.id)) feedLine(e.k, e.kc, e.w, e.h, e.vn, e.vc, false);
    if (e.type === 'kill' && POTG.names[e.k] === G.B.id) { if (e.vn != null) feedLine(e.k, e.kc, e.w, e.h, e.vn, e.vc, true); hitMarker(true, !!e.h, /THROW/i.test(e.w || '') ? 'knife' : undefined); G.kc++; const c = $('potgCall'); if (c) { c.textContent = (e.h ? 'HEADSHOT · ' : '') + (['', 'ELIMINATED ' + (e.v || '').toUpperCase(), 'DOUBLE KILL', 'TRIPLE KILL', 'QUAD KILL', 'RAMPAGE'][Math.min(5, G.kc)]); if (c.animate) c.animate([{ transform: 'scale(1.35)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: 0.14 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], { duration: 1600, easing: 'ease-out' }); else { c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); } /* no forced layout mid-frame (that was a replay hitch) */ } if (e.h) sfx.play('hmhead'); } }
  ksFxTick(dt * slow); { const K0 = f0.k || [], K1 = f1.k || K0; G.kfx = G.kfx || []; let hi = 0; /* gunships and missiles, straight from the recording */
    for (let j = 0; j < K0.length; j++) { const a = K0[j], b2 = K1.find(x => x[0] === a[0]) || a; if (a[0] !== 'h' || f0.o) continue; /* #168: recorded models draw it now */ let m = G.kfx[hi]; if (!m) { m = G.kfx[hi] = makeHeli(); scene.add(m); } m.visible = true; m.position.set(lerp(a[1], b2[1], k), lerp(a[2], b2[2], k), lerp(a[3], b2[3], k)); m.rotation.set(0.12, a[4] + angDiff(a[4], b2[4]) * k, 0); m.userData.rotor.rotation.y += dt * 30; hi++; }
    for (let j = hi; j < G.kfx.length; j++) G.kfx[j].visible = false; }
  const H = G.hero; if (!H) return; // through the hero's eyes, with their gun in hand
  const eye = new V3(H.x, H.y + 1.62 - 0.55 * H.crouch - 0.2 * (H.slide || 0), H.z), Wp = WEAPONS[widx(G.vmId || 'rifle')] || WEAPONS[0], adsS = G.adsS = damp(G.adsS == null ? H.ads : G.adsS, H.ads, 7, dt), ads = adsS > 0.5 ? 1 : adsS * 2, scoped = !!Wp.scope && adsS > 0.85; /* smoothed: a bot's aim flag flickers, the scope must not pop in and out */ // exactly what they saw: same aim, stance and zoom
  if (G.eye && !H.snap && G.eye.distanceToSquared(eye) < 4) { const k = 1 - Math.exp(-dt * 45); G.eye.lerp(eye, k); eye.copy(G.eye); } else G.eye = eye.clone(); /* positional filter on top of the spline: no camera buzz from jittery recordings */
  camera.position.copy(eye); camera.lookAt(eye.x + Math.sin(H.yaw) * 20 * Math.cos(H.pitch), eye.y + Math.sin(H.pitch) * 20, eye.z + Math.cos(H.yaw) * 20 * Math.cos(H.pitch));
  if (H.slide > 0.01) camera.rotateZ(0.11 * H.slide);
  { const q = camera.quaternion; if (!G.cq || H.snap || G.cq.angleTo(q) > 0.9) G.cq = q.clone(); else G.cq.slerp(q, 1 - Math.exp(-dt * 60)); q.copy(G.cq); } /* a light filter on top: takes the edge off steppy aim without visible lag */
  camera.fov = settings.fov / lerp(1, Wp.zoom || 1.3, ads); camera.updateProjectionMatrix(); sky.position.copy(camera.position);
  const sc = $('potgScope'); if (sc) sc.style.opacity = scoped ? 1 : 0; G.xh = settings.xhair === 'none' ? 0 : Math.max(0, 1 - G.adsS * 1.6) * (G.spd > 5.5 && G.adsS < 0.2 ? 0.3 : 1); $('xh').style.opacity = G.xh; if (!G.killcam) hitTick(dt);
  const hg = G.ghosts[G.B.id]; if (hg) hg.group.visible = false;
  for (const id in G.ghosts) { const g = G.ghosts[id].group; if (g.visible && Math.hypot(g.position.x - H.x, g.position.z - H.z) < (id === 'me' ? 0.4 : 0.6) && Math.abs(g.position.y - H.y) < 1.6) g.visible = false; } /* only a body literally inside the lens is hidden; #200: a knife / point-blank kill used to hide you (the victim) within 1.25 m */
  if (!G.warm && G.vm) { G.warm = true; /* compile every shader the replay will draw now, not mid-clip (first draws stall the GPU) */
    try { const hid = []; for (const id in G.ghosts) { const g = G.ghosts[id].group; if (!g.visible) { g.visible = true; hid.push(g); } } for (const m of G.kfx || []) if (!m.visible) { m.visible = true; hid.push(m); }
      const hm = makeHeli(), jt = makeJet(false), bm = makeJet(true), bb = makeBomb(true); for (const o of [hm, jt, bm, bb]) { o.position.copy(camera.position).add(new V3(0, -50, 0)); scene.add(o); }
      renderer.compile(scene, camera); for (const o of [hm, jt, bm, bb]) scene.remove(o); for (const g of hid) g.visible = false; } catch (e) {} }
  { /* #300 the hero's throws (knife, grenade) in first person: the same hand pose the live view model uses, from the wind-up to the follow-through */
    if (!G.throws) G.throws = POTG.ev.filter(e => e.type === 'throw' && e.a === G.B.id && e.t >= G.B.t0 - 0.6 && e.t <= G.B.t1);
    let th = null; for (const e of G.throws) { const u = (G.t - (e.t - NADE_REL)) / NADE_THROW; if (u >= 0 && u < 1) { th = { e, u }; break; } }
    if (th) { if (nadeVM.userData.kind !== th.e.k) nadeVMKind(th.e.k); const [x, y, z, rx, ry, rz] = nadePose(th.u, !!th.e.u, 0, th.e.k, 0, 0); nadeVM.position.set(x, y, z); nadeVM.rotation.set(rx, ry, rz);
      nadeVM.visible = true; const held = th.u <= NADE_REL / NADE_THROW; if (nadeVM.userData.model) nadeVM.userData.model.visible = held; if (nadeVM.userData.lh) nadeVM.userData.lh.visible = false; if (G.vm) G.vm.visible = false; G.thOn = true; }
    else if (G.thOn) { G.thOn = false; nadeVM.visible = false; } }
  if (G.vm && !G.thOn) { G.kick = Math.max(0, (G.kick || 0) - dt * 9); const bob = Math.sin(G.real * 9) * 0.006 * Math.min(1, (G.spd || 0) / 3), aa = G.adsS;
    /* drawn exactly like the live viewmodel: in the viewmodel pass, in camera space, with hip/ADS offsets, walk bob, kick and sway from how fast the hero turns */
    const q = camera.quaternion, pq = G.pq || (G.pq = q.clone()), dq = pq.clone().invert().multiply(q), e = new THREE.Euler().setFromQuaternion(dq, 'YXZ'); pq.copy(q);
    G.swX = damp(G.swX || 0, clamp(-e.y * 2.2, -0.05, 0.05), 9, dt); G.swY = damp(G.swY || 0, clamp(-e.x * 2.2, -0.04, 0.04), 9, dt); const sw = 1 - aa * 0.9;
    const hp = Wp.hip || [0.12, -0.13, -0.36], ap0 = Wp.adsPos || [0, -0.07, -0.3], ap = [ap0[0], G.vmParts && G.vmParts.sightY !== undefined ? -G.vmParts.sightY : ap0[1], ap0[2]]; G.vm.visible = !scoped; /* sights on the screen centre for whatever gun the hero holds */
    G.vm.position.set(lerp(hp[0], ap[0], aa) + G.swX * sw, lerp(hp[1], ap[1], aa) + bob * (1 - aa) - G.kick * 0.01 + G.swY * sw, lerp(hp[2], ap[2], aa) + G.kick * 0.05);
    G.vm.rotation.set(G.kick * 0.08 * (1 - 0.6 * aa) - G.swY * 1.2 * sw, G.swX * 2 * sw, G.swX * 1.4 * sw + 0.04 * (H.slide || 0)); }
}
function potgViewmodel(G, id, att) { // the hero's weapon, held in first person for the replay
  if (G.vm) { vmScene.remove(G.vm); G.vm = null; } G.vmId = id; const i = widx(id); if (i < 0) return;
  try { const gm = buildGun(id, att || {}, true), g = new THREE.Group(); gm.g.traverse(m => { if (m.isMesh) m.frustumCulled = false; }); g.add(gm.g); g.userData.flash = gm.flash; if (gm.flash) gm.flash.visible = false; vmScene.add(g); G.vm = g; G.vmParts = gm; } catch (e) { G.vm = null; }
}
function endPotg() { try { nadeVM.visible = false; } catch (e) {}
  const G = game.potg; if (!G) return; if (G.kfx) for (const m of G.kfx) scene.remove(m); game.potg = null; G.unbind && G.unbind(); if (G.vm) vmScene.remove(G.vm); vmRoot.visible = true;
  for (const id in G.ghosts) { const g = G.ghosts[id].group; if (g.parent) g.parent.remove(g); } for (const o of G.hidden) o.group.visible = true;
  $('xh').style.opacity = 0; hud.hitT = 0; $('hit').style.opacity = 0;
  const ov = $('potgov'); if (ov) ov.className = ''; $('hud').classList.remove('cine'); $('hud').classList.remove('potgmode'); $('hud').classList.remove('kcmode'); $('feed').innerHTML = ''; /* #289 replay feed lines never leak into the live feed */
  if (!G.killcam) game.state = 'play'; camera.fov = settings.fov; camera.updateProjectionMatrix(); G.done();
}
function startOutro(res, why, done) {
  if (game.state === 'paused') { game.state = 'play'; showScreen(null); }
  game.outro = { t: 0, res, done, from: null }; mouseL = mouseR = false; for (const k in keys) keys[k] = false; nadeExit && nadeExit();
  $('outroTitle').textContent = res === 'win' ? 'VICTORY' : res === 'draw' ? 'DRAW' : 'DEFEAT'; $('outroWhy').textContent = why || ''; $('outroCard').innerHTML = cardHTML(myCard(), cleanName(settings.name).toUpperCase(), '#' + PROFILE.tag, lvlOf(STATS.xp).l); $('outroov').className = 'on ' + res;
  music.stop(); setTimeout(() => music.play(res === 'win' ? 'win' : 'lose'), 250); try { voMatch(res === 'win' ? 'win' : res === 'draw' ? '' : 'loss'); } catch (e) {} sfx.play('cdhit', { vol: res === 'win' ? 1 : 0.7 }); rumble(0.5, 0.5, 400);
}
function cutFade(v, ease) { const f = $('cutfade'); if (!f) return; f.style.transition = ease ? 'opacity .5s ease-out' : 'none'; f.style.opacity = v; }
function updateOutro(dt) {
  const O = game.outro; O.t += dt;
  cutFade(Math.max(clamp(1 - Math.abs(O.t - 1.4) / 0.28, 0, 1), smooth(3.95, 4.4, O.t)).toFixed(3)); /* dip to black over the camera cut, and fade out of the outro (no hard pops) */
  if (O.t > 4.4) { requestAnimationFrame(() => cutFade(0, true)); if (avatar) avatar.outroPose = null; $('hud').classList.remove('cine'); for (const e of O.squad || []) e.outroHold = e.outroPose = null; game.outro = null; $('outroov').className = ''; const fin = () => { if (document.pointerLockElement) document.exitPointerLock(); O.done(); const sc = document.querySelector('.screen.on .panel'); if (sc) { sc.classList.remove('fadein'); void sc.offsetWidth; sc.classList.add('fadein'); } animateXP(); }; const go = () => startPodium(fin); if (POTG.on) { requestAnimationFrame(() => requestAnimationFrame(() => cutFade(1, true))); setTimeout(() => { startPotg(go); cutFade(0, true); }, 1100); } else go(); } /* #172 a beat of black between the result and PLAY OF THE GAME */
}
function squadForm(n, back) { /* up to n nearest living squadmates line up either side of you (only bots; spots must be clear ground) */
  if (!(BD.teams || (MP.active && MP.mode === 'tdm'))) return []; const P = player, fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw), out = [];
  const mates = enemies.filter(e => !e.dead && e.bot !== false && e.group && isAlly(PLAYER_T, e)).sort((a, b) => a.pos.distanceTo(P.pos) - b.pos.distanceTo(P.pos)).slice(0, n);
  const slots = [[1.25, -back], [-1.25, -back], [2.4, -back * 2.2], [-2.4, -back * 2.2], [3.5, -back * 3.4]]; let si = 0;
  for (const e of mates) { while (si < slots.length) { const [r, f] = slots[si++], x = P.pos.x + rx * r + fx * f, z = P.pos.z + rz * r + fz * f, y = P.pos.y;
      if (Math.abs(TH(x, z) - y) < 0.6 && !anyOverlap(x, y + 0.5, z, 0.3, 1.2) && los(P.pos.x, y + 1.2, P.pos.z, x, y + 1.2, z)) { e.outroHold = { p: new V3(x, TH(x, z), z), yaw: P.yaw + Math.PI + (r > 0 ? -0.12 : 0.12) }; out.push(e); break; } } }
  return out; }
function outroCam() {
  const O = game.outro; if (game.nukeEnd && NUKE.gz && (!O || O.t < 1.4)) return nukeCam(); /* the blast: knocked down, looking at the cloud */
  if (!O || O.t < 1.4) return; if (game.nukeEnd && NUKE.gz) return nukeOutroCam(O); if (!O.posed) { O.posed = true; const pose = O.res === 'win' ? 'win' : 'lose'; if (avatar) avatar.outroPose = pose; O.squad = squadForm(4, 0.5); for (const e of O.squad) e.outroPose = pose; $('hud').classList.add('cine'); } const P = player, k = smooth(1.4, 4.4, O.t), chest = new V3(P.pos.x, P.pos.y + 1.25, P.pos.z), piv = new V3(P.pos.x, P.pos.y + 1.5, P.pos.z);
  if (O.a0 === undefined) { let best = 0, bs = -1; for (let i = 0; i < 10; i++) { const a = P.yaw + (i - 4.5) * 0.45, v = new V3(-Math.sin(a) * 4.6, 0.7, -Math.cos(a) * 4.6), l = v.length(), h = raycast(piv, v.clone().divideScalar(l), l, false), sc = Math.min(1, h.t / l) - Math.abs(i - 4.5) * 0.02; if (sc > bs) { bs = sc; best = a; } } O.a0 = best; } // prefer a view of your front
  const a = O.a0 + k * 0.6, dist = lerp(2.4, 4.6, k) + (O.squad && O.squad.length ? 1.2 * k : 0), hgt = lerp(0.2, 0.75, k), dir = new V3(-Math.sin(a), 0, -Math.cos(a)).multiplyScalar(dist).add(new V3(0, hgt, 0)), l = dir.length(); dir.divideScalar(l);
  const h = raycast(piv, dir, l + 0.3, false), allow = Math.max(0.8, Math.min(l, h.t - 0.3)); O.boom = O.boom === undefined ? allow : Math.min(allow, damp(O.boom, allow, 3, 1 / 60));
  camera.position.copy(piv).addScaledVector(dir, O.boom); camera.lookAt(chest); camera.rotation.z = 0; sky.position.copy(camera.position);
}
/* after a nuke: (behind a dip to black) a slow crane shot from behind your operator, who stands facing the mushroom cloud — never from inside your own body */
function nukeOutroCam(O) { const P = player, G = NUKE.gz;
  if (!O.posed) { O.posed = true; P.yaw = Math.atan2(-(G.x - P.pos.x), -(G.z - P.pos.z)); if (avatar) avatar.outroPose = O.res === 'win' ? 'win' : 'lose'; $('hud').classList.add('cine');
    const f0 = new V3(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)), r0 = new V3(Math.cos(P.yaw), 0, -Math.sin(P.yaw)), p0 = new V3(P.pos.x, P.pos.y + 1.5, P.pos.z); let bs = -1; O.side = 1; /* the clearer shoulder */
    for (const sd of [1, -1]) { const c = p0.clone().addScaledVector(f0, -4.4).addScaledVector(r0, 1.5 * sd).add(new V3(0, 0.8, 0)); let sc = 0; for (const y of [1.5, 1.0, 0.6]) { const a = new V3(P.pos.x, P.pos.y + y, P.pos.z), v = c.clone().sub(a), l = v.length(), h = raycast(a, v.divideScalar(l), l, false); sc += Math.min(1, h.t / l); } if (sc > bs) { bs = sc; O.side = sd; } } } /* a clear line to head, chest and legs */
  const k = smooth(1.4, 4.4, O.t), fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw), piv = new V3(P.pos.x, P.pos.y + 1.5, P.pos.z);
  const want = piv.clone().addScaledVector(new V3(fx, 0, fz), -lerp(2.6, 4.4, k)).addScaledVector(new V3(rx, 0, rz), lerp(0.9, 1.5, k) * O.side).add(new V3(0, lerp(0.35, 0.8, k), 0)), d = want.clone().sub(piv), l = d.length(); d.divideScalar(l);
  const h = raycast(piv, d, l + 0.3, false), allow = Math.max(0.9, Math.min(l, h.t - 0.3)); O.boom = O.boom === undefined ? allow : Math.min(allow, damp(O.boom, allow, 3, 1 / 60));
  camera.position.copy(piv).addScaledVector(d, O.boom); const cloud = new V3(G.x, G.y + 22, G.z), look = piv.clone().add(new V3(0, -0.15, 0)).add(cloud.sub(piv).normalize().multiplyScalar(lerp(2.2, 5, k)));
  camera.lookAt(look); camera.rotation.z = 0; sky.position.copy(camera.position); }
function animateWXP() { document.querySelectorAll('#mpover .wxr u, #over .wxr u').forEach((b, i) => { b.style.transition = 'none'; b.style.width = (b.dataset.from || 0) + '%'; setTimeout(() => { b.style.transition = 'width 1.1s cubic-bezier(.2,.8,.2,1)'; b.style.width = (b.dataset.to || 0) + '%'; }, 250 + i * 180); }); }
function animateXP() { try { animateWXP(); } catch (e) {} const b = document.querySelector('#mpover .xpres u, #over .xpres u'); if (!b) return; const w = b.dataset.to || '0'; b.style.transition = 'none'; b.style.width = (b.dataset.from || 0) + '%'; requestAnimationFrame(() => { b.style.transition = 'width 1.6s cubic-bezier(.2,.8,.2,1) .4s'; b.style.width = w + '%'; }); }
function startIntro(mode, obj) {
  if (settings.intro === false) return; const P = player;
  game.intro = { t: 0, dur: 5.4, glide: 3.0, last: 4, yaw: P.yaw, sq: 0, sqT: 0 };
  const sq = squadForm(4, 0.7); if (sq.length) { game.intro.sq = 2.6; game.intro.squad = sq; }
  game.introT = 5.4 + game.intro.sq; $('hud').classList.add('cine'); $('introMap').textContent = world.def.name; $('introMode').textContent = mode; $('introObj').textContent = obj || ''; $('introov').className = 'on'; $('ifade').style.opacity = 1;
}
// Cinematic deploy, one continuous move (no cuts): from high above the area the camera swoops down along a smooth curve and
// settles exactly into your eyes, then 3-2-1-GO in first person. The start point is chosen for a clear line to your operator
// (indoors it starts just under the ceiling), and collision can only shorten a smoothed distance, so it never pops.
function introSquadCam(I, dt) { /* the squad shot: a slow low dolly across the faces of your fireteam, lined up with you, before the deploy swoop */
  const P = player, k = smooth(0, I.sq, I.sqT), fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw); I.showAvatar = true;
  for (const e of I.squad) e.update(dt); const c = new V3(P.pos.x, P.pos.y + 1.35, P.pos.z); for (const e of I.squad) c.add(new V3(e.pos.x, e.pos.y + 1.35, e.pos.z)); c.divideScalar(I.squad.length + 1);
  const want = c.clone().addScaledVector(new V3(fx, 0, fz), lerp(5.4, 4.2, k)).addScaledVector(new V3(rx, 0, rz), lerp(-1.6, 1.6, k)).add(new V3(0, lerp(-0.25, 0.05, k), 0)), d = want.clone().sub(c), l = d.length(); d.divideScalar(l);
  const h = raycast(c, d, l + 0.3, false); camera.position.copy(c).addScaledVector(d, Math.max(1.2, Math.min(l, h.t - 0.3))); camera.lookAt(c.clone().add(new V3(0, 0.05, 0))); camera.fov = 40; camera.updateProjectionMatrix(); sky.position.copy(camera.position); }
const _bz = (a, b, c, d, t) => { const u = 1 - t; return new V3().addScaledVector(a, u * u * u).addScaledVector(b, 3 * u * u * t).addScaledVector(c, 3 * u * t * t).addScaledVector(d, t * t * t); };
function updateIntro(dt0) {
  const I = game.intro; if (!I) { game.introT = 0; return; }
  const loading = $('loading').classList.contains('on'), dt = loading ? 0 : Math.min(dt0, 1 / 20); // hold until the loading screen is gone
  if (!loading && !I.mus) { I.mus = true; try { music.play('start'); } catch (e) {} } /* CoD: the spawn theme swells as the deploy shot starts and carries through the countdown */
  for (const e of enemies) if (!e.dead && !e.outroHold && e.mixer && e.group) { if (e.spawnT > 0) { e.spawnT = 0; e.group.scale.set(1, 1, 1); } e.group.position.copy(e.pos); e.group.rotation.y = e.yaw; animChar(e, dt, 0, 0); } /* the AI is paused during the intro: everyone else idles instead of standing in their bind pose */
  if (I.sqT < I.sq) { I.sqT += dt; game.introT = I.dur + I.sq - I.sqT; $('ifade').style.opacity = clamp(1 - smooth(0, 0.5, I.sqT), 0, 1).toFixed(3); introSquadCam(I, dt); if (I.sqT >= I.sq) { for (const e of I.squad) e.outroHold = null; I.showAvatar = false; } return; }
  I.t += dt; game.introT = I.dur - I.t; const P = player, fx = -Math.sin(I.yaw), fz = -Math.cos(I.yaw), rx = Math.cos(I.yaw), rz = -Math.sin(I.yaw);
  const eye = new V3(P.pos.x, P.pos.y + P.h - 0.12, P.pos.z), at = (u, f, r) => new V3(P.pos.x + fx * f + rx * r, P.pos.y + u, P.pos.z + fz * f + rz * r);
  $('ifade').style.opacity = clamp(1 - smooth(0, 0.6, I.t), 0, 1).toFixed(3);
  if (!I.path) { // pick the clearest start: behind-high, either side, or (indoors) just under the ceiling
    const up = raycast(eye, new V3(0, 1, 0), 40, false), ceil = up.t < 40 ? Math.max(0.6, up.t - 0.5) : 40;
    const clearTo = v => { const d = v.clone().sub(eye), l = d.length(); if (l < 0.05) return 1; const h = raycast(eye, d.divideScalar(l), l + 0.5, false); return Math.min(1, h.t / (l + 0.5)); };
    let best = null, bs = -1;
    for (const [u, f, r, pen] of [[24, -26, 10, 0], [24, -26, -10, 0], [30, -12, 18, 0.04], [30, -12, -18, 0.04], [20, 18, 12, 0.1], [14, -14, 6, 0.06], [9, -9, 4, 0.1]]) {
      const H = Math.min(u, ceil + (P.h - 0.12)), sc0 = at(H, f * (H / u), r * (H / u)), mid = at(H * 0.45, f * 0.35 * (H / u), r * 0.3 * (H / u));
      const sc = Math.min(clearTo(sc0), clearTo(mid)) - pen; if (sc > bs) { bs = sc; best = sc0; } }
    const S = best, back = new V3(fx, 0, fz);
    I.path = [S, S.clone().lerp(eye, 0.35).setY(S.y * 0.82 + eye.y * 0.18), eye.clone().addScaledVector(back, -3.2).add(new V3(0, 1.0, 0)), eye]; I.boom = null;
  }
  if (I.t < I.glide) {
    const k0 = clamp(I.t / I.glide, 0, 1), k = k0 * k0 * k0 * (k0 * (k0 * 6 - 15) + 10); // smootherstep: gentle start, gentle landing
    const want = _bz(I.path[0], I.path[1], I.path[2], I.path[3], k), dv = want.clone().sub(eye), dl = dv.length();
    let allow = dl; if (dl > 0.05) { dv.divideScalar(dl); const h = raycast(eye, dv, dl + 0.3, false); if (h.t < dl + 0.3) allow = Math.max(0.3, h.t - 0.3); }
    I.boom = I.boom === null ? allow : Math.min(allow, damp(I.boom, allow, 4, dt), dl); camera.position.copy(eye).addScaledVector(dv, Math.min(dl, I.boom));
    const look = new V3(P.pos.x, P.pos.y + 1.1, P.pos.z).lerp(eye.clone().add(new V3(fx * 12 * Math.cos(P.pitch || 0), 12 * Math.sin(P.pitch || 0), fz * 12 * Math.cos(P.pitch || 0))), smooth(0.25, 1, k)); camera.lookAt(look);
    camera.fov = lerp(52, settings.fov, smooth(0.55, 1, k)); I.showAvatar = camera.position.distanceTo(eye) > 1.5;
  } else { I.showAvatar = false; if (camera.fov !== settings.fov) camera.fov = settings.fov; updateCamera(dt); if ($('introov').className !== 'on cd') { $('introov').className = 'on cd'; $('hud').classList.remove('cine'); } }
  camera.updateProjectionMatrix(); sky.position.copy(camera.position);
  const n = Math.ceil(I.dur - I.t - 0.35); if (I.t > I.glide && n !== I.last && n >= 0 && n <= 3) { I.last = n; const el = $('introCount'); el.textContent = n > 0 ? n : 'GO'; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); sfx.play(n > 0 ? 'cdtick' : 'cdhit', { vol: n > 0 ? 0.8 : 1 }); if (n === 0) rumble(0.4, 0.4, 200); }
  if (I.t >= I.dur) { game.introT = 0; game.intro = null; /* #249 the clock ran through the intro: spawn protection starts when you can actually move */ if (player.alive) player.protT = Math.max(player.protT || 0, game.time + 2.5); for (const e of enemies) if (!e.dead && e.protT !== undefined) e.protT = Math.max(e.protT || 0, game.time + 2.5); $('introov').className = ''; $('hud').classList.remove('cine'); $('ifade').style.opacity = 0; }
}
const MAPLOC = { 'OLD QUARTER': 'North Africa · old town', BAZAAR: 'Middle East · market district', CROSSROADS: 'Eastern Europe · city centre', 'FREIGHT YARD': 'Black Sea coast · container port', FIREBASE: 'Central Asia · forward operating base', MERIDIAN: 'Mediterranean coast · harbour town', OASIS: 'Arabian Peninsula · caravan route', MILLBROOK: 'Northern Europe · river valley', 'SALVAGE YARD': 'Industrial outskirts · scrapyard', LOCKSIDE: 'Northern Europe · canal district', REFINERY: 'Caspian coast · oil refinery', HAMRA: 'Arabian Peninsula · mountain village', 'SALT DOCKS': 'Persian Gulf · container port, night' };
function ldObjective(label) { const l = label.toUpperCase();
  return /SURVIVAL/.test(l) ? 'Hold the area against endless waves. Earn cash for every kill, buy at the armories and revive your squad.' : /SEARCH/.test(l) ? 'One life per round. Attackers plant the bomb at A or B (hold F), defenders stop them or defuse it. First to 4 rounds.' : /KILL CONFIRMED/.test(l) ? 'Kills drop dog tags. Grab the enemy\'s tags to score, grab your team\'s to deny them.' : /DOMINATION/.test(l) ? 'Capture flags A, B and C by standing in them. Every flag you hold scores until the limit.' : /TEAM/.test(l) ? 'Eliminate the enemy team. The first team to reach the score limit wins.' : /FREE/.test(l) ? 'Every soldier for themselves. Finish in the top three to win.' : 'Win the firefight. Kills earn score, kill streaks earn support.'; }
function ldAssets() { // real progress: weapon models, Sketchfab guns and vehicles that are still streaming in
  let n = 0, d = 0; const c = (have, want) => { n += want; d += Math.min(have, want); };
  try { c(Object.keys(GUNMDL).length, Object.keys(GUNMDL_FILES).length); } catch (e) {}
  try { c(SCANROCK.g.filter(Boolean).length, 4); } catch (e) {} /* scanned rocks are baked into the map's scenery */
  c(window.BP_TROOPS ? Object.keys(window.BP_TROOPS).length : 0, 12); /* the soldiers: bots built before they arrive would fall back to stand-ins */
  try { c(SFGUN_IDS.filter(k => SFGUN[k]).length, SFGUN_IDS.length); } catch (e) {}
  try { if (settings.quality !== 'low') c(VEH.ids.filter(k => VEH.models[k]).length, VEH.ids.length); } catch (e) {}
  return n ? d / n : 1; }
function ldCard() { /* your loadout, like CoD's pre-match card */ const el = $('ldcard'); if (!el) return; const lo = getLO(), C = cls(), w = id => { const k = widx(id); return k >= 0 ? WEAPONS[k].name : '—'; };
  const pk = (() => { try { return perksOf(lo).map(id => PERKS.flat().find(p => p.id === id).name).join(' · '); } catch (e) { return '—'; } })();
  const rows = [['PRIMARY', w(lo.primary)], ['SECONDARY', w(lo.secondary)], ['EQUIPMENT', (EQUIP[lo.lethal] || {}).short + ' · ' + (EQUIP[lo.tactical] || {}).short], ['PERKS', pk], ['ABILITY', C.ability]];
  el.innerHTML = `<h4>YOUR LOADOUT</h4><div class="cls">${esc(C.name)}</div>` + rows.map(([k, v]) => `<div class="row"><span>${k}</span><b>${esc(String(v))}</b></div>`).join(''); }
function deploy(label, fn, mi) {
  if (mi === undefined) mi = settings.map; sfx.init(); if (game.state === 'menu') requestLock(); // pointer lock / fullscreen must start inside the click
  const m = MAPS[mi], L = $('loading'), th = MAPIMG(mi);
  $('ldbg').style.backgroundImage = th ? `url(${MAPHD(mi)}), url(${th})` : 'radial-gradient(ellipse at 30% 40%,#3a4456,#0a0c10)'; $('ldmap').textContent = m.name; $('lddesc').textContent = m.desc; $('ldmode').textContent = label;
  $('ldloc').textContent = MAPLOC[m.name] || m.tag || ''; $('ldobj').textContent = ldObjective(label);
  $('ldtip').textContent = pick(TIPS).replace(/\{(\w+)\}/g, (m, k) => kbKey(k)); /* #280 tips name your bound keys */ const fill = $('ldfill'), pct = $('ldpct'); fill.style.transition = 'none'; fill.style.width = '0%'; pct.textContent = ''; L.classList.remove('fade'); L.classList.add('on');
  const stg = $('ldstage'), show = f => { fill.style.width = (f * 100).toFixed(1) + '%'; pct.textContent = Math.round(f * 100) + '%'; if (stg) stg.textContent = f < 0.3 ? 'Streaming weapon models' : f < 0.6 ? 'Loading operators & vehicles' : f < 0.85 ? 'Building the map' : f < 1 ? 'Compiling shaders' : 'Deploying'; };
  try { ldCard(); } catch (e) {} /* the deploy theme now starts with the deploy cinematic (updateIntro), not over the loading screen */
  const t0 = performance.now(), cap = /MULTIPLAYER/.test(label) ? 2500 : 8000; // never hold a match hostage to a slow download
  requestAnimationFrame(() => { fill.style.transition = ''; const wait = () => { const a = ldAssets(); show(0.08 + 0.62 * a);
    if (a < 1 && performance.now() - t0 < cap) return setTimeout(wait, 120);
    requestAnimationFrame(() => setTimeout(() => {
      const t1 = performance.now(); try { fn(); } catch (e) { console.error(e); } show(0.85);
      try { renderer.compile(scene, camera); renderer.compile(vmScene, vmCam); } catch (e) {}
      show(1); setTimeout(() => { L.classList.add('fade'); setTimeout(() => L.classList.remove('on', 'fade'), 460); }, Math.max(300, 1100 - (performance.now() - t1)));
    }, 60)); }; wait(); });
}
