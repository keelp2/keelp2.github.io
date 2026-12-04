// ============================================================ CLASSES
const CLASSES = {
  assault: { model: 'knight', glove: 0x2a2a2a, sleeve: 0xc8b48e, name: 'ASSAULT', desc: 'Frontline rifleman. Solid at every range.', passive: 'Faster health regen', hp: 100, speed: 1, jump: 1, nades: 2, nadeMax: 3, headMul: 1, regen: 20,
    ability: 'ADRENALINE', abDesc: 'Heal 40 HP and move 30% faster for 4s', cd: 20 },
  scout: { model: 'ginger', glove: 0x8a7656, sleeve: 0xd8c8a4, name: 'SCOUT', desc: 'Light kit, fast feet. First into every fight.', passive: '+12% speed, higher jumps', hp: 100, speed: 1.12, jump: 1.12, nades: 1, nadeMax: 2, headMul: 1, regen: 14,
    ability: 'DASH', abDesc: 'Burst forward in your move direction', cd: 6 },
  heavy: { model: 'ogre', glove: 0x1e1e1e, sleeve: 0x8a8a84, name: 'HEAVY', desc: 'Blast-rated armour and a big gun. Slow, but shrugs off explosions.', passive: '40% less explosive damage · 4 grenades', hp: 100, speed: 0.9, jump: 0.95, nades: 3, nadeMax: 4, headMul: 1, regen: 14,
    ability: 'ARMOR PLATES', abDesc: '+60 shield that absorbs damage for 6s', cd: 25 },
  recon: { model: 'fairy', glove: 0x4a4a3a, sleeve: 0x8f9a72, name: 'RECON', desc: 'Ghillie-suited marksman with eyes in the sky.', passive: '+20% headshot damage', hp: 100, speed: 1, jump: 1, nades: 2, nadeMax: 3, headMul: 1.2, regen: 14,
    ability: 'UAV SCAN', abDesc: 'Reveal all enemies on radar and through walls for 7s', cd: 18 },
  wolf: { model: 'wolf', glove: 0x1a1a1a, sleeve: 0x5a5c60, name: 'BREACHER', desc: 'Door-kicker. Clears rooms and blows cover open.', passive: 'Heartbeat sensor: radar shows foes within 20m', hp: 100, speed: 1.08, jump: 1.05, nades: 1, nadeMax: 2, headMul: 1, regen: 16,
    ability: 'BREACH CHARGE', abDesc: 'Slap a shaped charge ahead of you: a forward blast (up to 60 damage, knockback) that stuns anyone in front within 7 m', cd: 16 },
  witch: { model: 'witch', glove: 0x5a4a32, sleeve: 0xb0a080, name: 'GRENADIER', desc: 'Explosives expert. Owns choke points.', passive: '+1 grenade, bigger blasts', hp: 100, speed: 1, jump: 1, nades: 3, nadeMax: 4, headMul: 1, regen: 14,
    ability: 'GAS CANISTER', abDesc: 'Lob a canister that vents a yellow toxic cloud: 25 dmg/s for 5 s', cd: 20 },
};
let THUMBS = {}; let previewSelect = () => {}; let refreshAvatar = () => {}; let botBoard = () => botTable(BD.stats.slice().sort((a, b) => b.kills - a.kills || a.deaths - b.deaths));
const clouds = [];
function areaDamage(x, y, z, r, dmg, kb, attacker) { // damages enemies / remote players around a point (not the local player)
  let n = 0;
  for (const list of [enemies, remoteList]) for (const e of list) {
    if (e.dead || isAlly(attacker === 'player' ? PLAYER_T : attacker, e)) continue; const cx = e.pos.x, cy = e.pos.y + e.h * 0.5, cz = e.pos.z, d = Math.hypot(cx - x, cy - y, cz - z); if (d > r) continue; e.lastBlast = { x, y, z, t: game.time };
    const f = 1 - (d / r) * 0.5, dx = (cx - x) / (d || 1), dz = (cz - z) / (d || 1);
    if (e.damage(dmg * f, false, { x: dx * kb * f, z: dz * kb * f }, attacker) !== undefined) n++;
  }
  return n;
}
/* molotov fire: flickering flame billboards carpeting the burn area, a dark smoke plume and a flickering fire light that dies down with it */
let fireLight = null;
function fireTick(c, dt) { if (!c.fl) { c.fl = []; c.t0 = c.t; const n = 30; for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, rr = Math.sqrt(Math.random()) * c.r * 0.85, x = c.x + Math.cos(a) * rr, z = c.z + Math.sin(a) * rr;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: nadeFlameTex(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, color: 0xffd8a0 })); sp.position.set(x, (typeof TH === 'function' ? TH(x, z) : c.y) + 0.7, z); sp.userData = { s: rand(0.9, 1.8), ph: Math.random() * 6.28 }; fx.add(sp); c.fl.push(sp); }
    if (!fireLight) { fireLight = new THREE.PointLight(0xff8a3a, 0, 14, 1.6); fx.add(fireLight); }
    { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,150,50,0.9)'); gr.addColorStop(1, 'rgba(255,80,10,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(c.r * 2.4, c.r * 2.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); gl.rotation.x = -Math.PI / 2; gl.position.set(c.x, (typeof TH === 'function' ? TH(c.x, c.z) : c.y) + 0.04, c.z); fx.add(gl); c.fl.push(gl); gl.userData = { glow: true }; } } /* the ground glows under it */
  const life = clamp(c.t / Math.min(1.5, c.t0), 0, 1) * clamp((c.t0 - c.t) / 0.25, 0, 1), tt = game.time;
  for (const f of c.fl) { if (f.userData.glow) { f.material.opacity = life * (0.75 + 0.25 * Math.sin(tt * 13)); continue; } const u = f.userData, fl = 0.75 + 0.25 * Math.sin(tt * 17 + u.ph) + 0.1 * Math.sin(tt * 41 + u.ph * 3); f.scale.set(0.8 * u.s * fl * life + 0.001, 1.5 * u.s * (0.85 + 0.3 * fl) * life + 0.001, 1); f.material.opacity = life; }
  fireLight.position.set(c.x, c.y + 1, c.z); fireLight.intensity = 14 * life * (0.8 + 0.2 * Math.sin(tt * 23)); if (c.t < 0.05) fireLight.intensity = 0;
  if (Math.random() < dt * 6 * life) spawnPuff(new V3(c.x + rand(-c.r, c.r) * 0.6, c.y + 1.2, c.z + rand(-c.r, c.r) * 0.6), new V3(rand(-0.2, 0.2), rand(0.6, 1.2), rand(-0.2, 0.2)), 0.6, 2.6, rand(2, 3.2), [0.12, 0.11, 0.1], 0.5, false, 1.2); } /* black smoke */
function breachBlast(at, f, owner) { /* shaped-charge blast: a real explosion at the charge, dust thrown forward, damage/knockback/stun in a 7 m forward cone */
  try { spawnBoom(at, 1.6); } catch (e) {} sparks.burst(at.x, at.y, at.z, 40, 10, 1, 0.7, 0.3, 0.5, 0.4); const s = spatial(at); sfx.boom(s.dist, s.pan, 1.0, s.pos); noise(at, 50, null);
  for (let i = 0; i < 14; i++) { const a = rand(-0.6, 0.6), dx = f.x * Math.cos(a) - f.z * Math.sin(a), dz = f.x * Math.sin(a) + f.z * Math.cos(a); spawnPuff(at.clone(), new V3(dx * rand(4, 9), rand(0.3, 1.5), dz * rand(4, 9)), 0.6, 2.4, rand(1.2, 2.2), [0.55, 0.5, 0.42], 0.5, false, 0.05); }
  debris.burst(at.x, at.y, at.z, 22, 7, 0.3, 0.27, 0.24, 1, 0.5, f.x, 0.3, f.z);
  if (owner !== 'player' && owner !== MP.myId) { const dd = player.pos.distanceTo(at); if (dd < 8) rumble(0.6, 0.6, 250); return; }
  game.shake = Math.min(1, game.shake + 0.35); rumble(0.9, 0.7, 300); let n = 0;
  for (const list of [enemies, remoteList]) for (const e of list) { if (e.dead || isAlly(PLAYER_T, e)) continue; const dx = e.pos.x - at.x, dz = e.pos.z - at.z, d = Math.hypot(dx, dz); if (d > 7 || Math.abs(e.pos.y + 1 - at.y) > 3) continue;
    if (d > 0.8 && (dx * f.x + dz * f.z) / d < 0.35) continue; if (!los(at.x, at.y, at.z, e.pos.x, e.pos.y + e.h * 0.6, e.pos.z)) continue; const k = 1 - d / 7 * 0.6;
    if (e.damage(60 * k, false, { x: (dx / (d || 1)) * 14 * k, z: (dz / (d || 1)) * 14 * k }, 'player') !== undefined) n++; e.stunT = Math.max(e.stunT || 0, 2.5 * k); }
  if (n) { hitMarker(false, false, 'nade'); showHint('BREACH — ' + n + ' HIT', '#ffcf6b'); } else showHint('BREACH CHARGE', '#ffcf6b'); }
function updateClouds(dt) {
  for (let i = clouds.length - 1; i >= 0; i--) {
    const c = clouds[i]; c.t -= dt; c.tick -= dt;
    if (c.fire) { fireTick(c, dt); }
    if (c.fire) { for (let q = 0; q < 3; q++) sparks.emit(c.x + rand(-c.r, c.r) * 0.75, c.y + 0.1, c.z + rand(-c.r, c.r) * 0.75, rand(-0.3, 0.3), rand(1.5, 3.5), rand(-0.3, 0.3), 1, rand(0.35, 0.6), 0.1, rand(0.4, 0.8), -0.2); if (Math.random() < 0.3) debris.emit(c.x + rand(-c.r, c.r) * 0.6, c.y + 1, c.z + rand(-c.r, c.r) * 0.6, 0, 1.2, 0, 0.15, 0.14, 0.13, 2, -0.1); }
    else if (Math.random() < dt * 5) spawnPuff(new V3(c.x + rand(-1, 1) * c.r * 0.6, c.y + 0.2, c.z + rand(-1, 1) * c.r * 0.6), new V3(rand(-0.3, 0.3), rand(0.1, 0.3), rand(-0.3, 0.3)), 0.8, 2, rand(1.5, 2.5), [0.7, 0.74, 0.32], 0.35, false, 0.05); /* wisps curling off the gas */
    if (c.tick <= 0) { c.tick = 0.25;
      if (c.owner === MP.myId || c.owner === 'player' || !MP.active) { const n = areaDamage(c.x, c.y + 0.8, c.z, c.r, (c.fire ? 32 : 25) * 0.25, 0, 'player'); if (n) hitMarker(false, false, c.fire ? 'fire' : 'nade'); }
      if (c.owner !== MP.myId && player.alive && Math.hypot(player.pos.x - c.x, player.pos.z - c.z) < c.r && Math.abs(player.pos.y - c.y) < 2.5) damagePlayer(25 * 0.25 * (c.owner ? 1 : 0), null, c.owner);
    }
    if (c.t <= 0) { if (c.fl) for (const f of c.fl) fx.remove(f); clouds.splice(i, 1); }
  }
}
if (!CLASSES[settings.cls]) settings.cls = 'assault';
const HEALTH = { hardcore: 30, core: 100, tough: 150, classic: 100 }; if (settings.hv !== 4) { if (settings.health !== 'hardcore') settings.health = 'core'; settings.hv = 4; } if (!HEALTH[settings.health]) settings.health = 'core'; // 100 HP is the default, like MW3 Core (≈0.2–0.35 s close-range kills); Hardcore 30 like MW3; Tough 150 for longer fights
const hpMul = () => (MP.active ? (HEALTH[MP.health] || 100) : HEALTH[settings.health]) / 100; // everyone shares one value; online the host decides
const cls = () => CLASSES[settings.cls];
function useAbility() {
  const C = cls(), P = player;
  if (!P.alive || P.abilityCD > 0) { if (P.alive) showHint(C.ability + ' RECHARGING', '#ff6b5a'); return; }
  P.abilityCD = C.cd;
  if (settings.cls === 'assault') { P.hp = Math.min(P.maxHp, P.hp + 40); P.regenCap = Math.max(P.regenCap, Math.ceil(P.hp / 25) * 25); P.stimT = 4; P.abFx = { k: 'stim', t: 4, t0: 4 }; sfx.play('pad'); sfx.play('pin', { vol: 0.6 }); showHint('ADRENALINE — +40 HP', '#5dff9a'); }
  else if (settings.cls === 'scout') {
    const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw);
    const f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) - (gp.on ? gp.my || 0 : 0) - (TOUCH.on ? TOUCH.my || 0 : 0), st = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + (gp.on ? gp.mx || 0 : 0) + (TOUCH.on ? TOUCH.mx || 0 : 0);
    let wx = -sy * f + cy * st, wz = -cy * f - sy * st; const l = Math.hypot(wx, wz); if (l < 0.1) { wx = -sy; wz = -cy; } else { wx /= l; wz /= l; }
    P.vel.x = wx * 17; P.vel.z = wz * 17; if (P.onGround) P.vel.y = 2.5; sfx.play('slide'); sfx.play('swing', { vol: 0.8 }); vm.kick = 0.4; P.abFx = { k: 'dash', t: 0.45, t0: 0.45 };
  }
  else if (settings.cls === 'heavy') { P.shield = 60; P.shieldT = 6; P.abFx = { k: 'plate', t: 0.7, t0: 0.7 }; sfx.play('magin', { vol: 0.9 }); sfx.play('rack', { vol: 0.6 }); showHint('ARMOR PLATES ON', '#6dc8ff'); }
  else if (settings.cls === 'wolf') { /* breach charge: a shaped charge thrown down just ahead — the blast goes forward, not all round you */
    aimBasis(); const f = new V3(_f.x, 0, _f.z).normalize(); let d0 = 2.2; for (let s = 0.4; s <= 2.2; s += 0.2) if (pointInBox(P.pos.x + f.x * s, P.pos.y + 1, P.pos.z + f.z * s, 0.15)) { d0 = Math.max(0.6, s - 0.3); break; }
    const at = new V3(P.pos.x + f.x * d0, P.pos.y + 0.9, P.pos.z + f.z * d0); breachBlast(at, f, 'player'); vm.kick = 0.8;
    if (MP.active) netSend({ t: 'nade', p: v3a(at), v: [f.x, 0, f.z], breach: 1 });
  }
  else if (settings.cls === 'witch') {
    aimBasis(); const pos = camera.position.clone().addScaledVector(_f, 0.6), vel = _f.clone().multiplyScalar(14).add(new V3(0, 4, 0));
    const mesh = nadeMesh('gas').g; mesh.position.copy(pos); fx.add(mesh); grenades.push({ pos, vel, mesh, t: 1.3, owner: MP.myId, brew: true, kind: 'gas', spin: new V3(rand(4, 8), 0, rand(-2, 2)) }); sfx.play('throw');
    if (MP.active) netSend({ t: 'nade', p: v3a(pos), v: v3a(vel), brew: 1 });
  }
  else { P.pulseT = 7; P.abFx = { k: 'scan', t: 0.6, t0: 0.6 }; sfx.play('charge'); showHint('UAV ONLINE — ENEMIES REVEALED', '#ffcf6b'); for (const e of enemies) if (!e.dead) e.revealed = true; }
}


/* first-person ability animations: Adrenaline = the support hand jabs an auto-injector into the forearm and thumbs the plunger; Armor Plates = a ceramic
   plate is pushed down into the vest. The gun dips out of the way while it happens. */
let _abvm = null; const ABVMget = () => _abvm || (_abvm = (() => { const R = new THREE.Group(); R.visible = false; vmScene.add(R);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xd8e8f0, roughness: 0.1, transparent: true, opacity: 0.55, clearcoat: 1 }), dark = new THREE.MeshStandardMaterial({ color: 0x23262a, roughness: 0.5, metalness: 0.6 });
  const fluid = new THREE.MeshStandardMaterial({ color: 0x48e07a, emissive: 0x0d3a1a, roughness: 0.3 }), steel = new THREE.MeshStandardMaterial({ color: 0xc8ccd0, roughness: 0.25, metalness: 0.9 }), cap = new THREE.MeshStandardMaterial({ color: 0xffb020, roughness: 0.5 });
  const stim = new THREE.Group(); const add = (p, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); p.add(o); return o; };
  add(stim, new THREE.CylinderGeometry(0.011, 0.011, 0.1, 14), glass); const fl = add(stim, new THREE.CylinderGeometry(0.0095, 0.0095, 0.08, 12), fluid, 0, -0.005, 0); add(stim, new THREE.CylinderGeometry(0.013, 0.013, 0.012, 14), cap, 0, 0.054, 0);
  const plunger = add(stim, new THREE.CylinderGeometry(0.004, 0.004, 0.05, 8), steel, 0, 0.075, 0); add(plunger, new THREE.CylinderGeometry(0.011, 0.011, 0.004, 14), dark, 0, 0.025, 0); add(stim, new THREE.CylinderGeometry(0.0012, 0.0012, 0.035, 6), steel, 0, -0.067, 0);
  for (const m of handMesh(new V3(0, 0.02, 0), new V3(0, 1, 0), new V3(-0.6, 0, 0.8), 0.012, 1, { thumbAl: 0.05 })) stim.add(m);
  const sarm = add(stim, new THREE.CylinderGeometry(0.034, 0.04, 0.4, 14, 8, true), sleeveMat, -0.05, -0.2, 0.06, 0.35, 0, 0.25); /* the forearm runs down out of view */
  const plate = new THREE.Group(), pm = new THREE.MeshStandardMaterial({ color: 0x4a4e3c, roughness: 0.85 }); const pb = add(plate, new THREE.BoxGeometry(0.24, 0.3, 0.018, 2, 2, 1), pm);
  { const p = pb.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - p.getX(i) ** 2 * 0.9); pb.geometry.computeVertexNormals(); } /* curved like a real SAPI plate */
  add(plate, new THREE.BoxGeometry(0.2, 0.06, 0.002), new THREE.MeshStandardMaterial({ color: 0xd8d0b0, roughness: 0.9 }), 0, 0.06, 0.011); /* the label */
  for (const m of handMesh(new V3(0, 0.15, 0.0), new V3(1, 0, 0), new V3(0, 1, -0.3), 0.012, 1)) plate.add(m);
  add(plate, new THREE.CylinderGeometry(0.034, 0.04, 0.4, 14, 8, true), sleeveMat, -0.16, 0.02, 0.08, 0.3, 0, 0.75);
  stim.scale.setScalar(0.62); plate.scale.setScalar(0.6); R.add(stim, plate); return { R, stim, plate, plunger, fl }; })()); /* built on first use (the hand builder is defined later) */
function abilityVMLower() { const F = player.abFx; if (!F || F.t <= 0 || !(F.k === 'stim' || F.k === 'plate')) return 0; const u = (F.t0 - F.t) / (F.k === 'stim' ? 0.85 : 0.7); if (u >= 1) return 0; return Math.min(1, u * 5, (1 - u) * 5); }
function abilityVMTick() { const F = player.abFx; if (!_abvm && !(F && F.t > 0 && (F.k === 'stim' || F.k === 'plate'))) return; const A = ABVMget(); let on = false;
  if (F && F.t > 0 && player.alive && !ng.on) { if (F.k === 'stim') { const u = (F.t0 - F.t) / 0.85; if (u < 1) { on = true; A.stim.visible = true; A.plate.visible = false;
      const inn = smooth(0, 0.3, u), jab = smooth(0.32, 0.42, u) * (1 - smooth(0.75, 0.9, u)), out = smooth(0.78, 1, u), push = smooth(0.45, 0.65, u);
      A.stim.position.set(lerp(-0.3, -0.05, inn) - 0.25 * out + 0.02 * jab, lerp(-0.42, -0.12, inn) - 0.3 * out - 0.025 * jab, -0.4); A.stim.rotation.set(0.15, 0.3, -1.0 - 0.15 * jab);
      A.plunger.position.y = 0.075 - 0.035 * push; A.fl.scale.y = 1 - 0.85 * push; A.fl.position.y = -0.005 - 0.034 * push; } }
    else if (F.k === 'plate') { const u = (F.t0 - F.t) / 0.7; if (u < 1) { on = true; A.plate.visible = true; A.stim.visible = false; const inn = smooth(0, 0.35, u), down = smooth(0.45, 1, u);
      A.plate.position.set(lerp(-0.32, -0.08, inn), lerp(-0.35, -0.16, inn) - 0.3 * down, -0.46 + 0.06 * down); A.plate.rotation.set(-0.25 - 0.6 * down, 0.15, 0.1 * (1 - inn)); } } }
  A.R.visible = on; }
