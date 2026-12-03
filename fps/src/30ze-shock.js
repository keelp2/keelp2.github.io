// ---- SHOCK STICK (MW2023 tactical): a sticky electrode that, a moment after it lands or sticks, discharges for 3 s in a 3 m bubble.
//      Anyone caught is slowed, their aim jerks around, and they pull the trigger involuntarily; bots stagger and lose their aim.
//      The discharge also fries enemy equipment in the bubble (mines, C4, radars) without setting it off.
EQUIP.shock = { slot: 'tactical', name: 'SHOCK STICK', short: 'SHOCK', desc: 'Sticks, then zaps everyone within 3 m for 3 s: jerky aim, involuntary fire, slowed. Fries enemy equipment.', fuse: 0.9, stick: true };
UNLOCK.shock = 9;
const SHK = [];
function shockBang(g) { const p = g.pos.clone(), own = g.owner; sfx.play('snap', Object.assign({ vol: 1 }, spatial(p))); try { sparks.burst(p.x, p.y, p.z, 30, 6, 0.6, 0.8, 1, 0.5, 0.6); } catch (e) {}
  const L = new THREE.PointLight(0x7ab8ff, 3, 7); L.position.copy(p); scene.add(L); const arcs = new THREE.Group(); scene.add(arcs);
  const Z = { p, own, t: 3, L, arcs, zap: 0, att: g.att || null, off: g.att ? g.pos.clone().sub(g.att.pos) : null }; SHK.push(Z);
  /* fry hostile equipment in the bubble */ const hostile = o => o && o !== own && !(own === 'player' && (o === 'player' || o === MP.myId)) && !(o instanceof Enemy && isAlly(own === 'player' ? PLAYER_T : own, o));
  for (const q of grenades) { if (!['claymore', 'prox', 'c4', 'prad', 'thermite'].includes(q.kind) || !(q.stuck || q.up) || q.t <= 0 || !hostile(q.owner) || q.pos.distanceTo(p) > 3.2) continue; q.fried = true; q.t = 0; }
  if (SHK.length === 1) KSFX.push(shockTick); }
function shockArc(Z) { const m = new THREE.LineBasicMaterial({ color: 0xb8dcff, transparent: true, opacity: 0.9 }), pts = [Z.p.clone()]; const a = Math.random() * 6.28, el = rand(-0.4, 0.9), r = rand(1.2, 3); let q = Z.p.clone();
  for (let i = 1; i <= 6; i++) { q = Z.p.clone().add(new V3(Math.cos(a) * r * i / 6 + rand(-0.15, 0.15), Math.sin(el) * r * i / 6 + rand(-0.15, 0.15), Math.sin(a) * r * i / 6 + rand(-0.15, 0.15))); pts.push(q); }
  const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), m); l.userData.t = 0.08; Z.arcs.add(l); }
function shockTick(dt) { for (let i = SHK.length - 1; i >= 0; i--) { const Z = SHK[i]; Z.t -= dt; if (Z.att) { if (Z.att.dead) Z.att = null; else Z.p.set(Z.att.pos.x + Z.off.x, Z.att.pos.y + Z.off.y, Z.att.pos.z + Z.off.z); } Z.L.position.copy(Z.p); Z.L.intensity = 1.5 + Math.random() * 3;
    for (const l of Z.arcs.children.slice()) { l.userData.t -= dt; if (l.userData.t <= 0) { Z.arcs.remove(l); l.geometry.dispose(); } } if (Math.random() < dt * 25) shockArc(Z);
    if ((Z.zap -= dt) <= 0) { Z.zap = 0.25; sfx.play('tick', Object.assign({ vol: 0.5 }, spatial(Z.p))); }
    const mine = Z.own === 'player' || (MP.active && Z.own === MP.myId), ownT = mine ? PLAYER_T : Z.own;
    for (const e of enemies) { if (e.dead || (ownT && ownT !== 'world' && isAlly(ownT, e) && e !== Z.own)) continue; if (e.pos.distanceTo(Z.p) > 3 + 0.9) continue; e.stunT = Math.max(e.stunT || 0, 0.6); e.aimT = 0; e.yaw += rand(-1, 1) * dt * 6; if (e.seeT) e.seeT = Math.min(e.seeT, 0.1); if (mine && Math.random() < dt * 2) hitMarker(false, false, 'stun'); }
    const hitMe = player.alive && !(Z.own instanceof Enemy && isAlly(Z.own, PLAYER_T)) && Math.hypot(player.pos.x - Z.p.x, player.pos.y + 0.9 - Z.p.y, player.pos.z - Z.p.z) < 3 + 0.9;
    if (hitMe && !mine) { const k = bhK(); player.stunT = Math.max(player.stunT || 0, 0.6 * k); player.yaw += rand(-1, 1) * dt * 3 * k; player.pitch = clamp(player.pitch + rand(-1, 1) * dt * 2.4 * k, -1.4, 1.4); game.shake = Math.min(1, (game.shake || 0) + dt * 2 * k);
      if (Math.random() < dt * 3 * k && !mouseL) { mouseL = true; setTimeout(() => { mouseL = false; }, 90); } if (!SHK.fxT || game.time > SHK.fxT) { SHK.fxT = game.time + 0.6; showHint('SHOCKED', '#9ad8ff'); } }
    if (Z.t <= 0) { scene.remove(Z.L); scene.remove(Z.arcs); SHK.splice(i, 1); } }
  return SHK.length > 0; }
function shockReset() { for (const Z of SHK) { scene.remove(Z.L); scene.remove(Z.arcs); } SHK.length = 0; }
