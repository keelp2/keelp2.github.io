// ---- FINISHING MOVES (CoD MW-style): a melee strike from behind on a bot that hasn't clocked you plays a short third-person
//      takedown — the camera swings out beside you, you grab and drive the blade in, they drop — then hands control back.
const FIN = { on: false };
/* three takedowns: neck stab / kick to the knees then stab / shove and a pistol round. kT = when the kill lands */
const FIN_KT = { stab: 0.72, kick: 1.0, pistol: 0.9 };
const finWeapon = () => FIN.v === 'pistol' ? 'pistol' : 'knife';
function finOk(e, w, behind) { return behind && e instanceof Enemy && !e.isRemote && !w.shield && settings.finishers !== 'off' && player.onGround && !player.proneOn && !FIN.on && e.hp > 0 && !e.jugg && settings.view !== 'third'; }
function finStart(e) { const P = player; const v = pick(['stab', 'kick', 'pistol']); Object.assign(FIN, { on: true, e, t: 0, done: false, side: Math.random() < 0.5 ? -1 : 1, v, kT: FIN_KT[v], shoved: false }); game.fin = true;
  e.yaw = P.yaw + Math.PI; /* they face away from you */ const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw); e.pos.set(P.pos.x + fx * 0.85, P.pos.y, P.pos.z + fz * 0.85); e.outroHold = { p: e.pos.clone(), yaw: e.yaw }; e.vel && e.vel.set(0, 0, 0);
  P.vel.set(0, 0, 0); P.protT = Math.max(P.protT || 0, game.time + 2.1); mouseL = mL = false; sfx.play('swing'); $('hud').classList.add('cine'); }
function finTick(dt) { if (!FIN.on) return; const e = FIN.e; if (game.state !== 'play' || !player.alive) return finEnd(); FIN.t += dt;
  if (FIN.v === 'kick' && !FIN.kicked && FIN.t >= 0.4) { FIN.kicked = true; e.crouchK = 1; sfx.play('land', spatial(e.pos)); camPunch.v -= 1; } /* boot to the back of the knee: they drop to a kneel */
  if (FIN.v === 'pistol' && !FIN.shoved && FIN.t >= 0.3) { FIN.shoved = true; const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw); e.outroHold = { p: e.pos.clone().add(new V3(fx * 0.6, 0, fz * 0.6)), yaw: e.yaw }; e.pos.copy(e.outroHold.p); sfx.play('swing'); } /* shove them off, step back, draw */
  if (!FIN.done && FIN.t >= FIN.kT) { FIN.done = true; e.outroHold = null; const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw); game.lastBackstab = true; game.finisherKill = true;
    try { if (!e.dead) { e.protT = 0; e.damage(99999, false, { x: fx * 2.5, z: fz * 2.5 }, 'player'); } } finally { game.lastBackstab = false; game.finisherKill = false; }
    if (FIN.v === 'pistol') { try { sfx.gun('pistol', { vol: 0.9 }); } catch (er) {} if (avatar) avatar.flash && (avatar.flash.visible = true); } else sfx.play('stab'); try { bloodHit(e.pos.clone().add(new V3(0, 1.2, 0)), new V3(fx, 0, fz), false); } catch (er) {} medal('FINISHER', 'skill', 'knife'); camPunch.v -= 2; }
  if (FIN.t >= 1.75) finEnd(); }
function finEnd() { if (!FIN.on) return; FIN.on = false; FIN.kicked = false; if (FIN.e) FIN.e.crouchK = 0; game.fin = false; $('hud').classList.remove('cine'); if (avatar && avatar.inner) avatar.inner.rotation.x = 0; camera.fov = settings.fov; camera.updateProjectionMatrix(); if (FIN.e && !FIN.e.dead) FIN.e.outroHold = null; if (avatar) avatar.group.visible = false; }
/* the takedown camera, called from updateAvatar while FIN.on: off your shoulder, swinging slowly round the pair */
function finCam() { const P = player, e = FIN.e, mid = new V3((P.pos.x + e.pos.x) / 2, P.pos.y, (P.pos.z + e.pos.z) / 2), fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), a = FIN.side * (1.25 + FIN.t * 0.35);
  const ox = fx * Math.cos(a) - fz * Math.sin(a), oz = fz * Math.cos(a) + fx * Math.sin(a), want = new V3(mid.x + ox * 2.5, mid.y + 1.45, mid.z + oz * 2.5), piv = mid.clone().add(new V3(0, 1.1, 0));
  const dir = want.clone().sub(piv), len = dir.length(); dir.divideScalar(len); const h = raycast(piv, dir, len, false); camera.position.copy(piv).addScaledVector(dir, Math.max(0.6, Math.min(len, h.t - 0.2))); camera.lookAt(piv); camera.fov = 60; camera.updateProjectionMatrix();
  if (avatar && avatar.inner) { const T = FIN.kT, k = FIN.t < T ? Math.sin(Math.min(1, FIN.t / T) * Math.PI / 2) : Math.max(0, 1 - (FIN.t - T) / 0.6);
    if (FIN.v === 'kick') { const kick = FIN.t > 0.2 && FIN.t < 0.55 ? Math.sin((FIN.t - 0.2) / 0.35 * Math.PI) : 0; avatar.inner.rotation.x = 0.22 * k - 0.18 * kick; avatar.group.position.addScaledVector(new V3(fx, 0, fz), 0.25 * k + 0.12 * kick); }
    else if (FIN.v === 'pistol') { const sh = FIN.t < 0.3 ? Math.sin(FIN.t / 0.3 * Math.PI / 2) : Math.max(0, 1 - (FIN.t - 0.3) / 0.3); avatar.inner.rotation.x = 0.15 * sh; avatar.group.position.addScaledVector(new V3(fx, 0, fz), 0.3 * sh - 0.15 * (FIN.t > 0.3 ? 1 : 0)); }
    else { avatar.inner.rotation.x = 0.22 * k; avatar.group.position.addScaledVector(new V3(fx, 0, fz), 0.25 * k); } } }
