// ---- #129 WHEELSON (MW2019, 10 kills): drive a six-wheeled armed robot from its camera for 40 s. LMB: turret LMG (overheats if held);
//      RMB: one of three rockets. It hugs the ground, can't climb walls, and enemy bots shoot it (hull 10).
KS_DEFS.wheel = { n: 10, name: 'WHEELSON', desc: 'Drive an armed ground robot from its camera for 40 s: turret LMG plus three rockets; it can be destroyed' };
KS_ORDER.splice(KS_ORDER.indexOf('chopper') >= 0 ? KS_ORDER.indexOf('chopper') : KS_ORDER.length - 1, 0, 'wheel');
KS_ICON.wheel = '<svg viewBox="0 0 24 24"><g fill="currentColor"><rect x="5" y="8" width="11" height="6" rx="1.2"/><rect x="15" y="9.6" width="7" height="1.8"/><rect x="7" y="5" width="5" height="3" rx=".6"/><circle cx="6" cy="17" r="2.2"/><circle cx="11" cy="17" r="2.2"/><circle cx="16" cy="17" r="2.2"/></g></svg>';
KS_FEED.wheel = 'WHEELSON';
const WH = { on: false };
const _whSup = supportStart; supportStart = function () { if (SURV.support[0] === 'wheel' && supOn() && player.alive && game.state === 'play' && !PRED.on) { if (SURV.open) closeBuy(); SURV.support.shift(); return wheelsonStart(); } return _whSup(); };
function wheelsonMesh() { const g = new THREE.Group(), body = new THREE.MeshStandardMaterial({ color: 0x4d5441, metalness: 0.45, roughness: 0.6 }), dark = new THREE.MeshStandardMaterial({ color: 0x1c1d1a, metalness: 0.4, roughness: 0.8 }), steel = new THREE.MeshStandardMaterial({ color: 0x6a6d70, metalness: 0.85, roughness: 0.35 });
  const B = (w, h, d, x, y, z, m, par = g) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; par.add(o); return o; };
  B(0.62, 0.22, 0.9, 0, 0.34, 0, body); B(0.5, 0.08, 0.7, 0, 0.49, 0.02, body); B(0.66, 0.05, 0.94, 0, 0.24, 0, dark); /* hull, deck, skirt */
  const wheels = []; for (const sx of [-1, 1]) for (const z of [-0.34, 0, 0.34]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 14), dark); w.rotation.z = Math.PI / 2; w.position.set(sx * 0.38, 0.17, z); g.add(w); wheels.push(w);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.13, 8), steel); hub.rotation.z = Math.PI / 2; hub.position.copy(w.position); g.add(hub); }
  const tur = new THREE.Group(); tur.position.set(0, 0.56, -0.02); g.add(tur); B(0.3, 0.14, 0.34, 0, 0.05, 0, body, tur); B(0.05, 0.05, 0.42, 0.06, 0.07, -0.32, steel, tur); B(0.08, 0.09, 0.14, 0.06, 0.07, -0.12, dark, tur); /* turret, LMG barrel, receiver */
  B(0.12, 0.12, 0.26, -0.15, 0.08, -0.08, dark, tur); for (const k of [0, 1, 2]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.02, 8), steel); t.rotation.x = Math.PI / 2; t.position.set(-0.15 + (k - 1) * 0.035, 0.08, -0.215); t.name = 'rk' + k; tur.add(t); } /* rocket pod */
  const cam = B(0.07, 0.05, 0.05, 0, 0.17, -0.12, dark, tur); const lens = new THREE.Mesh(new THREE.CircleGeometry(0.016, 10), new THREE.MeshBasicMaterial({ color: 0xff3030 })); lens.position.set(0, 0.17, -0.151); lens.rotation.y = Math.PI; tur.add(lens);
  g.userData = { wheels, tur }; return g; }
function wheelsonStart() { droneStart(); if (DR.g) scene.remove(DR.g); const g = wheelsonMesh(), P = player, f = new V3(-Math.sin(P.yaw), 0, -Math.cos(P.yaw));
  const p = new V3(P.pos.x + f.x * 1.4, 0, P.pos.z + f.z * 1.4); p.y = TH(p.x, p.z); g.position.copy(p); scene.add(g);
  Object.assign(DR, { g, pos: p, life: 40, hp: 10, pitch: -0.05 }); WH.on = true; WH.rk = 3; WH.heat = 0; WH.cd = 0; WH.prevR = false; WH.over = false;
  const ov = $('predov'); if (ov) ov.querySelector('.ptop b').textContent = 'WHEELSON'; renderer.domElement.style.filter = 'saturate(0.55) contrast(1.2)'; showHint('WHEELSON DEPLOYED', '#5dff9a'); sfx.play('slide'); }
function whShoot() { const d = new V3(-Math.sin(DR.yaw) * Math.cos(DR.pitch), Math.sin(DR.pitch), -Math.cos(DR.yaw) * Math.cos(DR.pitch)); d.x += rand(-0.012, 0.012); d.y += rand(-0.01, 0.01); d.z += rand(-0.012, 0.012); d.normalize();
  const o = camera.position.clone(), hit = raycast(o, d, 150, true, null, true), end = o.clone().addScaledVector(d, hit.t), mz = DR.pos.clone().add(new V3(0, 0.63, 0)).addScaledVector(d, 0.5);
  spawnTracer(mz, end, 0xffd890, 900, 0.012); sfx.gun(WEAPONS[widx('lmg')].snd, {}); camPunch.v += rand(-0.4, 0.4); DR.pitch += 0.004;
  if (hit.enemy && !isAlly(PLAYER_T, hit.enemy)) { game.ksKind = 'wheel'; game.ownSupport = true; try { const k = hit.enemy.damage(hit.head ? 40 : 26, hit.head, { x: d.x, z: d.z }); bloodHit(end.clone(), d, hit.head); if (!k) hitMarker(false, hit.head); } finally { game.ksKind = null; game.ownSupport = false; } }
  else if (hit.box && hit.t < 150) { try { impactFx(end, hit.nx, hit.ny, hit.nz, hit.box, true); addDecal(end, hit.nx, hit.ny, hit.nz, hit.box); } catch (e) {} } }
function whRocket() { if (WH.rk <= 0) { sfx.play('empty'); return; } WH.rk--; const t = DR.g.userData.tur.getObjectByName('rk' + WH.rk); if (t) t.visible = false;
  const d = new V3(-Math.sin(DR.yaw) * Math.cos(DR.pitch), Math.sin(DR.pitch), -Math.cos(DR.yaw) * Math.cos(DR.pitch)), p = DR.pos.clone().add(new V3(0, 0.66, 0)).addScaledVector(d, 0.6);
  spawnRocket(p, d.multiplyScalar(55), MP.active ? MP.myId : 'player'); sfx.boom(4, 0, 0.3); camPunch.v += 2; }
function wheelTick(dt) {
  if (!player.alive || game.state !== 'play') return whEnd();
  DR.t += dt; if (DR.t > DR.life) return whEnd('WHEELSON · BATTERY FLAT');
  const f = new V3(-Math.sin(DR.yaw), 0, -Math.cos(DR.yaw)), r = new V3(Math.cos(DR.yaw), 0, -Math.sin(DR.yaw)), mv = new V3();
  if (TOUCH.on && (TOUCH.mx || TOUCH.my)) { mv.addScaledVector(r, TOUCH.mx); mv.addScaledVector(f, -TOUCH.my); } /* #247 touch stick drives it */ if (keys.KeyW) mv.add(f); if (keys.KeyS) mv.sub(f); if (keys.KeyD) mv.add(r); if (keys.KeyA) mv.sub(r); if (gp.on && gp.lx !== undefined) { mv.addScaledVector(r, gp.lx || 0); mv.addScaledVector(f, -(gp.ly || 0)); }
  if (mv.lengthSq() > 0) { mv.normalize(); const step = 6.5 * dt, o = DR.pos.clone(); o.y += 0.35; const h = raycast(o, mv, step + 0.55, false);
    if (h.t > step + 0.5) { const nx = DR.pos.x + mv.x * step, nz = DR.pos.z + mv.z * step, ny = TH(nx, nz); if (ny - DR.pos.y < 0.45) { DR.pos.x = nx; DR.pos.z = nz; } }
    for (const w of DR.g.userData.wheels) w.rotation.x += dt * 30 * (mv.dot(f) >= 0 ? -1 : 1); }
  const [x0, z0, x1, z1] = world.L.bounds; DR.pos.x = clamp(DR.pos.x, x0, x1); DR.pos.z = clamp(DR.pos.z, z0, z1);
  const gy = TH(DR.pos.x, DR.pos.z); DR.pos.y += (gy - DR.pos.y) * Math.min(1, dt * 12);
  DR.g.position.copy(DR.pos); const bodyYaw = DR.g.rotation.y, want = DR.yaw; if (mv.lengthSq() > 0) DR.g.rotation.y = want; DR.g.userData.tur.rotation.y = want - DR.g.rotation.y;
  const d = new V3(-Math.sin(DR.yaw) * Math.cos(DR.pitch), Math.sin(DR.pitch), -Math.cos(DR.yaw) * Math.cos(DR.pitch));
  DR.g.userData.tur.visible = false; /* you are the turret camera: don't render your own turret block in front of the lens */ camera.position.copy(DR.pos).add(new V3(0, 0.82, 0)).addScaledVector(f, 0.12); camera.lookAt(camera.position.clone().add(d)); camera.fov = 70; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); sky.position.copy(camera.position);
  /* guns */
  WH.cd -= dt; WH.heat = Math.max(0, WH.heat - dt * (WH.over ? 0.45 : 0.3)); if (WH.over && WH.heat <= 0.35) WH.over = false;
  if ((mouseL || (gp.on && gp.fire)) && !WH.over && WH.cd <= 0) { WH.cd = 0.1; WH.heat += 0.045; whShoot(); if (WH.heat >= 1) { WH.over = true; sfx.play('empty'); } }
  const rr = !!mouseR || !!(gp.on && gp.alt); if (rr && !WH.prevR) whRocket(); WH.prevR = rr;
  /* enemy bots shoot it */
  DR.aaT -= dt; if (DR.aaT <= 0 && !MP.active) { DR.aaT = 0.6; for (const e of enemies) { if (e.dead || isAlly(PLAYER_T, e) || !e.W || e.W.melee || e.W.shield) continue; if (e.pos.distanceTo(DR.pos) > 40 || Math.random() > 0.4 || !los(e.pos.x, e.pos.y + 1.45, e.pos.z, DR.pos.x, DR.pos.y + 0.5, DR.pos.z)) continue;
      try { spawnTracer(new V3(e.pos.x, e.pos.y + 1.45, e.pos.z), DR.pos.clone().add(new V3(rand(-0.3, 0.3), 0.4, rand(-0.3, 0.3))), 0xffd27a, 700, 0.014); sfx.gun(e.W.snd, spatial(e.pos)); } catch (er) {}
      if (Math.random() < 0.5) { DR.hp--; try { sparks.burst(DR.pos.x, DR.pos.y + 0.4, DR.pos.z, 6, 3, 1, 0.85, 0.5, 0.25, 1); } catch (er) {} camPunch.v += 1.5; sfx.play('clang', { vol: 0.6 });
        if (DR.hp <= 0) { try { spawnBoom(DR.pos.clone().add(new V3(0, 0.4, 0)), 1.4); feedLine(e.name || 'Enemy', null, e.W.short || e.W.name, false, 'Wheelson', null, true); } catch (er) {} return whEnd('WHEELSON DESTROYED'); } } break; } }
  const ov = $('predov'); if (!ov) return; ov.querySelector('.pbar u').style.width = (100 * (1 - DR.t / DR.life)).toFixed(1) + '%';
  setHTML(ov.querySelector('.ptop span'), `LMG ${WH.over ? 'OVERHEAT' : Math.round(WH.heat * 100) + '%'} · ROCKETS ${'■'.repeat(WH.rk)}${'□'.repeat(3 - WH.rk)} · HULL ${Math.max(0, DR.hp)}`);
  setHTML(ov.querySelector('.phelp'), gp.on ? '<kbd>STICKS</kbd> drive · <kbd>RT</kbd> LMG · <kbd>LT</kbd> rocket · <kbd>LB</kbd> exit' : '<kbd>WASD</kbd> drive · <kbd>CLICK</kbd> LMG · <kbd>RMB</kbd> rocket · <kbd>T</kbd> exit');
  const bx = ov.querySelector('.pbox'); if (bx._h) { bx._h = ''; bx.innerHTML = ''; } }
function whEnd(msg) { WH.on = false; const g = DR.g; if (DR.on) droneEnd(msg); if (g) scene.remove(g); }
{ const _dt = droneTick; droneTick = function (dt) { if (WH.on) return wheelTick(dt); return _dt(dt); }; }
{ const _de = droneEnd; droneEnd = function (msg) { if (WH.on && msg === 'DRONE LANDED') { WH.on = false; return _de('WHEELSON RECALLED'); } if (WH.on) WH.on = false; return _de(msg); }; }
function wheelReset() { if (WH.on) whEnd(); }
