// ============================================================ OBJECTIVE MODES (Bot Deathmatch): Kill Confirmed + Domination
// Kill Confirmed: a kill drops the victim's dog tags; the killer's side scores only when someone on it picks them up ("KILL CONFIRMED"),
// the victim's side can snatch them first ("KILL DENIED"). Domination: three flags A/B/C; stand in the ring to capture (faster with more
// people, frozen while contested); each held flag scores a point every 3 s. Bots go for tags and flags when they aren't fighting.
const OBJ = { tags: [], flags: [], tickT: 0, steerT: 0, group: null };
function objMode() { return game.mode === 'botdm' ? BD.mode : null; }
function objReset() { if (OBJ.group && OBJ.group.parent) OBJ.group.parent.remove(OBJ.group); OBJ.group = new THREE.Group(); world.group.add(OBJ.group); OBJ.tags = []; OBJ.flags = []; OBJ.tickT = 0; const h = $('objhud'); if (h) h.innerHTML = '';
  if (BD.mode === 'dom') objMakeFlags(); OBJ.hp = null; if (BD.mode === 'hp' || BD.mode === 'hq' || BD.mode === 'dz') hpInit(); OBJ.sd = null; if (BD.mode === 'sd') sdInit(); OBJ.gf = null; if (BD.mode === 'gf' && game.mode === 'botdm' && !MP.active) gfInit(); OBJ.ctf = null; if (BD.mode === 'ctf' && game.mode === 'botdm' && !MP.active) ctfInit(); tdefReset(); if (BD.mode === 'demo' && game.mode === 'botdm' && !MP.active) demoInit(); }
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
/* Mode-aware bot brains (CoD-style roles): Dom splits the team (a defender per held flag, attackers spread over the
   flags we don't own), Hardpoint/HQ keep anchors in the zone + guards holding angles outside and pre-rotate to the next
   zone in the last 10 s, Kill Confirmed bots confirm enemy tags and deny their own (one bot per tag). */
function objSpot(x, y, z, r0, r1) { const nav = world.nav; for (let q = 0; q < 6; q++) { const a = Math.random() * 6.28, r = rand(r0, r1), n = nav.nearestSafe(x + Math.cos(a) * r, y, z + Math.sin(a) * r, 4); if (n >= 0) { const [px, py, pz] = nav.nodePos(n); if (Math.hypot(px - x, pz - z) <= r1 + 1.5) return new V3(px, py, pz); } } const k = nav.nearestFree(x, z, 4); const [cx, cz] = k >= 0 ? nav.center(k) : [x, z]; return new V3(cx, y, cz); }
function objGo(e, p, hold, post) { e.roam = p; e.roamPost = !!post; e.holdT = hold || 0; e.holdDone = true; e.repathT = 0; }
function objDomPlan() { const F = OBJ.flags, mates = t => enemies.filter(e => !e.dead && e.bot && e.team === t);
  for (const t of [0, 1]) { const B = mates(t); if (!B.length) continue; const used = new Set(), held = F.filter(f => f.owner === t), want = F.filter(f => f.owner !== t);
    for (const f of held) { if (B.length - used.size <= Math.max(1, want.length)) break; let b = null, bd = 1e9; for (const e of B) { if (used.has(e)) continue; const d = Math.hypot(f.x - e.pos.x, f.z - e.pos.z); if (d < bd) { bd = d; b = e; } } if (b && bd < 40) { used.add(b); b.objF = f; b.domRole = 'def'; } }
    const load = new Map(want.map(f => [f, 0])); for (const e of B) { if (used.has(e)) continue; const pool = want.length ? want : F; let best = null, bs = 1e9; for (const f of pool) { const s = Math.hypot(f.x - e.pos.x, f.z - e.pos.z) + (load.get(f) || 0) * 22 + (f.owner === -1 ? -8 : 0); if (s < bs) { bs = s; best = f; } } e.objF = best; e.domRole = 'att'; load.set(best, (load.get(best) || 0) + 1); } } }
function objSteer() { const nav = world.nav; if (BD.mode === 'dom' && OBJ.flags.length) { OBJ.domPlanT = (OBJ.domPlanT || 0) - 0.6; if (OBJ.domPlanT <= 0) { OBJ.domPlanT = 5; objDomPlan(); } }
  const H = OBJ.hp, hpLive = (BD.mode === 'hp' || BD.mode === 'hq' || BD.mode === 'dz') && H && !(H.hq && H.gap > 0);
  for (const e of enemies) { if (e.dead || !e.bot || e.state === 'engage' || (e.visible && e.target)) continue;
    if (BD.mode === 'ctf') { ctfSteer(e); continue; }
    if (BD.mode === 'kc') { let goal = null, best = 1e9; for (const T of OBJ.tags) { const d = Math.hypot(T.g.position.x - e.pos.x, T.g.position.z - e.pos.z), mine = T.victimTeam === e.team; if (d > (mine ? 26 : 32)) continue; if (T.claim && T.claim !== e && !T.claim.dead && T.claimT > game.time) continue; if (d - (mine ? 0 : 4) < best) { best = d - (mine ? 0 : 4); goal = T; } }
      if (goal) { goal.claim = e; goal.claimT = game.time + 4; const p = goal.g.position; e.investigate = new V3(p.x, p.y - 0.9, p.z); e.repathT = 0; } continue; }
    if (hpLive) { const nx = H.hq ? -1 : (H.i + 1) % H.zones.length, Z = H.zones[!H.hq && H.t < 10 && (e.rotK ??= Math.random()) < 0.7 ? nx : H.i];
      if (!e.hpRole) e.hpRole = Math.random() < 0.55 ? 'anchor' : 'guard'; const guard = e.hpRole === 'guard' || (H.hq && H.owner === e.team), d = Math.hypot(Z.x - e.pos.x, Z.z - e.pos.z), r0 = guard ? 6 : 0.5, r1 = guard ? (H.hq && H.owner === e.team ? 12 : 9) : 2.8;
      const onIt = e.roam && Math.hypot(e.roam.x - Z.x, e.roam.z - Z.z) <= r1 + 1.5 && Math.hypot(e.roam.x - Z.x, e.roam.z - Z.z) >= r0 - 1.5;
      if (!onIt || (d <= r1 + 1 && !(e.holdT > 0) && Math.random() < 0.25)) objGo(e, objSpot(Z.x, Z.y, Z.z, r0, r1), guard ? rand(5, 10) : rand(3, 7), guard); continue; }
    if (BD.mode === 'dom' && OBJ.flags.length) { if (!e.objF) objDomPlan(); const F = e.objF; if (!F) continue; const d = Math.hypot(F.x - e.pos.x, F.z - e.pos.z), def = e.domRole === 'def' && F.owner === e.team;
      const onIt = e.roam && Math.hypot(e.roam.x - F.x, e.roam.z - F.z) <= (def ? 11 : 3.5);
      if (def) { if (!onIt || (d < 11 && !(e.holdT > 0) && Math.random() < 0.3)) objGo(e, objSpot(F.x, F.y, F.z, 4, 9), rand(6, 12), true); }
      else if (!onIt || (d < 3 && F.owner === e.team)) { if (d < 3 && F.owner === e.team) e.objF = null; else objGo(e, objSpot(F.x, F.y, F.z, 0.3, 2), F.owner !== e.team ? rand(6, 10) : 0); } } } }
function objTick(dt) { const m = objMode(); if (m === 'gun' || m === 'inf') { objHud(); return; } if (!m || m === 'tdm' || m === 'ffa' || m === 'crank' || m === 'oitc' || m === 'sharp' || m === 'aon' || m === 'jugg' || m === 'prop') return; if (m === 'sd') { sdTick(dt); sdHud(); return; } if (m === 'gf') { gfTick(dt); gfHud(); return; } if (m === 'kc') objTagTick(dt); else if (m === 'dom') objFlagTick(dt); else if (m === 'hp' || m === 'dz') hpTick(dt); else if (m === 'ctf') ctfTick(dt); else if (m === 'tdef') { tdefTick(dt); objHud(); return; } else if (m === 'demo') { demoTick(dt); objHud(); return; } else if (m === 'hq') hqTick(dt); OBJ.steerT -= dt; if (OBJ.steerT <= 0) { OBJ.steerT = 0.6; objSteer(); } objHud(); }
function objHud() { const h = $('objhud'); if (!h) return; if (!MP.active && BD.mode === 'ctf') return ctfHud(h); if (!MP.active && BD.mode === 'tdef') return tdefHud(h); if (!MP.active && BD.mode === 'demo') return demoHud(h); if (MP.active ? MP.obj === 'hp' || MP.obj === 'hq' : BD.mode === 'hp' || BD.mode === 'hq' || BD.mode === 'dz') return OBJ.hp && OBJ.hp.hq ? hqHud(h) : hpHud(h);
  if (!MP.active && (BD.mode === 'gun' || BD.mode === 'inf')) { let html = '';
    if (BD.mode === 'gun') html = ggHudHtml(BD.stats);
    else html = ''; /* infected: the top score bar carries survivors / infected */
    if (h._h !== html) { h._h = html; h.innerHTML = html; } return; } if (!(MP.active ? MP.obj === 'dom' : BD.mode === 'dom')) { if (h.innerHTML) h.innerHTML = ''; return; }
  const html = OBJ.flags.map(F => { const c = '#' + new THREE.Color(objColor(F.owner)).getHexString(), near = player.alive && Math.hypot(player.pos.x - F.x, player.pos.z - F.z) < 4; return `<span class="of${near ? ' near' : ''}${F.contested ? ' con' : ''}" style="border-color:${c};color:${c}">${F.name}${F.prog > 0 ? `<i style="width:${Math.round(F.prog * 100)}%;background:#${new THREE.Color(objColor(F.cap)).getHexString()}"></i>` : ''}</span>`; }).join('');
  if (h._h !== html) { h._h = html; h.innerHTML = html; } }
/* ---------- Search & Destroy: rounds, one life each, attackers plant at A or B, defenders defuse; first to 4 rounds; sides swap after round 3 ---------- */
function sdSites() { const L = world.L, nav = world.nav, ts = L.teamSpawns; const cen = a => a.reduce((s, p) => [s[0] + p[0] / a.length, s[1] + p[1] / a.length], [0, 0]), s0 = cen(ts[0]), s1 = cen(ts[1]), dx = s1[0] - s0[0], dz = s1[1] - s0[1], l = Math.hypot(dx, dz) || 1, px = -dz / l, pz = dx / l, w = Math.min(18, (Math.min(L.bounds[2] - L.bounds[0], L.bounds[3] - L.bounds[1])) * 0.3);
  return ['A', 'B'].map((name, i) => { let x = s0[0] + dx * 0.3 + px * w * (i ? -1 : 1), z = s0[1] + dz * 0.3 + pz * w * (i ? -1 : 1); const k = nav.nearestFree(x, z, 14); if (k >= 0) [x, z] = nav.center(k); return { name, x, z, y: TH(x, z) }; }); } /* both sites on the side that defends first (team 0 at round 1) */
function sdInit() { const S = OBJ.sd = { round: 0, wins: [0, 0], attack: 1, sites: sdSites(), bomb: null, roundT: 0, endT: 0, plantP: 0, defuseP: 0 };
  for (const st of S.sites) { const g = new THREE.Group(); g.position.set(st.x, st.y + 0.02, st.z); const ring = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.5, 40), new THREE.MeshBasicMaterial({ color: 0xffb030, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; g.add(ring);
    const crate = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 0.8), new THREE.MeshStandardMaterial({ color: 0x4a5040, roughness: 0.8 })); crate.position.y = 0.35; g.add(crate); OBJ.group.add(g); st.g = g; }
  sdNextRound(); }
function sdNextRound() { const S = OBJ.sd; S.round++; if (S.round === 4) S.attack = 1 - S.attack; S.roundT = 150; S.endT = 0; S.plantP = 0; S.defuseP = 0; if (S.bomb) { OBJ.group.remove(S.bomb.g); S.bomb = null; }
  for (const e of enemies) { if (e.group && e.group.parent) e.group.parent.remove(e.group); } enemies.length = 0; BD.respawn = []; /* everyone back at their spawn */
  for (const st of BD.stats) if (!st.me) spawnBot(st); if (!player.alive) mpRespawn(); { const [x, y, z] = teamSpawn(0); player.pos.set(x, y, z); player.yaw = Math.atan2(x, z); player.hp = player.maxHp; } player.protT = game.time + 1.5;
  sdDropClear(); { const att = [...(S.attack === 0 ? ['me'] : []), ...enemies.filter(e => !e.dead && e.team === S.attack)]; S.carrier = att[Math.floor(Math.random() * att.length)] || null; } /* one attacker carries the bomb (CoD) */
  showMsg('ROUND ' + S.round + (S.attack === 0 ? ' · ATTACK' : ' · DEFEND'), S.attack === 0 ? (S.carrier === 'me' ? 'You have the bomb — plant it at A or B' : 'Escort the bomb carrier to A or B') : 'Defend sites A and B', 3); sfx.play('wave'); }
function sdDropClear() { const S = OBJ.sd; if (S && S.drop) { OBJ.group.remove(S.drop.g); S.drop = null; } }
function sdDropAt(x, y, z) { const S = OBJ.sd; sdDropClear(); const g = new THREE.Group(); g.position.set(x, y + 0.12, z); const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.3), new THREE.MeshStandardMaterial({ color: 0x3a3d30, roughness: 0.7 })); g.add(b);
  const st = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.03, 0.08), new THREE.MeshStandardMaterial({ color: 0xc8a030 })); st.position.y = 0.06; g.add(st); OBJ.group.add(g); S.drop = { x, y, z, g }; S.carrier = null; if (S.attack === 0) showHint('THE BOMB IS DOWN · PICK IT UP', '#ffb030'); }
function sdCarrierPos() { const S = OBJ.sd; if (!S) return null; if (S.carrier === 'me') return player.alive ? player.pos : null; if (S.carrier && !S.carrier.dead) return S.carrier.pos; return S.drop ? S.drop : null; }
function sdRoundEnd(win, why) { const S = OBJ.sd; if (S.endT > 0) return; S.wins[win]++; BD.teamKills = S.wins.slice(); S.endT = 4; showMsg(win === 0 ? 'ROUND WON' : 'ROUND LOST', why, 3.5); sfx.play(win === 0 ? 'levelup' : 'wave'); }
function sdNear() { const S = OBJ.sd; if (!S || !player.alive || S.endT > 0) return null; if (S.attack === sdMyT() && !S.bomb && (S.carrier === 'me' || S.mp)) for (const st of S.sites) if (Math.hypot(player.pos.x - st.x, player.pos.z - st.z) < 2.6) return { plant: st }; if (S.attack !== sdMyT() && S.bomb && Math.hypot(player.pos.x - S.bomb.x, player.pos.z - S.bomb.z) < 2.2) return { defuse: true }; return null; }
function sdPlant(st, byTeam) { const S = OBJ.sd, g = new THREE.Group(); g.position.set(st.x + 0.6, st.y + 0.7, st.z); const b = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, 0.25), new THREE.MeshStandardMaterial({ color: 0x2a2c26, roughness: 0.6 })); g.add(b);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2020 })); led.position.set(0.1, 0.07, 0); g.add(led); OBJ.group.add(g); S.bomb = { g, led, x: st.x + 0.6, z: st.z, site: st.name, t: 40, beep: 0 }; S.defuseP = 0;
  showMsg('BOMB PLANTED', 'SITE ' + st.name + (byTeam === S.attack && S.attack === 0 ? ' · DEFEND IT' : ' · DEFUSE IT'), 2.5); sfx.play('cd'); }
function sdTick(dt) { const S = OBJ.sd; if (!S) return; if (S.endT > 0) { S.endT -= dt; if (S.endT <= 0) { if (S.wins[0] >= BD.limit || S.wins[1] >= BD.limit) checkBotEnd(); else sdNextRound(); } return; }
  S.roundT -= dt; const att = S.attack, def = 1 - att, alive = t => (t === 0 && player.alive ? 1 : 0) + enemies.filter(e => !e.dead && e.team === t).length;
  const hold = !!(keys.KeyF || (gp.held && gp.held[2])), near = sdNear(); /* you: hold F to plant / defuse */
  if (near && near.plant && hold) { S.plantP += dt / 4; if (S.plantP >= 1) { S.plantP = 0; sdPlant(near.plant, 0); S.carrier = null; gainXP && gainXP(50); } } else if (!S.bomb) S.plantP = Math.max(0, S.plantP - dt);
  if (near && near.defuse && hold) { S.defuseP += dt / 6; if (S.defuseP >= 1) { gainXP && gainXP(75); return sdRoundEnd(1 - att === 0 ? 0 : 1, 'Bomb defused'); } } else if (S.bomb && !S.botDef) S.defuseP = Math.max(0, S.defuseP - dt * 2);
  if (S.bomb) { const B = S.bomb; B.t -= dt; B.beep -= dt; if (B.beep <= 0) { B.beep = Math.max(0.12, B.t / 40); B.led.visible = true; sfx.play('cd', { vol: 0.4 }); setTimeout(() => { if (B.led) B.led.visible = false; }, 80); }
    if (B.t <= 0) { try { explosion(new V3(B.x, B.g.position.y, B.z), 9, 400, 'world'); } catch (e) {} game.nadeDmg = false; return sdRoundEnd(att, 'The bomb exploded'); } }
  if (!S.bomb) { /* the bomb carrier: dropped where they die, picked up by the next attacker to walk over it */
    if (S.carrier === 'me' && !player.alive) sdDropAt(player.pos.x, player.pos.y, player.pos.z); else if (S.carrier && S.carrier !== 'me' && S.carrier.dead) sdDropAt(S.carrier.pos.x, S.carrier.pos.y, S.carrier.pos.z);
    if (S.drop) { if (att === 0 && player.alive && Math.hypot(player.pos.x - S.drop.x, player.pos.z - S.drop.z) < 1.6) { sdDropClear(); S.carrier = 'me'; showHint('YOU HAVE THE BOMB · PLANT IT AT A OR B', '#ffcf6b'); sfx.play('pickup'); }
      else { let best = null, bd = 1e9; for (const e of enemies) if (!e.dead && e.bot && e.team === att) { const d = Math.hypot(e.pos.x - S.drop.x, e.pos.z - S.drop.z); if (d < bd) { bd = d; best = e; } }
        if (best) { if (bd < 1.6) { sdDropClear(); S.carrier = best; if (att === 0) showHint(String(best.name || 'A TEAMMATE').toUpperCase() + ' HAS THE BOMB', '#7ac4ff'); } else if (!(best.state === 'engage' || (best.visible && best.target))) { best.roam = new V3(S.drop.x, S.drop.y, S.drop.z); best.roamPost = false; best.holdT = 0; } } } } }
  if (!S.bomb && S.roundT <= 0) return sdRoundEnd(def, 'Time ran out');
  if (alive(att) === 0 && !S.bomb) return sdRoundEnd(def, 'Attackers eliminated'); if (alive(def) === 0) return sdRoundEnd(att, 'Defenders eliminated');
  /* bots: attackers head for a site and plant when clear; defenders hold sites, then rush the bomb */
  S.botDef = false; for (const e of enemies) { if (e.dead || !e.bot) continue; const busy = e.state === 'engage' || (e.visible && e.target);
    if (e.team === att && !S.bomb) { if (S.drop && e !== S.carrier) continue; const C = S.carrier && S.carrier !== 'me' ? S.carrier : null; if (!e.sdSite) e.sdSite = (C && C.sdSite) || S.sites[Math.random() < 0.5 ? 0 : 1]; if (C && e !== C && C.sdSite) e.sdSite = C.sdSite; const st = e.sdSite, d = Math.hypot(e.pos.x - st.x, e.pos.z - st.z); if (e !== S.carrier && d < 6 && !busy) { if (!e.roam || Math.random() < dt * 0.5) { const a = Math.random() * 6.28; e.roam = new V3(st.x + Math.cos(a) * 5, st.y, st.z + Math.sin(a) * 5); e.roamPost = true; e.holdT = rand(2, 5); } continue; } /* escorts cover the site; only the carrier plants */ if (d < 2.4 && !busy && e === S.carrier) { e.plantT = (e.plantT || 0) + dt; e.holdT = 2; if (e.plantT >= 4) { e.plantT = 0; sdPlant(st, att); S.carrier = null; } } else { e.plantT = 0; if (!busy && (!e.roam || Math.hypot(e.roam.x - st.x, e.roam.z - st.z) > 2)) { e.roam = new V3(st.x, st.y, st.z); e.roamPost = false; } } }
    else if (e.team === def && S.bomb) { const B = S.bomb, d = Math.hypot(e.pos.x - B.x, e.pos.z - B.z); if (d < 2 && !busy) { S.botDef = true; e.holdT = 2; S.defuseP += dt / 6 / Math.max(1, enemies.filter(o => !o.dead && o.team === def && Math.hypot(o.pos.x - B.x, o.pos.z - B.z) < 2).length); if (S.defuseP >= 1) return sdRoundEnd(def, 'Bomb defused'); } else if (!busy) { e.roam = new V3(B.x, B.g.position.y - 0.7, B.z); e.roamPost = false; e.holdT = 0; } }
    else if (e.team === def && !S.bomb && !busy) { /* defenders split over A and B and hold angles on their site; one roamer rotates late */
      if (e.sdR !== S.round) { e.sdR = S.round; const D = enemies.filter(o => !o.dead && o.bot && o.team === def), k = D.indexOf(e); e.sdHold = S.sites[k % 2]; e.sdRot = k === 2; e.roam = null; }
      const st = e.sdRot && S.roundT < 75 ? S.sites[(S.sites.indexOf(e.sdHold) + 1) % 2] : e.sdHold, onIt = e.roam && Math.hypot(e.roam.x - st.x, e.roam.z - st.z) <= 11;
      if (!onIt || (!(e.holdT > 0) && Math.hypot(e.pos.x - st.x, e.pos.z - st.z) < 11 && Math.random() < dt * 0.25)) objGo(e, objSpot(st.x, st.y, st.z, 4, 10), rand(8, 16), true); }
    else if (e.team === att && S.bomb && !busy) { /* post-plant: attackers hold angles on the bomb instead of wandering off */ const B = S.bomb, onIt = e.roam && Math.hypot(e.roam.x - B.x, e.roam.z - B.z) <= 13;
      if (!onIt || (!(e.holdT > 0) && Math.random() < dt * 0.2)) objGo(e, objSpot(B.x, B.g.position.y - 0.7, B.z, 6, 12), rand(6, 12), true); } } }
function sdHud() { const h = $('objhud'), S = OBJ.sd; if (!h || !S) return; const m = Math.max(0, Math.ceil(S.bomb ? S.bomb.t : S.roundT)), tm = Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0');
  const pr = S.plantP > 0 ? `<em class="sdp">PLANTING <i style="width:${Math.round(S.plantP * 100)}%"></i></em>` : S.defuseP > 0 ? `<em class="sdp">DEFUSING <i style="width:${Math.round(S.defuseP * 100)}%"></i></em>` : sdNear() ? `<em class="sdp">HOLD F TO ${sdNear().plant ? 'PLANT' : 'DEFUSE'}</em>` : '';
  const myAtt = S.attack === sdMyT(), role = `<span class="of sd" style="width:auto;padding:0 10px;border-radius:8px;background:${myAtt ? 'rgba(255,140,40,.25)' : 'rgba(90,160,255,.25)'};border-color:${myAtt ? '#ff9a3c' : '#6ab0ff'};color:${myAtt ? '#ffb060' : '#8cc4ff'}">${myAtt ? 'ATTACKING' : 'DEFENDING'}${myAtt && !S.mp && !S.bomb ? (S.carrier === 'me' ? ' · YOU HAVE THE BOMB' : S.drop ? ' · BOMB DROPPED' : '') : ''}</span>`;
  const html = role + `<span class="of sd" style="color:${S.attack === sdMyT() ? '#7ac4ff' : '#ff7a7a'}">R${S.round}</span>` + S.sites.map(st => `<span class="of" style="border-color:${S.bomb && S.bomb.site === st.name ? '#ff3030' : '#ffb030'};color:${S.bomb && S.bomb.site === st.name ? '#ff3030' : '#ffb030'}">${st.name}</span>`).join('') + `<span class="of sd${S.bomb ? ' con' : ''}" style="width:62px;border-radius:8px">${tm}</span>` + pr;
  if (h._h !== html) { h._h = html; h.innerHTML = html; } }
/* ---------- objective modes online (Kill Confirmed / Domination ride on team deathmatch: MP.obj). The host runs capture, tag pickups and
   the score; everyone else draws the flags and tags from what it broadcasts ---------- */
function mpObjOn() { return MP.active && MP.mode === 'tdm' && (MP.obj === 'kc' || MP.obj === 'dom' || MP.obj === 'sd' || MP.obj === 'hp' || MP.obj === 'hq'); }
function mpPosOf(id) { if (id === MP.myId) return player.alive ? player.pos : null; const r = remoteList.find(r => r.id === id && !r.dead); if (r) return r.pos; const e = enemies.find(e => e.netId === id && !e.dead); return e ? e.pos : null; }
function mpObjReset() { if (OBJ.group && OBJ.group.parent) OBJ.group.parent.remove(OBJ.group); OBJ.group = new THREE.Group(); world.group.add(OBJ.group); OBJ.tags = []; OBJ.flags = []; OBJ.tickT = 0; OBJ.sendT = 0; OBJ.tagSeq = 0; OBJ.sd = null; const h = $('objhud'); if (h) { h.innerHTML = ''; h._h = ''; }
  if (mpObjOn() && MP.obj === 'dom') objMakeFlags(); if (mpObjOn() && MP.obj === 'sd') mpSdInit(); if (mpObjOn() && (MP.obj === 'hp' || MP.obj === 'hq')) hpInit(); }
function mpObjDropTag(victimId, killerTeam) { if (!MP.isHost || !mpObjOn() || MP.obj !== 'kc') return false; const v = MP.players[victimId], p = mpPosOf(victimId) || (victimId === MP.myId ? player.pos : null); if (!v || !p) return true;
  const id = 'g' + (OBJ.tagSeq++), m = { t: 'otag', id, p: [p.x, p.y, p.z], vt: v.team, kt: killerTeam }; bcast(m); mpObjOnMsg(m); return true; }
function mpObjOnMsg(d) { if (!world || !OBJ.group) return; if (d.t === 'otag') { objDropTag({ x: +d.p[0] || 0, y: +d.p[1] || 0, z: +d.p[2] || 0 }, d.vt | 0, d.kt | 0); OBJ.tags[OBJ.tags.length - 1].id = String(d.id); }
  else if (d.t === 'otagx') { const i = OBJ.tags.findIndex(T => T.id === String(d.id)); if (i >= 0) { OBJ.group.remove(OBJ.tags[i].g); OBJ.tags.splice(i, 1); } if (d.by === MP.myId) { showMsg(d.ok ? 'KILL CONFIRMED' : 'KILL DENIED', d.ok ? '+1' : '', 1.2); sfx.play('pickup'); if (d.ok && gainXP) gainXP(10); } }
  else if (d.t === 'oflags' && Array.isArray(d.f)) { d.f.forEach((a, i) => { const F = OBJ.flags[i]; if (!F || !Array.isArray(a)) return; const was = F.owner; F.owner = a[0] | 0; F.prog = +a[1] || 0; F.cap = a[2] | 0; F.contested = !!a[3]; if (was !== F.owner && F.owner >= 0) { const mine = F.owner === mpTeamOf(PLAYER_T); showMsg(mine ? 'WE HAVE ' + F.name : 'WE LOST ' + F.name, '', 1.4); sfx.play(mine ? 'levelup' : 'wave'); } }); if (Array.isArray(d.ts)) MP.teamScore = [d.ts[0] | 0, d.ts[1] | 0]; } }
function mpObjWho() { const out = []; if (player.alive) out.push({ id: MP.myId, t: mpTeamOf(PLAYER_T), pos: player.pos }); for (const r of remoteList) if (!r.dead && !r.isEnemyNpc) out.push({ id: r.id, t: mpTeamOf(r), pos: r.pos }); for (const e of enemies) if (!e.dead && e.netId) out.push({ id: e.netId, t: mpTeamOf(e), pos: e.pos }); return out; }
/* online score limit per mode (the lobby's number is a kill limit): Hardpoint/HQ 250 like offline, Domination double it (≥100), S&D 4 rounds */
const mpScoreLimit = () => MP.obj === 'hp' || MP.obj === 'hq' ? 250 : MP.obj === 'dom' ? Math.max(100, 2 * MP.limit) : MP.obj === 'sd' ? 4 : MP.limit;
function mpObjCheckLimit() { if (MP.obj === 'sd') return; for (const t of [0, 1]) if (MP.teamScore[t] >= mpScoreLimit()) hostEndMatch((t ? 'The Republican Guard' : 'The Coalition') + ' reached ' + MP.limit + (MP.obj === 'dom' ? ' points' : ' confirmed kills')); }
function mpObjTick(dt) { if (!mpObjOn() || !OBJ.group) return; if (MP.obj === 'sd') return mpSdTick(dt); if (MP.obj === 'hp') return mpHpTick(dt); if (MP.obj === 'hq') return mpHqTick(dt);
  for (const T of OBJ.tags) { T.g.rotation.y += dt * 2.5; }
  if (MP.obj === 'dom') { for (const F of OBJ.flags) { const c = objColor(F.owner); F.clothM.color.setHex(c); F.ringM.color.setHex(F.contested ? 0xffd040 : c); F.cloth.rotation.y = Math.sin(game.time * 2 + F.x) * 0.25; } objHud(); }
  if (!MP.isHost) return; const who = mpObjWho();
  if (MP.obj === 'kc') for (let i = OBJ.tags.length - 1; i >= 0; i--) { const T = OBJ.tags[i]; T.t -= dt; let taken = null; for (const w of who) if (Math.hypot(w.pos.x - T.g.position.x, w.pos.z - T.g.position.z) < 1.3 && Math.abs(w.pos.y + 0.9 - T.g.position.y) < 1.6) { taken = w; break; }
      if (taken || T.t <= 0) { const ok = !!taken && taken.t === T.killerTeam; if (ok) MP.teamScore[T.killerTeam]++; const m = { t: 'otagx', id: T.id, by: taken ? taken.id : '', ok, ts: MP.teamScore }; bcast(m); mpObjOnMsg(m); if (ok) { bcast({ t: 'score', ts: MP.teamScore }); mpObjCheckLimit(); } } }
  if (MP.obj === 'dom') { for (const F of OBJ.flags) { const n = [0, 0]; for (const w of who) if (w.t >= 0 && Math.hypot(w.pos.x - F.x, w.pos.z - F.z) < 4 && Math.abs(w.pos.y - F.y) < 3) n[w.t]++; const solo = n[0] && !n[1] ? 0 : n[1] && !n[0] ? 1 : -1; F.contested = !!(n[0] && n[1]);
      if (solo >= 0 && solo !== F.owner) { if (F.cap !== solo) { F.cap = solo; F.prog = 0; } F.prog += dt * Math.min(3, n[solo]) / 7; if (F.prog >= 1) { F.owner = solo; F.prog = 0; F.cap = -1; } } else if (solo < 0 && !F.contested) F.prog = Math.max(0, F.prog - dt * 0.15); }
    OBJ.tickT += dt; if (OBJ.tickT >= 3) { OBJ.tickT = 0; for (const F of OBJ.flags) if (F.owner >= 0) MP.teamScore[F.owner]++; mpObjCheckLimit(); }
    OBJ.sendT -= dt; if (OBJ.sendT <= 0) { OBJ.sendT = 0.2; const m = { t: 'oflags', f: OBJ.flags.map(F => [F.owner, +F.prog.toFixed(2), F.cap, F.contested ? 1 : 0]), ts: MP.teamScore }; bcast(m); const prev = OBJ.flags.map(F => F.owner); mpObjOnMsg(Object.assign({}, m, { f: m.f.map((a, i) => [prev[i], a[1], a[2], a[3]]) })); } }
  /* host bots play the objective too */ OBJ.steerT -= dt; if (OBJ.steerT <= 0) { OBJ.steerT = 0.6; for (const e of enemies) { if (e.dead || !e.netId || e.state === 'engage' || (e.visible && e.target)) continue; const tm = mpTeamOf(e);
      if (MP.obj === 'kc') { let best = 22, goal = null; for (const T of OBJ.tags) { const d = Math.hypot(T.g.position.x - e.pos.x, T.g.position.z - e.pos.z); if (d < best) { best = d; goal = T.g.position; } } if (goal) { e.investigate = new V3(goal.x, goal.y - 0.9, goal.z); e.repathT = 0; } }
      else if (OBJ.flags.length) { const want = OBJ.flags.filter(F => F.owner !== tm), F = (want.length ? want : OBJ.flags)[Math.floor(Math.random() * (want.length || OBJ.flags.length))]; if (Math.hypot(F.x - e.pos.x, F.z - e.pos.z) > 2.5) { e.roam = new V3(F.x + rand(-2, 2), F.y, F.z + rand(-2, 2)); e.roamPost = false; e.holdT = F.owner !== tm ? rand(6, 10) : 0; } } } } }
/* the war around the map swells as the match nears its end (score or clock) */
ambience.prog = () => { try { if (MP.active) { const top = Math.max(0, ...Object.values(MP.players || {}).map(p => +p.kills || 0), ...(MP.teamScore || [0])); return clamp(top / (MP.limit || 20), 0, 1); }
    if (game.mode !== 'botdm') return clamp((SURV.wave || 0) / 20, 0, 1); const top = BD.teams ? Math.max(...(BD.teamKills || [0])) : Math.max(0, ...BD.stats.map(c => c.kills || 0)); return clamp(Math.max(top / (BD.limit || 20), (BD.matchT || 0) / (BD.time || 480)), 0, 1); } catch (e) { return 0; } };
/* ---------- Search & Destroy online. The host runs the rounds (clock, plant/defuse, eliminations, side swap at round 4, first to 4); nobody respawns
   mid-round; everyone mirrors the round state from 'osd' snapshots. Your own plant/defuse progress runs on your machine and is checked by the host. ---------- */
const sdMyT = () => (MP.active ? mpTeamOf(PLAYER_T) : 0);
function sdBuildSites(S) { for (const st of S.sites) { const g = new THREE.Group(); g.position.set(st.x, st.y + 0.02, st.z); const ring = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.5, 40), new THREE.MeshBasicMaterial({ color: 0xffb030, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; g.add(ring);
    const crate = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 0.8), new THREE.MeshStandardMaterial({ color: 0x4a5040, roughness: 0.8 })); crate.position.y = 0.35; g.add(crate); OBJ.group.add(g); st.g = g; } }
function mpSdInit() { const S = OBJ.sd = { round: 0, wins: [0, 0], attack: 1, sites: sdSites(), bomb: null, roundT: 150, endT: 0, plantP: 0, defuseP: 0, sendT: 0, mp: true }; sdBuildSites(S); if (MP.isHost) setTimeout(() => { if (OBJ.sd === S) mpSdRound(); }, 1500); }
function mpSdSpawn(team) { const S = OBJ.sd, side = team === S.attack ? 1 : 0, ts = world.L.teamSpawns && world.L.teamSpawns[side]; /* attackers always come from the far end, defenders start on the sites' side */
  if (!ts || !ts.length) return mpSpawnPoint(); const [x, z] = ts[Math.floor(Math.random() * ts.length)], k = world.nav.nearestFree(x + rand(-3, 3), z + rand(-3, 3), 6), [cx, cz] = k >= 0 ? world.nav.center(k) : [x, z]; return [cx, TH(cx, cz) + 0.05, cz]; }
function mpSdRound() { if (!MP.isHost) return; const S = OBJ.sd; S.round++; if (S.round === 4) S.attack = 1 - S.attack; const m = { t: 'osdr', r: S.round, a: S.attack, w: S.wins }; bcast(m); mpSdOnRound(m);
  for (const e of enemies.slice()) if (e.netId) { if (e.group && e.group.parent) e.group.parent.remove(e.group); enemies.splice(enemies.indexOf(e), 1); } MP.botRespawn = [];
  for (const id in MP.players) if (MP.players[id].bot) { mpSpawnBot(id); const e = enemies.find(o => o.netId === id && !o.dead); if (e) { const [x, y, z] = mpSdSpawn(mpTeamOf(e)); e.pos.set(x, y, z); e.group.position.copy(e.pos); e.sdSite = null; e.roam = null; } } }
function mpSdOnRound(d) { const S = OBJ.sd; if (!S) return; S.round = d.r | 0; S.attack = d.a ? 1 : 0; if (Array.isArray(d.w)) { S.wins = [d.w[0] | 0, d.w[1] | 0]; MP.teamScore = S.wins.slice(); } S.roundT = 150; S.endT = 0; S.plantP = 0; S.defuseP = 0; mpSdBomb(null);
  if (player.downed) player.downed = false; mpRespawn(); const [x, y, z] = mpSdSpawn(sdMyT()); player.pos.set(x, y, z); player.vel.set(0, 0, 0); { const c = world.L.bounds; player.yaw = Math.atan2(x - (c[0] + c[2]) / 2, z - (c[1] + c[3]) / 2); }
  const att = S.attack === sdMyT(); showMsg('ROUND ' + S.round + (att ? ' · ATTACK' : ' · DEFEND'), att ? 'Plant the bomb at A or B' : 'Defend sites A and B', 3); sfx.play('wave'); }
function mpSdBomb(b) { const S = OBJ.sd; if (!b) { if (S.bomb) { OBJ.group.remove(S.bomb.g); S.bomb = null; } return; } const st = S.sites.find(s => s.name === b[0]); if (!st) return;
  if (!S.bomb || S.bomb.site !== st.name) { mpSdBomb(null); const g = new THREE.Group(); g.position.set(st.x + 0.6, st.y + 0.7, st.z); g.add(new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, 0.25), new THREE.MeshStandardMaterial({ color: 0x2a2c26, roughness: 0.6 }))); const led = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2020 })); led.position.set(0.1, 0.07, 0); g.add(led); OBJ.group.add(g);
    S.bomb = { g, led, x: st.x + 0.6, z: st.z, site: st.name, t: 40, beep: 0 }; const mine = S.attack === sdMyT(); showMsg('BOMB PLANTED', 'SITE ' + st.name + (mine ? ' · DEFEND IT' : ' · DEFUSE IT'), 2.5); sfx.play('cd'); }
  S.bomb.t = +b[1] || 0; }
function mpSdEnd(win, why) { const S = OBJ.sd; if (S.endT > 0) return; S.wins[win]++; MP.teamScore = S.wins.slice(); S.endT = 4; const m = { t: 'osde', w: win, why, ws: S.wins }; bcast(m); mpSdOnEnd(m); }
function mpSdOnEnd(d) { const S = OBJ.sd; if (!S) return; if (Array.isArray(d.ws)) { S.wins = [d.ws[0] | 0, d.ws[1] | 0]; MP.teamScore = S.wins.slice(); } S.endT = 4; const won = (d.w | 0) === sdMyT(), why = String(d.why || '').slice(0, 40);
  if (why === 'The bomb exploded' && S.bomb) { try { explosion(new V3(S.bomb.x, S.bomb.g.position.y, S.bomb.z), 9, 400, 'world'); } catch (e) {} game.nadeDmg = false; mpSdBomb(null); }
  showMsg(won ? 'ROUND WON' : 'ROUND LOST', why, 3.5); sfx.play(won ? 'levelup' : 'wave'); }
function mpSdReq(from, d) { const S = OBJ.sd; if (!S || !MP.isHost || S.endT > 0) return; const p = mpPosOf(from), t = MP.players[from] ? MP.players[from].team : -1; if (!p) return; /* a client finished planting/defusing: check it really can */
  if (d.k === 'plant' && t === S.attack && !S.bomb) { const st = S.sites.find(s => s.name === d.s); if (st && Math.hypot(p.x - st.x, p.z - st.z) < 3.2) mpSdBomb([st.name, 40]); }
  else if (d.k === 'defuse' && t === 1 - S.attack && S.bomb && Math.hypot(p.x - S.bomb.x, p.z - S.bomb.z) < 2.8) mpSdEnd(1 - S.attack, 'Bomb defused'); }
function mpSdOnMsg(d) { const S = OBJ.sd; if (!S) return; if (d.t === 'osdr') return mpSdOnRound(d); if (d.t === 'osde') return mpSdOnEnd(d);
  if (d.t === 'osd') { S.roundT = +d.rt || 0; if (S.endT <= 0 || !d.b) mpSdBomb(Array.isArray(d.b) ? [String(d.b[0]), +d.b[1]] : null); if (Array.isArray(d.ws)) { S.wins = [d.ws[0] | 0, d.ws[1] | 0]; MP.teamScore = S.wins.slice(); } if ((d.a | 0) !== S.attack && d.r === S.round) S.attack = d.a | 0; } }
function mpSdTick(dt) { const S = OBJ.sd; if (!S) return; const me = sdMyT(), att = S.attack, def = 1 - att;
  if (S.bomb) { const B = S.bomb; B.t -= dt; B.beep -= dt; if (B.beep <= 0) { B.beep = Math.max(0.12, B.t / 40); B.led.visible = true; sfx.play('cd', { vol: 0.4 }); setTimeout(() => { if (B.led) B.led.visible = false; }, 80); } }
  if (S.endT > 0) { S.endT -= dt; if (S.endT <= 0 && MP.isHost) { if (S.wins[0] >= 4 || S.wins[1] >= 4) hostEndMatch((S.wins[0] >= 4 ? 'The Coalition' : 'The Republican Guard') + ' won ' + Math.max(...S.wins) + ' rounds'); else mpSdRound(); } sdHud(); return; }
  S.roundT -= dt; const hold = !!(keys.KeyF || (gp.held && gp.held[2])), near = sdNear();
  if (near && near.plant && hold) { S.plantP += dt / 4; if (S.plantP >= 1) { S.plantP = 0; if (MP.isHost) mpSdReq(MP.myId, { k: 'plant', s: near.plant.name }); else netSend({ t: 'osdq', k: 'plant', s: near.plant.name }); gainXP && gainXP(50); } } else S.plantP = Math.max(0, S.plantP - dt);
  if (near && near.defuse && hold) { S.defuseP += dt / 6; if (S.defuseP >= 1) { S.defuseP = 0; if (MP.isHost) mpSdReq(MP.myId, { k: 'defuse' }); else netSend({ t: 'osdq', k: 'defuse' }); gainXP && gainXP(75); } } else if (!S.botDef) S.defuseP = Math.max(0, S.defuseP - dt * 2);
  sdHud(); if (!MP.isHost) return;
  const who = mpObjWho(), alive = t => who.filter(w => w.t === t).length;
  if (S.bomb && S.bomb.t <= 0) return mpSdEnd(att, 'The bomb exploded');
  if (!S.bomb && S.roundT <= 0) return mpSdEnd(def, 'Time ran out');
  if (!S.seen || S.seen.r !== S.round) S.seen = { r: S.round, t0: game.time, 0: false, 1: false }; if (alive(0)) S.seen[0] = true; if (alive(1)) S.seen[1] = true; /* a side that hasn't loaded / spawned yet can't be 'eliminated' */
  const ready = game.time - S.seen.t0 > 3;
  if (ready && S.round > 0 && S.seen[att] && alive(att) === 0 && !S.bomb) return mpSdEnd(def, 'Attackers eliminated'); if (ready && S.round > 0 && S.seen[def] && alive(def) === 0) return mpSdEnd(att, 'Defenders eliminated');
  S.sendT -= dt; if (S.sendT <= 0) { S.sendT = 0.25; bcast({ t: 'osd', r: S.round, a: att, rt: +S.roundT.toFixed(1), b: S.bomb ? [S.bomb.site, +S.bomb.t.toFixed(2)] : null, ws: S.wins }); }
  /* host bots play it like the offline ones */ S.botDef = false; for (const e of enemies) { if (e.dead || !e.netId) continue; const tm = mpTeamOf(e), busy = e.state === 'engage' || (e.visible && e.target);
    if (tm === att && !S.bomb) { if (!e.sdSite) e.sdSite = S.sites[Math.random() < 0.5 ? 0 : 1]; const st = e.sdSite; if (Math.hypot(e.pos.x - st.x, e.pos.z - st.z) < 2.4 && !busy) { e.plantT = (e.plantT || 0) + dt; e.holdT = 2; if (e.plantT >= 4) { e.plantT = 0; mpSdBomb([st.name, 40]); } } else { e.plantT = 0; if (!busy && (!e.roam || Math.hypot(e.roam.x - st.x, e.roam.z - st.z) > 2)) { e.roam = new V3(st.x, st.y, st.z); e.roamPost = false; } } }
    else if (tm === def && S.bomb) { const B = S.bomb; if (Math.hypot(e.pos.x - B.x, e.pos.z - B.z) < 2 && !busy) { S.botDef = true; e.holdT = 2; S.defuseP += dt / 6; if (S.defuseP >= 1) { S.defuseP = 0; return mpSdEnd(def, 'Bomb defused'); } } else if (!busy) { e.roam = new V3(B.x, B.g.position.y - 0.7, B.z); e.roamPost = false; e.holdT = 0; } }
    else if (tm === def && !S.bomb && !busy && Math.random() < dt * 0.3) { const st = S.sites[Math.random() < 0.5 ? 0 : 1], a = Math.random() * 6.28; e.roam = new V3(st.x + Math.cos(a) * 5, st.y, st.z + Math.sin(a) * 5); e.roamPost = true; e.holdT = rand(4, 9); } } }

/* ---------- Hardpoint: one zone at a time, held to score 1 point a second (nobody scores while it's contested); it moves every 60 s ---------- */
function hpInit() { const L = world.L, nav = world.nav, ts = L.teamSpawns || [[[L.bounds[0] + 8, 0]], [[L.bounds[2] - 8, 0]]], cen = a => a.reduce((s, p) => [s[0] + p[0] / a.length, s[1] + p[1] / a.length], [0, 0]), s0 = cen(ts[0]), s1 = cen(ts[1]);
  const dx = s1[0] - s0[0], dz = s1[1] - s0[1], l = Math.hypot(dx, dz) || 1, px = -dz / l, pz = dx / l, w = Math.min(16, (L.bounds[3] - L.bounds[1]) * 0.3), zones = [];
  for (const [f, o] of [[0.5, 0], [0.36, 1], [0.64, -1], [0.5, -1], [0.5, 1]]) { let x = lerp(s0[0], s1[0], f) + px * w * o, z = lerp(s0[1], s1[1], f) + pz * w * o; const k = nav.nearestFree(x, z, 12); if (k >= 0) [x, z] = nav.center(k); zones.push({ x, z, y: TH(x, z) + 0.02 }); }
  const g = new THREE.Group(), ringM = new THREE.MeshBasicMaterial({ color: 0xe8e8e8, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }), ring = new THREE.Mesh(new THREE.RingGeometry(4.7, 5.0, 64), ringM); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; g.add(ring);
  const wallM = new THREE.MeshBasicMaterial({ color: 0xe8e8e8, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }), wall = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 2.2, 48, 1, true), wallM); wall.position.y = 1.1; g.add(wall); OBJ.group.add(g);
  OBJ.hp = { zones, i: 0, t: 60, g, ringM, wallM, acc: [0, 0], owner: -1, contested: false, warned: false, dz: !MP.active && BD.mode === 'dz', held: [0, 0] }; if (MP.active ? MP.obj === 'hq' : BD.mode === 'hq') return hqInit(); hpPlace(); showMsg(OBJ.hp.dz ? 'DROP ZONE ONLINE' : 'HARDPOINT ONLINE', OBJ.hp.dz ? 'Hold it: every 20 s held drops your team a care package' : '', 2); }
function hpPlace() { const H = OBJ.hp, Z = H.zones[H.i]; H.g.position.set(Z.x, Z.y, Z.z); H.t = 60; H.warned = false; H.owner = -1; H.held = [0, 0]; }
function hpTick(dt) { const H = OBJ.hp; if (!H) return; H.t -= dt; const Z = H.zones[H.i], n = [0, 0];
  if (player.alive && Math.hypot(player.pos.x - Z.x, player.pos.z - Z.z) < 5 && Math.abs(player.pos.y - Z.y) < 3) n[0]++; for (const e of enemies) if (!e.dead && e.team >= 0 && Math.hypot(e.pos.x - Z.x, e.pos.z - Z.z) < 5 && Math.abs(e.pos.y - Z.y) < 3) n[e.team]++;
  H.contested = !!(n[0] && n[1]); const solo = H.contested ? -1 : n[0] ? 0 : n[1] ? 1 : -1; if (solo !== H.owner && !H.contested) { if (solo >= 0) { showMsg(solo === 0 ? (H.dz ? 'DROP ZONE SECURED' : 'HARDPOINT SECURED') : (H.dz ? 'ENEMY HAS THE DROP ZONE' : 'ENEMY HAS THE HARDPOINT'), '', 1.2); sfx.play(solo === 0 ? 'levelup' : 'wave'); } H.owner = solo; }
  if (solo >= 0) { H.acc[solo] += dt; while (H.acc[solo] >= 1) { H.acc[solo] -= 1; BD.teamKills[solo]++; if (solo === 0 && n[0] && Math.hypot(player.pos.x - Z.x, player.pos.z - Z.z) < 5 && gainXP) gainXP(2); } if (H.dz) dzHeld(H, solo, Z, dt); checkBotEnd(); }
  const c = H.contested ? 0xffd040 : objColor(H.owner); hpDraw();
  if (H.t <= 10 && !H.warned) { H.warned = true; showMsg(H.dz ? 'DROP ZONE MOVING IN 10' : 'HARDPOINT MOVING IN 10', '', 1.4); sfx.play('cd'); }
  if (H.t <= 0) { H.i = (H.i + 1) % H.zones.length; hpPlace(); showMsg(H.dz ? 'DROP ZONE MOVED' : 'NEW HARDPOINT ONLINE', '', 1.8); sfx.play('wave'); } }
/* DROP ZONE (MW3): every 20 s a side holds the zone, a care package comes down inside it for that side. Your side's crates are yours to
   open; the enemy's land for their bots to grab (they still steal yours, and you can rush theirs). */
function dzHeld(H, team, Z, dt) { H.held[team] += dt; if (H.held[team] < 20) return; H.held[team] = 0; const a = Math.random() * Math.PI * 2, r = rand(0.5, 3.2), at = new V3(Z.x + Math.cos(a) * r, Z.y, Z.z + Math.sin(a) * r);
  if (team === 0) { try { careDrop(at); } catch (e) {} showMsg('CARE PACKAGE INBOUND', 'Drop Zone held 20 s', 1.4); }
  else { try { careDrop(at, true); } catch (e) {} showMsg('ENEMY CARE PACKAGE INBOUND', 'They hold the Drop Zone', 1.4); sfx.play('wave'); } }
function hpDraw() { const H = OBJ.hp, c = H.contested ? 0xffd040 : objColor(H.owner); H.ringM.color.setHex(c); H.wallM.color.setHex(c); H.wallM.opacity = 0.1 + Math.sin(game.time * 3) * 0.03; }
function mpHpTick(dt) { const H = OBJ.hp; if (!H) return; const me = mpTeamOf(PLAYER_T);
  if (MP.isHost) { H.t -= dt; const Z = H.zones[H.i], n = [0, 0]; for (const w of mpObjWho()) if (w.t >= 0 && Math.hypot(w.pos.x - Z.x, w.pos.z - Z.z) < 5 && Math.abs(w.pos.y - Z.y) < 3) n[w.t]++;
    H.contested = !!(n[0] && n[1]); const solo = H.contested ? -1 : n[0] ? 0 : n[1] ? 1 : -1; if (!H.contested) H.owner = solo;
    if (solo >= 0) { H.acc[solo] += dt; while (H.acc[solo] >= 1) { H.acc[solo] -= 1; MP.teamScore[solo]++; } if (MP.teamScore[solo] >= mpScoreLimit()) hostEndMatch((solo ? 'The Republican Guard' : 'The Coalition') + ' held the hardpoint to ' + mpScoreLimit()); }
    if (H.t <= 0) { H.i = (H.i + 1) % H.zones.length; H.t = 60; }
    H.sendT = (H.sendT || 0) - dt; if (H.sendT <= 0) { H.sendT = 0.25; const m = { t: 'ohp', i: H.i, tt: +H.t.toFixed(1), o: H.owner, c: H.contested ? 1 : 0, ts: MP.teamScore }; bcast(m); mpHpOnMsg(m, true); }
    OBJ.steerT -= dt; if (OBJ.steerT <= 0) { OBJ.steerT = 0.6; const Zc = H.zones[H.i]; for (const e of enemies) { if (e.dead || !e.netId || e.state === 'engage' || (e.visible && e.target)) continue; if (Math.hypot(Zc.x - e.pos.x, Zc.z - e.pos.z) > 3.5 || Math.random() < 0.3) { const a = Math.random() * 6.28, k = world.nav.nearestFree(Zc.x + Math.cos(a) * 2.5, Zc.z + Math.sin(a) * 2.5, 4), [x, z] = k >= 0 ? world.nav.center(k) : [Zc.x, Zc.z]; e.roam = new V3(x, Zc.y, z); e.roamPost = false; e.holdT = rand(4, 8); } } } }
  else H.t -= dt;
  hpDraw(); objHud(); }
function mpHpOnMsg(d, local) { const H = OBJ.hp; if (!H) return; const me = mpTeamOf(PLAYER_T), i = d.i | 0;
  if (i !== H.i && H.zones[i]) { H.i = i; hpPlace(); showMsg(H.dz ? 'DROP ZONE MOVED' : 'NEW HARDPOINT ONLINE', '', 1.8); sfx.play('wave'); }
  if (!local) H.t = +d.tt || 0; const o = d.o | 0, c = !!d.c; if (o !== H.lastO && !c && o >= 0) { showMsg(o === me ? 'HARDPOINT SECURED' : 'ENEMY HAS THE HARDPOINT', '', 1.2); sfx.play(o === me ? 'levelup' : 'wave'); } H.lastO = c ? H.lastO : o; H.owner = o; H.contested = c;
  if (H.t <= 10 && !H.warned) { H.warned = true; showMsg(H.dz ? 'DROP ZONE MOVING IN 10' : 'HARDPOINT MOVING IN 10', '', 1.4); sfx.play('cd'); }
  if (Array.isArray(d.ts)) MP.teamScore = [d.ts[0] | 0, d.ts[1] | 0]; }
function hpHud(h) { const H = OBJ.hp; if (!H) return; const m = Math.max(0, Math.ceil(H.t)), me = MP.active ? mpTeamOf(PLAYER_T) : 0, st = H.contested ? 'CONTESTED' : H.owner < 0 ? 'NEUTRAL' : H.owner === me ? 'SECURED' : 'ENEMY HELD', c = H.contested ? '#ffd040' : '#' + new THREE.Color(objColor(H.owner)).getHexString();
  const html = `<span class="of sd${H.contested ? ' con' : ''}" style="width:auto;padding:0 10px;border-radius:8px;border-color:${c};color:${c}">${H.dz ? 'DROP ZONE' : 'HP'} · ${st} · 0:${String(m).padStart(2, '0')}${H.dz && H.owner >= 0 && !H.contested ? ' · DROP ' + Math.max(0, Math.ceil(20 - H.held[H.owner])) : ''}</span>`; if (h._h !== html) { h._h = html; h.innerHTML = html; } }
/* ---------- on-screen objective waypoints (CoD-style A/B/C, HP, bomb sites): float over the spot with a distance; clamp to the screen edge when off-view ---------- */
const WPT = { els: {}, v: new THREE.Vector3() };
function wptTick() { const root = $('wpts') || (() => { const d = document.createElement('div'); d.id = 'wpts'; $('hud').appendChild(d); return d; })(), want = {}, hex = c => '#' + new THREE.Color(c).getHexString();
  const add = (id, x, y, z, t, col, rad) => want[id] = { x, y, z, t, col, rad };
  if (game.state === 'play' && player.alive) {
    if (OBJ.flags && OBJ.flags.length && (MP.active ? MP.obj === 'dom' : BD.mode === 'dom')) for (const F of OBJ.flags) add('f' + F.name, F.x, F.y + 2.6, F.z, F.name, F.contested ? '#ffd040' : hex(objColor(F.owner)), 4);
    if (OBJ.hp && (MP.active ? MP.obj === 'hp' || MP.obj === 'hq' : BD.mode === 'hp' || BD.mode === 'hq' || BD.mode === 'dz') && !(OBJ.hp.gap > 0)) { const Z = OBJ.hp.zones[OBJ.hp.i]; add('hp', Z.x, Z.y + 2.2, Z.z, OBJ.hp.hq ? 'HQ' : OBJ.hp.dz ? 'DZ' : 'HP', OBJ.hp.contested ? '#ffd040' : hex(objColor(OBJ.hp.owner)), 5); }
    try { pingTick(1 / 60, add); } catch (e) {} try { ctfWpts(add); } catch (e) {} try { tdefWpts(add); } catch (e) {} try { demoWpts(add); } catch (e) {}
    if (OBJ.sd && !OBJ.sd.mp && !OBJ.sd.bomb && OBJ.sd.attack === 0 && OBJ.sd.carrier !== 'me') { const c = sdCarrierPos(); if (c) add('bomb', c.x, (c.y || 0) + (OBJ.sd.drop ? 0.9 : 2.4), c.z, 'BOMB', '#ffb030', 0); } /* attackers see the bomb */
    if (OBJ.sd && OBJ.sd.sites) for (const st of OBJ.sd.sites) { const live = OBJ.sd.bomb && OBJ.sd.bomb.site === st.name; if (!OBJ.sd.bomb || live) add('s' + st.name, st.x, st.y + 1.6, st.z, st.name, live ? '#ff3030' : '#ffb030', 2.5); } }
  for (const id in WPT.els) if (!want[id]) { WPT.els[id].remove(); delete WPT.els[id]; }
  const W = innerWidth, H = innerHeight;
  for (const id in want) { const o = want[id]; let el = WPT.els[id]; if (!el) { el = WPT.els[id] = document.createElement('div'); el.className = 'wpt'; el.innerHTML = '<b></b><small></small>'; root.appendChild(el); }
    const d = Math.hypot(o.x - player.pos.x, o.z - player.pos.z), inside = d < o.rad; WPT.v.set(o.x, o.y, o.z).project(camera); let sx = (WPT.v.x + 1) / 2 * W, sy = (1 - WPT.v.y) / 2 * H; const behind = WPT.v.z > 1;
    const m = 40; if (behind) { sx = (W - sx) < W / 2 ? m : W - m; sy = H * 0.45; } sx = clamp(sx, m, W - m); sy = clamp(sy, m + 60, H - m - 40);
    el.style.transform = `translate(${sx.toFixed(0)}px,${sy.toFixed(0)}px)`; el.style.opacity = inside ? 0.25 : 0.92; el.style.color = o.col; el.firstChild.textContent = o.t; el.lastChild.textContent = inside ? '' : Math.round(d) + 'm'; } }
/* ---------- Ping (CoD ping lite): middle mouse / D-pad down marks what you're looking at for your side — an enemy you can see (red, follows them
   for 4 s) or a spot (yellow, 6 s) — with an on-screen waypoint, a minimap marker and a callout; idle allied bots go and check enemy pings;
   online the ping goes to your team (everyone in FFA sees only their own). ---------- */
let PINGS = [], pingSeq = 0;
function pingAt(x, y, z, enemy, from) { const p = { id: (from || 'me') + (pingSeq++), x, y, z, e: enemy || null, t: enemy ? 4 : 6, t0: enemy ? 4 : 6, from: from || null }; PINGS = PINGS.filter(q => q.from !== p.from || (q.e ? 1 : 0) !== (p.e ? 1 : 0)).slice(-5); PINGS.push(p);
  sfx.play('tick', { vol: 0.9 }); sfx.play('hm', { vol: 0.35 }); return p; }
function pingNow() { if (game.state !== 'play' || !player.alive) return; aimBasis(); const o = camera.position.clone(), hit = raycast(o, _f, 150, true, null, true), hp = o.clone().addScaledVector(_f, Math.min(hit.t, 150));
  let e = hit.enemy && !hit.enemy.dead && !isAlly(PLAYER_T, hit.enemy) ? hit.enemy : null;
  if (!e) { let best = 0.9985; for (const list of [enemies, remoteList]) for (const q of list) { if (q.dead || isAlly(PLAYER_T, q)) continue; const d = new V3(q.pos.x - o.x, q.pos.y + 1.2 - o.y, q.pos.z - o.z), L = d.length(); if (L > 120) continue; const c = d.dot(_f) / L; if (c > best && los(o.x, o.y, o.z, q.pos.x, q.pos.y + 1.2, q.pos.z)) { best = c; e = q; } } } /* a little aim help */
  const p = e ? pingAt(e.pos.x, e.pos.y, e.pos.z, e) : pingAt(hp.x, hp.y, hp.z, null); showHint(e ? 'ENEMY PINGED' : 'LOCATION PINGED', e ? '#ff6b5a' : '#ffcf6b'); if (e) try { callout('contact', player.pos, settings.vpitch || 120); } catch (er) {}
  if (!MP.active && game.mode === 'botdm') for (const b of enemies) if (!b.dead && isAlly(PLAYER_T, b) && !(b.visible && b.target) && b.pos.distanceTo(new V3(p.x, p.y, p.z)) < 60) b.investigate = new V3(p.x, p.y, p.z); /* teammates react */
  if (MP.active && MP.mode === 'tdm') netSend({ t: 'ping', p: [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)], en: e ? (e.netId || e.id || '') : '' }); }
function pingOnMsg(d) { if (!MP.active || MP.mode !== 'tdm' || d.id === MP.myId) return; const P = MP.players[d.id], me = MP.players[MP.myId]; if (!P || !me || P.team !== me.team || !Array.isArray(d.p)) return;
  const e = d.en ? (remoteList.find(r => r.id === d.en || r.netId === d.en) || enemies.find(q => q.netId === d.en)) : null; pingAt(+d.p[0] || 0, +d.p[1] || 0, +d.p[2] || 0, e && !isAlly(PLAYER_T, e) ? e : null, d.id); }
function pingTick(dt, add) { for (const p of PINGS) { p.t -= dt; if (p.e) { if (p.e.dead) p.t = 0; else { p.x = p.e.pos.x; p.y = p.e.pos.y; p.z = p.e.pos.z; } } } PINGS = PINGS.filter(p => p.t > 0);
  for (const p of PINGS) add('pg' + p.id, p.x, p.y + (p.e ? 2.3 : 0.8), p.z, p.e ? '⚠' : '◆', p.e ? '#ff5a4a' : '#ffcf6b', 0); }

/* ---------- Headquarters (bot matches): one HQ at a time. Stand in it uncaptured for 10 s to take it; the holders score 1 pt/s but their dead don't
   respawn while it stands; enemies inside for 10 s (uncontested) destroy it; 10 s later a new HQ comes up somewhere else. First to 250. ---------- */
function hqInit() { const H = OBJ.hp; H.hq = true; if (!MP.active) H.zones.sort(() => Math.random() - 0.5); H.i = 0; hqPlace(); } /* online every client keeps the same zone order; the host sends the index */
function hqPlace() { const H = OBJ.hp, Z = H.zones[H.i]; H.g.position.set(Z.x, Z.y, Z.z); H.g.visible = true; H.owner = -1; H.cap = -1; H.prog = 0; H.gap = 0; H.t = 0; showMsg('HEADQUARTERS ONLINE', '', 2); sfx.play('wave');
  if (!H.box) { const b = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x4a4e3c, roughness: 0.8 }), dk = new THREE.MeshStandardMaterial({ color: 0x23262a, roughness: 0.5, metalness: 0.6 });
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.6), m); c.position.y = 0.3; b.add(c); const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.6, 6), dk); ant.position.set(0.35, 1.4, 0.2); b.add(ant);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.28), new THREE.MeshBasicMaterial({ color: 0x40ff90 })); scr.position.set(0, 0.42, 0.301); b.add(scr); b.traverse(o => { if (o.isMesh) o.castShadow = true; }); H.g.add(b); H.box = b; } } /* a field radio set marks it */
function hqHeld(team) { const H = OBJ.hp; return !!(H && H.hq && !(H.gap > 0) && H.owner === team); }
function hqTick(dt) { const H = OBJ.hp; if (!H) return; if (H.gap > 0) { H.gap -= dt; if (H.gap <= 0) { H.i = (H.i + 1) % H.zones.length; hqPlace(); } return; }
  const Z = H.zones[H.i], n = [0, 0]; if (player.alive && Math.hypot(player.pos.x - Z.x, player.pos.z - Z.z) < 5 && Math.abs(player.pos.y - Z.y) < 3) n[0]++; for (const e of enemies) if (!e.dead && e.team >= 0 && Math.hypot(e.pos.x - Z.x, e.pos.z - Z.z) < 5 && Math.abs(e.pos.y - Z.y) < 3) n[e.team]++;
  H.contested = !!(n[0] && n[1]); const solo = H.contested ? -1 : n[0] ? 0 : n[1] ? 1 : -1;
  if (H.owner < 0) { if (solo >= 0) { if (H.cap !== solo) { H.cap = solo; H.prog = 0; } H.prog += dt / 10 * Math.min(2, n[solo]); if (H.prog >= 1) { H.owner = solo; H.prog = 0; H.cap = -1; showMsg(solo === 0 ? 'HQ CAPTURED' : 'ENEMY HQ ESTABLISHED', solo === 0 ? 'Defend it — your team can\'t respawn while it stands' : 'Destroy it', 2); sfx.play(solo === 0 ? 'levelup' : 'wave'); } } else if (!H.contested) H.prog = Math.max(0, H.prog - dt * 0.1); }
  else { const T = H.owner, foe = 1 - T; H.acc[T] += dt; while (H.acc[T] >= 1) { H.acc[T] -= 1; BD.teamKills[T]++; if (T === 0 && n[0] && gainXP) gainXP(1); } checkBotEnd();
    if (n[foe] && !n[T]) { H.prog += dt / 10; if (H.prog >= 1) { H.gap = 10; H.g.visible = false; H.owner = -1; H.prog = 0; showMsg(foe === 0 ? 'HQ DESTROYED' : 'OUR HQ WAS DESTROYED', 'New HQ in 10 seconds', 2); sfx.play(foe === 0 ? 'levelup' : 'wave'); try { explosionFx(new V3(Z.x, Z.y + 0.5, Z.z), 1.2); } catch (e) {} } } else if (!n[foe]) H.prog = Math.max(0, H.prog - dt * 0.2); }
  hpDraw(); }
function hqHud(h) { const H = OBJ.hp; let html; if (H.gap > 0) html = `<span class="of sd" style="width:auto;padding:0 10px;border-radius:8px">NEW HQ IN ${Math.ceil(H.gap)}</span>`;
  else { const st = H.contested ? 'CONTESTED' : H.owner < 0 ? (H.cap >= 0 ? (H.cap === hqMe() ? 'CAPTURING' : 'ENEMY CAPTURING') : 'NEUTRAL') : H.owner === hqMe() ? 'OURS · NO RESPAWNS' : 'ENEMY HQ', c = H.contested ? '#ffd040' : '#' + new THREE.Color(objColor(H.owner >= 0 ? H.owner : H.cap)).getHexString();
    html = `<span class="of sd${H.contested ? ' con' : ''}" style="width:auto;padding:0 10px;border-radius:8px;border-color:${c};color:${c}">HQ · ${st}${H.prog > 0 ? ' · ' + Math.round(H.prog * 100) + '%' : ''}</span>`; }
  if (h._h !== html) { h._h = html; h.innerHTML = html; } }

/* Headquarters online: the host runs the HQ (capture / hold / destroy / gap) from everyone's positions and sends 'ohq' 4×/s; clients mirror it.
   While your side holds it, the dead on your side (you, and the host's bots) wait for it to fall. */
const hqMe = () => MP.active ? mpTeamOf(PLAYER_T) : 0;
function mpHqTick(dt) { const H = OBJ.hp; if (!H) return;
  if (MP.isHost) { if (H.gap > 0) { H.gap -= dt; if (H.gap <= 0) { H.i = (H.i + 1) % H.zones.length; hqPlace(); } }
    else { const Z = H.zones[H.i], n = [0, 0]; for (const w of mpObjWho()) if (w.t >= 0 && Math.hypot(w.pos.x - Z.x, w.pos.z - Z.z) < 5 && Math.abs(w.pos.y - Z.y) < 3) n[w.t]++; H.contested = !!(n[0] && n[1]); const solo = H.contested ? -1 : n[0] ? 0 : n[1] ? 1 : -1;
      if (H.owner < 0) { if (solo >= 0) { if (H.cap !== solo) { H.cap = solo; H.prog = 0; } H.prog += dt / 10 * Math.min(2, n[solo]); if (H.prog >= 1) { H.owner = solo; H.prog = 0; H.cap = -1; } } else if (!H.contested) H.prog = Math.max(0, H.prog - dt * 0.1); }
      else { const T = H.owner, foe = 1 - T; H.acc[T] += dt; while (H.acc[T] >= 1) { H.acc[T] -= 1; MP.teamScore[T]++; } if (MP.teamScore[T] >= mpScoreLimit()) hostEndMatch((T ? 'The Republican Guard' : 'The Coalition') + ' held their HQ to ' + mpScoreLimit());
        if (n[foe] && !n[T]) { H.prog += dt / 10; if (H.prog >= 1) { H.gap = 10; H.owner = -1; H.prog = 0; } } else if (!n[foe]) H.prog = Math.max(0, H.prog - dt * 0.2); } }
    H.sendT = (H.sendT || 0) - dt; if (H.sendT <= 0) { H.sendT = 0.25; const m = { t: 'ohq', i: H.i, o: H.owner, cp: H.cap, pr: +H.prog.toFixed(2), g: +(H.gap || 0).toFixed(1), c: H.contested ? 1 : 0, ts: MP.teamScore }; bcast(m); mpHqOnMsg(m, true); }
    OBJ.steerT -= dt; if (OBJ.steerT <= 0 && !(H.gap > 0)) { OBJ.steerT = 0.6; const Zc = H.zones[H.i]; for (const e of enemies) { if (e.dead || !e.netId || e.state === 'engage' || (e.visible && e.target)) continue; if (Math.hypot(Zc.x - e.pos.x, Zc.z - e.pos.z) > 3.5 || Math.random() < 0.3) { const a = Math.random() * 6.28, k = world.nav.nearestFree(Zc.x + Math.cos(a) * 2.5, Zc.z + Math.sin(a) * 2.5, 4), [x, z] = k >= 0 ? world.nav.center(k) : [Zc.x, Zc.z]; e.roam = new V3(x, Zc.y, z); e.roamPost = false; } } } }
  hpDraw(); objHud(); }
function mpHqOnMsg(d, local) { const H = OBJ.hp; if (!H || !H.hq) return; const me = hqMe(), i = d.i | 0, g = +d.g || 0, o = d.o === 0 || d.o === 1 ? d.o : -1;
  if (!local) { if (i !== H.i && H.zones[i]) { H.i = i; hqPlace(); } }
  if (g > 0 && !(H.lastG > 0)) { H.g.visible = false; showMsg(H.lastO === me ? 'OUR HQ WAS DESTROYED' : 'HQ DESTROYED', 'New HQ in 10 seconds', 2); sfx.play(H.lastO === me ? 'wave' : 'levelup'); } else if (g <= 0 && H.lastG > 0 && local) { /* host: hqPlace already announced it */ }
  if (g <= 0 && !H.g.visible) { H.g.visible = true; } H.lastG = g;
  if (o !== H.lastO && o >= 0) { showMsg(o === me ? 'HQ CAPTURED' : 'ENEMY HQ ESTABLISHED', o === me ? 'Defend it — your team can\'t respawn while it stands' : 'Destroy it', 2); sfx.play(o === me ? 'levelup' : 'wave'); } H.lastO = o;
  if (!local) { H.owner = o; H.cap = d.cp === 0 || d.cp === 1 ? d.cp : -1; H.prog = +d.pr || 0; H.gap = g; H.contested = !!d.c; } if (Array.isArray(d.ts)) MP.teamScore = [d.ts[0] | 0, d.ts[1] | 0]; }
