// ============================================================ PLAYER MOVEMENT
function accelerate(wx, wz, wishspeed, accel, cap, dt) {
  const cur = player.vel.x * wx + player.vel.z * wz;
  const add = Math.min(wishspeed, cap) - cur; if (add <= 0) return;
  const a = Math.min(accel * wishspeed * dt, add);
  player.vel.x += a * wx; player.vel.z += a * wz;
}
function ladderTick(P, fwd, dt) { /* CoD ladders: walk into one facing it to grab on; forward climbs, back descends, jump lets go; at the top you step onto the roof */
  const Ls = world && world.L.ladders; if (!Ls || !Ls.length || P.mantle) { P.onLadder = null; return false; } let l = P.onLadder;
  if (!l) { if (fwd <= 0) return false; const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
    for (const q of Ls) { const dx = P.pos.x - q.x, dz = P.pos.z - q.z, along = dx * q.nx + dz * q.nz, lat = Math.abs(-dx * q.nz + dz * q.nx); if (along > -0.05 && along < 0.8 && lat < q.w / 2 + 0.15 && P.pos.y > q.y0 - 0.3 && P.pos.y < q.y1 - 0.2 && -(fx * q.nx + fz * q.nz) > 0.35) { l = q; break; } }
    if (!l) return false; P.onLadder = l; P.ladY = P.pos.y; }
  if (keys.Space) { P.onLadder = null; P.vel.set(l.nx * 3, 2.5, l.nz * 3); P.onGround = false; return false; }
  const lat = -(P.pos.x - l.x) * l.nz + (P.pos.z - l.z) * l.nx; P.pos.x = l.x + l.nx * 0.42 - l.nz * lat * 0.9; P.pos.z = l.z + l.nz * 0.42 + l.nx * lat * 0.9;
  P.vel.set(0, 0, 0); P.sprinting = false; P.sliding = false; P.pos.y += fwd * 2.6 * dt; P.onGround = false;
  if (Math.abs(P.pos.y - P.ladY) > 0.3) { P.ladY = P.pos.y; try { sfx.step('metal', { near: true, vol: 0.5, gait: 'walk' }); } catch (e) {} }
  if (P.pos.y <= l.y0) { P.pos.y = l.y0; if (fwd < 0) { P.onLadder = null; P.onGround = true; } return true; }
  if (P.pos.y >= l.y1 - 0.05) { P.onLadder = null; P.mantle = { a: P.pos.clone(), b: new V3(l.x - l.nx * 0.85, l.y1 + 0.02, l.z - l.nz * 0.85), t: 0, dur: 0.4, peak: l.y1 + 0.35 }; }
  return true; }
function updatePlayer(dt) {
  try { perkTick(dt); } catch (e) {} try { fieldTick(dt); } catch (e) {}
  const P = player; if (!(game.time < P._pkT)) { P._pkT = game.time + 0.5; const v = perksOf(); P.lightw = v.includes('light') || game.dsT > game.time; P.coldB = v.includes('cold'); P.qfix = v.includes('quick'); P.silentP = v.includes('silent') || game.dsT > game.time; }
  if (game.outro && P.alive) { P.vel.x *= 0.85; P.vel.z *= 0.85; P.sprinting = false; moveBody(P, dt); return; }
  if (!P.alive) { P.vel.x *= 0.9; P.vel.z *= 0.9; P.stepSmooth = 0; moveBody(P, dt); return; }
  let fwd = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), str = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0); if (PRED.on || game.nukeEnd || game.fin) fwd = str = 0; /* your body waits while you fly the missile */
  if (gp.on && (gp.mx || gp.my)) { fwd = -gp.my; str = gp.mx; }
  if (TOUCH.on && (TOUCH.mx || TOUCH.my) && !(PRED.on || game.nukeEnd || game.fin)) { fwd = -TOUCH.my; str = TOUCH.mx; } /* #230 touch stick */
  try { if (zipTick(P, dt)) return; } catch (e) { P.onZip = null; }
  if (ladderTick(P, fwd, dt)) return;
  const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw);
  let wx = -sy * fwd + cy * str, wz = -cy * fwd - sy * str; const wmag = Math.min(1, Math.hypot(wx, wz)); const wl = Math.hypot(wx, wz); if (wl > 0) { wx /= wl; wz /= wl; }
  const crouchRaw = !!(keys.KeyC || (kbLocked && keys.ControlLeft));
  { /* #294 CoD: sprint gets you up — a sprint press while crouched (holding C) or prone stands you up and runs, if there's headroom; crouch stays cancelled until C is pressed again */
    const sp = !!(keys.ShiftLeft || keys.ShiftRight || (gp.on && gp.sprint)), edge = sp && !P._spUpPrev; P._spUpPrev = sp;
    if (edge && fwd > 0 && P.onGround && !P.onLadder && !P.diving && !P.downed && !P.jugg && (crouchRaw || P.proneOn) && !anyOverlap(P.pos.x, P.pos.y, P.pos.z, P.r, 1.75)) {
      if (P.proneOn) { P.proneOn = false; P.cHoldDone = true; sfx.play('switch', { vol: 0.3 }); camPunch.v += 1.2; } if (crouchRaw) P.sprOverC = true; P.cHoldT = 0; P.cHoldDone = true; }
    if (!crouchRaw) P.sprOverC = false; }
  const crouchKey = crouchRaw && !P.sprOverC;
  const speed = Math.hypot(P.vel.x, P.vel.z);
  const aimHeld = settings.adsToggle ? wst.adsOn : mouseR;
  const canRun = !P.jugg && fwd > 0 && !mouseL && !aimHeld && wst.ads < 0.3 && !crouchKey && !P.sliding, shDown = !!(keys.ShiftLeft || keys.ShiftRight);
  { const sm = settings.sprintMode; /* #258 CoD sprint behaviour: hold, toggle (tap once, runs until you stop, aim, fire or crouch) or automatic */
    if (sm === 'toggle') { if (shDown && !P.shWas) P.runLatch = true; /* a second tap is the tactical-sprint double tap, not a stop */ if (!canRun || fwd < 0.5) P.runLatch = false; P.sprinting = canRun && !!P.runLatch; }
    else if (sm === 'auto') P.sprinting = canRun && fwd > 0.5 && !(keys.AltLeft);
    else P.sprinting = canRun && shDown; P.shWas = shDown; }
  { const sh = !!(keys.ShiftLeft || keys.ShiftRight || (gp.on && gp.sprint)); P.tacCD = Math.max(0, (P.tacCD || 0) - dt); /* tactical sprint: double-tap sprint while running — faster, gun up, then a recharge */
    if (sh && !P._shPrev) { if (P.sprinting && game.time - (P._shT || -9) < 0.32 && P.tacCD <= 0 && !(P.tacT > 0)) { P.tacT = hasPerk('dtime') ? 6.0 : 3.0; sfx.play('switch', { vol: 0.4 }); } P._shT = game.time; } P._shPrev = sh;
    if (P.tacT > 0) { P.tacT -= dt; if (!P.sprinting || P.tacT <= 0) { P.tacT = 0; P.tacCD = hasPerk('dtime') ? 3.5 : 6; P.tacOut = 1; } } }
  { const W = WEAPONS[wst.cur]; if (P._wasSpr && !P.sprinting) { P.sprintOutT = { LMG: 0.34, SNIPER: 0.32, MARKSMAN: 0.3, SHOTGUN: 0.26, AR: 0.24, SMG: 0.18, PISTOL: 0.14 }[W.cat] || 0.2; if (P.tacOut) { P.sprintOutT *= 1.5; P.tacOut = 0; } P.pss = 1; } /* sprint-out: the gun has to come up before it fires; the aim settles after running */
    P._wasSpr = P.sprinting; P.sprintOutT = Math.max(0, (P.sprintOutT || 0) - dt); P.pss = Math.max(0, (P.pss || 0) - dt * 0.9); }
  if (P.sprinting) P.sprintLock = 0.14; else P.sprintLock = Math.max(0, P.sprintLock - dt);
  // slide (off: #201)
  if (SLIDE_ON && crouchKey && !P.crouchKeyPrev && P.onGround && speed > 6.2 && P.slideCD <= 0 && !P.sliding) { /* #201 sliding removed (player request): crouch while sprinting just crouches */
    P.sliding = true; P.slideT = 0.9; sfx.play('slide', { vol: 0.9 }); debris.burst(P.pos.x, P.pos.y + 0.05, P.pos.z, 10, 2.2, 0.5, 0.45, 0.38, 0.7, 0.4, P.vel.x * 0.1, 0.25, P.vel.z * 0.1); camPunch.v -= 3; const boost = Math.min(speed * 1.35 + 1, 13.5); P.vel.x *= boost / speed; P.vel.z *= boost / speed;
    sfx.play('slide'); vm.kick = 0.3;
  }
  P.crouchKeyPrev = crouchKey;
  if (P.sliding) { P.slideT -= dt; if (!crouchKey || P.slideT <= 0 || speed < 3.5) { P.sliding = false; P.slideCD = 0.5; } }
  P.slideCD -= dt;
  // crouch height
  { /* prone: X toggles (CoD's prone button; on a pad, hold B); jump also gets you up, if there's room */ const gB = !!(gp.on && gp.held && gp.held[1]); P.gpBT = gB ? (P.gpBT || 0) + dt : 0; const gpPr = gB && P.gpBT > 0.5 && !P.gpBDone; if (gpPr) { P.gpBDone = true; gp.crouch = false; } /* #303 prone from a B hold clears the crouch toggle, so the next B tap comes up to a crouch */ if (!gB) P.gpBDone = false;
    /* #194 CoD keyboard: holding crouch drops you prone; tapping crouch while prone brings you up to a crouch */
    P.cHoldT = crouchKey && P.onGround && !P.sliding && !P.proneOn && !P.onLadder ? (P.cHoldT || 0) + dt : 0; const chPr = P.cHoldT > 0.42 && !P.cHoldDone && !gB && !(gp.on && gp.crouch) && !TOUCH.on; /* #303 keyboard hold-to-prone only: a pad/touch crouch is a toggle that leaves KeyC down, and a pad B hold has its own prone timer (both firing went prone, then straight back up) */ if (chPr) P.cHoldDone = true; if (!crouchKey) P.cHoldDone = false;
    if (P.proneOn && crouchKey && !P.cPrev2 && !P.cHoldDone && !anyOverlap(P.pos.x, P.pos.y, P.pos.z, P.r, 1.1)) { P.proneOn = false; P.cHoldDone = true; if (gB) P.gpBDone = true; } P.cPrev2 = crouchKey;
    const px = !!keys.KeyX || gpPr || chPr;
    /* dolphin dive: prone while sprinting (or sliding) launches you forward and you land on your belly */
    if (px && !P.pxPrev && !P.proneOn && !P.diving && P.onGround && !P.onLadder && (P.sprinting || P.sliding) && speed > 5.5) { const f = Math.min(Math.max(speed * 1.15, 8), 10.5) / speed; P.vel.x *= f; P.vel.z *= f; P.vel.y = 3.4; P.onGround = false; P.diving = true; P.diveT = 0; P.sliding = false; P.sprinting = false; sfx.play('jump'); camPunch.v += 2; vm.kick = 0.35; }
    if (P.diving) { P.diveT += dt; P.sprinting = false; if (P.onGround && P.diveT > 0.12) { P.diving = false; P.proneOn = true; P.vel.x *= 0.35; P.vel.z *= 0.35; sfx.play('land', { vol: 1 }); camPunch.v -= 5; try { debris.burst(P.pos.x, P.pos.y + 0.05, P.pos.z, 14, 2.4, 0.5, 0.45, 0.38, 0.7, 0.4, 0, 0.3, 0); } catch (e) {} } else if (P.onLadder || P.diveT > 2.5) P.diving = false; }
    else if (px && !P.pxPrev) { if (!P.proneOn) { if (P.onGround && !P.sliding && !P.onLadder) { P.proneOn = true; sfx.play('land', { vol: 0.35 }); camPunch.v -= 2.2; P.landKick = Math.max(P.landKick || 0, 0.05); } } else if (!anyOverlap(P.pos.x, P.pos.y, P.pos.z, P.r, 1.15)) P.proneOn = false; }
    if (P.proneOn && P.jumpBuf > 0) { if (!anyOverlap(P.pos.x, P.pos.y, P.pos.z, P.r, 1.15)) P.proneOn = false; P.jumpBuf = 0; } P.pxPrev = px; if (P.proneOn) P.sprinting = false;
    P.prone = damp(P.prone || 0, P.proneOn || P.diving ? 1 : 0, P.diving ? 9 : 7, dt); }
  const wantCrouch = crouchKey || P.sliding || P.proneOn || P.diving;
  if (wantCrouch) P.crouch = Math.min(1, P.crouch + dt * 8);
  else if (P.crouch > 0) { if (!anyOverlap(P.pos.x, P.pos.y, P.pos.z, P.r, 1.75)) P.crouch = Math.max(0, P.crouch - dt * 7); }
  P.h = lerp(lerp(1.75, 1.1, P.crouch), 0.55, P.prone || 0);
  // move
  if (P.downed || MP.revT > 0) { P.sprinting = false; P.jumpBuf = 0; }
  let max = (P.downed ? 1.2 : MP.revT > 0 ? 0 : P.prone > 0.5 ? 1.25 : P.crouch > 0.5 ? (hasPerk('dtime') ? 3.9 : 3.0) : P.sprinting ? (P.tacT > 0 ? 9.4 : 7.8) : 5.8) * (WEAPONS[wst.cur].speedMul || 1) * (P.jugg ? 0.8 : 1);
  if (P.lightw) max *= 1.08; /* Lightweight */ if (P.stunT > 0) { P.stunT = Math.max(0, P.stunT - dt); max *= 1 - 0.55 * stunK(); } /* concussed */ if (P.infected && (MP.active ? MP.obj === 'inf' : BD.mode === 'inf')) max *= 1.12; /* the infected run faster */
  max *= lerp(1, 0.62, wst.ads) * cls().speed * crankMove() * (P.stimT > 0 ? 1.3 : 1) * (keys.AltLeft && !P.sprinting ? 0.6 : 1); // Alt = slow, quiet walk
  if (P.onGround) {
    const f = P.sliding ? 0.8 : 7.5;
    if (speed > 0) { const drop = (P.sliding ? speed : Math.max(speed, P.prone > 0.5 ? 0.6 : 2.5)) * f * dt; const ns = Math.max(speed - drop, 0) / speed; P.vel.x *= ns; P.vel.z *= ns; }
    if (!P.sliding && wl > 0) accelerate(wx, wz, max * Math.max(0.35, wmag), 11, max * Math.max(0.35, wmag), dt);
    if (P.sliding && wl > 0) accelerate(wx, wz, 2, 3, 2, dt);
  } else if (wl > 0) accelerate(wx, wz, max, 10, 1.0, dt);
  // jump
  P.jumpBuf -= dt; P.coyote = P.onGround ? 0.1 : P.coyote - dt;
  if (P.mantle) { const M = P.mantle; M.t += dt; const k = Math.min(1, M.t / M.dur), e = k * k * (3 - 2 * k);
    if (M.peak !== undefined) { const h = k < 0.45 ? lerp(M.a.y, M.peak, smooth(0, 0.45, k)) : lerp(M.peak, M.b.y, smooth(0.45, 1, k)); P.pos.set(lerp(M.a.x, M.b.x, e), h, lerp(M.a.z, M.b.z, e)); } // vault through: one arc over the sill
    else P.pos.set(lerp(M.a.x, M.b.x, smooth(0.35, 1, k)), lerp(M.a.y, M.b.y, Math.min(1, e * 1.5)), lerp(M.a.z, M.b.z, smooth(0.35, 1, k))); P.vel.set(0, 0, 0); if (M.crouch) P.crouch = 1;
    if (k >= 1) { P.mantle = null; P.onGround = true; } return; }
  if ((P.jumpBuf > 0 || (keys.Space && !P.onGround)) && fwd > 0.3 && !P.sliding) { // look for a ledge just ahead
    // forgiving ledge/window search: several distances ahead (up to ~1.1 m) and the direction you're moving, not just where you look
    const mvx = P.vel.x, mvz = P.vel.z, mvl = Math.hypot(mvx, mvz), lfx = -Math.sin(P.yaw), lfz = -Math.cos(P.yaw), fx = mvl > 1.5 ? (lfx * 0.5 + mvx / mvl * 0.5) : lfx, fz = mvl > 1.5 ? (lfz * 0.5 + mvz / mvl * 0.5) : lfz, fl = Math.hypot(fx, fz) || 1;
    let top = null, px = 0, pz = 0;
    for (const dd of [0.45, 0.65, 0.85, 1.1]) { const qx = P.pos.x + fx / fl * dd, qz = P.pos.z + fz / fl * dd; let t = null;
      for (const b of world.nav.bucket(qx, qz)) if (!b.dead && qx > b.x0 && qx < b.x1 && qz > b.z0 && qz < b.z1 && b.y1 > P.pos.y + 0.35 && b.y1 < P.pos.y + (P.onGround ? 1.85 : 2.1) && (t === null || b.y1 > t)) t = b.y1;
      if (t !== null) { top = t; px = qx; pz = qz; break; } }
    if (top !== null) for (const b of world.boxes) if (b.glass && !b.dead && overlapBox(b, px, top + 0.03, pz, P.r * 0.9, 1.1)) { breakPane(b.glass, true); game.shake = Math.min(1, game.shake + 0.2); }
    if (top !== null && !anyOverlap(px, top + 0.03, pz, P.r * 0.9, 1.1)) { // thin sill with room beyond (a window, a low wall): vault straight through and land on the far side
      const nfx = fx / fl, nfz = fz / fl, d0 = Math.hypot(px - P.pos.x, pz - P.pos.z); let far = 0; for (let d = d0 + 0.05; d <= d0 + 1.2; d += 0.08) { const qx = P.pos.x + nfx * d, qz = P.pos.z + nfz * d; if (!world.nav.bucket(qx, qz).some(b => !b.dead && !b.glass && qx > b.x0 && qx < b.x1 && qz > b.z0 && qz < b.z1 && b.y1 > top - 0.05 && b.y0 < top + 1.2)) { far = d; break; } } // glass doesn't count: the vault smashes it
      if (far && far - d0 < 1.0) for (const off of [0.45, 0.65, 0.9, 1.15]) { const lx = P.pos.x + nfx * (far + off), lz = P.pos.z + nfz * (far + off), hit = raycast(new V3(lx, top + 0.4, lz), new V3(0, -1, 0), 4, false), gy = top + 0.4 - hit.t;
        for (const g of world.boxes) if (g.glass && !g.dead && Math.hypot((g.x0 + g.x1) / 2 - px, (g.z0 + g.z1) / 2 - pz) < 1.4 && g.y1 > top && g.y0 < top + 1.5) breakPane(g.glass, true); // crash through the pane
        if (hit.t < 4 && gy > top - 3.2 && gy < top + 0.1 && !anyOverlap(lx, gy + 0.03, lz, P.r * 0.9, 1.7) && !anyOverlap(lx, top + 0.15, lz, P.r * 0.9, 1.0)) {
          P.mantle = { t: 0, dur: 0.42 + Math.max(0, top - P.pos.y) * 0.08 + off * 0.12, a: P.pos.clone(), b: new V3(lx, gy + 0.02, lz), peak: top + 0.12, crouch: false }; P.jumpBuf = 0; sfx.play('land', { vol: 0.35 }); vm.kick = 0.35; noise(P.pos, 6, PLAYER_T); return; } }
      const stand = !anyOverlap(px, top + 0.03, pz, P.r * 0.9, 1.75);
      P.mantle = { t: 0, dur: 0.3 + (top - P.pos.y) * 0.12, a: P.pos.clone(), b: new V3(px, top + 0.02, pz), crouch: !stand }; P.jumpBuf = 0; sfx.play('land', { vol: 0.4 }); vm.kick = 0.4; noise(P.pos, 6, PLAYER_T); return; } }
  if (P.jumpBuf > 0 && P.coyote > 0) {
    P.vel.y = 7.4 * cls().jump; P.jumpBuf = 0; P.coyote = 0; P.onGround = false;
    if (P.sliding) { P.sliding = false; P.slideCD = 0.3; }
    sfx.play('jump');
  }
  // pads
  if (P.onGround && P.ground && P.ground.pad) {
    const pd = P.ground.pad; P.vel.y = pd.vy; P.vel.x = pd.px + P.vel.x * 0.3; P.vel.z = pd.pz + P.vel.z * 0.3; P.onGround = false;
    sfx.play('pad'); sparks.burst(P.pos.x, P.pos.y + 0.2, P.pos.z, 20, 5, 0.2, 1, 0.5, 0.6, -0.3);
  }
  const vyBefore = P.vel.y, wasGround = P.onGround;
  moveBody(P, dt);
  if (!wasGround && P.onGround && vyBefore < -11.5 && !P.mantle && game.time > (P.protT || 0)) { // fall damage (≈3.2 m+; 7 m ≈ half your health, ~11 m+ (a Bazaar rooftop) deadly), loud and obvious
    const dmg = Math.round(Math.pow(-vyBefore - 11.5, 1.3) * 4.9 * hpMul()); if (dmg > 0) { damagePlayer(dmg, null, null); sfx.play('fallhurt'); game.shake = Math.min(1.2, game.shake + 0.6); showHint('FALL DAMAGE −' + dmg, '#ff6b5a'); noise(P.pos, 14, PLAYER_T); } }
  if (P.alive && P.hp < P.maxHp * 0.33) { P.brT = (P.brT || 0) - dt; if (P.brT <= 0) { P.brT = rand(1.5, 2.2); sfx.voice('breath', { self: true, vol: 0.7 }); } } // hurt: you can hear yourself breathing hard
  if (!wasGround && P.onGround && vyBefore < -5) { P.landKick = Math.min(-vyBefore * 0.008, 0.12); sfx.play('land', { vol: clamp(-vyBefore / 14, 0.3, 1) }); sfx.step(surfaceAt(P.pos.x, P.pos.y, P.pos.z), { vol: clamp(-vyBefore / 12, 0.3, 1), gait: 'sprint', near: true }); if (-vyBefore > 6) noise(P.pos, 12, PLAYER_T); }
  if (P.pos.y < -15) { const s = world.L.spawn; P.pos.set(s.x, s.y + 0.1, s.z); P.vel.set(0, 0, 0); }
  // footsteps
  if (P.onGround && !P.sliding && speed > 1.2) { P.stepAcc += speed * dt; if (P.stepAcc > (P.sprinting ? 2.7 : 2.1)) { P.stepAcc = 0; const gait = gaitOf(speed, P.crouch > 0.5, keys.AltLeft && !P.sprinting); P.gait = gait; const pk = gait === 'walk' ? paceK(speed) : 1; if (GAIT[gait].bots && !P.silentP) noise(P.pos, GAIT[gait].bots * pk, PLAYER_T); /* Dead Silence: bots don't hear your steps */ sfx.step(surfaceAt(P.pos.x, P.pos.y, P.pos.z), { vol: (gait === 'sneak' ? 0.22 : gait === 'sprint' ? 0.75 : 0.5) * (0.4 + 0.6 * pk), gait, near: true }); } } else if (speed < 1.2) P.gait = 'still';
}

