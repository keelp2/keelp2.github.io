// ---- #127 Crossbow: a near-silent, single-shot bow that fires real projectiles (not hitscan).
//      Bolts fly at ~75 m/s with gravity, so long shots need holdover; they stick in walls and bodies.
//      The explosive variant's bolt sticks, beeps, and detonates 1 s later.
const XB = { bolts: [], stuck: [], G: null };
function xbGeo() { if (XB.G) return XB.G; const g = new THREE.Group(), sh = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.5, 6), new THREE.MeshStandardMaterial({ color: 0x2b2b2b, metalness: 0.6, roughness: 0.4 }));
  sh.rotation.x = Math.PI / 2; g.add(sh); const hd = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.05, 6), new THREE.MeshStandardMaterial({ color: 0xb8b8b8, metalness: 0.9, roughness: 0.3 })); hd.rotation.x = -Math.PI / 2; hd.position.z = -0.27; g.add(hd);
  for (let k = 0; k < 3; k++) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.018, 0.07), new THREE.MeshStandardMaterial({ color: 0xc23a2a, roughness: 0.7 })); v.position.set(Math.sin(k * 2.1) * 0.01, Math.cos(k * 2.1) * 0.01, 0.2); v.rotation.z = k * 2.1; g.add(v); }
  return XB.G = g; }
function fireBolt(w, s) {
  s.mag--; wst.consec++; wst.sinceShot = 0; game.shots++; wstat(w.id).shots++; if (player.protT > game.time) player.protT = 0; aimBasis();
  const sp = currentSpread(w), a = Math.random() * 6.283, rr = Math.sqrt(Math.random()) * Math.tan(sp * 0.4);
  const d = _f.clone().addScaledVector(_r, Math.cos(a) * rr).addScaledVector(_u, Math.sin(a) * rr).normalize();
  const pos = camera.position.clone(), m = xbGeo().clone(); m.position.copy(pos); fx.add(m);
  XB.bolts.push({ pos, vel: d.multiplyScalar(75), m, w, t: 4, trav: 0, boom: !!w.boltBoom });
  wst.fireCD += 60 / w.rpm; sfx.play('twang', { vol: 0.9 }); noise(player.pos, 6, PLAYER_T); rumble(0.3, 0.5, 80);
  spring.v[0] += 1.2; spring.v[1] += 6; recoil.p += w.kick; player.pitch = clamp(player.pitch + w.kick * 0.3, -1.5, 1.5); vm.kick = Math.min(vm.kick + 0.5, 1.4);
  const vmm = vmModels[wst.cur]; if (vmm && vmm.warhead) vmm.warhead.visible = false;
}
function xbStick(b, at, dir, e, box) { /* leave the bolt where it landed; explosive bolts arm */
  if (!b.boom && !e && XB.stuck.length > 24) { const k = XB.stuck.findIndex(o => !o.blade && !o.boom); if (k >= 0) { fx.remove(XB.stuck[k].m); XB.stuck.splice(k, 1); } }
  const m = b.m; m.position.copy(at).addScaledVector(dir, -0.12); m.lookAt(m.position.clone().sub(dir)); /* head buried in the surface */
  const st = { m, e, off: e ? at.clone().sub(e.pos) : null, boom: b.boom, fuse: 1, beep: 0, life: b.blade ? 90 : 30, blade: !!b.blade };
  if (e) { if (!b.boom) { fx.remove(m); return; } } XB.stuck.push(st);
}
function xbTick(dt) {
  for (let i = XB.bolts.length - 1; i >= 0; i--) {
    const b = XB.bolts[i]; b.t -= dt; b.vel.y -= 9.8 * dt * 0.55; const L = b.vel.length() * dt, dir = b.vel.clone().normalize();
    const hit = raycast(b.pos, dir, L + 0.05, true, null, true); try { clayShot(b.pos, dir, Math.min(hit.t, L)); } catch (e) {}
    if (hit.t <= L + 0.04 || b.t <= 0) {
      XB.bolts.splice(i, 1); const at = b.pos.clone().addScaledVector(dir, Math.min(hit.t, L)), w = b.w, dist = b.trav + Math.min(hit.t, L);
      if (hit.enemy && !isAlly(PLAYER_T, hit.enemy)) {
        const [r0, r1, rmin] = w.range, fall = dist <= r0 ? 1 : dist >= r1 ? rmin : lerp(1, rmin, (dist - r0) / (r1 - r0));
        const dmg = w.dmg * fall * (hit.head ? w.head * cls().headMul : 1) * shDmg();
        const k = hit.enemy.damage(dmg, hit.head, { x: dir.x * 3, z: dir.z * 3 }); bloodHit(at.clone(), dir, hit.head); dmgNumber(at.clone(), dmg, hit.head);
        if (!k) hitMarker(false, hit.head); game.hits++; wstat(w.id).hits++; if (!hit.enemy.dead) xbStick(b, at, dir, hit.enemy); else if (b.boom) xbStick(b, at, dir, null); else if (b.blade) { at.y = (typeof TH === 'function' ? TH(at.x, at.z) : at.y) + 0.05; xbStick(b, at, new V3(dir.x, -0.9, dir.z).normalize(), null); } else fx.remove(b.m); /* a killed body ragdolls away: the bolt goes with it */
      } else if (hit.box && hit.t <= L + 0.04) {
        if (hit.box.barrel) hit.box.barrel.hit(w.dmg); else if (hit.box.board) hitPane(hit.box.board, w.dmg, true);
        try { impactFx(at, hit.nx, hit.ny, hit.nz, hit.box, true); addDecal(at, hit.nx, hit.ny, hit.nz, hit.box); } catch (e) {}
        sfx.play('imp_dirt', { vol: 0.5 }); xbStick(b, at, dir, null, hit.box);
      } else fx.remove(b.m);
      continue;
    }
    b.pos.addScaledVector(b.vel, dt); b.trav += L; b.m.position.copy(b.pos); b.m.lookAt(b.pos.clone().sub(b.vel));
  }
  for (let i = XB.stuck.length - 1; i >= 0; i--) {
    const s = XB.stuck[i];
    if (s.e) { if (s.e.dead) s.e = null; else s.m.position.copy(s.e.pos).add(s.off); }
    if (s.boom) { s.fuse -= dt; s.beep -= dt; if (s.beep <= 0) { s.beep = 0.25; sfx.play('beep', { vol: 0.6 }); }
      if (s.fuse <= 0) { XB.stuck.splice(i, 1); fx.remove(s.m); const at = s.m.position.clone(); explosion(at, 4.5, 190, 'player'); game.shake = Math.min(1.2, game.shake + 0.4); }
      continue; }
    s.life -= dt; if (s.life <= 0) { XB.stuck.splice(i, 1); fx.remove(s.m); }
  }
}
function xbReset() { for (const b of XB.bolts) fx.remove(b.m); for (const s of XB.stuck) fx.remove(s.m); XB.bolts.length = XB.stuck.length = 0; }
{ const _f0 = fire; fire = function () { const w = WEAPONS[wst.cur], s = inv[wst.cur];
    if (w && w.bowBolt && !(typeof upMe === 'function' && upMe()) && !SURV.tgt && !PRED.on && !game.nukeEnd && !game.fin && !(player.sprintOutT > 0) && !(HB.on || HB.up > 0.3 || STIM.t > 0)) return fireBolt(w, s);
    if (w && w.bowBolt) return; return _f0.apply(this, arguments); }; }
KSFX.push(function xbLoop(dt) { if (game.paused) return true; xbTick(dt); return true; });
// ---- #132 Ballistic Knife: RMB fires the spring-loaded blade (silent, slight drop, one hit kills). The fired blade sticks where it lands;
//      walk over it to get it back. With a spare blade in reserve the handle re-arms itself after 1.4 s.
let _bkPrevR = false;
function bkGeo() { const g = new THREE.Group(), bl = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.022, 0.18), new THREE.MeshStandardMaterial({ color: 0xd8dde2, metalness: 0.95, roughness: 0.25 })); bl.position.z = -0.06; g.add(bl);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.04, 4), bl.material); tip.rotation.x = -Math.PI / 2; tip.position.z = -0.17; g.add(tip); return g; }
function bkFire(w, s) {
  s.mag--; game.shots++; wstat(w.id).shots++; aimBasis(); const d = _f.clone(), pos = camera.position.clone().addScaledVector(_u, -0.04), m = bkGeo(); m.position.copy(pos); fx.add(m);
  XB.bolts.push({ pos, vel: d.multiplyScalar(48), m, w: Object.assign({}, w, { dmg: 250, head: 1, range: [60, 61, 1] }), t: 3, trav: 0, boom: false, blade: true });
  sfx.play('twang', { vol: 0.5 }); rumble(0.25, 0.4, 60); spring.v[0] += 1; spring.v[1] += 4; vm.kick = Math.min(vm.kick + 0.4, 1.4);
  const vmm = vmModels[wst.cur]; if (vmm && vmm.warhead) vmm.warhead.visible = false; wst.bkT = 1.4;
}
function bkTick(dt) {
  if (game.state !== 'play' || !player.alive) { _bkPrevR = false; return; }
  const w = WEAPONS[wst.cur], s = inv[wst.cur];
  if (w && w.ballistic && s) {
    const r = !!mouseR; if (r && !_bkPrevR && s.mag > 0 && wst.switchT <= 0 && wst.swingT <= 0) bkFire(w, s); _bkPrevR = r;
    if (s.mag <= 0 && s.res > 0) { wst.bkT = (wst.bkT || 0) - dt; if (wst.bkT <= 0) { s.mag = 1; s.res--; sfx.play('slide', { vol: 0.6 }); const vmm = vmModels[wst.cur]; if (vmm && vmm.warhead) vmm.warhead.visible = true; } }
  } else _bkPrevR = !!mouseR;
  for (let i = XB.stuck.length - 1; i >= 0; i--) { const st = XB.stuck[i]; if (!st.blade || st.e) continue; const p = st.m.position;
    if (Math.abs(p.x - player.pos.x) < 1.2 && Math.abs(p.z - player.pos.z) < 1.2 && p.y > player.pos.y - 0.6 && p.y < player.pos.y + 2.2) {
      const bi = carry.find(k => WEAPONS[k] && WEAPONS[k].ballistic); if (bi === undefined || !inv[bi]) continue; const S = inv[bi]; if (S.mag + S.res >= 3) continue;
      if (S.mag <= 0) S.mag = 1; else S.res++; XB.stuck.splice(i, 1); fx.remove(st.m); sfx.play('pickup'); showHint('+1 BLADE', '#5dff9a'); } }
}
KSFX.push(function bkLoop(dt) { try { bkTick(dt); } catch (e) {} return true; });
