// ============================================================ MAIN LOOP
let last = performance.now(), menuT = 0;
/* one bad frame (a rare edge case in a bot, a malformed packet) must never freeze the game: log it once, still draw, carry on */
const FRAME_ERR = new Set();
function frame(now) { requestAnimationFrame(frame); try { frameStep(now); } catch (e) { const k = String(e && e.message); if (FRAME_ERR.size < 20 && !FRAME_ERR.has(k)) { FRAME_ERR.add(k); console.error('frame error', e); } last = now; try { renderer.setRenderTarget(null); renderer.render(scene, camera); } catch (e2) {} } }
function frameStep(now) {
  const rawDt = Math.max(0, (now - last) / 1000); let dt = Math.min(rawDt, 0.05); last = now; /* #299 never a negative step if the clock jumps back */
  if (game.outro) { updateOutro(dt); if (game.outro && game.outro.t < 1.8) dt *= 0.3; } // end-of-match slow motion
  fpsAcc += rawDt; fpsN++; if (fpsAcc > 0.5) { setText('fps', Math.round(fpsN / fpsAcc) + ' FPS' + (dynScale < 0.99 ? ' · ' + Math.round(dynScale * 100) + '% res' : '')); fpsAcc = 0; fpsN = 0; }
  // dynamic resolution: keep the game smooth on weak CPUs / integrated graphics
  if (shadowsOn) { renderer.shadowMap.autoUpdate = !shadowLite; if (shadowLite && (++shadowN % 3 === 0)) renderer.shadowMap.needsUpdate = true; }
  if (game.state === 'play' && rawDt < 0.5 && !dynLock && !(+settings.rres)) {
    dynAcc += rawDt; dynN++;
    if (dynAcc > 1.0) {
      const fps = dynN / dynAcc, prev = dynScale;
      const floor = Math.min(1, 0.6 / QUALITY[settings.quality].pr()); /* #203 never below ~0.6 px per screen px: targets smear into blobs */ if (fps < 42) dynScale = Math.max(floor, dynScale * (fps < 25 ? 0.75 : 0.88));
      else if (fps > 57 && dynScale < 1 && ++dynUp >= 3) { dynScale = Math.min(1, dynScale * 1.06); dynUp = 0; } /* scale back up only after 3 steady seconds: no resize ping-pong */
      if (fps <= 57) dynUp = 0;
      shadowLite = dynScale <= floor + 0.01 && fps < 40; /* at the floor, shed shadow work instead of resolution */
      if (Math.abs(prev - dynScale) > 0.01) resize();
      dynAcc = 0; dynN = 0;
    }
  }
  const tA = performance.now(); pollGamepad(dt);
  if (game.state === 'play' || game.state === 'dying' || (MP.active && (game.state === 'paused' || game.state === 'armory'))) {
    game.time += dt; if (game.state === 'play') game.runTime += dt;
    if (game.introT > 0 && game.state === 'play') { updateIntro(dt); if (game.intro && game.intro.showAvatar) { const c = camera.position.clone(), r = camera.quaternion.clone(); updateAvatar(dt); camera.position.copy(c); camera.quaternion.copy(r); } else updateAvatar(dt); updateHUD(dt); } else {
    const steps = Math.ceil(dt / 0.0167), sdt = dt / steps;
    for (let i = 0; i < steps; i++) updatePlayer(sdt);
    player.gcd -= dt; player.lastDmgT += dt;
    if (player.alive && player.lastDmgT > (player.qfix ? 2.5 : 4.5) && player.hp < player.regenCap) player.hp = Math.min(player.regenCap, player.hp + cls().regen * hpMul() * dt);
    player.abilityCD = Math.max(0, player.abilityCD - dt); player.stimT -= dt; player.pulseT -= dt;
    if (player.shieldT > 0) { player.shieldT -= dt; if (player.shieldT <= 0) player.shield = 0; }
    if (player.alive) updateWeapon(dt);
    if (MP.active) updateMP(dt); else if (game.mode === 'botdm') updateBotMatch(dt); else updateWaves(dt);
    try { crankTick(dt); } catch (e) {} try { finTick(dt); } catch (e) {}
    if (game.state === 'play') ambience.update(dt); else if (ambience.wind) ambience.stopWind();
    enemies = enemies.filter(e => e.update(dt)); potgRecord(dt);
    barrels.forEach(b => b.update(dt));
    pickups = pickups.filter(p => p.update(dt, game.time));
    updateGrenades(dt); try { decoyTick(dt); } catch (e) {} try { oitcTick(); } catch (e) {} try { shTick(dt); } catch (e) {} try { rangeTick(dt); } catch (e) {} try { aonTick(); } catch (e) {} try { snsTick(); } catch (e) {} try { hpotTick(dt); } catch (e) {} try { jgTick(dt); } catch (e) {} try { propTick(dt); } catch (e) {} try { hbsTick(dt); } catch (e) {} try { snapTick(dt); } catch (e) {} try { stimTick(dt); } catch (e) {} try { gasTick(dt); } catch (e) {} try { thermTick(dt); } catch (e) {} try { spotTick(dt); } catch (e) {} try { eodTick(dt); } catch (e) {} try { if (!(MP.active && MP.mode === 'surv')) lsTick(dt); } catch (e) {} try { thermalTick(dt); } catch (e) {} try { vestTick(dt); } catch (e) {} updateRockets(dt); updateClouds(dt);
    updateCamera(dt); const third = updateAvatar(dt); killcamTick(dt);
    if (game.state === 'dying') {
      game.dieT -= dt;
      if (game.dieT <= 0) finishDeath();
    }
    updateHUD(dt); updateSurvival(dt); updateDmgNumbers(dt);
    }
  } else if (game.state === 'podium') { game.time += dt; updatePodium(dt); try { sbTick(dt); } catch (e) {}
  } else if (game.state === 'potg') { game.time += dt; updatePotg(dt); try { sbTick(dt); } catch (e) {} barrels.forEach(b => b.update(dt));
  } else if ((game.state === 'menu' || game.state === 'mpover') && world) {
    menuT += dt * 0.05; const [x0, z0, x1, z1] = world.L.bounds, r = Math.max(x1 - x0, z1 - z0) * 0.42;
    camera.position.set(Math.sin(menuT) * r, 9, Math.cos(menuT) * r); camera.fov = 70; camera.updateProjectionMatrix();
    camera.lookAt(0, 1.5, 0); sky.position.copy(camera.position); if (stars) stars.position.copy(camera.position);
    barrels.forEach(b => b.update(dt)); pickups.forEach(p => p.inner.rotation.y += dt);
  }
  updateEnvironment(dt);
  if (game.state !== 'paused' && game.state !== 'over' && game.state !== 'armory') { sparks.update(dt); debris.update(dt); try { rainSplashes(dt); } catch (e) {} updateTracers(dt); updateBooms(dt); nukeTick(Math.min(rawDt, 0.05)); /* real time: the end-of-match slow motion must not stretch the white-out */ updateMists(dt); updatePuffs(dt); }
  const tB = performance.now();
  const menuFrame = game.state === 'menu' || game.state === 'mpover'; menuTick = (menuTick + 1) % 2; if (menuFrame !== menuRes) { menuRes = menuFrame; resize(); }
  if (game.state !== 'play') { placeRing(); if (game.state === 'menu') updatePrompts(); } else if (navRing.style.opacity !== '0') navRing.style.opacity = '0';
  sfx.listen(camera);
  updateSunShadow(); if (!composer && window.BP_POST) setupPost();
  if (menuFrame && menuTick === 1) { if (game.state === 'menu') updatePreview(dt * 2); prof.render += performance.now() - tB; return; } // menu: world and preview take turns
  if (window.__bpFast && !menuFrame) return; /* test hook: simulate without drawing (fast-forward) */
  if (!menuFrame) pipRender();
  if (!menuFrame) { cinDustTick(dt); weatherTick(dt); }
  if (!menuFrame) try { prefRender(); } catch (e) { PREF_U.uReflOn.value = 0; } /* #311 mirrored scene for water and puddles */
  if (composer && !menuFrame) { cinTick(); if (composer.grade) { composer.grade.uniforms.time.value = (game.time * 7.13) % 1; gradeTick(composer.grade); } composer.render(dt); renderer.setRenderTarget(null); }
  else { renderer.setRenderTarget(null); renderer.clear(); renderer.render(scene, camera); } // no post-processing behind the menu
  prof.js += tB - tA; prof.n++;
  if ((game.state === 'play' || game.state === 'paused' || game.state === 'dying' || game.state === 'armory') && settings.view !== 'third' && !propMe() && !upMe() && !(game.intro && (game.intro.showAvatar || game.intro.t < 3.95)) && !(game.outro && game.outro.t > 1.4) && !game.potg && !PRED.on && !game.nukeEnd && !game.fin) { renderer.clearDepth(); renderer.render(vmScene, vmCam); }
  else if (game.potg && (game.potg.vm && game.potg.vm.visible || game.potg.thOn)) { vmRoot.visible = false; if (typeof nadeVM !== 'undefined' && !game.potg.thOn) nadeVM.visible = false; vmCam.fov = 60; vmCam.updateProjectionMatrix(); renderer.clearDepth(); renderer.render(vmScene, vmCam); } /* replays use the live viewmodel pass */

  prof.render += performance.now() - tB;
}
const prof = { js: 0, render: 0, n: 0 }; let menuTick = 0;


if (window.__bpDebug) window.__bpFF = (sec) => { window.__bpFast = 1; const n = Math.round(sec / 0.05); for (let i = 0; i < n; i++) { try { frameStep(last + 50); } catch (e) { console.error('ff', e && e.message); } } window.__bpFast = 0; }; /* #299 mode review: play N game-seconds headless */
