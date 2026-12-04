// ---- #140 CYBER ATTACK (MW2019): one EMP device sits in the middle of the map. Either team can grab it and plant it at the OTHER team's
//      data center (hold F for 4 s); the other side has 30 s to defuse it (5 s). One life per round, but a downed player leaves a REVIVE marker
//      for 15 s: a teammate who stands on it for 1.5 s brings them back. Wipe the other team, detonate, or defuse to take the round. First to 4.
const cyOn = () => !MP.active && game.mode === 'botdm' && BD.mode === 'cyber';
const CY = { wins: [0, 0], round: 0, roundT: 0, endT: 0, dev: null, sites: [], bomb: null, plantP: 0, defP: 0, marks: [], steerT: 0, grp: null };
const CY_TIME = 150;
function cyDevMesh() { const g = new THREE.Group(), body = new THREE.MeshStandardMaterial({ color: 0x2b2f33, metalness: 0.6, roughness: 0.45 }), glow = new THREE.MeshBasicMaterial({ color: 0x40e8ff });
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.22, 0.34), body); b.position.y = 0.11; b.castShadow = true; g.add(b);
  for (const z of [-0.12, 0.12]) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.02, 0.03), glow); s.position.set(0, 0.225, z); g.add(s); }
  const h = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.015, 6, 12, Math.PI), body); h.position.set(0, 0.23, 0); g.add(h);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.3, 5), body); ant.position.set(0.2, 0.37, 0.12); g.add(ant);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 5), new THREE.MeshBasicMaterial({ color: 0xff3030 })); tip.position.set(0.2, 0.53, 0.12); g.add(tip); g.userData.tip = tip;
  const L = new THREE.PointLight(0x40e8ff, 3, 5); L.position.y = 0.5; g.add(L); g.userData.L = L; return g; }
function cySiteMesh(col) { const g = new THREE.Group(), rack = new THREE.MeshStandardMaterial({ color: 0x1c1f22, metalness: 0.5, roughness: 0.5 });
  for (const x of [-0.7, 0, 0.7]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2, 0.9), rack); r.position.set(x, 1, 0); r.castShadow = true; g.add(r);
    for (let k = 0; k < 8; k++) { const led = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.01), new THREE.MeshBasicMaterial({ color: k % 3 ? 0x30ff70 : 0x40b0ff })); led.position.set(x, 0.3 + k * 0.2, 0.455); g.add(led); } }
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.4, 2.7, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.set(0, 0.03, 1.3); g.add(ring); g.userData.ring = ring; return g; }
function cyInit() { CY.wins = [0, 0]; CY.round = 0; BD.teamKills = [0, 0]; cyRound(true); }
function cyClear() { if (CY.grp && CY.grp.parent) CY.grp.parent.remove(CY.grp); CY.grp = new THREE.Group(); OBJ.group.add(CY.grp); CY.marks = []; CY.bomb = null; CY.dev = null; CY.sites = []; }
function cyPlace() { cyClear(); const ts = world.L.teamSpawns, cen = a => a.reduce((s, p) => [s[0] + p[0] / a.length, s[1] + p[1] / a.length], [0, 0]), s = [cen(ts[0]), cen(ts[1])], free = (x, z, r) => { const k = world.nav.nearestFree(x, z, r); return k >= 0 ? world.nav.center(k) : [x, z]; };
  for (const t of [0, 1]) { const o = s[t], q = s[1 - t], [x, z] = free(o[0] + (q[0] - o[0]) * 0.25, o[1] + (q[1] - o[1]) * 0.25, 14), y = TH(x, z), g = cySiteMesh(t === 0 ? 0x5ab0ff : 0xff5a4a);
    g.position.set(x, y, z - 1.3); g.rotation.y = Math.atan2(q[0] - o[0], q[1] - o[1]); CY.grp.add(g); CY.sites.push({ g, x, y, z, t }); }
  const [x, z] = free((s[0][0] + s[1][0]) / 2, (s[0][1] + s[1][1]) / 2, 14), y = TH(x, z), g = cyDevMesh(); g.position.set(x, y, z); CY.grp.add(g); CY.dev = { g, x, y, z, by: null }; }
function cyRound(first) { CY.round++; CY.roundT = CY_TIME; CY.endT = 0; CY.plantP = 0; CY.defP = 0; game.cyOut = false; cyPlace();
  if (!first) { for (const e of enemies) { if (e.group && e.group.parent) e.group.parent.remove(e.group); } enemies.length = 0; BD.respawn = [];
    for (const st of BD.stats) if (!st.me) spawnBot(st); if (!player.alive) mpRespawn(); const [x, y, z] = teamSpawn(0); player.pos.set(x, y, z); player.yaw = Math.atan2(x, z); player.hp = player.maxHp; player.protT = game.time + 1.5; game.deadT = 0; }
  for (const e of enemies) e.cyPlant = 0; showMsg('ROUND ' + CY.round, 'Grab the EMP and plant it in the enemy data center', 3); sfx.play('wave'); }
function cyAlive(t) { return (t === 0 && player.alive ? 1 : 0) + enemies.filter(e => !e.dead && e.team === t).length; }
function cyEnd(win, why) { if (CY.endT > 0) return; if (win >= 0) CY.wins[win]++; BD.teamKills = CY.wins.slice(); CY.endT = 4; if (CY.dev) CY.dev.by = null; showMsg(win === 0 ? 'ROUND WON' : win === 1 ? 'ROUND LOST' : 'ROUND DRAWN', why, 3.5); sfx.play(win === 0 ? 'levelup' : 'wave'); }
function cyPos(c) { return c === 'me' ? player.pos : c.pos; }
function cyTeam(c) { return c === 'me' ? 0 : c.team; }
function cyDrop(c) { const D = CY.dev; if (!D || D.by !== c) return; D.by = null; const p = cyPos(c); D.x = p.x; D.z = p.z; D.y = TH(p.x, p.z); D.g.position.set(D.x, D.y, D.z); D.g.rotation.set(0, Math.random() * 6.28, 0); showHint('THE EMP IS DOWN', '#40e8ff'); }
function cyDown(pos, team, who) { if (!cyOn() || CY.endT > 0) return; const g = new THREE.Group(), y = TH(pos.x, pos.z), mat = new THREE.MeshBasicMaterial({ color: team === 0 ? 0x5dff9a : 0xff6b5a, transparent: true, opacity: 0.85, depthWrite: false });
  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.14), mat), new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.5), mat)); const ring = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.3, 32), new THREE.MeshBasicMaterial({ color: mat.color, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; g.add(ring);
  g.position.set(pos.x, y + 0.06, pos.z); CY.grp.add(g); CY.marks.push({ g, team, who, t: 15, p: 0, name: who === 'me' ? 'YOU' : who.name }); }
function cyRevive(M) { const p = M.g.position;
  if (M.who === 'me') { if (player.alive) return; mpRespawn(); player.pos.set(p.x, p.y, p.z); player.hp = Math.round(player.maxHp * 0.5); player.protT = game.time + 1; game.deadT = 0; showMsg('REVIVED', 'Back in the fight', 1.8); }
  else { if (enemies.some(e => !e.dead && e.stat === M.who)) return; spawnBot(M.who); const e = enemies[enemies.length - 1]; if (e && e.stat === M.who) { e.pos.set(p.x, p.y, p.z); if (e.group) e.group.position.copy(e.pos); e.hp = Math.round((e.maxHp || 100) * 0.5); e.protT = game.time + 1; } showHint(M.team === 0 ? M.name + ' REVIVED' : 'ENEMY REVIVED · ' + M.name, M.team === 0 ? '#5dff9a' : '#ff7a7a'); }
  sfx.play('pickup'); }
function cyNear() { if (!cyOn() || !player.alive || CY.endT > 0) return null; const B = CY.bomb, D = CY.dev;
  if (B && B.team === 1 && Math.hypot(player.pos.x - B.x, player.pos.z - B.z) < 2.2) return 'defuse';
  if (!B && D && D.by === 'me') { const S = CY.sites[1]; if (Math.hypot(player.pos.x - S.x, player.pos.z - S.z) < 3) return 'plant'; } return null; }
function cyPlant(team) { const S = CY.sites[1 - team], D = CY.dev, g = new THREE.Group(); D.by = null; D.g.visible = false; g.position.set(S.x + 0.6, S.y, S.z + 1.3); const dm = cyDevMesh(); g.add(dm); CY.grp.add(g);
  CY.bomb = { g, tip: dm.userData.tip, x: S.x + 0.6, z: S.z + 1.3, y: S.y, team, t: 30, beep: 0 }; CY.defP = 0; CY.plantP = 0;
  showMsg('EMP PLANTED', team === 0 ? 'Defend it for 30 seconds' : 'Defuse it at your data center!', 2.5); sfx.play('cd'); }
function cyTick(dt) { if (!cyOn()) return; BD.matchT = Math.max(0, CY.bomb ? CY.bomb.t : CY.roundT) + 1.5;
  if (CY.endT > 0) { CY.endT -= dt; if (CY.endT <= 0) { if (CY.wins[0] >= BD.limit || CY.wins[1] >= BD.limit) { BD.matchT = 1e9; return endBotMatch((CY.wins[0] >= BD.limit ? 'The Coalition' : 'The Republican Guard') + ' won ' + BD.limit + ' rounds'); } cyRound(false); } return; }
  const who = [...(player.alive ? [{ c: 'me', team: 0, pos: player.pos }] : []), ...enemies.filter(e => !e.dead && e.bot && e.team >= 0).map(e => ({ c: e, team: e.team, pos: e.pos }))];
  for (let i = CY.marks.length - 1; i >= 0; i--) { const M = CY.marks[i]; M.t -= dt; M.g.rotation.y += dt; let on = false;
    for (const o of who) if (o.team === M.team && o.c !== M.who && Math.hypot(o.pos.x - M.g.position.x, o.pos.z - M.g.position.z) < 1.4) { on = true; break; }
    M.p = on ? M.p + dt : Math.max(0, M.p - dt); if (M.p >= 1.5) { CY.grp.remove(M.g); CY.marks.splice(i, 1); cyRevive(M); continue; }
    if (M.t <= 0) { CY.grp.remove(M.g); CY.marks.splice(i, 1); if (M.who === 'me') { game.cyOut = true; showHint('BLED OUT · OUT FOR THE ROUND', '#ff6b5a'); } } }
  const D = CY.dev, B = CY.bomb, hold = !!(keys.KeyF || (gp.held && gp.held[2])), near = cyNear();
  if (D && !B) { if (D.by) { const c = D.by; if (c === 'me' ? !player.alive : c.dead) cyDrop(c); else { const p = cyPos(c), yaw = c === 'me' ? player.yaw : (c.yaw || 0); D.g.visible = c !== 'me'; D.g.position.set(p.x - Math.sin(yaw) * -0.25, p.y + 1.1, p.z - Math.cos(yaw) * -0.25); D.g.rotation.set(0, yaw, 0); } }
    else { D.g.visible = true; D.g.rotation.y += dt * 0.8; D.g.userData.tip.visible = (game.time * 2 | 0) % 2 === 0; for (const o of who) if (Math.hypot(o.pos.x - D.x, o.pos.z - D.z) < (o.c === 'me' ? 1.4 : 2) && Math.abs(o.pos.y - D.y) < 2) { D.by = o.c; sfx.play('pickup'); showHint(o.c === 'me' ? 'YOU HAVE THE EMP · PLANT IT IN THEIR DATA CENTER' : (o.team === 0 ? String(o.c.name).toUpperCase() + ' HAS THE EMP' : 'THE ENEMY HAS THE EMP'), o.team === 0 ? '#40e8ff' : '#ff6b5a'); break; } } }
  if (near === 'plant' && hold) { CY.plantP += dt / 4; if (CY.plantP >= 1) { cyPlant(0); try { gainXP(100, 'PLANT'); } catch (e) {} } } else if (!B) CY.plantP = Math.max(0, CY.plantP - dt);
  if (near === 'defuse' && hold) { CY.defP += dt / 5; if (CY.defP >= 1) { try { gainXP(150, 'DEFUSE'); } catch (e) {} return cyEnd(0, 'EMP defused'); } }
  if (B) { B.t -= dt; B.beep -= dt; if (B.beep <= 0) { B.beep = Math.max(0.12, B.t / 30); B.tip.visible = true; sfx.play('cd', { vol: 0.4 }); setTimeout(() => { if (B.tip) B.tip.visible = false; }, 80); }
    const defT = 1 - B.team; let bd = false; for (const e of enemies) if (!e.dead && e.bot && e.team === defT && Math.hypot(e.pos.x - B.x, e.pos.z - B.z) < 2 && !(e.state === 'engage')) { bd = true; e.holdT = 2; } if (bd) { CY.defP += dt / 5; if (CY.defP >= 1) return cyEnd(defT, 'EMP defused'); } else if (!(near === 'defuse' && hold)) CY.defP = Math.max(0, CY.defP - dt * 2);
    if (B.t <= 0) { try { explosion(new V3(B.x, B.y + 0.5, B.z), 9, 400, 'world'); bigFireball(new V3(B.x, B.y + 0.5, B.z), true); } catch (e) {} game.nadeDmg = false; return cyEnd(B.team, 'The data center was destroyed'); } }
  for (const t of [0, 1]) if (cyAlive(t) === 0 && !(B && B.team !== t)) { if (!CY.marks.some(M => M.team === t) || cyAlive(1 - t) > 0) return cyEnd(1 - t, t === 0 ? 'Your team was eliminated' : 'Enemy team eliminated'); }
  if (!B) { CY.roundT -= dt; if (CY.roundT <= 0) { const a = cyAlive(0), b = cyAlive(1); return cyEnd(a > b ? 0 : b > a ? 1 : -1, 'Time ran out'); } }
  cySteer(dt); }
function cySteer(dt) { CY.steerT -= dt; if (CY.steerT > 0) return; CY.steerT = 0.5; const D = CY.dev, B = CY.bomb;
  for (const e of enemies) { if (e.dead || !e.bot || e.team < 0) continue; const busy = e.state === 'engage' || (e.visible && e.target), T = e.team, mineS = CY.sites[T], theirS = CY.sites[1 - T];
    if (D && D.by === e && !B) { const d = Math.hypot(e.pos.x - theirS.x, e.pos.z - (theirS.z + 1.3)); if (d < 2.6) { e.cyPlant = (e.cyPlant || 0) + 0.5; e.holdT = 2; e.roam = null; if (e.cyPlant >= 4) { e.cyPlant = 0; cyPlant(T); } } else { e.cyPlant = 0; if (!e.roam || Math.hypot(e.roam.x - theirS.x, e.roam.z - theirS.z) > 3) objGo(e, objSpot(theirS.x, theirS.y, theirS.z + 1.3, 0, 1.5), 0.5, true); } continue; }
    if (busy) continue;
    const M = CY.marks.filter(m => m.team === T && m.who !== e.stat).sort((a, b) => a.g.position.distanceTo(e.pos) - b.g.position.distanceTo(e.pos))[0];
    if (M && M.g.position.distanceTo(e.pos) < 20) { e.roam = new V3(M.g.position.x, M.g.position.y, M.g.position.z); e.roamPost = false; e.holdT = 1.6; continue; }
    const mates = enemies.filter(o => !o.dead && o.bot && o.team === T), k = Math.max(0, mates.indexOf(e));
    if (B) { if (B.team === T) { const on = e.roam && Math.hypot(e.roam.x - B.x, e.roam.z - B.z) <= 13; if (!on || (!(e.holdT > 0) && Math.random() < 0.2)) objGo(e, objSpot(B.x, B.y, B.z, 6, 12), rand(6, 12), true); }
      else { e.roam = new V3(B.x, B.y, B.z); e.roamPost = false; e.holdT = 0; } continue; }
    if (D && !D.by) { if (k % 3 === 2) { const on = e.roam && Math.hypot(e.roam.x - mineS.x, e.roam.z - mineS.z) <= 11; if (!on) objGo(e, objSpot(mineS.x, mineS.y, mineS.z, 4, 10), rand(8, 16), true); } else if (!e.roam || Math.hypot(e.roam.x - D.x, e.roam.z - D.z) > 1) { e.roam = new V3(D.x, D.y, D.z); e.roamPost = false; e.holdT = 0; } continue; }
    if (D && D.by) { const p = cyPos(D.by), ct = cyTeam(D.by); if (ct === T) objGo(e, objSpot(p.x, p.y, p.z, 2, 6), 1, true); else if (k % 3 !== 2 && Math.hypot(p.x - e.pos.x, p.z - e.pos.z) < 60) { e.roam = new V3(p.x, p.y, p.z); e.roamPost = false; e.holdT = 0; } else { const on = e.roam && Math.hypot(e.roam.x - mineS.x, e.roam.z - mineS.z) <= 11; if (!on) objGo(e, objSpot(mineS.x, mineS.y, mineS.z, 4, 10), rand(6, 12), true); } } } }
function cyHud(h) { if (!cyOn()) return; const P = s => `<span class="of sd" style="width:auto;padding:0 9px;border-radius:8px;white-space:nowrap;${s}">`, D = CY.dev, B = CY.bomb, m = Math.max(0, Math.ceil(B ? B.t : CY.roundT)), tm = Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0');
  const st = B ? (B.team === 0 ? P('color:#5dff9a') + 'EMP PLANTED · DEFEND' : P('color:#ff4a3a') + 'EMP PLANTED · DEFUSE') : !D ? P('') : D.by === 'me' ? P('color:#40e8ff') + 'YOU HAVE THE EMP' : D.by ? (cyTeam(D.by) === 0 ? P('color:#7ac4ff') + 'ALLIES HAVE THE EMP' : P('color:#ff7a7a') + 'ENEMY HAS THE EMP') : P('color:#40e8ff') + 'EMP IS FREE';
  const n = cyNear(), pr = CY.plantP > 0 ? `<em class="sdp">PLANTING <i style="width:${Math.round(CY.plantP * 100)}%"></i></em>` : CY.defP > 0 ? `<em class="sdp">DEFUSING <i style="width:${Math.round(CY.defP * 100)}%"></i></em>` : n ? `<em class="sdp">HOLD ${kbKey("use")} TO ${n === 'plant' ? 'PLANT' : 'DEFUSE'}</em>` : '';
  const html = `${P('')}R${CY.round} · ${CY.wins[0]}–${CY.wins[1]}</span> ${st}</span> ${P('color:#7ac4ff')}${cyAlive(0)} UP</span>${P('color:#ff7a7a')}${cyAlive(1)} UP</span><span class="of sd${B ? ' con' : ''}" style="width:62px;border-radius:8px">${tm}</span>${pr}`; if (h._h !== html) { h._h = html; h.innerHTML = html; } }
function cyWpts(add) { if (!cyOn()) return; const D = CY.dev, B = CY.bomb;
  if (B) add('cyb', B.x, B.y + 1.4, B.z, B.team === 0 ? 'PROTECT' : 'DEFUSE', B.team === 0 ? '#5dff9a' : '#ff4a3a', 0);
  else if (D) { if (!D.by) add('cyd', D.x, D.y + 1, D.z, 'EMP', '#40e8ff', 0); else if (D.by !== 'me') { const p = cyPos(D.by); add('cyd', p.x, p.y + 2.3, p.z, cyTeam(D.by) === 0 ? 'ESCORT' : 'STOP EMP', cyTeam(D.by) === 0 ? '#7ac4ff' : '#ff6b5a', 0); }
    const S = CY.sites[1]; if (D.by && cyTeam(D.by) === 0) add('cys1', S.x, S.y + 2.6, S.z + 1.3, 'PLANT', '#ff6b5a', 2.7); const O = CY.sites[0]; if (D.by && cyTeam(D.by) === 1) add('cys0', O.x, O.y + 2.6, O.z + 1.3, 'DEFEND', '#7ac4ff', 2.7); }
  CY.marks.forEach((M, i) => { if (M.team === 0 && M.who !== 'me') add('cym' + i + M.name, M.g.position.x, M.g.position.y + 0.9, M.g.position.z, 'REVIVE ' + M.name, '#5dff9a', 0); }); }
function cyRadar(zone) { if (!cyOn()) return; for (const S of CY.sites) zone(S.x, S.z + 1.3, 2.7, S.t === 0 ? '#7ac4ff' : '#ff7a7a', S.t === 0 ? 'D' : 'X', 0, '#fff'); const D = CY.dev; if (D && !CY.bomb) { const p = D.by ? cyPos(D.by) : D; zone(p.x, p.z, 1.2, '#40e8ff', 'E', 0, '#000'); } if (CY.bomb) zone(CY.bomb.x, CY.bomb.z, 1.4, '#ff3030', 'E', 0, '#fff'); }
{ const _bk = botKilled; botKilled = function (victim, killer, head) { if (cyOn() && victim && victim.bot) { cyDrop(victim); cyDown(victim.pos, victim.team, victim.stat); } return _bk.apply(this, arguments); }; }
{ const _bpd = botPlayerDie; botPlayerDie = function () { if (cyOn()) { cyDrop('me'); cyDown(player.pos, 0, 'me'); } return _bpd.apply(this, arguments); }; }
