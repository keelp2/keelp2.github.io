// ============================================================ VIEWMODEL & CAMERA
const vm = { kick: 0, swayX: 0, swayY: 0, bob: 0, flashT: 0, sprint: 0, lx: 0, ly: 0, lvx: 0, lvy: 0, mx: 0, mz: 0, vy: 0, adsPrev: 0, adsArc: 0 };
function deathCam(t) { // knees buckle, then the body tips over sideways and hits the ground
  const P = player; if (P.fallSide === undefined || t < 0.05) P.fallSide = Math.random() < 0.5 ? 1 : -1;
  const k1 = smooth(0, 0.35, t), k2 = smooth(0.25, 0.95, t), bounce = t > 0.95 && t < 1.25 ? Math.sin((t - 0.95) / 0.3 * Math.PI) * 0.05 : 0;
  camera.position.y -= k1 * 0.55 + k2 * (P.h - 0.9) - bounce; camera.position.x += Math.cos(P.yaw) * P.fallSide * 0.35 * k2; camera.position.z -= Math.sin(P.yaw) * P.fallSide * 0.35 * k2;
  camera.rotation.z += P.fallSide * (0.15 * k1 + 1.15 * k2); camera.rotation.x += 0.35 * k1 - 0.1 * k2;
}
function spectCam(dt) { /* Search & Destroy: out for the round — watch a living teammate over the shoulder; click for the next one */
  const sd = (!MP.active && game.mode === 'botdm' && (BD.mode === 'sd' || BD.mode === 'gf')) || (MP.active && MP.obj === 'sd'); if (!sd || (game.deadT || 0) < 3 || game.potg) { game.specOn = false; return; }
  const mates = [...enemies.filter(e => !e.dead && e.group && isAlly(PLAYER_T, e)), ...remoteList.filter(r => !r.dead && r.group && isAlly(PLAYER_T, r))]; if (!mates.length) { game.specOn = false; return; }
  const click = mouseL && !game.specClk; game.specClk = mouseL; if (click) game.specI = (game.specI || 0) + 1; const e = mates[(game.specI || 0) % mates.length];
  if (!game.specOn || game.specE !== e) { game.specOn = true; game.specE = e; showHint('SPECTATING ' + (e.name || 'TEAMMATE').toUpperCase() + (mates.length > 1 ? ' · CLICK: NEXT' : ''), '#9fd0ff'); }
  const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw), rx = fz, rz = -fx, piv = new V3(e.pos.x, e.pos.y + 1.7, e.pos.z), want = piv.clone().add(new V3(-fx * 2.6 + rx * 0.55, 0.25, -fz * 2.6 + rz * 0.55)), d = want.clone().sub(piv), l = d.length(); d.divideScalar(l);
  const h = raycast(piv, d, l + 0.3, false), k = Math.max(0.4, Math.min(l, h.t - 0.25)); const at = piv.clone().addScaledVector(d, k); game.specP = game.specP ? game.specP.lerp(at, 1 - Math.exp(-dt * 10)) : at;
  camera.position.copy(game.specP); camera.lookAt(e.pos.x + fx * 8, e.pos.y + 1.4 + Math.sin(e.aimPitch || 0) * 8, e.pos.z + fz * 8); }
function updateCamera(dt) {
  const P = player, w = WEAPONS[wst.cur];
  P.stepSmooth = damp(P.stepSmooth, 0, 16, dt); P.landKick = damp(P.landKick, 0, 9, dt);
  const speed = Math.hypot(P.vel.x, P.vel.z);
  if (P.onGround && !P.sliding && speed > 0.5) P.bob += dt * speed * 1.55;
  const bobAmt = P.onGround && !P.sliding ? clamp(speed / 6, 0, 1.4) : 0;
  const by = Math.abs(Math.sin(P.bob)) * 0.045 * bobAmt * (1 - wst.ads * 0.8);
  const strafe = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  P.slK = damp(P.slK || 0, P.sliding ? 1 : 0, P.sliding ? 12 : 6, dt);
  P.tilt = damp(P.tilt, P.sliding ? 0.11 : -strafe * 0.012, 9, dt);
  recoil.p = damp(recoil.p, 0, wst.sinceShot > 0.06 ? 9 : 2, dt); recoil.y = damp(recoil.y, 0, 7, dt);
  game.shake = Math.max(0, game.shake - dt * 1.6);
  const sh = game.shake * game.shake * 0.05 * ({ reduced: 0.5, minimal: 0.15 }[settings.shakeK] || 1); /* #243 Settings › Camera shake */
  let breathe = 0, breatheY = 0;
  { const hold = (keys.ShiftLeft || keys.ShiftRight) && w.scope && wst.ads > 0.9; if (P.breath === undefined) P.breath = 1; /* hold breath: ~4 s steady, then the sway gets worse until you recover */
    if (hold && P.breath > 0 && !(P.breathOut > 0)) { P.breath = Math.max(0, P.breath - dt / 4); if (P.breath <= 0) { P.breathOut = 2.5; sfx.voice('breath', { self: true, vol: 0.9 }); } } else P.breath = Math.min(1, P.breath + dt / 3); P.breathOut = Math.max(0, (P.breathOut || 0) - dt);
    if (w.scope && wst.ads > 0.9) { const k = P.breathOut > 0 ? 1.9 : hold && P.breath > 0 ? 0.15 : 1; breathe = Math.sin(game.time * 1.3) * 0.004 * k; breatheY = Math.sin(game.time * 0.9) * 0.003 * k; }
    if (P.pss > 0 && !P.sprinting) { breathe += Math.sin(game.time * 6.5) * 0.005 * P.pss * (1 - wst.ads * 0.4); breatheY += Math.sin(game.time * 8.3) * 0.004 * P.pss * (1 - wst.ads * 0.4); } }
  { /* #199 prone like CoD: crawling (moving while prone) lowers the gun and rocks the view side to side with each pull; you can't fire mid-crawl; looking down is limited */
    const crawling = (P.prone || 0) > 0.8 && P.onGround && speed > 0.35; P.crawlK = damp(P.crawlK || 0, crawling && wst.ads < 0.5 ? 1 : 0, crawling ? 6 : 9, dt); if (crawling) P.crawlPh = (P.crawlPh || 0) + dt * speed * 4.2;
    P.proneRoll = Math.sin(P.crawlPh || 0) * 0.035 * (P.crawlK || 0); if ((P.prone || 0) > 0.6) P.pitch = Math.max(P.pitch, -0.55); }
  camera.position.set(P.pos.x, P.pos.y + P.h - 0.12 + P.stepSmooth + by - P.landKick - P.slK * 0.2 + (P.sliding ? rand(-1, 1) * 0.0035 * Math.min(1, speed / 9) : 0), P.pos.z); /* sliding: lower, and the ground buzzes through the camera */
  camera.rotation.set(clamp(P.pitch + recoil.p + rand(-sh, sh) + breatheY - (P.revK || 0) * 0.55 - (vm.mant || 0) * 0.07, -1.55, 1.55), P.yaw + recoil.y + rand(-sh, sh) + breathe, P.tilt + camPunch.x * 0.02 + (P.dnK || 0) * 0.22 + (P.proneRoll || 0)); if (P.stunT > 0) { const k = stunK(); camera.rotation.z += Math.sin(game.time * 2.3) * 0.06 * k; camera.rotation.x += Math.sin(game.time * 1.7) * 0.025 * k; camera.rotation.y += Math.sin(game.time * 1.3) * 0.02 * k; } /* stun wobble */
  if (P.dnK) camera.position.y -= P.dnK * 0.55; if (P.revK) camera.position.y -= P.revK * 0.45; // downed: on the ground, tilted · reviving: kneel over them
  if (!P.alive) deathCam(game.state === 'dying' ? 1.6 - game.dieT : (game.deadT || 0)); if (!P.alive) spectCam(dt); else game.specOn = false; { const on = !!game.specOn; if (game._specCls !== on) { game._specCls = on; const H = $('hud'), B = $('blood'); if (H) H.classList.toggle('specmode', on); if (B) B.classList.toggle('specmode', on); } }
  if (game.nukeEnd && !game.outro && NUKE.gz) nukeCam(); else outroCam();
  const pipOn = pipActive(w), zoom = lerp(1, adsZoomOf(w), wst.ads) * (typeof SS !== 'undefined' && SS.on ? 4 : 1); /* the view zooms exactly as much as the full-screen scope did; the lens magnifies further */
  const base = settings.fov + (P.sprinting ? (P.tacT > 0 ? 10 : 6) : 0) + (P.sliding ? 8 : 0) + (wst.lock ? 7 : 0) + (P.abFx && P.abFx.k === 'dash' && P.abFx.t > 0 ? 14 * P.abFx.t / P.abFx.t0 : 0) + (P.stimT > 0 ? 2 : 0); /* dash surges the view; adrenaline widens it a touch */ // melee lunge surges the view forward
  const fovT = 2 * Math.atan(Math.tan(base * Math.PI / 360) / zoom) * 180 / Math.PI;
  camera.fov = damp(camera.fov, fovT, 14, dt); camera.updateProjectionMatrix();
  sky.position.copy(camera.position); if (stars) stars.position.copy(camera.position); skyMat.uniforms.cloudT.value += 1 / 60; /* #325 clouds drift */
  // viewmodel
  const hip = w.hip, ap = w.adsPos, a = wst.ads;
  /* inertia: the gun is a mass on a spring — it lags a turn, overshoots a little and settles (heavier guns lag more) */
  { const heavy = w.cat === 'LMG' ? 1.35 : w.cat === 'SNIPER' ? 1.2 : w.cat === 'PISTOL' ? 0.7 : 1, inv = 1 / Math.max(dt, 1e-3);
    const tx = clamp(-mdx * 0.00045 * heavy, -0.06, 0.06), ty = clamp(mdy * 0.00045 * heavy, -0.06, 0.06), K = 190 / heavy, Dm = 2 * Math.sqrt(K) * 0.62;
    const n = Math.min(24, Math.ceil(dt * 120)), h = dt / n; /* fixed sub-steps: stable through frame hitches */
    for (let i = 0; i < n; i++) { vm.lvx += ((tx - vm.lx) * K - vm.lvx * Dm) * h; vm.lx += vm.lvx * h; vm.lvy += ((ty - vm.ly) * K - vm.lvy * Dm) * h; vm.ly += vm.lvy * h; } vm.swayX = vm.lx; vm.swayY = vm.ly; mdx = mdy = 0;
    /* movement: the gun trails your velocity (in view space) and settles when you stop */
    const cy = Math.cos(P.yaw), sy = Math.sin(P.yaw), right = P.vel.x * cy - P.vel.z * sy, fwd = -P.vel.x * sy - P.vel.z * cy;
    vm.mx = damp(vm.mx, clamp(-right * 0.0035, -0.025, 0.025), 6, dt); vm.mz = damp(vm.mz, clamp(fwd * 0.0022, -0.02, 0.02), 5, dt);
    vm.vy = damp(vm.vy, P.onGround ? 0 : clamp(-P.vel.y * 0.006, -0.03, 0.03), 8, dt); /* lifts as you fall, dips as you jump */
    const da = (wst.ads - vm.adsPrev) * inv; vm.adsPrev = wst.ads; vm.adsArc = damp(vm.adsArc, clamp(da * 0.04, -0.12, 0.12), 14, dt); } /* the gun rolls in an arc up to the eye */
  vm.kick = damp(vm.kick, 0, 14, dt);
  for (let i = 0; i < 4; i++) { const ac = -260 * spring.x[i] - 20 * spring.v[i]; spring.v[i] += ac * dt; spring.x[i] += spring.v[i] * dt; }
  { const ac = -160 * camPunch.x - 14 * camPunch.v; camPunch.v += ac * dt; camPunch.x += camPunch.v * dt; }
  vm.sprint = damp(vm.sprint, P.sprinting ? 1 : 0, 10, dt); vm.tac = damp(vm.tac || 0, P.tacT > 0 && P.sprinting ? 1 : 0, 9, dt);
  { const M = P.mantle, tgt = M ? Math.sin(Math.min(1, M.t / M.dur) * Math.PI) : 0; vm.mant = damp(vm.mant || 0, tgt, 18, dt); } /* mantle: the gun swings down and out of the way while your free hand plants on the ledge */
  const sw = (1 - a * 0.9) * (P.mounted ? 0.25 : 1); vm.mnt = damp(vm.mnt || 0, P.mounted ? 1 : 0, 10, dt);
  const idle = (1 - Math.min(1, bobAmt)) * (1 - a), it = game.time; /* standing still: a slow breathing drift */
  let x = lerp(hip[0], ap[0], a) + vm.swayX * sw + Math.sin(P.bob) * 0.012 * bobAmt * sw + vm.mx * sw + Math.sin(it * 0.9) * 0.0016 * idle;
  let y = lerp(hip[1], ap[1], a) + vm.swayY * sw - by * 0.3 - P.landKick * 0.5 - vm.sprint * 0.05 + vm.tac * 0.07 - vm.mnt * 0.008 - vm.mant * 0.11 + vm.vy * sw + Math.sin(it * 1.4) * 0.0012 * idle - Math.abs(vm.adsArc) * 0.06;
  const vmM = vmModels[wst.cur], pull = pipOn && vmM && vmM.pipEye !== undefined ? Math.max(0, -(ap[2] - vmM.pipEye) - 0.05) : 0; /* ACOG: bring the eyepiece to 7.5 cm from the eye (never past it), so the magnified lens fills much of the screen */
  let z = lerp(hip[2], ap[2] + pull, a) + vm.kick * 0.06 + vm.mz * sw;
  let rx = vm.kick * 0.12 * (1 - a * 0.6) - vm.sprint * 0.25 + vm.tac * 1.25 - vm.mant * 0.55 - vm.swayY * 1.2 * sw + vm.vy * 1.5 * sw, ry = vm.sprint * 0.55 + vm.swayX * 2 * sw, rz = vm.sprint * 0.25 + vm.mant * 0.7 + P.tilt * 2 + vm.swayX * 1.4 * sw + vm.mx * 2.2 * sw + Math.sin(P.bob * 0.5) * 0.018 * bobAmt * sw + vm.adsArc; /* roll into turns and strafes; a figure-8 walk */
  { /* per-family sprint carry and fire kick (CoD: pistols held up by the chest, belt-fed slung low across the body, shotguns and snipers thump back, SMGs buzz) */
    const st = rlStyle(w), sp = vm.sprint * (1 - a), K = vm.kick * (1 - a * 0.7);
    if (st === 'pistol') { rx += sp * 0.62; ry -= sp * 0.5; rz -= sp * 0.15; y += sp * 0.06; x -= sp * 0.03; rx += K * 0.1; }
    else if (st === 'belt') { ry += sp * 0.2; rz += sp * 0.12; y -= sp * 0.035; rx -= sp * 0.08; }
    else if (st === 'launcher') { rx += sp * 0.3; ry -= sp * 0.3; y += sp * 0.03; }
    if (w.cat === 'SHOTGUN' || w.cat === 'SNIPER') { z += K * 0.035; rx += K * 0.06; } else if (w.cat === 'SMG') { x += Math.sin(game.time * 90) * K * 0.002; } }
  if (pipOn && a > 0.2) z = Math.min(z, lerp(hip[2], ap[2] + pull, a) + 0.004); /* #186 a 3x optic never kicks back into your eye: the eyepiece went through the near clip and the screen showed the scope body (black) on every shot */
  if (P.slK > 0.01) { const k = P.slK * (1 - a * 0.85); rz += 0.42 * k; ry -= 0.1 * k; rx += 0.06 * k; x -= 0.035 * k; y -= 0.025 * k; z += 0.03 * k; } /* slide: gun canted over, tucked in to the body */
  if (wst.reloading) {
    const p = 1 - wst.reloadT / wst.reloadTotal, k = Math.sin(Math.PI * clamp(p, 0, 1));
    if (w.shell) { const bump = Math.sin(clamp((p - 0.35) / 0.4, 0, 1) * Math.PI); rx -= 0.24 - bump * 0.09; rz += 0.38; ry += 0.12; y -= 0.045 - bump * 0.018; x -= 0.03; } // rolled over, thumbing each shell in
    else { const e = (a, b) => smooth(a, b, p), C = w.cat, roll = C === 'PISTOL' ? 0.3 : C === 'LMG' ? 0.36 : 0.42, pitch = C === 'PISTOL' ? 0.16 : C === 'LMG' ? 0.1 : 0.13;
      const tilt = e(0, 0.14) * (1 - e(0.84, 1)), out = e(0.16, 0.26) * (1 - e(0.26, 0.4)), seat = e(0.52, 0.62) * (1 - e(0.62, 0.72)), rack = wst.rlEmpty ? e(0.72, 0.79) * (1 - e(0.82, 0.92)) : 0;
      /* CoD framing: cant clockwise about the bore so the mag well turns to the support hand, muzzle a touch up, gun drawn in toward the centre and kept in view */
      rz += -tilt * roll + rack * 0.3; rx += tilt * pitch + out * 0.06 - seat * 0.1 + Math.sin(p * 19) * 0.006 * tilt; ry += tilt * 0.09 - rack * 0.1; // present the mag well -> drop -> seat -> rack
      x -= tilt * 0.055 - rack * 0.02; y += tilt * 0.012 - out * 0.018 - seat * 0.022; z += tilt * 0.03 + rack * 0.035 - seat * 0.012;
      /* per-family choreography on top of the shared beats */
      const st = rlStyle(w), ins = e(0.42, 0.52) * (1 - e(0.6, 0.7));
      if (st === 'ak') { rx += ins * 0.07; rz += ins * 0.08 + rack * 0.55; x += rack * 0.03; y += rack * 0.01; } // rock the mag in front-first; reach over to the right-side charging handle
      else if (st === 'bullpup') { rz -= tilt * 0.12; x += tilt * 0.045; z += tilt * 0.05; ry -= tilt * 0.06; } // mag well is behind the grip: bring the butt forward and roll it over
      else if (st === 'belt') { rz += tilt * 0.26; rx += tilt * 0.22; y -= tilt * 0.03; z += tilt * 0.02; } // lid up: muzzle high, top cover toward you
      else if (st === 'bolt') { rz += rack * 0.5; x += rack * 0.035; ry -= rack * 0.06; } // the bolt is worked on the right side
      else if (st === 'pistol') { rz += tilt * 0.08; rx -= tilt * 0.04; y += tilt * 0.01; rz += rack * 0.2; } // a quick cant; slide release with the thumb
      else if (st === 'launcher') { rz += tilt * 0.36; rx -= tilt * 0.3; z += tilt * 0.05; y += tilt * 0.02; } // tip the tube down and load the rocket from the front
      else { rx += seat * 0.04; } // AR: straight in, palm slap, bolt release on empty
    }
  }
  { /* weapon inspect: roll it over to look down the left side, flip to the right side and top, settle back. Anything you do cancels it */
    if (wst.inspT > 0) { wst.inspT -= dt; if (mouseL || mouseR || wst.reloading || wst.switchT > 0 || P.sprinting || ng.on || !P.alive) wst.inspT = 0; }
    vm.insp = damp(vm.insp || 0, wst.inspT > 0 ? 1 : 0, wst.inspT > 0 ? 7 : 11, dt);
    if (vm.insp > 0.001) { const T = 3.2, p = clamp(1 - Math.max(0, wst.inspT) / T, 0, 1), e = (a, b) => smooth(a, b, p), k = vm.insp, side = e(0.05, 0.3) * (1 - e(0.42, 0.62)), flip = e(0.48, 0.66) * (1 - e(0.82, 0.98));
      const heavy = w.cat === 'LMG' || w.cat === 'SNIPER' ? 0.7 : 1, pist = w.cat === 'PISTOL';
      rz += k * (side * 0.95 - flip * 0.5) * heavy; ry += k * (side * 0.55 - flip * 0.18) * heavy; rx += k * (side * 0.12 - flip * 0.12 + Math.sin(p * 9) * 0.01);
      x -= k * (side * 0.07 - flip * 0.02) * (pist ? 0.6 : 1); y += k * (side * 0.035 + flip * 0.015); z -= k * (side * 0.03 - flip * 0.03) * (pist ? 0.5 : 1);
      /* a family-specific check between the two looks: mag check, press check, bolt check, lid peek, port check, tube check */
      const chk = k * e(0.28, 0.34) * (1 - e(0.44, 0.5)), st = rlStyle(w); vm.inspChk = chk;
      if (st === 'pistol') { rx += chk * 0.35; rz -= chk * 0.25; y += chk * 0.02; }
      else if (st === 'bolt') { rz += chk * 0.45; x += chk * 0.02; }
      else if (st === 'belt') { rx += chk * 0.3; rz -= chk * 0.3; }
      else if (st === 'launcher') { rx += chk * 0.25; ry -= chk * 0.2; }
      else if (w.cat === 'SHOTGUN') { rz += chk * 0.6; ry += chk * 0.1; }
      else { rz -= chk * 0.35; rx -= chk * 0.08; y -= chk * 0.01; } } else vm.inspChk = 0; } /* the flip shows the ejection side and top without swinging the stock into your face */
  if (wst.switchT > 0) { const k = wst.switchT / w.swap; y -= k * 0.35; rx -= k * 0.6; }
  if (P.revK) { y -= P.revK * 0.32; rx -= P.revK * 0.7; rz += P.revK * 0.5; x += P.revK * 0.08; } // gun lowered aside while you work on a teammate
  if (!P.alive) y -= 0.5;
  z += spring.x[0] * 0.045; rx += spring.x[1] * 0.012; ry += spring.x[2] * 0.012; rz += spring.x[3] * 0.012;
  if (w.id === 'knife') { rx += 0.32; rz += 0.3; y += 0.015; } /* #300 at rest the blade angles up and out, readable past the fist (it hid straight behind it) */
  if (w.melee && wst.swingT > 0) { const p = 1 - wst.swingT / (wst.swingDur || w.swing), k = Math.sin(Math.min(1, p / 0.7) * Math.PI);
    if (w.id === 'knife' || w.id === 'sword' || wst.stab) { const S = wst.side || 1, e = (a, b) => smooth(a, b, p);
      if (wst.stab) { const wind = e(0, 0.14) * (1 - e(0.14, 0.24)), th = e(0.1, 0.26) * (1 - e(0.48, 1)); // thrust straight at the target
        z += 0.07 * wind - 0.34 * th; y += 0.03 * wind + 0.04 * th; x -= 0.1 * th; rx += -0.3 * wind + 0.12 * th; ry += 0.35 * th; rz -= 0.25 * th; knifeTrail(S, 0); }
      else { const wind = e(0, 0.16) * (1 - e(0.16, 0.26)), cut = e(0.12, 0.3), rec = e(0.42, 1), a = cut * (1 - rec); // wind up, rip across, recover
        const arc = Math.sin(Math.PI * clamp(cut, 0, 1)) * (1 - rec); /* #300 CoD slash: cocked high by the right ear, then a diagonal rip through the middle of the screen to low left */
        x += S * (0.11 * wind - 0.42 * a); y += 0.11 * wind - 0.07 * a + 0.09 * arc + 0.04 * rec * (1 - rec); z += -0.06 * wind - 0.2 * a; rz += S * (0.65 * wind - 1.3 * a); ry += S * (-0.35 * wind + 1.15 * a); rx += -0.3 * wind + 0.38 * a;
        knifeTrail(S, p > 0.12 && p < 0.42 ? Math.sin((p - 0.12) / 0.3 * Math.PI) : 0); } }
    else if (w.shield) { const sh = Math.sin(Math.min(1, p / 0.55) * Math.PI); z -= 0.2 * sh; x += 0.06 * sh; ry -= 0.25 * sh; y += 0.03 * sh; }
    else if (w.id === 'pan') { rx += -1.2 + Math.min(1, p / 0.45) * 2.0 - (p > 0.45 ? (p - 0.45) * 1.5 : 0); y += 0.12 * (1 - p); z -= k * 0.1; }
    else { ry += 1.1 - Math.min(1, p / 0.6) * 2.4; x += 0.15 - Math.min(1, p / 0.6) * 0.35; rz += 0.6 * k; z -= k * 0.08; } }
  else if (w.melee && !w.shield) { rx += 0.25; ry += 0.3; rz -= 0.2; }
  if (wst.boltT > 0) { const bm = vmModels[wst.cur]; const cyc = 60 / w.rpm, p = 1 - wst.boltT / cyc, k = p > 0.25 && p < 0.75 ? Math.sin((p - 0.25) / 0.5 * Math.PI) : 0;
    if (bm && bm.bolt) bm.bolt.position.z = k * 0.08; rz -= k * 0.25; y -= k * 0.03; }
  { const L = abilityVMLower(); if (L) { y -= 0.14 * L; x += 0.05 * L; rx -= 0.35 * L; rz -= 0.2 * L; } } /* the gun dips while you stim / plate up */
  { const k = TS.k * (1 - wst.ads); if (k > 0.001) { x -= 0.075 * k; y += 0.025 * k; z += 0.02 * k; rz += 0.72 * k; ry -= 0.04 * k; } } /* #146 tactical stance: the gun cants over */
  { const P = player, k = P.crawlK || 0; if (k > 0.001) { const c = Math.sin(P.crawlPh || 0); x += 0.07 * k + 0.025 * c * k; y -= 0.11 * k + 0.02 * Math.abs(c) * k; z += 0.06 * k; rx -= 0.42 * k; ry += 0.55 * k; rz -= 0.5 * k + 0.08 * c * k; } } /* #199 CoD crawl: the gun comes off target and swings with each pull */
  vmRoot.position.set(x, y, z); vmRoot.rotation.set(rx, ry, rz);
  { const bm = vmModels[wst.cur]; if (bm && bm.belt && inv[wst.cur]) beltTick(bm, dt, inv[wst.cur].mag); }
  const m = vmModels[wst.cur];
  if (m.pump) { wst.pumpT = Math.max(0, wst.pumpT - dt); const k = wst.pumpT > 0 ? Math.sin((1 - wst.pumpT / 0.45) * Math.PI) : 0; m.pump.position.z = k * 0.07; }
  m.slideT = Math.max(0, (m.slideT || 0) - dt * 14);
  if (m.warhead) m.warhead.visible = inv[wst.cur].mag > 0 || (wst.reloading && wst.reloadT < wst.reloadTotal * 0.45);
  if (m.slide) m.slide.position.z = (inv[wst.cur].mag === 0 ? 1 : Math.max(m.slideT, (vm.inspChk || 0) * 0.55)) * 0.028; // slide locks back on empty; press check on inspect
  if (m.cyl) { m.cylRot = damp(m.cylRot || 0, m.cylTarget || 0, 18, dt); m.cyl.rotation.z = m.cylRot; }
  if (m.act) { const A = m.act, empty = inv[wst.cur].mag === 0 && !wst.reloading; if (m.slideT > 0.5) A.open = true; /* model units are cm, muzzle toward -z: back = +z */
    if (A.bolt) A.bolt.o.position.z = A.bolt.p.z + (empty ? 1 : m.slideT) * 3.2; /* bolt locks back on empty */
    if (A.dust) A.dust.o.rotation.z = A.dust.r.z + (A.open ? 1.5 : 0);
    if (A.trig) A.trig.o.rotation.x = A.trig.r.x - m.slideT * 0.35;
    if (A.ch) { let pull = 0; if (wst.reloading && wst.rlEmpty) { const p = 1 - wst.reloadT / wst.reloadTotal; pull = smooth(0.77, 0.81, p) * (1 - smooth(0.83, 0.86, p)); } A.ch.o.position.z = A.ch.p.z + pull * 7; } }
  if (m.mag) { let my = 0; if (wst.reloading && !w.shell) { const p = 1 - wst.reloadT / wst.reloadTotal; my = p < 0.14 ? 0 : p < 0.3 ? (p - 0.14) / 0.16 : p < 0.42 ? 1 : p < 0.62 ? 1 - (p - 0.42) / 0.2 : 0;
      if (wst.rlEmpty && p >= 0.14 && !m.dropped) { m.dropped = true; dropMag(m); } if (wst.rlEmpty && p > 0.14 && p < 0.42) my = 1; } /* an empty mag falls free; the hand comes back with a fresh one */
    if (!wst.reloading) m.dropped = false; m.mag.position.y = -my * 0.22 - (!wst.reloading && /^(ar|ak|bullpup)$/.test(rlStyle(w)) ? (vm.inspChk || 0) * 0.05 : 0); m.mag.visible = my < 0.95;
    { const st = rlStyle(w), rk = (st === 'ak' ? 0.32 : st === 'bullpup' ? 0.12 : st === 'pistol' ? 0 : 0.06) * (wst.reloading ? Math.min(1, my * 1.6) : 0); /* the new mag goes in at an angle and rocks home about its front lip */
      if (!m.magTop) m.magTop = new V3();
      m.mag.rotation.x = rk; const T = m.magTop, c = Math.cos(rk), s = Math.sin(rk); m.mag.position.y += T.y - (T.y * c - T.z * s); m.mag.position.z = T.z - (T.y * s + T.z * c); } }
  reloadHand(m, w, dt); if (m.arms) armsPose(m); if (m.twin && m.twin.arms) armsPose(m.twin); tickDroppedMags(dt);
  updateCasings(dt);
  vm.flashT -= dt; if (vm.flashT <= 0) { m.flash.visible = false; if (m.twin) m.twin.flash.visible = false; if (m.flame) m.flame.visible = false; }
  muzzleLight.intensity = Math.max(0, muzzleLight.intensity - dt * 600);
  m.g.visible = !(w.scope && !pipOn && a > 0.92); /* a 3× optic never blacks out the screen like a sniper scope: without the lens render you look through the sight body */ if (m.pip) for (const o of m.pip) o.visible = pipOn && a > 0.05;
  { const wf = { wide: 68, widest: 76 }[settings.wfov] || 60; if (vmCam.fov !== wf) { vmCam.fov = wf; vmCam.updateProjectionMatrix(); } } /* #241 Settings › Weapon field of view */ updateNadeVM(dt); vmLightTick(dt);
}


/* The support hand during a reload: off the handguard to the magazine, down with it (or down to the pouch when the empty one drops free),
   back up with a fresh one, seat it and slap it home, then — on an empty mag — over the top to rack the charging handle / slide, and back.
   Shotguns: the hand leaves the pump for each shell and thumbs it into the loading port. */
const _rh = new V3(), _rh2 = new V3();
const RLSTYLE = { ak: 'ak', rpk: 'ak', krig: 'ak', bullpup: 'bullpup', p90: 'bullpup', lmg: 'belt', mg: 'belt', sniper: 'bolt', bolt: 'bolt', lee: 'bolt', rpg: 'launcher' };
function rlStyle(w) { return RLSTYLE[w.id] || (w.cat === 'PISTOL' ? 'pistol' : w.cat === 'LAUNCHER' ? 'launcher' : 'ar'); }
function reloadHand(m, w, dt) { const LH = m.lhand; if (!LH) return; _rh.set(0, 0, 0);
  if (wst.reloading && m.lrest) { const p = 1 - wst.reloadT / wst.reloadTotal, e = (a, b) => smooth(a, b, p);
    if (w.shell && m.portPt) { const k = Math.sin(clamp((p - 0.08) / 0.8, 0, 1) * Math.PI); _rh.subVectors(m.portPt, m.lrest).multiplyScalar(k); _rh.y -= 0.05 * Math.sin(clamp(p / 0.45, 0, 1) * Math.PI) * (p < 0.45 ? 1 : 0); }
    else if (m.magPt) { const toMag = _rh2.subVectors(m.magPt, m.lrest), grab = e(0.04, 0.15), back = e(0.64, 0.74), my = m.mag ? -m.mag.position.y : 0;
      _rh.copy(toMag).multiplyScalar(grab * (1 - back)); _rh.y -= my * (1 - back) + (wst.rlEmpty ? e(0.15, 0.3) * (1 - e(0.42, 0.62)) * 0.2 : 0) * (1 - back); /* follow the mag down, or reach for the pouch */
      _rh.z += 0.02 * e(0.3, 0.42) * (1 - e(0.42, 0.55)); _rh.y += 0.012 * Math.sin(clamp((p - 0.6) / 0.08, 0, 1) * Math.PI); /* palm slap */
      if (wst.rlEmpty && m.rackPt) { const go = e(0.68, 0.76) * (1 - e(0.86, 0.95)), pull = e(0.77, 0.81) * (1 - e(0.83, 0.86)); _rh.addScaledVector(_rh2.subVectors(m.rackPt, m.lrest), go); _rh.z += pull * 0.045; _rh.y += go * 0.02; } } }
  if (m.pump && !wst.reloading) _rh.z += m.pump.position.z; /* #185 the support hand rides the pump */
  const o = m.lhOff || (m.lhOff = new V3()); o.x = damp(o.x, _rh.x, 30, dt); o.y = damp(o.y, _rh.y, 30, dt); o.z = damp(o.z, _rh.z, 30, dt);
  if (!m.lrest) return; /* swing the forearm from the elbow so the hand lands on the target without the sleeve sweeping past the camera */
  const S = _rhS.copy(m.lrest).add(_rhE), T = _rh2.copy(m.lrest).add(o); _rhQ.setFromUnitVectors(_rhA.subVectors(m.lrest, S).normalize(), _rhB.subVectors(T, S).normalize());
  LH.quaternion.copy(_rhQ); LH.position.copy(T).sub(_rhA.copy(m.lrest).applyQuaternion(_rhQ)); }
const _rhS = new V3(), _rhE = new V3(-0.16, -0.25, 0.42), _rhA = new V3(), _rhB = new V3(), _rhQ = new THREE.Quaternion();
const dropped = [];
function dropMag(m) { if (!m.mag) return; const c = m.mag.clone(); m.g.add(c); c.position.copy(m.mag.position); dropped.push({ o: c, vy: -0.4, vz: 0.15, t: 0, spin: 2 + Math.random() * 2 }); }
function tickDroppedMags(dt) { for (let i = dropped.length - 1; i >= 0; i--) { const d = dropped[i]; d.t += dt; d.vy -= 9.8 * dt; d.o.position.y += d.vy * dt; d.o.position.z += d.vz * dt; d.o.rotation.x += d.spin * dt;
  if (d.t > 0.9) { d.o.parent && d.o.parent.remove(d.o); dropped.splice(i, 1); } } }
function startInspect() { const w = WEAPONS[wst.cur]; if (settings.inspect === 'off' || w.melee || wst.reloading || wst.switchT > 0 || ng.on || !player.alive || wst.inspT > 0) return; wst.inspT = 3.2; sfx.play('mtap', { vol: 0.35 }); }

/* Scope picture-in-picture (ACOG): the world is rendered a second time through a narrow camera into a small target, shown on the eyepiece
   under an etched chevron reticle. Only while aiming with the optic, and only when the setting allows (Auto = High/Ultra) */
const PIP_EYE_ZOOM = 1.9, PIP = { rt: null, cam: new THREE.PerspectiveCamera(20, 1, 1.0, 900) /* #186 near plane past the muzzle: the shot's own smoke, flash and tracer never black out the lens */, mat: null, ret: null };
/* how far the MAIN view zooms when aiming: with the live lens a 3x optic only tightens the view a little (CoD's ADS FOV) and the lens does the
   magnifying; everything else (and the no-lens fallback scope) zooms the whole screen */
const ACOG_VIEW = 1.45, adsZoomOf = w => w && w.scopeStyle === 'acog' && pipActive(w) ? ACOG_VIEW : (w ? w.zoom : 1);
const pipActive = w => !!w && w.scopeStyle === 'acog' && (settings.pip === 'on' || (settings.pip !== 'off' && settings.quality !== 'low'));
function pipLensMat() { if (PIP.mat) return PIP.mat; { const px = Math.round(clamp(innerHeight * Math.min(2, devicePixelRatio || 1) * (settings.quality === 'ultra' ? 0.7 : 0.55), 384, 1024)); PIP.rt = new THREE.WebGLRenderTarget(px, px, { type: THREE.HalfFloatType, samples: settings.quality === 'ultra' ? 4 : 0 }); }
  return PIP.mat = new THREE.MeshBasicMaterial({ map: PIP.rt.texture, depthWrite: true }); }
function pipReticleMat() { if (PIP.ret) return PIP.ret; const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.scale(2, 2);
  const vg = g.createRadialGradient(128, 128, 88, 128, 128, 128); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.95)'); g.fillStyle = vg; g.fillRect(0, 0, 256, 256); /* eye-relief vignette */
  g.strokeStyle = 'rgba(10,10,10,0.9)'; g.lineWidth = 2; g.beginPath(); g.moveTo(128, 150); g.lineTo(128, 236); g.stroke(); for (let k = 1; k <= 4; k++) { g.beginPath(); g.moveTo(122 + k * 0.5, 150 + k * 18); g.lineTo(134 - k * 0.5, 150 + k * 18); g.stroke(); } /* bullet-drop stadia */
  g.fillStyle = '#ff3a1a'; g.beginPath(); g.moveTo(128, 128); g.lineTo(119, 145); g.lineTo(122, 145); g.lineTo(128, 134); g.lineTo(134, 145); g.lineTo(137, 145); g.closePath(); g.fill(); /* lit chevron, tip on the aim point */
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return PIP.ret = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }); }
function pipRender() { const w = WEAPONS[wst.cur]; if (!PIP.rt || !pipActive(w) || wst.ads < 0.05 || !world) return;
  const C = PIP.cam; C.position.copy(camera.position); C.quaternion.copy(camera.quaternion); C.fov = 2 * Math.atan(Math.tan(settings.fov * Math.PI / 360) / w.zoom) * 180 / Math.PI * 0.62; /* the eyepiece covers ~0.62 of the screen's height in view-model space, so its picture spans that share of a 3x view */ C.updateProjectionMatrix();
  const was = renderer.getRenderTarget(); renderer.setRenderTarget(PIP.rt); renderer.clear(); gpupLend(scene, true); try { renderer.render(scene, C); } finally { gpupLend(scene, false); } renderer.setRenderTarget(was); }

/* the gun and hands sit in the scene: their key light comes from the real sun (turned into view space, so it rakes across the gun as you
   turn), and when the sun is blocked from your eye — under a roof, behind a wall — it fades to shade, ~10 times a second */
const VML = { k: 1, t: 0, q: new THREE.Quaternion(), d: new V3() };
function vmLightTick(dt) { if (!world || !world.sunDir) return; const base = vmSun.userData.base || 1.8;
  VML.t -= dt; if (VML.t <= 0) { VML.t = 0.1; const h = raycast(camera.position, world.sunDir, 80, false); VML.lit = !(h && h.t < 80 && h.box); }
  VML.k = damp(VML.k, VML.lit === false ? 0.25 : 1, 6, dt); vmSun.intensity = base * VML.k;
  VML.d.copy(world.sunDir).applyQuaternion(VML.q.copy(camera.quaternion).invert()); vmSun.position.set(VML.d.x * 2, Math.max(0.35, VML.d.y) * 2, VML.d.z * 2); /* the viewmodel camera looks down -z with no rotation */
  if (vmFill) vmFill.intensity = (vmFill.userData.base || (vmFill.userData.base = vmFill.intensity)) * (0.75 + 0.25 * VML.k);
  const hemi = VML.h || (VML.h = vmScene.children.find(o => o.isHemisphereLight)); if (hemi) hemi.intensity = (hemi.userData.base || (hemi.userData.base = hemi.intensity)) * (0.7 + 0.3 * VML.k); } /* indoors the ambient is dimmer too */
