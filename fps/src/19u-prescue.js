// ---- PRISONER RESCUE (MW2023): rounds of attack/defend. Two hostages sit on the defenders' half; attackers carry them (hold F / walk up)
//      to the extraction zone at their own spawn. One life per round, but a downed player leaves a REVIVE marker for 12 s: a teammate who
//      stands on it for 1.5 s brings them back. Attackers win by extracting both hostages or wiping the defenders; defenders win by
//      wiping the attackers or holding out (a hostage in transit forces overtime). Sides swap every round; first to 4 round wins.
const prOn = () => !MP.active && game.mode === 'botdm' && BD.mode === 'pr';
const PR = { att: 0, wins: [0, 0], round: 0, roundT: 0, endT: 0, hs: [], ext: null, marks: [], steerT: 0, holdF: 0, ot: false };
const PR_TIME = 150, PR_EXT_R = 5;
function prHostageMesh() { const g = new THREE.Group(), suit = new THREE.MeshStandardMaterial({ color: 0xd8641e, roughness: 0.85 }), sack = new THREE.MeshStandardMaterial({ color: 0x9c8a66, roughness: 1 }), skin = new THREE.MeshStandardMaterial({ color: 0x8a6a52, roughness: 0.9 }), rope = new THREE.MeshStandardMaterial({ color: 0x5a4a32, roughness: 1 });
  const B = (w, h, d, x, y, z, m, rx = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = true; g.add(o); return o; };
  B(0.38, 0.5, 0.22, 0, 0.78, 0, suit, 0.12); /* torso, slumped */ B(0.16, 0.42, 0.18, -0.1, 0.22, 0.12, suit, -1.45); B(0.16, 0.42, 0.18, 0.1, 0.22, 0.12, suit, -1.45); /* thighs (kneeling) */
  B(0.15, 0.4, 0.15, -0.1, 0.12, 0.33, suit, 0.05); B(0.15, 0.4, 0.15, 0.1, 0.12, 0.33, suit, 0.05); /* shins */
  B(0.1, 0.36, 0.1, -0.2, 0.74, 0.12, suit, -0.4); B(0.1, 0.36, 0.1, 0.2, 0.74, 0.12, suit, -0.4); B(0.3, 0.06, 0.08, 0, 0.6, 0.22, rope); /* arms tied behind */ B(0.08, 0.08, 0.08, 0, 0.6, 0.26, skin);
  const h = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 9), sack); h.position.set(0, 1.18, 0.03); h.scale.y = 1.12; g.add(h); /* hood */
  return g; }
function prInit() { PR.att = Math.random() < 0.5 ? 0 : 1; PR.wins = [0, 0]; PR.round = 0; BD.teamKills = [0, 0]; prRound(true); }
function prClear() { for (const H of PR.hs) if (H.g.parent) H.g.parent.remove(H.g); PR.hs = []; for (const M of PR.marks) if (M.g.parent) M.g.parent.remove(M.g); PR.marks = []; if (PR.ext && PR.ext.g.parent) PR.ext.g.parent.remove(PR.ext.g); PR.ext = null; }
function prPlace() { prClear(); const ts = world.L.teamSpawns, cen = a => a.reduce((s, p) => [s[0] + p[0] / a.length, s[1] + p[1] / a.length], [0, 0]), s0 = cen(ts[0]), s1 = cen(ts[1]);
  for (const s of sdSites()) { let x = s.x, z = s.z; if (PR.att === 0) { x = s0[0] + s1[0] - s.x; z = s0[1] + s1[1] - s.z; const k = world.nav.nearestFree(x, z, 14); if (k >= 0) [x, z] = world.nav.center(k); }
    const g = prHostageMesh(), y = TH(x, z); g.position.set(x, y, z); g.rotation.y = Math.random() * 6.28; OBJ.group.add(g); PR.hs.push({ g, x, y, z, home: new V3(x, y, z), by: null, done: false, name: s.name, pick: 0 }); }
  const sp = cen(ts[PR.att]); let ex = sp[0], ez = sp[1]; { const k = world.nav.nearestFree(ex, ez, 10); if (k >= 0) [ex, ez] = world.nav.center(k); } const ey = TH(ex, ez), g = new THREE.Group(); g.position.set(ex, ey + 0.03, ez);
  const ring = new THREE.Mesh(new THREE.RingGeometry(PR_EXT_R - 0.3, PR_EXT_R, 48), new THREE.MeshBasicMaterial({ color: 0x5dff9a, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; g.add(ring);
  const fill = new THREE.Mesh(new THREE.CircleGeometry(PR_EXT_R - 0.3, 48), new THREE.MeshBasicMaterial({ color: 0x5dff9a, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false })); fill.rotation.x = -Math.PI / 2; fill.position.y = 0.01; g.add(fill);
  const flare = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0x9dffb0 })); flare.position.y = 0.1; g.add(flare); const L = new THREE.PointLight(0x5dff9a, 6, 9); L.position.y = 0.5; g.add(L);
  OBJ.group.add(g); PR.ext = { g, x: ex, y: ey, z: ez }; }
function prRound(first) { PR.round++; PR.roundT = PR_TIME; PR.endT = 0; PR.ot = false; game.prOut = false; prPlace();
  if (!first) { for (const e of enemies) { if (e.group && e.group.parent) e.group.parent.remove(e.group); } enemies.length = 0; BD.respawn = [];
    for (const st of BD.stats) if (!st.me) spawnBot(st); if (!player.alive) mpRespawn(); const [x, y, z] = teamSpawn(0); player.pos.set(x, y, z); player.yaw = Math.atan2(x, z); player.hp = player.maxHp; player.protT = game.time + 1.5; game.deadT = 0; }
  for (const e of enemies) { e.prH = null; e.prPick = 0; }
  showMsg('ROUND ' + PR.round + (PR.att === 0 ? ' · ATTACK' : ' · DEFEND'), PR.att === 0 ? 'Find the hostages and carry them to extraction' : 'Keep the hostages from being extracted', 3); sfx.play('wave'); }
function prAlive(t) { return (t === 0 && player.alive ? 1 : 0) + enemies.filter(e => !e.dead && e.team === t).length; }
function prEnd(win, why) { if (PR.endT > 0) return; for (const H of PR.hs) H.by = null; PR.wins[win]++; BD.teamKills = PR.wins.slice(); PR.endT = 4; showMsg(win === 0 ? 'ROUND WON' : 'ROUND LOST', why, 3.5); sfx.play(win === 0 ? 'levelup' : 'wave'); }
function prPos(c) { return c === 'me' ? player.pos : c.pos; }
function prDropH(c) { for (const H of PR.hs) if (H.by === c) { H.by = null; const p = prPos(c); H.x = p.x; H.z = p.z; H.y = TH(p.x, p.z); H.g.position.set(H.x, H.y, H.z); H.g.rotation.set(0, Math.random() * 6.28, 0); if (PR.att === 0) showHint('HOSTAGE DROPPED', '#ffb030'); } }
function prDown(pos, team, who) { if (!prOn() || PR.endT > 0) return; const g = new THREE.Group(), y = TH(pos.x, pos.z);
  const mat = new THREE.MeshBasicMaterial({ color: team === 0 ? 0x5dff9a : 0xff6b5a, transparent: true, opacity: 0.85, depthWrite: false }); const a = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.14), mat), b = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.5), mat); g.add(a, b);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.3, 32), new THREE.MeshBasicMaterial({ color: mat.color, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; g.add(ring);
  g.position.set(pos.x, y + 0.06, pos.z); OBJ.group.add(g); PR.marks.push({ g, team, who, t: 12, p: 0, name: who === 'me' ? 'YOU' : who.name }); }
function prRevive(M) { const p = M.g.position;
  if (M.who === 'me') { if (player.alive) return; mpRespawn(); player.pos.set(p.x, p.y, p.z); player.hp = Math.round(player.maxHp * 0.5); player.protT = game.time + 1; game.deadT = 0; showMsg('REVIVED', 'Back in the fight', 1.8); }
  else { if (enemies.some(e => !e.dead && e.stat === M.who)) return; spawnBot(M.who); const e = enemies[enemies.length - 1]; if (e && e.stat === M.who) { e.pos.set(p.x, p.y, p.z); if (e.group) e.group.position.copy(e.pos); e.hp = Math.round((e.maxHp || 100) * 0.5); e.protT = game.time + 1; } if (M.team === 0) showHint(M.name + ' REVIVED', '#5dff9a'); else if (PR.att !== M.team || 1) showHint('ENEMY REVIVED · ' + M.name, '#ff7a7a'); }
  sfx.play('pickup'); }
function prTick(dt) { if (!prOn()) return; BD.matchT = Math.max(0, PR.roundT) + 1.5;
  if (PR.endT > 0) { PR.endT -= dt; if (PR.endT <= 0) { if (PR.wins[0] >= BD.limit || PR.wins[1] >= BD.limit) { BD.matchT = 1e9; return endBotMatch((PR.wins[0] >= BD.limit ? 'The Coalition' : 'The Republican Guard') + ' won ' + BD.limit + ' rounds'); } PR.att = 1 - PR.att; prRound(false); } return; }
  const att = PR.att, def = 1 - att, ex = PR.ext;
  const who = [...(player.alive ? [{ c: 'me', team: 0, pos: player.pos }] : []), ...enemies.filter(e => !e.dead && e.bot && e.team >= 0).map(e => ({ c: e, team: e.team, pos: e.pos }))];
  /* revive markers */
  for (let i = PR.marks.length - 1; i >= 0; i--) { const M = PR.marks[i]; M.t -= dt; M.g.rotation.y += dt; let on = false;
    for (const o of who) if (o.team === M.team && o.c !== M.who && Math.hypot(o.pos.x - M.g.position.x, o.pos.z - M.g.position.z) < 1.4) { on = true; break; }
    M.p = on ? M.p + dt : Math.max(0, M.p - dt); if (M.p >= 1.5) { OBJ.group.remove(M.g); PR.marks.splice(i, 1); prRevive(M); continue; }
    if (M.t <= 0) { OBJ.group.remove(M.g); PR.marks.splice(i, 1); if (M.who === 'me') { game.prOut = true; showHint('BLED OUT · OUT FOR THE ROUND', '#ff6b5a'); } } }
  /* hostages: pick up, carry, extract */
  const nearH = prNearH(); const fHeld = !!(keys.KeyF || (gp.held && gp.held[2]));
  if (nearH && fHeld) { PR.holdF += dt; if (PR.holdF >= 1.2) { nearH.by = 'me'; PR.holdF = 0; showHint('HOSTAGE SECURED · GET TO EXTRACTION', '#5dff9a'); sfx.play('pickup'); } } else PR.holdF = 0;
  for (const H of PR.hs) { if (H.done) continue;
    if (H.by) { const c = H.by, alive = c === 'me' ? player.alive : !c.dead; if (!alive) { prDropH(c); continue; } const p = prPos(c), yaw = c === 'me' ? player.yaw : (c.yaw || 0);
      H.g.position.set(p.x + Math.cos(yaw) * 0.22, p.y + 1.05, p.z - Math.sin(yaw) * 0.22); H.g.rotation.set(0, yaw, Math.PI / 2 * 0.95);
      if (Math.hypot(p.x - ex.x, p.z - ex.z) < PR_EXT_R && Math.abs(p.y - ex.y) < 3) { H.done = true; H.by = null; OBJ.group.remove(H.g); const n = PR.hs.filter(q => q.done).length; showMsg('HOSTAGE EXTRACTED', n + ' / ' + PR.hs.length, 2); sfx.play(att === 0 ? 'levelup' : 'wave'); if (c === 'me') try { gainXP(150, 'RESCUE'); } catch (e) {} } continue; }
    for (const o of who) { if (o.c === 'me' || o.team !== att || PR.hs.some(q => q.by === o.c)) continue; if (Math.hypot(o.pos.x - H.x, o.pos.z - H.z) < 1.6) { o.c.prPick = (o.c.prPick || 0) + dt; if (o.c.prPick > 1.2) { H.by = o.c; o.c.prPick = 0; if (att === 0) showHint(o.c.name + ' HAS A HOSTAGE', '#7ac4ff'); else showHint('ENEMY HAS A HOSTAGE', '#ff6b5a'); } break; } } }
  if (PR.hs.length && PR.hs.every(H => H.done)) return prEnd(att, 'All hostages extracted');
  if (prAlive(att) === 0) return prEnd(def, 'Attackers eliminated'); /* nobody left standing to revive anyone */
  if (prAlive(def) === 0) return prEnd(att, 'Defenders eliminated');
  PR.roundT -= dt; const moving = PR.hs.some(H => H.by); if (PR.roundT <= 0) { if (moving) { PR.roundT = 0; if (!PR.ot) { PR.ot = true; showHint('OVERTIME', '#ffb030'); } } else return prEnd(def, 'Time ran out'); } else PR.ot = false;
  prSteer(dt); }
function prNearH() { if (!prOn() || !player.alive || PR.endT > 0 || PR.att !== 0 || PR.hs.some(H => H.by === 'me')) return null; return PR.hs.find(H => !H.done && !H.by && Math.hypot(player.pos.x - H.x, player.pos.z - H.z) < 1.8 && Math.abs(player.pos.y - H.y) < 1.8) || null; }
function prSteer(dt) { PR.steerT -= dt; if (PR.steerT > 0) return; PR.steerT = 0.5; const att = PR.att, ex = PR.ext, free = PR.hs.filter(H => !H.done && !H.by), carried = PR.hs.filter(H => H.by);
  for (const e of enemies) { if (e.dead || !e.bot || e.team < 0) continue; const busy = e.state === 'engage' || (e.visible && e.target);
    const mine = PR.hs.find(H => H.by === e); if (mine) { if (!e.roam || Math.hypot(e.roam.x - ex.x, e.roam.z - ex.z) > 3) objGo(e, objSpot(ex.x, ex.y, ex.z, 0, 2), 0.5, true); continue; }
    if (busy) continue;
    const M = PR.marks.filter(m => m.team === e.team && m.who !== e.stat).sort((a, b) => a.g.position.distanceTo(e.pos) - b.g.position.distanceTo(e.pos))[0];
    if (M && M.g.position.distanceTo(e.pos) < 20) { e.roam = new V3(M.g.position.x, M.g.position.y, M.g.position.z); e.roamPost = false; e.holdT = 1.6; continue; }
    if (e.team === att) { if (free.length) { const A = enemies.filter(o => !o.dead && o.bot && o.team === att), H = free[Math.max(0, A.indexOf(e)) % free.length]; if (!e.roam || Math.hypot(e.roam.x - H.x, e.roam.z - H.z) > 1) { e.roam = new V3(H.x, H.y, H.z); e.roamPost = false; e.holdT = 0; } }
      else if (carried.length) { const c = carried[0].by, p = prPos(c); objGo(e, objSpot(p.x, p.y, p.z, 2, 5), 1, true); } }
    else { if (carried.length) { const p = prPos(carried[0].by); if (Math.hypot(p.x - e.pos.x, p.z - e.pos.z) < 60) { e.roam = new V3(p.x, p.y, p.z); e.roamPost = false; e.holdT = 0; continue; } }
      const pool = free.length ? free : PR.hs.filter(H => !H.done); if (!pool.length) continue; const D = enemies.filter(o => !o.dead && o.bot && o.team !== att), H = pool[Math.max(0, D.indexOf(e)) % pool.length];
      const onIt = e.roam && Math.hypot(e.roam.x - H.x, e.roam.z - H.z) <= 10; if (!onIt || (!(e.holdT > 0) && Math.random() < 0.12)) objGo(e, objSpot(H.x, H.y, H.z, 3, 9), rand(8, 16), true); } } }
function prHud(h) { if (!prOn()) return; const mine = PR.att === 0, P = s => `<span class="of sd" style="width:auto;padding:0 9px;border-radius:8px;white-space:nowrap;${s}">`;
  const hs = PR.hs.map(H => P(H.done ? 'opacity:.45;' : H.by ? 'color:#ffb030;' : '') + `${H.name} ${H.done ? '✓' : H.by ? 'MOVING' : 'HELD'}</span>`).join(' ');
  const html = `${P('')}R${PR.round} · ${mine ? 'ATTACK' : 'DEFEND'}</span> ${hs} ${P('color:#7ac4ff')}${prAlive(0)} UP</span>${P('color:#ff7a7a')}${prAlive(1)} UP</span>${PR.ot ? ' ' + P('') + 'OVERTIME</span>' : ''}`; if (h._h !== html) { h._h = html; h.innerHTML = html; } }
function prWpts(add) { if (!prOn()) return; const mine = PR.att === 0;
  for (const H of PR.hs) { if (H.done || H.by === 'me') continue; const p = H.g.position; add('pr' + H.name, p.x, p.y + 1.7, p.z, H.by ? (mine ? 'ESCORT' : 'STOP HOSTAGE') : (mine ? 'RESCUE ' : 'GUARD ') + H.name, H.by ? '#ffb030' : mine ? '#5dff9a' : '#7ac4ff', 0); }
  if (mine && PR.ext && PR.hs.some(H => H.by)) add('prx', PR.ext.x, PR.ext.y + 2.5, PR.ext.z, 'EXTRACT', '#5dff9a', PR_EXT_R);
  PR.marks.forEach((M, i) => { if (M.team === 0 && M.who !== 'me') add('prm' + i + M.name, M.g.position.x, M.g.position.y + 0.9, M.g.position.z, 'REVIVE ' + M.name, '#5dff9a', 0); });
  const n = prNearH(); if (n) showHint('HOLD ' + kbKey('use') + ' · PICK UP HOSTAGE', '#5dff9a'); }
function prRadar(zone) { if (!prOn()) return; if (PR.ext) zone(PR.ext.x, PR.ext.z, PR_EXT_R, '#5dff9a', 'X', 0, '#fff'); for (const H of PR.hs) if (!H.done) zone(H.g.position.x, H.g.position.z, 1.2, H.by ? '#ffb030' : '#ffffff', 'H', 0, '#000'); }
{ const _bk = botKilled; botKilled = function (victim, killer, head) { if (prOn() && victim && victim.bot) { prDropH(victim); prDown(victim.pos, victim.team, victim.stat); } return _bk.apply(this, arguments); }; }
{ const _bpd = botPlayerDie; botPlayerDie = function () { if (prOn()) { prDropH('me'); prDown(player.pos, 0, 'me'); } return _bpd.apply(this, arguments); }; }
