// ============================================================ OBJECTIVE MODES (Bot Deathmatch): Kill Confirmed + Domination
// Kill Confirmed: a kill drops the victim's dog tags; the killer's side scores only when someone on it picks them up ("KILL CONFIRMED"),
// the victim's side can snatch them first ("KILL DENIED"). Domination: three flags A/B/C; stand in the ring to capture (faster with more
// people, frozen while contested); each held flag scores a point every 3 s. Bots go for tags and flags when they aren't fighting.
const OBJ = { tags: [], flags: [], tickT: 0, steerT: 0, group: null };
function objMode() { return game.mode === 'botdm' ? BD.mode : null; }
function objReset() { if (OBJ.group && OBJ.group.parent) OBJ.group.parent.remove(OBJ.group); OBJ.group = new THREE.Group(); world.group.add(OBJ.group); OBJ.tags = []; OBJ.flags = []; OBJ.tickT = 0; const h = $('objhud'); if (h) h.innerHTML = '';
  if (BD.mode === 'dom') objMakeFlags(); }
const objTeamOf = c => (c === PLAYER_T ? 0 : c && c.team !== undefined ? c.team : -1);
function objColor(t) { return t === 0 ? 0x3fa7ff : t === 1 ? 0xff5a5a : 0xe8e8e8; }
/* ---------- Kill Confirmed ---------- */
function objDropTag(pos, victimTeam, killerTeam) {
  const g = new THREE.Group(), c = objColor(killerTeam === 0 ? 1 : 0); /* the tag shows the victim's colour */
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.02), new THREE.MeshStandardMaterial({ color: 0xd8d8d0, metalness: 0.9, roughness: 0.3, emissive: c, emissiveIntensity: 0.5 }));
  const p2 = plate.clone(); p2.position.set(0.05, -0.04, -0.02); p2.rotation.z = 0.3; g.add(plate, p2);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.45, 24), new THREE.MeshBasicMaterial({ color: victimTeam === 0 ? 0x3fa7ff : 0xff5a5a, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = -0.85; g.add(ring);
  g.position.set(pos.x, pos.y + 0.9, pos.z); OBJ.group.add(g); OBJ.tags.push({ g, victimTeam, killerTeam, t: 30 }); }
function objTagTick(dt) {
  const who = [...(player.alive ? [{ c: PLAYER_T, pos: player.pos }] : []), ...enemies.filter(e => !e.dead).map(e => ({ c: e, pos: e.pos }))];
  for (let i = OBJ.tags.length - 1; i >= 0; i--) { const T = OBJ.tags[i]; T.t -= dt; T.g.rotation.y += dt * 2.5; T.g.children[0].position.y = T.g.children[1].position.y = Math.sin(game.time * 3) * 0.05;
    let taken = null; for (const w of who) if (Math.hypot(w.pos.x - T.g.position.x, w.pos.z - T.g.position.z) < 1.3 && Math.abs(w.pos.y + 0.9 - T.g.position.y) < 1.6) { taken = w; break; }
    if (taken || T.t <= 0) { OBJ.group.remove(T.g); OBJ.tags.splice(i, 1); if (!taken) continue; const tm = objTeamOf(taken.c), me = taken.c === PLAYER_T;
      if (tm === T.killerTeam) { BD.teamKills[tm]++; if (me) { showMsg('KILL CONFIRMED', '+1', 1.2); sfx.play('pickup'); gainXP && gainXP(10); } checkBotEnd(); }
      else if (tm === T.victimTeam && me) { showMsg('KILL DENIED', '', 1.2); sfx.play('pickup'); } } } }
/* ---------- Domination ---------- */
function objMakeFlags() { const L = world.L, nav = world.nav, ts = L.teamSpawns || [[[L.bounds[0] + 8, 0]], [[L.bounds[2] - 8, 0]]];
  const cen = a => a.reduce((s, p) => [s[0] + p[0] / a.length, s[1] + p[1] / a.length], [0, 0]), s0 = cen(ts[0]), s1 = cen(ts[1]);
  ['A', 'B', 'C'].forEach((name, i) => { const f = [0.24, 0.5, 0.76][i]; let x = lerp(s0[0], s1[0], f), z = lerp(s0[1], s1[1], f); const k = nav.nearestFree(x, z, 12); if (k >= 0) [x, z] = nav.center(k); const y = TH(x, z) + 0.02;
    const g = new THREE.Group(); g.position.set(x, y, z); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 3.2, 8), new THREE.MeshStandardMaterial({ color: 0x8a8a8a, metalness: 0.8, roughness: 0.4 })); pole.position.y = 1.6; g.add(pole);
    const clothM = new THREE.MeshStandardMaterial({ color: 0xe8e8e8, side: THREE.DoubleSide, roughness: 0.9, emissive: 0x222222 }), cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.55, 8, 2), clothM); cloth.position.set(0.47, 2.85, 0); g.add(cloth);
    const ringM = new THREE.MeshBasicMaterial({ color: 0xe8e8e8, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }), ring = new THREE.Mesh(new THREE.RingGeometry(3.7, 4.0, 48), ringM); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; g.add(ring);
    OBJ.group.add(g); OBJ.flags.push({ name, g, cloth, clothM, ringM, x, y, z, owner: -1, prog: 0, cap: -1 }); }); }
function objFlagTick(dt) { const who = [...(player.alive ? [{ t: 0, pos: player.pos }] : []), ...enemies.filter(e => !e.dead).map(e => ({ t: e.team, pos: e.pos }))];
  for (const F of OBJ.flags) { const n = [0, 0]; for (const w of who) if (Math.hypot(w.pos.x - F.x, w.pos.z - F.z) < 4 && Math.abs(w.pos.y - F.y) < 3) n[w.t]++;
    const solo = n[0] && !n[1] ? 0 : n[1] && !n[0] ? 1 : -1; F.contested = n[0] && n[1];
    if (solo >= 0 && solo !== F.owner) { if (F.cap !== solo) { F.cap = solo; F.prog = 0; } F.prog += dt * Math.min(3, n[solo]) / 7; /* ~7 s alone, faster with more people */
      if (F.prog >= 1) { F.owner = solo; F.prog = 0; F.cap = -1; const mine = solo === 0; if (n[0] && solo === 0 && Math.hypot(player.pos.x - F.x, player.pos.z - F.z) < 4) { showMsg('FLAG ' + F.name + ' CAPTURED', '', 1.6); gainXP && gainXP(25); } else showMsg(mine ? 'WE HAVE ' + F.name : 'WE LOST ' + F.name, '', 1.4); sfx.play(mine ? 'levelup' : 'wave'); } }
    else if (solo < 0 && !F.contested) F.prog = Math.max(0, F.prog - dt * 0.15);
    const c = objColor(F.owner); F.clothM.color.setHex(c); F.ringM.color.setHex(F.contested ? 0xffd040 : c); F.cloth.rotation.y = Math.sin(game.time * 2 + F.x) * 0.25; }
  OBJ.tickT += dt; if (OBJ.tickT >= 3) { OBJ.tickT = 0; for (const F of OBJ.flags) if (F.owner >= 0) BD.teamKills[F.owner]++; checkBotEnd(); } }
/* ---------- bots play the objective when they aren't fighting ---------- */
function objSteer() { const nav = world.nav;
  for (const e of enemies) { if (e.dead || !e.bot || e.state === 'engage' || (e.visible && e.target)) continue; let goal = null;
    if (BD.mode === 'kc') { let best = 22; for (const T of OBJ.tags) { const d = Math.hypot(T.g.position.x - e.pos.x, T.g.position.z - e.pos.z); if (d < best) { best = d; goal = T.g.position; } } if (goal) { e.investigate = new V3(goal.x, goal.y - 0.9, goal.z); e.repathT = 0; } continue; }
    if (BD.mode === 'dom' && OBJ.flags.length) { if (!e.objF || Math.random() < 0.08) { const want = OBJ.flags.filter(F => F.owner !== e.team), pool = want.length ? want : OBJ.flags; e.objF = pool.slice().sort((a, b) => Math.hypot(a.x - e.pos.x, a.z - e.pos.z) - Math.hypot(b.x - e.pos.x, b.z - e.pos.z))[Math.random() < 0.7 ? 0 : Math.floor(Math.random() * pool.length)]; }
      const F = e.objF, d = Math.hypot(F.x - e.pos.x, F.z - e.pos.z); if (F.owner === e.team && d < 4 && Math.random() < 0.5) continue; if (d > 2.5) { const a = Math.random() * 6.28, k = nav.nearestFree(F.x + Math.cos(a) * 2, F.z + Math.sin(a) * 2, 4); const [x, z] = k >= 0 ? nav.center(k) : [F.x, F.z]; e.roam = new V3(x, F.y, z); e.roamPost = false; e.holdT = F.owner !== e.team ? rand(6, 10) : 0; } } } }
function objTick(dt) { const m = objMode(); if (!m || m === 'tdm' || m === 'ffa') return; if (m === 'kc') objTagTick(dt); else if (m === 'dom') objFlagTick(dt); OBJ.steerT -= dt; if (OBJ.steerT <= 0) { OBJ.steerT = 0.6; objSteer(); } objHud(); }
function objHud() { const h = $('objhud'); if (!h) return; if (BD.mode !== 'dom') { if (h.innerHTML) h.innerHTML = ''; return; }
  const html = OBJ.flags.map(F => { const c = '#' + new THREE.Color(objColor(F.owner)).getHexString(), near = player.alive && Math.hypot(player.pos.x - F.x, player.pos.z - F.z) < 4; return `<span class="of${near ? ' near' : ''}${F.contested ? ' con' : ''}" style="border-color:${c};color:${c}">${F.name}${F.prog > 0 ? `<i style="width:${Math.round(F.prog * 100)}%;background:#${new THREE.Color(objColor(F.cap)).getHexString()}"></i>` : ''}</span>`; }).join('');
  if (h._h !== html) { h._h = html; h.innerHTML = html; } }
