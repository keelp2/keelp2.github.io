// ---- FINISHING MOVES (CoD MW-style): a melee strike from behind on a bot that hasn't clocked you plays a short third-person
//      takedown — the camera swings out beside you, you grab and drive the blade in, they drop — then hands control back.
const FIN = { on: false };
/* three takedowns: neck stab / kick to the knees then stab / shove and a pistol round. kT = when the kill lands */
const FIN_KT = { stab: 1.0, kick: 1.0, pistol: 0.9 }; /* #300 stab: the blade lands at 0.62 s, they die in your grip at 1.0 */
const finWeapon = () => FIN.v === 'pistol' ? 'pistol' : 'knife';
function finOk(e, w, behind) { return behind && e instanceof Enemy && !e.isRemote && !w.shield && settings.finishers !== 'off' && player.onGround && !player.proneOn && !FIN.on && e.hp > 0 && !e.jugg && settings.view !== 'third'; }
function finStart(e) { const P = player; const v = pick(['stab', 'kick', 'pistol']); Object.assign(FIN, { on: true, e, t: 0, done: false, side: Math.random() < 0.5 ? -1 : 1, v, kT: FIN_KT[v], shoved: false }); game.fin = true;
  e.yaw = P.yaw + Math.PI; /* they face away from you */ const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw); e.pos.set(P.pos.x + fx * 0.85, P.pos.y, P.pos.z + fz * 0.85); e.outroHold = { p: e.pos.clone(), yaw: e.yaw }; e.vel && e.vel.set(0, 0, 0);
  P.vel.set(0, 0, 0); P.protT = Math.max(P.protT || 0, game.time + 2.1); mouseL = mL = false; sfx.play('swing'); $('hud').classList.add('cine'); }
function finTick(dt) { if (!FIN.on) return; const e = FIN.e; if (game.state !== 'play' || !player.alive) return finEnd(); FIN.t += dt;
  if (FIN.v === 'kick' && !FIN.kicked && FIN.t >= 0.4) { FIN.kicked = true; e.crouchK = 1; sfx.play('land', spatial(e.pos)); camPunch.v -= 1; } /* boot to the back of the knee: they drop to a kneel */
  if (FIN.v === 'pistol' && !FIN.shoved && FIN.t >= 0.3) { FIN.shoved = true; const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw); e.outroHold = { p: e.pos.clone().add(new V3(fx * 0.6, 0, fz * 0.6)), yaw: e.yaw }; e.pos.copy(e.outroHold.p); sfx.play('swing'); } /* shove them off, step back, draw */
  if (FIN.v === 'stab' && !FIN.stabbed && FIN.t >= FIN_STAB.hit) { FIN.stabbed = true; const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw); sfx.play('stab'); camPunch.v -= 2.5; try { const nk = e.bones && e.bones.Neck ? e.bones.Neck.getWorldPosition(new V3()) : e.pos.clone().add(new V3(0, 1.5, 0)); bloodHit(nk, new V3(fx, 0.3, fz), true); bloodHit(nk, new V3(-fz, 0.2, fx), false); } catch (er) {} try { sfx.voice('pain', Object.assign({ pitch: e.vpitch || 120, vol: 0.9 }, spatial(e.pos))); } catch (er) {} }
  if (!FIN.done && FIN.t >= FIN.kT) { FIN.done = true; e.outroHold = null; const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw); game.lastBackstab = true; game.finisherKill = true;
    try { if (!e.dead) { e.protT = 0; e.damage(99999, false, { x: fx * 2.5, z: fz * 2.5 }, 'player'); } } finally { game.lastBackstab = false; game.finisherKill = false; }
    if (FIN.v === 'pistol') { try { sfx.gun('pistol', { vol: 0.9 }); } catch (er) {} if (avatar) avatar.flash && (avatar.flash.visible = true); } else if (FIN.v !== 'stab') sfx.play('stab'); try { bloodHit(e.pos.clone().add(new V3(0, 1.2, 0)), new V3(fx, 0, fz), false); } catch (er) {} medal('FINISHER', 'skill', 'knife'); camPunch.v -= 2; }
  if (FIN.t >= (FIN.v === 'stab' ? 1.95 : 1.75)) finEnd(); }
function finEnd() { if (!FIN.on) return; FIN.on = false; FIN.kicked = false; FIN.stabbed = false; if (FIN.e) FIN.e.crouchK = 0; game.fin = false; $('hud').classList.remove('cine'); if (avatar && avatar.inner) avatar.inner.rotation.x = 0; camera.fov = settings.fov; camera.updateProjectionMatrix(); if (FIN.e && !FIN.e.dead) FIN.e.outroHold = null; if (avatar) avatar.group.visible = false; }
/* the takedown camera, called from updateAvatar while FIN.on: off your shoulder, swinging slowly round the pair */
function finCam() { const P = player, e = FIN.e, st = FIN.v === 'stab', mid = new V3(lerp(P.pos.x, e.pos.x, st ? 0.62 : 0.5), P.pos.y, lerp(P.pos.z, e.pos.z, st ? 0.62 : 0.5)), fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), a = FIN.side * (st ? 1.05 + FIN.t * 0.22 : 1.25 + FIN.t * 0.35);
  const ox = fx * Math.cos(a) - fz * Math.sin(a), oz = fz * Math.cos(a) + fx * Math.sin(a), cd = st ? 1.85 - 0.25 * smooth(0, FIN_STAB.hit, FIN.t) : 2.5, want = new V3(mid.x + ox * cd, mid.y + (st ? 1.6 : 1.45), mid.z + oz * cd), piv = mid.clone().add(new V3(0, st ? 1.38 : 1.1, 0)); /* #300 the stab: tight, at neck height, pushing in to the blow */
  const dir = want.clone().sub(piv), len = dir.length(); dir.divideScalar(len); const h = raycast(piv, dir, len, false); camera.position.copy(piv).addScaledVector(dir, Math.max(0.6, Math.min(len, h.t - 0.2))); camera.lookAt(piv); camera.fov = 60; camera.updateProjectionMatrix();
  if (avatar && avatar.inner) { const T = FIN.kT, k = FIN.t < T ? Math.sin(Math.min(1, FIN.t / T) * Math.PI / 2) : Math.max(0, 1 - (FIN.t - T) / 0.6);
    if (FIN.v === 'kick') { const kick = FIN.t > 0.2 && FIN.t < 0.55 ? Math.sin((FIN.t - 0.2) / 0.35 * Math.PI) : 0; avatar.inner.rotation.x = 0.22 * k - 0.18 * kick; avatar.group.position.addScaledVector(new V3(fx, 0, fz), 0.25 * k + 0.12 * kick); }
    else if (FIN.v === 'pistol') { const sh = FIN.t < 0.3 ? Math.sin(FIN.t / 0.3 * Math.PI / 2) : Math.max(0, 1 - (FIN.t - 0.3) / 0.3); avatar.inner.rotation.x = 0.15 * sh; avatar.group.position.addScaledVector(new V3(fx, 0, fz), 0.3 * sh - 0.15 * (FIN.t > 0.3 ? 1 : 0)); }
    else { avatar.inner.rotation.x = 0.06 * k; avatar.group.position.addScaledVector(new V3(fx, 0, fz), 0.12 * k); } } }
/* #300 the neck-stab takedown, choreographed on the rigs (it used to just lean your whole body forward):
   grab — your left hand clamps over their mouth and pulls the head back; cock — the knife comes up high by your ear;
   drive — down into the side of the neck (blood, thud); hold — they clutch at the wound and sag in your grip; drop. */
const FIN_STAB = { grab: 0.18, cock: 0.42, hit: 0.62, kill: 1.0 };
function finStabK() { const t = FIN.t, S = FIN_STAB; return { grab: smooth(0, S.grab, t) * (1 - smooth(S.kill - 0.05, S.kill + 0.25, t)), cock: smooth(S.grab * 0.5, S.cock, t) * (1 - smooth(S.cock, S.hit, t)), drive: smooth(S.cock, S.hit, t) * (1 - smooth(S.kill + 0.05, S.kill + 0.45, t)), hurt: smooth(S.hit, S.hit + 0.15, t) }; }
{ const _pre = charActPre; charActPre = function (o, dt) { _pre(o, dt);
    try { if (FIN.on && FIN.v === 'stab' && o === FIN.e && o.gunHolder) { const k = finStabK().grab, g = o.gunHolder; g.rotation.x += 1.15 * k; g.position.y -= 0.28 * k; g.position.z -= 0.08 * k; o.group.updateMatrixWorld(true); return; } /* grabbed: the rifle sags */
      if (!FIN.on || FIN.v !== 'stab' || o !== avatar || !o.gunHolder) return; const K = finStabK(), s = o.rsign || 1, g = o.gunHolder;
      /* in the body's own space: +z ahead, y up; the victim's neck sits ~0.6 m ahead at ~1.5 m */
      const cock = _acV.set(0.24 * s, 1.72, 0.12), stab = _acW.set(0.06 * s, 1.42, 0.5);
      g.position.lerp(cock, K.cock).lerp(stab, K.drive); g.rotation.set(lerp(lerp(g.rotation.x, -2.3, K.cock), 1.25, K.drive), lerp(g.rotation.y, -0.5 * s, Math.max(K.cock, K.drive)), lerp(g.rotation.z, 0.35 * s, K.drive));
      o.group.updateMatrixWorld(true); } catch (e) {} }; }
{ const _post = charActPost; charActPost = function (o, dt) { _post(o, dt);
    try { if (!FIN.on || FIN.v !== 'stab' || !FIN.e) return; const K = finStabK(), e = FIN.e;
      if (o === avatar && K.grab > 0.02 && e.bones && e.bones.Head) { /* left hand over their mouth */
        const hd = e.bones.Head.getWorldPosition(new V3()), yaw = o.group.rotation.y, f = new V3(Math.sin(yaw), 0, Math.cos(yaw)), r = new V3(Math.cos(yaw), 0, -Math.sin(yaw));
        const tgt = hd.clone().addScaledVector(f, 0.1).addScaledVector(r, 0.02).add(new V3(0, -0.06, 0)); const B = o.bones.LeftHand; if (!B) return; const rest = B.getWorldPosition(new V3());
        ikArm(o, 'Left', rest.lerp(tgt, K.grab), new V3(0, -1, 0).addScaledVector(r, -0.8)); }
      if (o === e && e.bones) { const B = e.bones, back = K.grab * (1 - K.hurt * 0.5); /* head hauled back, then they clutch at the wound */
        if (B.Neck) B.Neck.rotation.x -= 0.45 * back; if (B.Head) B.Head.rotation.x -= 0.4 * back; if (B.Spine2) B.Spine2.rotation.x -= 0.18 * back;
        if (K.hurt > 0.02 && B.Neck) { const nk = B.Neck.getWorldPosition(new V3()), yaw = e.group.rotation.y, r = new V3(Math.cos(yaw), 0, -Math.sin(yaw)), f = new V3(Math.sin(yaw), 0, Math.cos(yaw));
          for (const [sd, k] of [['Left', 1], ['Right', -1]]) { const hb = B[sd + 'Hand']; if (!hb) continue; const rest = hb.getWorldPosition(new V3()), tgt = nk.clone().addScaledVector(r, 0.06 * k * (e.rsign || 1)).addScaledVector(f, 0.08).add(new V3(0, -0.02, 0));
            ikArm(e, sd, rest.lerp(tgt, K.hurt * 0.9), new V3(0, -1, 0).addScaledVector(r, 0.8 * k)); } } }
    } catch (er) {} }; }
