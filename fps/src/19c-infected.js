// ============================================================ INFECTED (bot matches): one infected starts with a knife; every survivor they kill turns.
// Survivors (team 0) win if anyone is left when the clock (4 min) runs out; the infected (team 1) win when nobody is left to infect.
const infOn = () => !MP.active && game.mode === 'botdm' && BD.mode === 'inf';
function infArm(st) { if (st.me) { const kn = widx('knife') >= 0 ? widx('knife') : carry[2]; carry = [kn, kn, kn]; inv[kn] = { mag: 1, res: 0 }; try { rebuildViewmodels(); } catch (e) {} wst.cur = kn; vmModels.forEach((m, k) => { if (m) m.g.visible = k === kn; }); try { renderSlots(); } catch (e) {} player.infected = true; return; }
  if (st.T) st.T.weapon = 'knife'; const e = enemies.find(o => o.stat === st && !o.dead); if (e) { e.team = 1; e.W = WEAPONS[widx('knife')]; try { setCharWeapon(e, 'knife'); } catch (er) {} } }
function infStart() { BD.matchT = 240; BD.limit = 1e9; const bots = BD.stats.filter(s => !s.me); for (const s of BD.stats) s.team = 0; for (const e of enemies) e.team = 0; player.infected = false;
  const z = bots[Math.floor(Math.random() * bots.length)]; if (z) { z.team = 1; infArm(z); } showMsg('INFECTED', (z ? z.name : 'Someone') + ' is patient zero — survive 4:00', 3); }
function infTurn(vst) { if (!infOn() || !vst || vst.team === 1) return; vst.team = 1; infArm(vst); if (vst.me) { showMsg('YOU ARE INFECTED', 'Knife the survivors · Q / LB throws a knife', 2.4); sfx.play('wave'); } else showHint(vst.name.toUpperCase() + ' HAS BEEN INFECTED', '#ff7a7a');
  const left = BD.stats.filter(s => s.team === 0); if (left.length === 1) showMsg(left[0].me ? 'LAST SURVIVOR' : left[0].name + ' IS THE LAST SURVIVOR', '', 2.2); if (!left.length) endBotMatch('Everyone was infected'); }
function infTick() { if (!infOn()) return; BD.teamKills = [BD.stats.filter(s => s.team === 0).length, BD.stats.filter(s => s.team === 1).length]; }
// ---- Infected online (lobby Mode: Infected = TDM + obj 'inf'): team 0 survivors, team 1 infected. The host picks patient zero before 'start',
// turns each survivor who dies (to the infected, or by their own hand), sends every team change as 'oinf', and ends it when nobody is left;
// the 4:00 clock running out is a survivor win. Every client re-arms itself (knife, +12% speed) and the host its bots on each change.
const mpInf = () => MP.active && MP.mode === 'tdm' && MP.obj === 'inf';
function mpInfTeams() { const ids = Object.keys(MP.players); for (const id of ids) MP.players[id].team = 0; const z = ids[Math.floor(Math.random() * ids.length)]; if (z) MP.players[z].team = 1; return z; } /* host, before 'start' */
function mpInfCount() { const ps = Object.values(MP.players); MP.teamScore = [ps.filter(p => p.team === 0).length, ps.filter(p => p.team === 1).length]; return MP.teamScore; }
function mpInfArm(id) { const p = MP.players[id]; if (!p || p.team !== 1) return;
  if (id === MP.myId) { if (player.alive) infArm({ me: true }); player.infected = true; return; }
  if (MP.isHost && p.bot) { p.weapon = 'knife'; const e = enemies.find(o => o.netId === id && !o.dead); if (e) { e.W = WEAPONS[widx('knife')]; e.mag = 1; try { setCharWeapon(e, 'knife'); } catch (er) {} } } }
function mpInfSync() { if (!mpInf()) return; mpInfCount();
  for (const id in MP.players) { const p = MP.players[id], t = p.team === 1 ? 1 : 0; if (p._inft === t) continue; const prev = p._inft; p._inft = t; if (t !== 1) continue; mpInfArm(id);
    if (prev === undefined) { showMsg('INFECTED', (id === MP.myId ? 'You are' : String(p.name || 'Someone') + ' is') + ' patient zero — survivors hold out 4:00', 3); continue; }
    if (id === MP.myId) { showMsg('YOU ARE INFECTED', 'Knife the survivors', 2.4); sfx.play('wave'); } else showHint(String(p.name || 'SOMEONE').toUpperCase() + ' HAS BEEN INFECTED', '#ff7a7a');
    const left = Object.keys(MP.players).filter(k => MP.players[k].team === 0); if (left.length === 1) showMsg(left[0] === MP.myId ? 'LAST SURVIVOR' : String(MP.players[left[0]].name || '') + ' IS THE LAST SURVIVOR', '', 2.2); } }
function mpInfStart() { if (!mpInf()) return; player.infected = false; MP.matchT = Math.min(MP.matchT, 240); for (const id in MP.players) delete MP.players[id]._inft; mpInfSync(); }
function mpInfDeath(d, k, v) { /* host: a survivor who dies turns; returns true when that ended the match */
  if (!v || v.team !== 0 || (k && k.team !== 1 && k !== v)) return false; v.team = 1; const tm = {}; for (const id in MP.players) tm[id] = MP.players[id].team; const m = { t: 'oinf', tm }; bcast(m); mpInfSync();
  if (!mpInfCount()[0]) { hostEndMatch('Everyone was infected'); return true; } return false; }
function mpInfOnMsg(d) { if (!d.tm || typeof d.tm !== 'object') return; for (const id in d.tm) if (MP.players[id]) MP.players[id].team = d.tm[id] === 1 ? 1 : 0; mpInfSync(); }
const mpInfWin = () => (MP.teamScore || [0])[0] > 0 ? 0 : 1; /* survivors win if anyone is left */
// ---- throwing knives (CoD Infected): the infected throw a one-hit knife (bots, and you on the tactical button / LB), with a short flight you can dodge;
//      plus fast respawns for the infected, so one patient zero isn't simply farmed by seven rifles
let _tkGeo = null;
function tkMesh() { const g = new THREE.Group(); if (!_tkGeo) _tkGeo = { blade: new THREE.BoxGeometry(0.02, 0.012, 0.16), grip: new THREE.BoxGeometry(0.025, 0.022, 0.09) };
  const b = new THREE.Mesh(_tkGeo.blade, MAT({ color: 0xc8ccd0, metalness: 0.9, roughness: 0.3 })); b.position.z = 0.08; g.add(b); const h = new THREE.Mesh(_tkGeo.grip, MAT({ color: 0x1e1e1e, roughness: 0.8 })); h.position.z = -0.04; g.add(h); return g; }
function infKnifeThrow(from, to, owner, ent) { const m = tkMesh(); m.position.copy(from); fx.add(m); const d = from.distanceTo(to), T = Math.max(0.12, d / 32); let t = 0; sfx.play('swing', Object.assign({ vol: 0.7 }, spatial(from)));
  KSFX.push(function tkTick(dt) { t += dt; const k = Math.min(1, t / T); m.position.lerpVectors(from, to, k); m.position.y += Math.sin(k * Math.PI) * d * 0.03; m.lookAt(to); m.rotateX(t * 28); if (k < 1 && game.state === 'play') return true; fx.remove(m);
    if (game.state !== 'play' || !ent) return false; const ep = ent === PLAYER_T ? player.pos : ent.pos, alive = ent === PLAYER_T ? player.alive : !ent.dead; if (!alive) return false;
    if (Math.hypot(ep.x - to.x, ep.z - to.z) < 0.9 && to.y > ep.y - 0.2 && to.y < ep.y + 2.1) { const dir = new V3(to.x - from.x, 0, to.z - from.z).normalize(); sfx.play('stab', spatial(to));
      if (ent === PLAYER_T) damagePlayer(500, from, owner); else { ent.damage(500, false, { x: dir.x * 2, z: dir.z * 2 }, owner === 'player' ? 'player' : owner); if (owner === 'player') hitMarker(true, false); } } return false; }); }
function infBotTick(e, dt) { if (!infOn() || e.team !== 1 || e.dead || !e.bot) return; e.tkCD = (e.tkCD === undefined ? rand(2, 4) : e.tkCD) - dt; const t = e.target; if (t && !(e.visible && t)) {} if (!t) return;
  const tp = t === PLAYER_T ? player.pos : t.pos; const d = Math.hypot(tp.x - e.pos.x, tp.z - e.pos.z); if (!e.visible || d < 4 || d > 24) { if (e.state !== 'engage') { e.roam = new V3(tp.x, tp.y, tp.z); e.roamPost = false; e.holdT = 0; } return; } /* the infected rush */
  if (e.tkCD > 0) return; e.tkCD = rand(3.5, 6); const v = t === PLAYER_T ? player.vel : (t.vel || new V3()), lead = d / 32 * (0.4 + 0.5 * (e.skill || 0.6)), aim = new V3(tp.x + v.x * lead + rand(-0.5, 0.5) * (1.2 - (e.skill || 0.6)), tp.y + 1.2, tp.z + v.z * lead + rand(-0.5, 0.5) * (1.2 - (e.skill || 0.6)));
  infKnifeThrow(e.eye(new V3()), aim, e, t); }
function infPlayerThrow() { if (!infOn() || !player.infected || !player.alive) return false; if (game.time < (player.tkT || 0)) { showHint('THROWING KNIFE · ' + Math.ceil(player.tkT - game.time) + 's', '#ff7a7a'); return true; } player.tkT = game.time + 3;
  aimBasis(); const o = camera.position.clone(); let ent = null, best = 0.992; for (const e of enemies) { if (e.dead || e.team !== 0) continue; const c = new V3(e.pos.x, e.pos.y + 1.2, e.pos.z), dv = c.clone().sub(o), L = dv.length(); if (L > 30) continue; const k = dv.dot(_f) / L; if (k > best && los(o.x, o.y, o.z, c.x, c.y, c.z)) { best = k; ent = e; } }
  const h = raycast(o, _f, 30, true, null, true), to = ent ? new V3(ent.pos.x + (ent.vel ? ent.vel.x : 0) * 0.15, ent.pos.y + 1.2, ent.pos.z + (ent.vel ? ent.vel.z : 0) * 0.15) : o.clone().addScaledVector(_f, Math.min(h.t, 30));
  infKnifeThrow(o.clone().addScaledVector(_f, 0.5).addScaledVector(_r, 0.2), to, 'player', ent); vm.kick = 0.5; return true; }
