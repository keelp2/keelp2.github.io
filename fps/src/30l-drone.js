// ---- RECON DRONE (field upgrade, CoD MW-style): launch a little quad-rotor and fly it from its camera for 15 s. Whatever sits in
//      the middle of its view is spotted — a red ping on your team's minimap and in the world. Enemy bots will try to shoot it down
//      (that makes the kill feed). Your body stays put meanwhile. T again (or D-pad left) lands it early.
FIELD.drone = { name: 'RECON DRONE', short: 'DRONE', desc: 'Fly a quad-rotor for 15 s from its camera: every enemy in the middle of its view is pinged for your team.', charge: 70 };
const DR = { on: false };
function droneMesh() { const g = new THREE.Group(), dark = new THREE.MeshStandardMaterial({ color: 0x2a2d30, roughness: 0.5, metalness: 0.4 }), red = new THREE.MeshBasicMaterial({ color: 0xff3020 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.3), dark); g.add(body); const rot = [];
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.02, 0.28), dark); arm.position.set(sx * 0.12, 0, sz * 0.12); arm.rotation.y = sx * sz > 0 ? Math.PI / 4 : -Math.PI / 4; g.add(arm);
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.006, 14), new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.45 })); r.position.set(sx * 0.2, 0.05, sz * 0.2); g.add(r); rot.push(r); }
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 4), red); led.position.set(0, -0.02, 0.16); g.add(led); g.userData.rot = rot; g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g; }
const _drUse = fieldUse; fieldUse = function () { if (DR.on) return droneEnd('DRONE LANDED');
  if (fieldOf() === 'drone' && fieldOn() && FU.c >= 1 && !PRED.on && !game.fin) { FU.c = 0; return droneStart(); } return _drUse(); };
function droneStart() { const P = player, p = new V3(P.pos.x, P.pos.y + 2.2, P.pos.z); const g = droneMesh(); g.position.copy(p); scene.add(g);
  Object.assign(DR, { on: true, t: 0, life: 15, pos: p, yaw: P.yaw, pitch: -0.25, g, hp: 3, scanT: 0, aaT: 1.5, seen: new Map() }); PRED.on = true; PRED.g = null; mouseL = mL = false;
  const ov = $('predov') || (() => { const o = document.createElement('div'); o.id = 'predov'; o.innerHTML = '<div class="pret"></div><div class="pbox"></div><div class="ptop"><b>PREDATOR MISSILE</b><span></span></div><div class="pbar"><u></u></div><div class="phelp"></div>'; $('hud').appendChild(o); return o; })();
  ov.querySelector('.ptop b').textContent = 'RECON DRONE'; ov.classList.add('on', 'drone'); $('hud').classList.add('predmode'); renderer.domElement.style.filter = 'saturate(0.35) contrast(1.15) brightness(1.05)';
  showHint('RECON DRONE UP', '#5dff9a'); sfx.play('switch'); }
function droneEnd(msg) { if (!DR.on) return; DR.on = false; PRED.on = false; if (DR.g) scene.remove(DR.g); const ov = $('predov'); if (ov) { ov.classList.remove('on', 'drone'); ov.querySelector('.ptop b').textContent = 'PREDATOR MISSILE'; ov.querySelector('.pbox').innerHTML = ''; ov.querySelector('.pbox')._h = ''; }
  $('hud').classList.remove('predmode'); renderer.domElement.style.filter = ''; camera.fov = settings.fov; camera.updateProjectionMatrix(); if (msg) showHint(msg, '#ffcf6b'); }
function droneTick(dt) { if (!player.alive || game.state !== 'play') return droneEnd(); DR.t += dt; if (DR.t > DR.life) return droneEnd('DRONE BATTERY FLAT');
  const f = new V3(-Math.sin(DR.yaw), 0, -Math.cos(DR.yaw)), r = new V3(Math.cos(DR.yaw), 0, -Math.sin(DR.yaw)), mv = new V3();
  if (TOUCH.on && (TOUCH.mx || TOUCH.my)) { mv.addScaledVector(r, TOUCH.mx); mv.addScaledVector(f, -TOUCH.my); } /* #247 touch stick drives it */ if (keys.KeyW) mv.add(f); if (keys.KeyS) mv.sub(f); if (keys.KeyD) mv.add(r); if (keys.KeyA) mv.sub(r); if (gp.on && gp.lx !== undefined) { mv.addScaledVector(r, gp.lx || 0); mv.addScaledVector(f, -(gp.ly || 0)); }
  if (keys.Space || (gp.on && gp.up)) mv.y += 1; if (keys.ControlLeft || keys.KeyC || keys.ShiftLeft || (gp.on && gp.dn)) mv.y -= 1;
  if (mv.lengthSq() > 0) { mv.normalize(); const step = 9 * dt, h = raycast(DR.pos, mv, step + 0.5, false); if (h.t > step + 0.4) DR.pos.addScaledVector(mv, step); }
  const gy = TH(DR.pos.x, DR.pos.z); DR.pos.y = clamp(DR.pos.y, gy + 0.8, gy + 28); const [x0, z0, x1, z1] = world.L.bounds; DR.pos.x = clamp(DR.pos.x, x0, x1); DR.pos.z = clamp(DR.pos.z, z0, z1);
  DR.g.position.copy(DR.pos); DR.g.rotation.y = DR.yaw + Math.PI; for (const q of DR.g.userData.rot) q.rotation.y += dt * 60;
  const d = new V3(-Math.sin(DR.yaw) * Math.cos(DR.pitch), Math.sin(DR.pitch), -Math.cos(DR.yaw) * Math.cos(DR.pitch));
  camera.position.copy(DR.pos).addScaledVector(d, 0.2); camera.lookAt(camera.position.clone().add(d)); camera.fov = 72; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); sky.position.copy(camera.position);
  /* spot: enemies near the centre of the view, in sight */
  DR.scanT -= dt; let html = ''; const scan = DR.scanT <= 0; if (scan) DR.scanT = 0.2;
  for (const list of [enemies, remoteList]) for (const e of list) { if (e.dead || isAlly(PLAYER_T, e)) continue; const c = new V3(e.pos.x, e.pos.y + 1.1, e.pos.z), v = c.clone().project(camera); if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) continue;
    const dist = c.distanceTo(DR.pos), central = Math.abs(v.x) < 0.3 && Math.abs(v.y) < 0.3 && dist < 70;
    if (scan && central && los(DR.pos.x, DR.pos.y, DR.pos.z, c.x, c.y, c.z)) { const last = DR.seen.get(e) || -9; if (game.time - last > 3.5) { DR.seen.set(e, game.time); try { pingAt(e.pos.x, e.pos.y + 1.9, e.pos.z, e); } catch (er) {} sfx.play('tick', { vol: 0.6 }); } }
    if (game.time - (DR.seen.get(e) || -9) < 4) { const sz = clamp(1200 / Math.max(4, dist), 10, 50); html += `<i style="left:${((v.x * 0.5 + 0.5) * 100).toFixed(2)}%;top:${((-v.y * 0.5 + 0.5) * 100).toFixed(2)}%;width:${sz.toFixed(0)}px;height:${(sz * 1.6).toFixed(0)}px"></i>`; } }
  /* enemy bots that see it try to shoot it down */
  DR.aaT -= dt; if (DR.aaT <= 0 && !MP.active) { DR.aaT = 0.8; for (const e of enemies) { if (e.dead || isAlly(PLAYER_T, e) || !e.W || e.W.melee || e.W.shield) continue; if (e.pos.distanceTo(DR.pos) > 35 || Math.random() > 0.35 || !los(e.pos.x, e.pos.y + 1.5, e.pos.z, DR.pos.x, DR.pos.y, DR.pos.z)) continue;
      try { spawnTracer(new V3(e.pos.x, e.pos.y + 1.45, e.pos.z), DR.pos.clone().add(new V3(rand(-0.6, 0.6), rand(-0.4, 0.4), rand(-0.6, 0.6))), 0xffd27a, 700, 0.014); sfx.gun(e.W.snd, spatial(e.pos)); } catch (er) {}
      if (Math.random() < 0.45) { DR.hp--; try { sparks.burst(DR.pos.x, DR.pos.y, DR.pos.z, 6, 3, 1, 0.85, 0.5, 0.25, 1); } catch (er) {} camPunch.v += 2; sfx.play('clang', { vol: 0.6 });
        if (DR.hp <= 0) { try { spawnBoom(DR.pos.clone(), 1.2); feedLine(e.name || 'Enemy', null, e.W.short || e.W.name, false, 'Recon Drone', null, true); } catch (er) {} return droneEnd('DRONE SHOT DOWN'); } } break; } }
  const ov = $('predov'); if (!ov) return; ov.querySelector('.pbar u').style.width = (100 * (1 - DR.t / DR.life)).toFixed(1) + '%';
  setHTML(ov.querySelector('.ptop span'), `ALT ${Math.round(DR.pos.y - gy)} m · HULL ${'■'.repeat(Math.max(0, DR.hp))}${'□'.repeat(3 - Math.max(0, DR.hp))}`);
  setHTML(ov.querySelector('.phelp'), gp.on ? '<kbd>STICKS</kbd> fly · <kbd>A</kbd>/<kbd>B</kbd> up/down · <kbd>LB</kbd> land' : '<kbd>WASD</kbd> fly · <kbd>SPACE</kbd>/<kbd>C</kbd> up/down · <kbd>T</kbd> land');
  const bx = ov.querySelector('.pbox'); if (bx._h !== html) { bx._h = html; bx.innerHTML = html; } }
const _drTick = predTick; predTick = function (dt) { if (DR.on) return droneTick(dt); return _drTick(dt); };
const _drSteer = predSteer; predSteer = function (dx, dy) { if (!DR.on) return _drSteer(dx, dy); DR.yaw -= dx; DR.pitch = clamp(DR.pitch - dy, -1.4, 0.6); };
function droneReset() { droneEnd(); }
