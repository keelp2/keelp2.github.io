// ---- GUNSHIP (12-kill streak, CoD AC-130 / chopper-gunner style): you take the 25 mm cannon of a gunship orbiting high over
//      the map. Thermal white-hot view, every enemy boxed, click / RT fires a splash round every 0.55 s, 30 s on station.
//      It rides on the Predator's remote-control plumbing (PRED.on gates movement, firing and the viewmodel).
KS_DEFS.gunship = { n: 12, name: 'GUNSHIP', desc: 'Man the 25 mm cannon of a gunship circling the map: thermal view, splash rounds, 40 s' };
KS_ORDER.splice(KS_ORDER.indexOf('nuke'), 0, 'gunship');
KS_ICON.gunship = '<svg viewBox="0 0 24 24"><g fill="currentColor"><path d="M2 11.5l8-1.5 1-4h2l1 4 8 1.5v1.5l-8 .5-.6 4.5 2.6 1.5V21l-4-1-4 1v-1.5l2.6-1.5-.6-4.5-8-.5z"/><circle cx="12" cy="12" r="1.2" fill="#000" opacity=".5"/></g></svg>';
KS_FEED.gunship = 'GUNSHIP';
const GS = { on: false };
const _gsSup = supportStart; supportStart = function () { if (SURV.support[0] === 'gunship' && supOn() && player.alive && game.state === 'play') { if (SURV.open) closeBuy(); SURV.support.shift(); return gunshipStart(); } return _gsSup(); };
function gunshipStart(chop) { const [x0, z0, x1, z1] = world.L.bounds, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, R = clamp(Math.max(x1 - x0, z1 - z0) * (chop ? 0.3 : 0.42), chop ? 18 : 28, chop ? 55 : 90), H = chop ? clamp(R * 0.9, 24, 42) : clamp(R * 1.05, 45, 95);
  Object.assign(GS, { chop: !!chop, heat: 0, over: false, on: true, t: 0, life: chop ? 35 : 40, cx, cz, R, H, ang: Math.atan2(player.pos.z - cz, player.pos.x - cx) + Math.PI, cd: 0, pos: new V3(), aimSet: false, fly: 0, hp: chop ? 3 : 4, hpMax: chop ? 3 : 4, flares: chop ? 1 : 2, sam: [], samCD: rand(7, 10) }); /* #171: the 12-kill gunship stays 40 s and takes four missiles; the chopper 35 s */
  PRED.on = true; PRED.g = null; mouseL = mL = false;
  const ov = $('predov') || (() => { const o = document.createElement('div'); o.id = 'predov'; o.innerHTML = '<div class="pret"></div><div class="pbox"></div><div class="ptop"><b>PREDATOR MISSILE</b><span></span></div><div class="pbar"><u></u></div><div class="phelp"></div>'; $('hud').appendChild(o); return o; })();
  ov.querySelector('.ptop b').textContent = chop ? 'CHOPPER GUNNER · 20 MM' : 'GUNSHIP · 25 MM'; ov.classList.add('on', 'gship'); $('hud').classList.add('predmode'); renderer.domElement.style.filter = 'grayscale(1) contrast(1.5) brightness(1.15)';
  showHint(chop ? 'CHOPPER GUNNER INBOUND' : 'GUNSHIP ON STATION', '#ff6b5a'); sfx.play('wave'); try { ambience.flyby && ambience.flyby(true); } catch (e) {} }
function gunshipEnd() { if (!GS.on) return; GS.on = false; gsSamClear(); PRED.on = false; const ov = $('predov'); if (ov) { ov.classList.remove('on', 'gship'); ov.querySelector('.ptop b').textContent = 'PREDATOR MISSILE'; } $('hud').classList.remove('predmode'); renderer.domElement.style.filter = ''; camera.fov = settings.fov; camera.updateProjectionMatrix(); }
function gunshipFire() { const d = new V3(Math.sin(GS.yaw) * Math.cos(GS.pitch), Math.sin(GS.pitch), Math.cos(GS.yaw) * Math.cos(GS.pitch)), h = raycast(GS.pos, d, 400, false); let t = h.t;
  for (const list of [enemies, remoteList]) for (const e of list) { if (e.dead || isAlly(PLAYER_T, e)) continue; const w = new V3(e.pos.x - GS.pos.x, e.pos.y + 1 - GS.pos.y, e.pos.z - GS.pos.z), pr = w.dot(d); if (pr > 0 && pr < t && w.addScaledVector(d, -pr).length() < 0.7) t = pr; }
  const p = GS.pos.clone().addScaledVector(d, Math.min(t, 399)); if (GS.chop) return chopRound(p, d); GS.cd = 0.75; try { spawnTracer(GS.pos.clone().addScaledVector(d, 4), p, 0xffffff, 520, 0.09); } catch (e) {} sfx.gun('sniper', { vol: 0.7 });
  setTimeout(() => { if (game.state !== 'play') return; game.ksKind = 'GUNSHIP'; game.ownSupport = true; try { explosion(p, 5.5, 230, MP.active ? MP.myId : 'player'); } finally { game.ksKind = null; game.ownSupport = false; } }, 110); camPunch.v += 1.2; }
function gunshipTick(dt) { if (!player.alive || game.state !== 'play') return gunshipEnd(); GS.t += dt; GS.cd -= dt; GS.ang += dt * (GS.chop ? 0.2 : 0.11); if (GS.chop) chopHeat(dt);
  GS.pos.set(GS.cx + Math.cos(GS.ang) * GS.R, TH(GS.cx, GS.cz) + GS.H, GS.cz + Math.sin(GS.ang) * GS.R);
  if (!GS.aimSet) { GS.aimSet = true; GS.yaw = Math.atan2(GS.cx - GS.pos.x, GS.cz - GS.pos.z); GS.pitch = -Math.atan2(GS.H, GS.R); }
  if (gp.on) gsAssist(dt); /* #304 controller aim assist, like CoD's killstreak cameras */
  if ((mouseL || (gp.on && (gp.fire || gp.aBtn))) && GS.cd <= 0) gunshipFire();
  if (GS.t > GS.life) { showHint(GS.chop ? 'CHOPPER GUNNER LEAVING' : 'GUNSHIP LEAVING THE AREA', '#ffcf6b'); return gunshipEnd(); }
  gsTakeFire(dt); if (!GS.on) return;
  const d = new V3(Math.sin(GS.yaw) * Math.cos(GS.pitch), Math.sin(GS.pitch), Math.cos(GS.yaw) * Math.cos(GS.pitch));
  camera.position.copy(GS.pos); camera.lookAt(GS.pos.clone().add(d)); camera.fov = GS.chop ? 50 : 38; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); sky.position.copy(camera.position);
  GS.fly -= dt; if (GS.fly <= 0) { GS.fly = 4.5; try { const s = spatial(GS.pos); sfx.play('wind', { vol: 0.25, pan: s.pan }); } catch (e) {} }
  const ov = $('predov'); if (!ov) return; ov.querySelector('.pbar u').style.width = (100 * (1 - GS.t / GS.life)).toFixed(1) + '%';
  setHTML(ov.querySelector('.ptop span'), `ALT ${Math.round(GS.H)} m · HULL ${'■'.repeat(Math.max(0, GS.hp))}${'□'.repeat((GS.hpMax || 3) - Math.max(0, GS.hp))} · FLARES ${GS.flares} · ${GS.chop ? (GS.over ? 'OVERHEATED' : 'HEAT ' + '▮'.repeat(Math.round(GS.heat * 8)) + '▯'.repeat(8 - Math.round(GS.heat * 8))) : GS.cd > 0 ? 'RELOADING' : 'READY'}`);
  setHTML(ov.querySelector('.phelp'), gp.on ? '<kbd>STICKS</kbd> aim · <kbd class="kbig">RT</kbd> fire' : '<kbd>MOUSE</kbd> aim · <kbd class="kbig">CLICK</kbd> fire');
  let html = ''; for (const list of [enemies, remoteList]) for (const e of list) { if (e.dead) continue; const v = new V3(e.pos.x, e.pos.y + 1, e.pos.z).project(camera); if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) continue;
    const sz = clamp(1600 / Math.max(8, e.pos.distanceTo(GS.pos)), 10, 44), ally = isAlly(PLAYER_T, e); html += `<i class="${ally ? 'fr' : ''}" style="left:${((v.x * 0.5 + 0.5) * 100).toFixed(2)}%;top:${((-v.y * 0.5 + 0.5) * 100).toFixed(2)}%;width:${sz.toFixed(0)}px;height:${(sz * 1.5).toFixed(0)}px"></i>`; }
  { const v = player.pos.clone().add(new V3(0, 1, 0)).project(camera); if (v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1) { const sz = 14; html += `<i class="me" style="left:${((v.x * 0.5 + 0.5) * 100).toFixed(2)}%;top:${((-v.y * 0.5 + 0.5) * 100).toFixed(2)}%;width:${sz}px;height:${sz * 1.5}px"></i>`; } }
  const bx = ov.querySelector('.pbox'); if (bx._h !== html) { bx._h = html; bx.innerHTML = html; } }
const _gsTick = predTick; predTick = function (dt) { if (GS.on) return gunshipTick(dt); return _gsTick(dt); };
const _gsSteer = predSteer; predSteer = function (dx, dy) { if (!GS.on) return _gsSteer(dx, dy); const k = 0.55; GS.yaw -= dx * k; GS.pitch = clamp(GS.pitch - dy * k, -1.5, -0.3); };
/* #304 pad aim assist: the reticle is gently pulled onto the nearest enemy close to it (a 7° cone), harder while firing,
   so a stick can track running soldiers from a circling aircraft */
function gsAssist(dt) { const d = new V3(Math.sin(GS.yaw) * Math.cos(GS.pitch), Math.sin(GS.pitch), Math.cos(GS.yaw) * Math.cos(GS.pitch)); let best = null, ba = 0.12;
  for (const list of [enemies, remoteList]) for (const e of list) { if (e.dead || isAlly(PLAYER_T, e)) continue; const w = new V3(e.pos.x - GS.pos.x, e.pos.y + 0.9 - GS.pos.y, e.pos.z - GS.pos.z), L = w.length(); if (L < 1) continue; const a = Math.acos(clamp(w.dot(d) / L, -1, 1)); if (a < ba) { ba = a; best = w.divideScalar(L); } }
  if (!best) return; const ty = Math.atan2(best.x, best.z), tp = Math.asin(clamp(best.y, -1, 1)); let dy = ty - GS.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  const k = Math.min(1, dt * ((gp.fire || gp.aBtn) ? 6 : 3)); GS.yaw += dy * k; GS.pitch = clamp(GS.pitch + (tp - GS.pitch) * k, -1.5, -0.3); }
function gunshipReset() { gunshipEnd(); }
/* ---- the other side fights back: every few seconds an enemy bot that can see the gunship sends a missile up at it. The first
   one is soaked by an automatic flare; three hits and the gunship is shot down. Offline only (online, players have launchers). */
function gsSamMesh() { const g = new THREE.Group(), body = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.9, 8), MAT({ color: 0xd8d8d0, roughness: 0.5 })); body.rotation.x = Math.PI / 2; g.add(body);
  const fl = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); fl.position.z = 0.55; g.add(fl); return g; }
function gsSamFire(e) { const p = new V3(e.pos.x, e.pos.y + 1.5, e.pos.z), g = gsSamMesh(); g.position.copy(p); fx.add(g);
  GS.sam.push({ pos: p, vel: GS.pos.clone().sub(p).normalize().multiplyScalar(26), g, t: 9, decoy: null, trail: 0, by: e });
  try { const s = spatial(p); sfx.boom(3, s.pan, 0.3); } catch (er) {} showHint('MISSILE INBOUND', '#ff6b5a'); sfx.play('beep'); const ov = $('predov'); if (ov) ov.classList.add('lockon'); }
function gsTakeFire(dt) { if (MP.active) return; GS.samCD -= dt;
  if (GS.samCD <= 0 && GS.t > 3) { GS.samCD = rand(9, 13); let best = null, bs = -1;
    for (const e of enemies) { if (e.dead || isAlly(PLAYER_T, e) || !e.W) continue; const d = e.pos.distanceTo(GS.pos); if (d > 170 || !los(e.pos.x, e.pos.y + 1.5, e.pos.z, GS.pos.x, GS.pos.y, GS.pos.z)) continue;
      const s = (e.W.cat === 'LAUNCHER' ? 2 : 1) + Math.random(); if (s > bs) { bs = s; best = e; } }
    if (best) gsSamFire(best); }
  for (let i = GS.sam.length - 1; i >= 0; i--) { const m = GS.sam[i]; m.t -= dt;
    if (!m.decoy && GS.flares > 0 && m.pos.distanceTo(GS.pos) < 34) { GS.flares--; m.decoy = GS.pos.clone().add(new V3(rand(-8, 8), -10, rand(-8, 8))); showHint('FLARES DEPLOYED', '#ffcf6b'); sfx.play('beep');
      for (let k = 0; k < 6; k++) sparks.burst(GS.pos.x + rand(-4, 4), GS.pos.y - 3 - k * 1.5, GS.pos.z + rand(-4, 4), 10, 5, 1, 0.95, 0.75, 1.6, 1); }
    const tgt = m.decoy || GS.pos, want = tgt.clone().sub(m.pos), dist = want.length(); want.normalize().multiplyScalar(Math.min(60, m.vel.length() + dt * 30));
    m.vel.lerp(want, Math.min(1, dt * 2.5)); m.pos.addScaledVector(m.vel, dt); m.g.position.copy(m.pos); m.g.lookAt(m.pos.clone().add(m.vel));
    m.trail -= dt; if (m.trail <= 0) { m.trail = 0.02; const d = m.vel.clone().normalize(); debris.emit(m.pos.x - d.x * 0.6, m.pos.y - d.y * 0.6, m.pos.z - d.z * 0.6, rand(-0.3, 0.3), rand(0.2, 0.8), rand(-0.3, 0.3), 0.8, 0.8, 0.8, 2.2, 0); }
    if (dist < 2.5 || m.t <= 0) { fx.remove(m.g); GS.sam.splice(i, 1); try { spawnBoom(m.pos.clone(), m.decoy ? 2 : 3.5); } catch (er) {}
      if (!m.decoy && dist < 2.5) { GS.hp--; game.shake = Math.min(1.6, (game.shake || 0) + 1.2); camPunch.v += 6; sfx.boom(6, 0, 0.6); rumble(1, 1, 500);
        if (GS.hp <= 0) { showHint(GS.chop ? 'YOUR CHOPPER WAS SHOT DOWN' : 'YOUR GUNSHIP WAS SHOT DOWN', '#ff6b5a'); try { feedLine(m.by && m.by.name || 'Enemy fire', null, 'SAM', false, 'Gunship', null, true); } catch (er) {} return gunshipEnd(); }
        showHint((GS.chop ? 'CHOPPER HIT · ' : 'GUNSHIP HIT · ') + (GS.hp === 1 ? 'HULL CRITICAL' : 'HULL DAMAGED'), '#ff6b5a'); } } }
  const ov = $('predov'); if (ov) ov.classList.toggle('lockon', GS.sam.some(m => !m.decoy)); }
function gsSamClear() { for (const m of GS.sam || []) fx.remove(m.g); GS.sam = []; const ov = $('predov'); if (ov) ov.classList.remove('lockon'); }
