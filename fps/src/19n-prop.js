// ---- PROP HUNT (CoD party mode): two rounds, sides swap. The hiding side turns into map props (crates, barrels, sandbags, tyres,
//      boxes) and gets 20 s to hide among real ones while the hunters are blacked out; then the hunters have 2:00 to find and shoot every
//      prop. Props can't fight back; a whistle every 20 s gives them away. A moving prop, one you stare at up close, or one that just
//      whistled gets spotted. Round to the hunters if every prop dies, to the props if any survive.
const propOn = () => !MP.active && game.mode === 'botdm' && BD.mode === 'prop';
const PH = { round: 0, phase: 'end', t: 0, hide: 0, wins: [0, 0], decoys: [], me: null, changes: 0, wT: 0, lastW: -99, mesh: null, ov: null };
const PROP_KINDS = [['CRATE', 0.85], ['BARREL', 0.95], ['SANDBAGS', 0.6], ['TYRES', 0.55], ['BOX', 0.6]];
function propMesh(k) { const g = new THREE.Group(), M = (c, r = 0.85) => new THREE.MeshStandardMaterial({ color: c, roughness: r }), add = (geo, m, x, y, z, ry = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = true; g.add(o); return o; };
  if (k === 0) { const m = M(0x8a6a3e); add(new THREE.BoxGeometry(0.9, 0.85, 0.9), m, 0, 0.425, 0); const s = M(0x5a4426); for (const y of [0.12, 0.73]) add(new THREE.BoxGeometry(0.92, 0.08, 0.92), s, 0, y, 0); }
  else if (k === 1) { const m = M(0x3d5a3a, 0.6); add(new THREE.CylinderGeometry(0.32, 0.32, 0.95, 18), m, 0, 0.475, 0); const r = M(0x2a3a28, 0.5); for (const y of [0.2, 0.75]) add(new THREE.CylinderGeometry(0.335, 0.335, 0.05, 18), r, 0, y, 0); }
  else if (k === 2) { const m = M(0x9c8a62, 0.95); for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(0.95, 0.2, 0.42), m, (i - 1) * 0.04, 0.1 + i * 0.19, 0, (i - 1) * 0.08); }
  else if (k === 3) { const m = M(0x1c1c1c, 0.9); for (let i = 0; i < 2; i++) add(new THREE.CylinderGeometry(0.38, 0.38, 0.26, 20), m, 0, 0.13 + i * 0.27, 0); }
  else { const m = M(0x9e7b4f, 0.9); add(new THREE.BoxGeometry(0.62, 0.6, 0.62), m, 0, 0.3, 0); add(new THREE.BoxGeometry(0.64, 0.05, 0.14), M(0xc8b48a), 0, 0.6, 0); }
  return g; }
function propSpot() { const nav = world.nav, [x0, z0, x1, z1] = world.L.bounds; for (let q = 0; q < 20; q++) { const n = nav.nearestSafe(rand(x0 + 4, x1 - 4), 0, rand(z0 + 4, z1 - 4), 6); if (n < 0) continue; const [x, y, z] = nav.nodePos(n); return new V3(x + rand(-0.6, 0.6), y, z + rand(-0.6, 0.6)); } return new V3(0, 0, 0); }
function propDecoys() { for (const d of PH.decoys) world.group.remove(d); PH.decoys = []; for (let i = 0; i < 34; i++) { const k = Math.floor(Math.random() * PROP_KINDS.length), g = propMesh(k), p = propSpot(); g.position.set(p.x, TH(p.x, p.z), p.z); g.rotation.y = Math.random() * 6.28; world.group.add(g); PH.decoys.push(g); } }
function propStart() { PH.round = 0; PH.wins = [0, 0]; BD.limit = 2; BD.matchT = 1e5; propDecoys(); propRound(); }
function propRound() { PH.round++; PH.hide = PH.round === 1 ? 0 : 1; PH.phase = 'hide'; PH.t = 20; PH.wT = 20; PH.changes = 3; BD.teamKills = PH.wins.slice();
  for (const e of enemies) if (e.group && e.group.parent) e.group.parent.remove(e.group); enemies.length = 0; BD.respawn = []; for (const st of BD.stats) if (!st.me) spawnBot(st);
  if (!player.alive) mpRespawn(); { const [x, y, z] = teamSpawn(0); player.pos.set(x, y, z); player.yaw = Math.atan2(x, z); player.hp = player.maxHp; } player.protT = game.time + 1;
  for (const e of enemies) { if (e.team === PH.hide) propBot(e); else e.phFrozen = e.pos.clone(); }
  PH.me = PH.hide === 0 ? Math.floor(Math.random() * PROP_KINDS.length) : null; propMeMesh(); player.grenades = player.tacticals = 0;
  if (PH.me !== null) { const p = propSpot(); player.pos.set(p.x, p.y + 0.05, p.z); }
  PH.frozenAt = PH.hide === 1 ? player.pos.clone() : null;
  showMsg('ROUND ' + PH.round + (PH.hide === 0 ? ' · HIDE' : ' · HUNT'), PH.hide === 0 ? 'You are a ' + PROP_KINDS[PH.me][0] + ' · find a spot among the real ones · click to change (3)' : 'Hunters are released in 20 s', 3); sfx.play('wave'); }
function propBot(e) { const k = Math.floor(Math.random() * PROP_KINDS.length), p = propSpot(); e.prop = k; e.propAt = p; e.pos.copy(p); e.h = PROP_KINDS[k][1]; if (e.inner) e.inner.visible = false; if (e.tag) e.tag.visible = false; const m = propMesh(k); m.rotation.y = Math.random() * 6.28; e.group.add(m); e.propMesh = m; e.group.scale.set(1, 1, 1); e.spawnT = 0; e.protT = 0; }
function propMeMesh() { if (PH.mesh) { world.group.remove(PH.mesh); PH.mesh = null; } if (PH.me === null) return; PH.mesh = propMesh(PH.me); world.group.add(PH.mesh); }
const propMe = () => propOn() && PH.me !== null && player.alive && PH.phase !== 'end';
/* hunter bots can't see a still prop: it shows when it moves, when it just whistled, up close, or after a long stare */
function propHidden(bot, c, d) { if (!propOn() || PH.phase !== 'hunt') return false; const isMe = c === PLAYER_T; if (isMe ? PH.me === null : !(c && c.prop !== undefined)) return false;
  if (d < 2.6) return false; if (game.time - PH.lastW < 3 && d < 40) return false; if (isMe && Math.hypot(player.vel.x, player.vel.z) > 1.2 && d < 30) return false;
  if (bot.phC !== c) { bot.phC = c; bot.phT = game.time; } if (d < 9 && game.time - bot.phT > 2.5) return false; return true; }
function propTick(dt) { { const hd = $('hud'), on = propMe(); if (hd && hd.classList.contains('asprop') !== on) hd.classList.toggle('asprop', on); } /* #225 a prop has no gun: hide the ammo / weapon / slots readout */ if (!propOn()) { if (PH.mesh) { world.group.remove(PH.mesh); PH.mesh = null; } const o = $('prophud'); if (o && o.style.display !== 'none') o.style.display = 'none'; const b = $('propblk'); if (b) b.style.display = 'none'; return; }
  if (PH.phase === 'end') { PH.t -= dt; if (PH.t <= 0) { if (PH.round >= 2) { PH.phase = 'done'; endBotMatch(PH.wins[0] === PH.wins[1] ? 'Rounds split 1–1' : (PH.wins[0] > PH.wins[1] ? 'Coalition' : 'Republican Guard') + ' won Prop Hunt'); } else propRound(); } }
  else if (PH.phase !== 'done') { PH.t -= dt;
    for (const e of enemies) { if (e.dead) { if (e.propMesh && e.propMesh.visible) { e.propMesh.visible = false; try { debris.burst(e.pos.x, e.pos.y + 0.4, e.pos.z, 22, 3.5, 0.5, 0.38, 0.22, 1.1, 1, 0, 0.6, 0); } catch (er) {} } continue; } if (e.prop !== undefined) { e.pos.copy(e.propAt); e.group.position.copy(e.propAt); } else if (PH.phase === 'hide' && e.phFrozen) { e.pos.copy(e.phFrozen); e.group.position.copy(e.phFrozen); e.target = null; e.visible = false; } }
    if (PH.phase === 'hide' && PH.frozenAt) { player.pos.copy(PH.frozenAt); player.vel.set(0, 0, 0); }
    if (PH.phase === 'hide' && PH.t <= 0) { PH.phase = 'hunt'; PH.t = 120; PH.wT = 20; for (const e of enemies) e.phFrozen = null; PH.frozenAt = null; showMsg('HUNTERS RELEASED', PH.hide === 0 ? 'Stay still' : 'Find the props', 1.6); sfx.play('cd'); }
    if (PH.phase === 'hunt') { if ((PH.wT -= dt) <= 0) { PH.wT = 20; PH.lastW = game.time; if (propMe()) sfx.play('whistle', spatial(player.pos)); for (const e of enemies) if (!e.dead && e.prop !== undefined) sfx.play('whistle', spatial(e.pos)); showHint('THE PROPS WHISTLED', '#ffcf6b'); }
      const props = (PH.hide === 0 && player.alive && PH.me !== null ? 1 : 0) + enemies.filter(e => !e.dead && e.prop !== undefined).length;
      if (props === 0) propEnd(1 - PH.hide, 'Every prop found'); else if (PH.t <= 0) propEnd(PH.hide, 'The props survived'); } }
  if (PH.mesh) { PH.mesh.visible = propMe(); PH.mesh.position.set(player.pos.x, player.pos.y, player.pos.z); PH.mesh.rotation.y = player.yaw; }
  let b = $('propblk'); if (!b) { b = document.createElement('div'); b.id = 'propblk'; $('hud').appendChild(b); } const blind = PH.phase === 'hide' && PH.hide === 1; b.style.display = blind ? '' : 'none'; if (blind) setHTML(b, `<b>HUNTERS RELEASED IN ${Math.ceil(PH.t)}</b><span>The props are hiding…</span>`);
  let o = $('prophud'); if (!o) { o = document.createElement('div'); o.id = 'prophud'; $('hud').appendChild(o); } o.style.display = '';
  const left = (PH.hide === 0 && player.alive && PH.me !== null ? 1 : 0) + enemies.filter(e => !e.dead && e.prop !== undefined).length, m = Math.max(0, Math.ceil(PH.t));
  setHTML(o, `<b>ROUND ${PH.round} · ${PH.hide === 0 ? 'YOU HIDE' : 'YOU HUNT'}</b><span>${PH.phase === 'hide' ? 'HUNTERS IN ' + m : PH.phase === 'hunt' ? 'HUNTING' : 'ROUND OVER'}</span><span>${left} PROPS LEFT</span><span>WHISTLE ${Math.max(0, Math.ceil(PH.wT))}</span>${propMe() ? `<i>${PROP_KINDS[PH.me][0]} · CLICK TO CHANGE (${PH.changes})</i>` : ''}`); }
function propEnd(win, why) { PH.wins[win]++; BD.teamKills = PH.wins.slice(); PH.phase = 'end'; PH.t = 4; showMsg(win === 0 ? 'ROUND WON' : 'ROUND LOST', why + ' · ' + PH.wins[0] + '–' + PH.wins[1], 3); sfx.play(win === 0 ? 'levelup' : 'wave'); PH.me = null; propMeMesh(); }
function propClick() { if (!propMe()) return false; if (PH.changes > 0) { PH.changes--; PH.me = (PH.me + 1 + Math.floor(Math.random() * (PROP_KINDS.length - 1))) % PROP_KINDS.length; propMeMesh(); sfx.play('switch'); showHint('YOU ARE NOW: ' + PROP_KINDS[PH.me][0], '#ffcf6b'); } return true; }
