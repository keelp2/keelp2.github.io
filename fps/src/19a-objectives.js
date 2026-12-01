// ============================================================ OBJECTIVE MODES (Bot Deathmatch): Kill Confirmed + Domination
// Kill Confirmed: a kill drops the victim's dog tags; the killer's side scores only when someone on it picks them up ("KILL CONFIRMED"),
// the victim's side can snatch them first ("KILL DENIED"). Domination: three flags A/B/C; stand in the ring to capture (faster with more
// people, frozen while contested); each held flag scores a point every 3 s. Bots go for tags and flags when they aren't fighting.
const OBJ = { tags: [], flags: [], tickT: 0, steerT: 0, group: null };
function objMode() { return game.mode === 'botdm' ? BD.mode : null; }
function objReset() { if (OBJ.group && OBJ.group.parent) OBJ.group.parent.remove(OBJ.group); OBJ.group = new THREE.Group(); world.group.add(OBJ.group); OBJ.tags = []; OBJ.flags = []; OBJ.tickT = 0; const h = $('objhud'); if (h) h.innerHTML = '';
  if (BD.mode === 'dom') objMakeFlags(); OBJ.sd = null; if (BD.mode === 'sd') sdInit(); }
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
function objTick(dt) { const m = objMode(); if (!m || m === 'tdm' || m === 'ffa') return; if (m === 'sd') { sdTick(dt); sdHud(); return; } if (m === 'kc') objTagTick(dt); else if (m === 'dom') objFlagTick(dt); OBJ.steerT -= dt; if (OBJ.steerT <= 0) { OBJ.steerT = 0.6; objSteer(); } objHud(); }
function objHud() { const h = $('objhud'); if (!h) return; if (!(MP.active ? MP.obj === 'dom' : BD.mode === 'dom')) { if (h.innerHTML) h.innerHTML = ''; return; }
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
  showMsg('ROUND ' + S.round + (S.attack === 0 ? ' · ATTACK' : ' · DEFEND'), S.attack === 0 ? 'Plant the bomb at A or B' : 'Defend sites A and B', 3); sfx.play('wave'); }
function sdRoundEnd(win, why) { const S = OBJ.sd; if (S.endT > 0) return; S.wins[win]++; BD.teamKills = S.wins.slice(); S.endT = 4; showMsg(win === 0 ? 'ROUND WON' : 'ROUND LOST', why, 3.5); sfx.play(win === 0 ? 'levelup' : 'wave'); }
function sdNear() { const S = OBJ.sd; if (!S || !player.alive || S.endT > 0) return null; if (S.attack === 0 && !S.bomb) for (const st of S.sites) if (Math.hypot(player.pos.x - st.x, player.pos.z - st.z) < 2.6) return { plant: st }; if (S.attack === 1 && S.bomb && Math.hypot(player.pos.x - S.bomb.x, player.pos.z - S.bomb.z) < 2.2) return { defuse: true }; return null; }
function sdPlant(st, byTeam) { const S = OBJ.sd, g = new THREE.Group(); g.position.set(st.x + 0.6, st.y + 0.7, st.z); const b = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, 0.25), new THREE.MeshStandardMaterial({ color: 0x2a2c26, roughness: 0.6 })); g.add(b);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2020 })); led.position.set(0.1, 0.07, 0); g.add(led); OBJ.group.add(g); S.bomb = { g, led, x: st.x + 0.6, z: st.z, site: st.name, t: 40, beep: 0 }; S.defuseP = 0;
  showMsg('BOMB PLANTED', 'SITE ' + st.name + (byTeam === S.attack && S.attack === 0 ? ' · DEFEND IT' : ' · DEFUSE IT'), 2.5); sfx.play('cd'); }
function sdTick(dt) { const S = OBJ.sd; if (!S) return; if (S.endT > 0) { S.endT -= dt; if (S.endT <= 0) { if (S.wins[0] >= BD.limit || S.wins[1] >= BD.limit) checkBotEnd(); else sdNextRound(); } return; }
  S.roundT -= dt; const att = S.attack, def = 1 - att, alive = t => (t === 0 && player.alive ? 1 : 0) + enemies.filter(e => !e.dead && e.team === t).length;
  const hold = !!(keys.KeyF || (gp.held && gp.held[2])), near = sdNear(); /* you: hold F to plant / defuse */
  if (near && near.plant && hold) { S.plantP += dt / 4; if (S.plantP >= 1) { S.plantP = 0; sdPlant(near.plant, 0); gainXP && gainXP(50); } } else if (!S.bomb) S.plantP = Math.max(0, S.plantP - dt);
  if (near && near.defuse && hold) { S.defuseP += dt / 6; if (S.defuseP >= 1) { gainXP && gainXP(75); return sdRoundEnd(1 - att === 0 ? 0 : 1, 'Bomb defused'); } } else if (S.bomb && !S.botDef) S.defuseP = Math.max(0, S.defuseP - dt * 2);
  if (S.bomb) { const B = S.bomb; B.t -= dt; B.beep -= dt; if (B.beep <= 0) { B.beep = Math.max(0.12, B.t / 40); B.led.visible = true; sfx.play('cd', { vol: 0.4 }); setTimeout(() => { if (B.led) B.led.visible = false; }, 80); }
    if (B.t <= 0) { try { explosion(new V3(B.x, B.g.position.y, B.z), 9, 400, 'world'); } catch (e) {} game.nadeDmg = false; return sdRoundEnd(att, 'The bomb exploded'); } }
  if (!S.bomb && S.roundT <= 0) return sdRoundEnd(def, 'Time ran out');
  if (alive(att) === 0 && !S.bomb) return sdRoundEnd(def, 'Attackers eliminated'); if (alive(def) === 0) return sdRoundEnd(att, 'Defenders eliminated');
  /* bots: attackers head for a site and plant when clear; defenders hold sites, then rush the bomb */
  S.botDef = false; for (const e of enemies) { if (e.dead || !e.bot) continue; const busy = e.state === 'engage' || (e.visible && e.target);
    if (e.team === att && !S.bomb) { if (!e.sdSite) e.sdSite = S.sites[Math.random() < 0.5 ? 0 : 1]; const st = e.sdSite, d = Math.hypot(e.pos.x - st.x, e.pos.z - st.z); if (d < 2.4 && !busy) { e.plantT = (e.plantT || 0) + dt; e.holdT = 2; if (e.plantT >= 4) { e.plantT = 0; sdPlant(st, att); } } else { e.plantT = 0; if (!busy && (!e.roam || Math.hypot(e.roam.x - st.x, e.roam.z - st.z) > 2)) { e.roam = new V3(st.x, st.y, st.z); e.roamPost = false; } } }
    else if (e.team === def && S.bomb) { const B = S.bomb, d = Math.hypot(e.pos.x - B.x, e.pos.z - B.z); if (d < 2 && !busy) { S.botDef = true; e.holdT = 2; S.defuseP += dt / 6 / Math.max(1, enemies.filter(o => !o.dead && o.team === def && Math.hypot(o.pos.x - B.x, o.pos.z - B.z) < 2).length); if (S.defuseP >= 1) return sdRoundEnd(def, 'Bomb defused'); } else if (!busy) { e.roam = new V3(B.x, B.g.position.y - 0.7, B.z); e.roamPost = false; e.holdT = 0; } }
    else if (e.team === def && !S.bomb && !busy && Math.random() < dt * 0.3) { const st = S.sites[Math.random() < 0.5 ? 0 : 1], a = Math.random() * 6.28; e.roam = new V3(st.x + Math.cos(a) * 5, st.y, st.z + Math.sin(a) * 5); e.roamPost = true; e.holdT = rand(4, 9); } } }
function sdHud() { const h = $('objhud'), S = OBJ.sd; if (!h || !S) return; const m = Math.max(0, Math.ceil(S.bomb ? S.bomb.t : S.roundT)), tm = Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0');
  const pr = S.plantP > 0 ? `<em class="sdp">PLANTING <i style="width:${Math.round(S.plantP * 100)}%"></i></em>` : S.defuseP > 0 ? `<em class="sdp">DEFUSING <i style="width:${Math.round(S.defuseP * 100)}%"></i></em>` : sdNear() ? `<em class="sdp">HOLD F TO ${sdNear().plant ? 'PLANT' : 'DEFUSE'}</em>` : '';
  const html = `<span class="of sd" style="color:${S.attack === 0 ? '#7ac4ff' : '#ff7a7a'}">R${S.round}</span>` + S.sites.map(st => `<span class="of" style="border-color:${S.bomb && S.bomb.site === st.name ? '#ff3030' : '#ffb030'};color:${S.bomb && S.bomb.site === st.name ? '#ff3030' : '#ffb030'}">${st.name}</span>`).join('') + `<span class="of sd${S.bomb ? ' con' : ''}" style="width:62px;border-radius:8px">${tm}</span>` + pr;
  if (h._h !== html) { h._h = html; h.innerHTML = html; } }
/* ---------- objective modes online (Kill Confirmed / Domination ride on team deathmatch: MP.obj). The host runs capture, tag pickups and
   the score; everyone else draws the flags and tags from what it broadcasts ---------- */
function mpObjOn() { return MP.active && MP.mode === 'tdm' && (MP.obj === 'kc' || MP.obj === 'dom'); }
function mpPosOf(id) { if (id === MP.myId) return player.alive ? player.pos : null; const r = remoteList.find(r => r.id === id && !r.dead); if (r) return r.pos; const e = enemies.find(e => e.netId === id && !e.dead); return e ? e.pos : null; }
function mpObjReset() { if (OBJ.group && OBJ.group.parent) OBJ.group.parent.remove(OBJ.group); OBJ.group = new THREE.Group(); world.group.add(OBJ.group); OBJ.tags = []; OBJ.flags = []; OBJ.tickT = 0; OBJ.sendT = 0; OBJ.tagSeq = 0; OBJ.sd = null; const h = $('objhud'); if (h) { h.innerHTML = ''; h._h = ''; }
  if (mpObjOn() && MP.obj === 'dom') objMakeFlags(); }
function mpObjDropTag(victimId, killerTeam) { if (!MP.isHost || !mpObjOn() || MP.obj !== 'kc') return false; const v = MP.players[victimId], p = mpPosOf(victimId) || (victimId === MP.myId ? player.pos : null); if (!v || !p) return true;
  const id = 'g' + (OBJ.tagSeq++), m = { t: 'otag', id, p: [p.x, p.y, p.z], vt: v.team, kt: killerTeam }; bcast(m); mpObjOnMsg(m); return true; }
function mpObjOnMsg(d) { if (!world || !OBJ.group) return; if (d.t === 'otag') { objDropTag({ x: +d.p[0] || 0, y: +d.p[1] || 0, z: +d.p[2] || 0 }, d.vt | 0, d.kt | 0); OBJ.tags[OBJ.tags.length - 1].id = String(d.id); }
  else if (d.t === 'otagx') { const i = OBJ.tags.findIndex(T => T.id === String(d.id)); if (i >= 0) { OBJ.group.remove(OBJ.tags[i].g); OBJ.tags.splice(i, 1); } if (d.by === MP.myId) { showMsg(d.ok ? 'KILL CONFIRMED' : 'KILL DENIED', d.ok ? '+1' : '', 1.2); sfx.play('pickup'); if (d.ok && gainXP) gainXP(10); } }
  else if (d.t === 'oflags' && Array.isArray(d.f)) { d.f.forEach((a, i) => { const F = OBJ.flags[i]; if (!F || !Array.isArray(a)) return; const was = F.owner; F.owner = a[0] | 0; F.prog = +a[1] || 0; F.cap = a[2] | 0; F.contested = !!a[3]; if (was !== F.owner && F.owner >= 0) { const mine = F.owner === mpTeamOf(PLAYER_T); showMsg(mine ? 'WE HAVE ' + F.name : 'WE LOST ' + F.name, '', 1.4); sfx.play(mine ? 'levelup' : 'wave'); } }); if (Array.isArray(d.ts)) MP.teamScore = [d.ts[0] | 0, d.ts[1] | 0]; } }
function mpObjWho() { const out = []; if (player.alive) out.push({ id: MP.myId, t: mpTeamOf(PLAYER_T), pos: player.pos }); for (const r of remoteList) if (!r.dead && !r.isEnemyNpc) out.push({ id: r.id, t: mpTeamOf(r), pos: r.pos }); for (const e of enemies) if (!e.dead && e.netId) out.push({ id: e.netId, t: mpTeamOf(e), pos: e.pos }); return out; }
function mpObjCheckLimit() { for (const t of [0, 1]) if (MP.teamScore[t] >= MP.limit) hostEndMatch((t ? 'The Republican Guard' : 'The Coalition') + ' reached ' + MP.limit + (MP.obj === 'dom' ? ' points' : ' confirmed kills')); }
function mpObjTick(dt) { if (!mpObjOn() || !OBJ.group) return;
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
