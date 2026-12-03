// ============================================================ EFFECTS
const fx = new THREE.Group(); scene.add(fx);
// particles
class Particles {
  constructor(n, additive, size) {
    this.n = n; this.i = 0;
    this.p = new Float32Array(n * 3); this.c = new Float32Array(n * 3); this.base = new Float32Array(n * 3);
    this.v = new Float32Array(n * 3); this.life = new Float32Array(n); this.max = new Float32Array(n); this.grav = new Float32Array(n);
    for (let k = 0; k < n; k++) this.p[k * 3 + 1] = -999;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.c, 3));
    this.geo = g;
    this.mesh = new THREE.Points(g, new THREE.PointsMaterial({ size, map: TEX.dot, vertexColors: true, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, alphaTest: additive ? 0 : 0.3 }));
    this.mesh.frustumCulled = false; fx.add(this.mesh);
  }
  emit(x, y, z, vx, vy, vz, r, g, b, life, grav = 1) {
    const k = this.i; this.i = (this.i + 1) % this.n; const k3 = k * 3;
    this.p[k3] = x; this.p[k3 + 1] = y; this.p[k3 + 2] = z; this.v[k3] = vx; this.v[k3 + 1] = vy; this.v[k3 + 2] = vz;
    this.base[k3] = r; this.base[k3 + 1] = g; this.base[k3 + 2] = b; this.life[k] = this.max[k] = life; this.grav[k] = grav;
  }
  burst(x, y, z, n, spd, r, g, b, life, grav = 1, nx = 0, ny = 0, nz = 0) {
    for (let i = 0; i < n; i++) {
      let vx = rand(-1, 1), vy = rand(-1, 1), vz = rand(-1, 1); const l = Math.hypot(vx, vy, vz) || 1;
      vx = vx / l + nx; vy = vy / l + ny; vz = vz / l + nz; const s = spd * rand(0.3, 1);
      this.emit(x, y, z, vx * s, vy * s, vz * s, r, g, b, life * rand(0.6, 1.2), grav);
    }
  }
  update(dt) {
    let any = false;
    for (let k = 0; k < this.n; k++) {
      if (this.life[k] <= 0) continue; any = true; const k3 = k * 3;
      this.life[k] -= dt;
      if (this.life[k] <= 0) { this.p[k3 + 1] = -999; continue; }
      this.v[k3 + 1] -= 12 * this.grav[k] * dt;
      const dr = 1 - 1.5 * dt; this.v[k3] *= dr; this.v[k3 + 2] *= dr;
      this.p[k3] += this.v[k3] * dt; this.p[k3 + 1] += this.v[k3 + 1] * dt; this.p[k3 + 2] += this.v[k3 + 2] * dt;
      const f = this.life[k] / this.max[k];
      this.c[k3] = this.base[k3] * f; this.c[k3 + 1] = this.base[k3 + 1] * f; this.c[k3 + 2] = this.base[k3 + 2] * f;
    }
    if (any || this.dirty) { this.geo.attributes.position.needsUpdate = true; this.geo.attributes.color.needsUpdate = true; this.dirty = any; }
  }
}
let sparks, debris;
// tracers
const tracers = [];
const tracerGeo = new THREE.BoxGeometry(1, 1, 1);
function initTracers() {
  for (let i = 0; i < 40; i++) {
    const m = new THREE.Mesh(tracerGeo, new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.visible = false; fx.add(m); tracers.push({ m, a: new V3(), b: new V3(), dir: new V3(), len: 0, t: 0, speed: 0, live: false });
  }
}
let tracerI = 0;
function spawnTracer(a, b, color, speed = 320, width = 0.025) {
  if (POTG.on && game.state === 'play') potgEvent('tr', { a: [a.x, a.y, a.z], b: [b.x, b.y, b.z] });
  const tr = tracers[tracerI]; tracerI = (tracerI + 1) % tracers.length;
  tr.a.copy(a); tr.b.copy(b); tr.dir.subVectors(b, a); tr.len = tr.dir.length(); if (tr.len < 0.5) return; tr.dir.divideScalar(tr.len);
  tr.t = 0; tr.speed = speed; tr.live = true; tr.m.visible = false; tr.m.material.color.setHex(color); tr.w = width; /* shown on its first update, never with a stale transform */
}
const _ta = new V3(), _tb = new V3();
function updateTracers(dt) {
  for (const tr of tracers) {
    if (!tr.live) continue;
    tr.t += dt; const run = tr.t * tr.speed, head = Math.min(tr.len, run), tail = Math.max(0, run - Math.min(6, tr.speed * 0.008)); /* the tail keeps flying after the head lands, so every tracer finishes */
    if (tail >= tr.len - 0.01 || tr.t > 3) { tr.live = false; tr.m.visible = false; continue; }
    _ta.copy(tr.a).addScaledVector(tr.dir, tail); _tb.copy(tr.a).addScaledVector(tr.dir, head);
    if (head - tail < 0.01) continue; tr.m.visible = true; tr.m.position.addVectors(_ta, _tb).multiplyScalar(0.5); tr.m.lookAt(_tb);
    tr.m.scale.set(tr.w, tr.w, Math.max(0.01, head - tail)); tr.m.material.opacity = 1;
  }
}
// decals
const decals = []; let decalI = 0;
/* bullet holes by surface, painted into one atlas (4 × 2 cells of 128 px): concrete crater with chipped ring + hairline cracks,
   bright steel pock with a dark core and blued rim, splintered wood hole, soft dirt/sand scuff, star-cracked glass */
const DECAL_CELL = { concrete: 0, stone: 0, metal: 1, wood: 2, dirt: 3, sand: 3, grass: 3, glass: 4 }, DECAL_SIZE = [0.2, 0.11, 0.15, 0.24, 0.22], decalGeo = [];
function decalAtlas() { const C = 128, c = document.createElement('canvas'); c.width = C * 4; c.height = C * 2; const g = c.getContext('2d'), R = seeded(4040);
  const cell = (i, fn) => { g.save(); g.translate((i % 4) * C + C / 2, Math.floor(i / 4) * C + C / 2); fn(); g.restore(); };
  const rg = (r0, r1, stops) => { const gr = g.createRadialGradient(0, 0, r0, 0, 0, r1); stops.forEach(([o, c2]) => gr.addColorStop(o, c2)); return gr; };
  cell(0, () => { g.fillStyle = rg(0, 60, [[0, 'rgba(150,146,138,0.0)'], [0.35, 'rgba(176,172,164,0.85)'], [0.6, 'rgba(140,136,128,0.45)'], [1, 'rgba(120,116,110,0)']]); g.beginPath(); for (let k = 0; k < 18; k++) { const a = k / 18 * 6.283, r = 34 + R() * 22; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill();
    g.fillStyle = rg(0, 22, [[0, 'rgba(12,11,10,1)'], [0.6, 'rgba(40,38,34,0.95)'], [1, 'rgba(70,66,60,0)']]); g.beginPath(); g.arc(0, 0, 22, 0, 7); g.fill();
    g.strokeStyle = 'rgba(30,28,26,0.7)'; g.lineWidth = 1.2; for (let k = 0; k < 6; k++) { let a = R() * 6.283, r = 14, x = Math.cos(a) * r, y = Math.sin(a) * r; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 4; j++) { a += (R() - 0.5) * 0.6; r += 8 + R() * 8; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.stroke(); } });
  cell(1, () => { g.fillStyle = rg(0, 58, [[0, 'rgba(70,80,110,0.5)'], [0.5, 'rgba(90,70,60,0.35)'], [1, 'rgba(60,50,40,0)']]); g.beginPath(); g.arc(0, 0, 58, 0, 7); g.fill();
    g.fillStyle = rg(0, 30, [[0, 'rgba(240,240,236,1)'], [0.55, 'rgba(200,200,196,0.95)'], [1, 'rgba(150,150,146,0)']]); g.beginPath(); g.arc(0, 0, 30, 0, 7); g.fill(); g.fillStyle = rg(0, 12, [[0, 'rgba(20,20,20,1)'], [1, 'rgba(60,60,60,0.6)']]); g.beginPath(); g.arc(0, 0, 11, 0, 7); g.fill(); });
  cell(2, () => { g.fillStyle = 'rgba(214,180,130,0.9)'; for (let k = 0; k < 14; k++) { const a = R() * 6.283, l = 22 + R() * 34; g.save(); g.rotate(a); g.beginPath(); g.moveTo(8, -2.5); g.lineTo(l, -0.6); g.lineTo(l, 0.6); g.lineTo(8, 2.5); g.fill(); g.restore(); }
    g.fillStyle = rg(0, 26, [[0, 'rgba(18,12,8,1)'], [0.5, 'rgba(40,26,14,0.95)'], [1, 'rgba(90,60,30,0)']]); g.beginPath(); g.ellipse(0, 0, 24, 18, 0, 0, 7); g.fill(); });
  cell(3, () => { g.fillStyle = rg(0, 62, [[0, 'rgba(40,30,20,0.85)'], [0.45, 'rgba(60,46,32,0.5)'], [1, 'rgba(70,54,38,0)']]); g.beginPath(); for (let k = 0; k < 20; k++) { const a = k / 20 * 6.283, r = 40 + R() * 22; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); });
  cell(4, () => { g.strokeStyle = 'rgba(235,240,245,0.85)'; g.lineWidth = 1.3; for (let k = 0; k < 11; k++) { let a = k / 11 * 6.283 + R() * 0.3, r = 6; g.beginPath(); g.moveTo(Math.cos(a) * r, Math.sin(a) * r); for (let j = 0; j < 5; j++) { a += (R() - 0.5) * 0.25; r += 9 + R() * 4; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.stroke(); }
    g.lineWidth = 0.9; for (const r of [16, 30]) { g.beginPath(); for (let k = 0; k <= 22; k++) { const a = k / 22 * 6.283, rr = r + (R() - 0.5) * 5; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.stroke(); }
    g.fillStyle = rg(0, 9, [[0, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,0.3)']]); g.beginPath(); g.arc(0, 0, 8, 0, 7); g.fill(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function initDecals() {
  for (let i = 0; i < 5; i++) { const gq = new THREE.PlaneGeometry(1, 1), u = gq.attributes.uv, col = i % 4, row = Math.floor(i / 4); for (let j = 0; j < u.count; j++) u.setXY(j, (col + u.getX(j)) / 4, (1 - row + u.getY(j)) / 2); decalGeo.push(gq); } /* row 0 is the top of the canvas (v = 0.5..1) */
  const mat = MAT({ map: decalAtlas(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, roughness: 0.85 });
  for (let i = 0; i < 160; i++) { const m = new THREE.Mesh(decalGeo[0], mat); m.visible = false; fx.add(m); decals.push(m); }
}
function surfOfBox(b) { return b && b.m === 'floor' && b.y1 <= 0.05 ? (GROUNDSURF[world.L.ground] || 'dirt') : (b && SURF[b.m]) || 'concrete'; }
function impactFx(p, nx, ny, nz, box, snd) {
  potgEvent('imp', { p: [p.x, p.y, p.z], n: [nx, ny, nz], b: box });
  const k = surfOfBox(box), x = p.x + nx * 0.03, y = p.y + ny * 0.03, z = p.z + nz * 0.03;
  if (k === 'metal') { sparks.burst(x, y, z, 9, 6, 1, 0.85, 0.45, 0.25, 1, nx, ny, nz); }
  else if (k === 'wood') { debris.burst(x, y, z, 5, 3, 0.45, 0.32, 0.18, 0.7, 1, nx, ny, nz); debris.burst(x, y, z, 3, 1, 0.6, 0.52, 0.4, 1, 0.2, nx, ny, nz); }
  else if (k === 'grass' || k === 'dirt' || k === 'sand') { debris.burst(x, y, z, 7, 3.5, 0.42, 0.34, 0.24, 0.8, 1.4, nx, ny + 1.2, nz); debris.burst(x, y, z, 4, 1, 0.55, 0.48, 0.38, 1.4, 0.15, nx, ny, nz); }
  else { debris.burst(x, y, z, 4, 3, 0.55, 0.53, 0.5, 0.6, 1, nx, ny, nz); debris.burst(x, y, z, 5, 0.8, 0.7, 0.68, 0.64, 1.3, 0.1, nx, ny, nz); if (Math.random() < 0.3) sparks.burst(x, y, z, 2, 3, 1, 0.8, 0.5, 0.15, 1, nx, ny, nz); } // dust puff + chips
  impactPuff(x, y, z, nx, ny, nz, k, camera.position.distanceTo(p) < 12); if (k === 'metal') sparks.burst(x, y, z, 1, 0.2, 1, 0.95, 0.8, 0.06, 0, 0, 0, 0); /* a brief white-hot spark flash on steel */
  if (snd && camera.position.distanceTo(p) < 40) { const sp = spatial(p); sfx.play('imp_' + k, { vol: 0.5 / (1 + sp.dist * 0.08), pan: sp.pan }); if (k !== 'grass' && k !== 'dirt' && k !== 'sand' && Math.random() < 0.08) sfx.play('ric', { vol: 0.4, pan: sp.pan }); }
}
let nmT = 0;
function nearMiss(a, b) { // a round that passes close to your head cracks past
  if (!player.alive || game.time - nmT < 0.08) return; const h = playerHead(new V3()), d = b.clone().sub(a), L = d.length(); if (L < 2) return; d.divideScalar(L);
  const w = h.clone().sub(a), t = w.dot(d); if (t < 2 || t > L + 1) return; const miss = w.addScaledVector(d, -t).length(); if (miss > 0.25 && miss < 1.8) { nmT = game.time; sfx.play('whiz', { vol: 0.75, pan: rand(-0.6, 0.6) }); }
}
// ---- blood
const bloodDecals = []; let bloodI = 0;
function initBlood() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, r = Math.random() * 40, s = 4 + Math.random() * 16 * (1 - r / 50); g.fillStyle = `rgba(${90 + Math.random() * 40 | 0},0,0,${0.55 + Math.random() * 0.4})`; g.beginPath(); g.arc(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, s, 0, 7); g.fill(); }
  for (let i = 0; i < 10; i++) { const a = Math.random() * 6.28, r = 30 + Math.random() * 30; g.fillStyle = 'rgba(110,0,0,.8)'; g.beginPath(); g.arc(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 1 + Math.random() * 3, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, color: 0x9a1010 }), geo = new THREE.PlaneGeometry(1, 1);
  for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(geo, mat); m.visible = false; fx.add(m); bloodDecals.push(m); }
  // screen-edge splatter when you take damage
  const sc = document.createElement('canvas'); sc.width = 1280; sc.height = 720; const q = sc.getContext('2d');
  const vg = q.createRadialGradient(640, 360, 250, 640, 360, 760); vg.addColorStop(0, 'rgba(90,0,0,0)'); vg.addColorStop(1, 'rgba(110,0,0,.75)'); q.fillStyle = vg; q.fillRect(0, 0, 1280, 720);
  for (let i = 0; i < 260; i++) { const side = Math.floor(Math.random() * 4), e = Math.random(), d = Math.pow(Math.random(), 2.2) * 150, x = side < 2 ? e * 1280 : side === 2 ? d : 1280 - d, y = side === 0 ? d : side === 1 ? 720 - d : e * 720;
    q.fillStyle = `rgba(${110 + Math.random() * 50 | 0},0,0,${0.25 + Math.random() * 0.45})`; q.beginPath(); q.arc(x, y, 1 + Math.pow(Math.random(), 3) * 9, 0, 7); q.fill(); }
  const ov = document.createElement('div'); ov.id = 'bloodov'; ov.style.backgroundImage = `url(${sc.toDataURL()})`; $('hud').appendChild(ov);
}
// blood mist: a soft red puff that blooms and fades at the hit point (alongside the spray, droplets and splatter decals)
const mists = []; let mistTex = null;
function bloodMist(p, dir, s) {
  if (!mistTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(150,10,10,0.95)'); gr.addColorStop(0.45, 'rgba(110,6,6,0.55)'); gr.addColorStop(1, 'rgba(80,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); mistTex = new THREE.CanvasTexture(c); mistTex.colorSpace = THREE.SRGBColorSpace; }
  const m = mists.find(x => !x.on) || (() => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, transparent: true, depthWrite: false })); scene.add(sp); const o = { sp }; mists.push(o); return o; })();
  m.on = true; m.t = 0; m.life = 0.38 + s * 0.12; m.s = s; m.sp.visible = true; m.sp.position.copy(p).addScaledVector(dir, 0.08); m.v = dir.clone().multiplyScalar(0.9); m.sp.material.rotation = Math.random() * 6.28;
}
function updateMists(dt) { for (const m of mists) if (m.on) { m.t += dt; const k = m.t / m.life; if (k >= 1) { m.on = false; m.sp.visible = false; continue; } m.sp.position.addScaledVector(m.v, dt); m.sp.scale.setScalar((0.18 + 0.55 * Math.sqrt(k)) * m.s); m.sp.material.opacity = (1 - k) * 0.85; } }
function bloodHit(p, dir, head) { // spray + splatter on whatever is behind (and below) the victim
  if (settings.blood === false) return; potgEvent('blood', { p: [p.x, p.y, p.z], d: [dir.x, dir.y, dir.z], h: head ? 1 : 0 });
  bloodMist(p, dir, head ? 1.25 : 0.9); if (head) bloodMist(p.clone().addScaledVector(dir, 0.15), dir, 0.8);
  debris.burst(p.x, p.y, p.z, head ? 10 : 6, head ? 6 : 4.5, 0.5, 0.03, 0.03, 0.4, 2.0, dir.x * 1.4, dir.y * 1.4, dir.z * 1.4); // exit spray, fast droplets
  debris.burst(p.x, p.y, p.z, head ? 14 : 8, head ? 4 : 3, 0.42, 0.02, 0.02, 0.55, 1.3, dir.x, dir.y, dir.z);
  debris.burst(p.x, p.y, p.z, 6, 1.2, 0.5, 0.03, 0.03, 0.9, 0.4, -dir.x * 0.4, 0.2, -dir.z * 0.4);
  const h = raycast(p, dir, 3.2, false); if (h.t < 3.2 && h.box) placeBlood(p.clone().addScaledVector(dir, h.t), h.nx, h.ny, h.nz, rand(0.35, 0.8) * (head ? 1.3 : 1));
  else { const dn = raycast(p.clone().addScaledVector(dir, 0.6), new V3(0, -1, 0), 3, false); if (dn.t < 3 && dn.box) placeBlood(p.clone().addScaledVector(dir, 0.6).add(new V3(0, -dn.t, 0)), 0, 1, 0, rand(0.4, 0.9)); }
}
function placeBlood(p, nx, ny, nz, s) { const m = bloodDecals[bloodI]; bloodI = (bloodI + 1) % bloodDecals.length; m.position.set(p.x + nx * 0.015, p.y + ny * 0.015, p.z + nz * 0.015); m.lookAt(m.position.x + nx, m.position.y + ny, m.position.z + nz); m.rotation.z = Math.random() * 6.28; m.scale.set(s, s, s); m.visible = true; }
function addDecal(p, nx, ny, nz, box) { if (box && box.door) return;
  const m = decals[decalI]; decalI = (decalI + 1) % decals.length; const ci = box === 'glass' ? 4 : DECAL_CELL[surfOfBox(box)] ?? 0; m.geometry = decalGeo[ci]; m.userData.sz = DECAL_SIZE[ci];
  m.position.set(p.x + nx * 0.012, p.y + ny * 0.012, p.z + nz * 0.012);
  m.lookAt(m.position.x + nx, m.position.y + ny, m.position.z + nz); m.rotation.z = Math.random() * 6.28;
  const s = rand(0.7, 1.2) * m.userData.sz; m.scale.set(s, s, s); m.visible = true;
}
// explosion flashes
const booms = [];
const boomGeo = new THREE.SphereGeometry(1, 14, 10);
let boomLight;
function spawnBoom(p, r) {
  const m = new THREE.Mesh(boomGeo, new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.position.copy(p); fx.add(m); booms.push({ m, t: 0, r });
  boomLight.position.copy(p); boomLight.position.y += 1; boomLight.intensity = 260;
  explosionFx(p, r);
}
function explosionScorch(p, R) { /* a scorch mark only (molotov) */ const g = TH(p.x, p.z); if (!scorches.length) explosionFx(new V3(p.x, -500, p.z), 0.1); const m = scorches[scorchI]; scorchI = (scorchI + 1) % scorches.length; m.rotation.set(-Math.PI / 2, 0, Math.random() * 6.28); m.position.set(p.x, g + 0.03, p.z); m.scale.setScalar(R * 2.2); m.visible = true; }
/* the rest of a CoD-style blast: a rolling fireball that cools to black, a smoke column that hangs, a dust ring racing along the ground,
   chunks thrown out, and a scorch mark left behind */
const scorches = []; let scorchI = 0;
function explosionFx(p, r) { const R = Math.max(1, r), g = (typeof TH === 'function' ? TH(p.x, p.z) : p.y - 0.5), low = p.y - g < 1.5;
  for (let i = 0; i < 9; i++) { const d = new V3(rand(-1, 1), rand(0.1, 1), rand(-1, 1)).normalize(); spawnPuff(_tb.copy(p).addScaledVector(d, R * 0.15), d.multiplyScalar(R * rand(1.2, 2.6)), R * 0.32, 2.2, rand(0.45, 0.7), [1, rand(0.55, 0.75), 0.25], 0.95, true); } /* fireball */
  for (let i = 0; i < 12; i++) { const d = new V3(rand(-0.6, 0.6), rand(0.6, 1.4), rand(-0.6, 0.6)); spawnPuff(_tb.copy(p).add(new V3(rand(-0.4, 0.4) * R, rand(0, 0.5) * R, rand(-0.4, 0.4) * R)), d.multiplyScalar(R * rand(0.5, 1.1)), R * 0.4, 3.2, rand(3.2, 5), [0.16, 0.15, 0.14].map(c => c + rand(0, 0.06)), 0.75, false, 1.4); } /* black smoke column: buoyant, it climbs and hangs */
  if (low) for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283 + rand(-0.15, 0.15), d = new V3(Math.cos(a), 0.05, Math.sin(a)); spawnPuff(new V3(p.x + d.x * 0.4, g + 0.25, p.z + d.z * 0.4), d.multiplyScalar(R * rand(3.2, 4.6)), R * 0.28, 3, rand(1.2, 1.9), [0.62, 0.56, 0.47], 0.55); } /* shockwave dust */
  debris.burst(p.x, p.y + 0.2, p.z, 22, 9 * Math.sqrt(R), 0.22, 0.2, 0.18, 1.6, 2.4, 0, 1.6, 0); debris.burst(p.x, p.y + 0.2, p.z, 14, 6, 1, 0.65, 0.25, 0.6, 1.2, 0, 1.2, 0); /* chunks + embers */
  if (low) { if (!scorches.length) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
      for (let i = 0; i < 40; i++) { const a = Math.random() * 6.28, rr = Math.pow(Math.random(), 0.7) * 50, s = 6 + Math.random() * 16, gr = x.createRadialGradient(64 + Math.cos(a) * rr, 64 + Math.sin(a) * rr, 0, 64 + Math.cos(a) * rr, 64 + Math.sin(a) * rr, s); gr.addColorStop(0, 'rgba(12,10,8,0.5)'); gr.addColorStop(1, 'rgba(12,10,8,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); }
      const mat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), geo = new THREE.PlaneGeometry(1, 1);
      for (let i = 0; i < 24; i++) { const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.visible = false; fx.add(m); scorches.push(m); } }
    const m = scorches[scorchI]; scorchI = (scorchI + 1) % scorches.length; m.rotation.set(-Math.PI / 2, 0, Math.random() * 6.28); m.position.set(p.x, g + 0.03, p.z); m.scale.setScalar(R * rand(2.2, 3)); m.visible = true;
    /* soot on the walls around it: six rays out at waist height, a mark on every wall within reach, sized by distance */
    const o = new V3(p.x, g + 0.9, p.z), reach = R * 1.8; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + rand(-0.2, 0.2), d = new V3(Math.cos(a), 0, Math.sin(a)), h = raycast(o, d, reach, false);
      if (!h || h.t >= reach || !h.box || Math.abs(h.ny) > 0.5) continue; const w = scorches[scorchI]; scorchI = (scorchI + 1) % scorches.length; const hp = o.clone().addScaledVector(d, h.t);
      w.position.set(hp.x + h.nx * 0.02, hp.y + rand(-0.2, 0.4), hp.z + h.nz * 0.02); w.rotation.set(0, 0, 0); w.lookAt(w.position.x + h.nx, w.position.y, w.position.z + h.nz); w.rotateZ(Math.random() * 6.28); w.scale.setScalar(R * (1.9 - h.t / reach) * rand(0.9, 1.2)); w.visible = true; } } }
function updateBooms(dt) {
  for (let i = booms.length - 1; i >= 0; i--) {
    const b = booms[i]; b.t += dt; const k = b.t / 0.35;
    if (k >= 1) { fx.remove(b.m); b.m.material.dispose(); booms.splice(i, 1); continue; }
    const s = b.r * (0.3 + 0.7 * Math.sqrt(k)); b.m.scale.set(s, s, s); b.m.material.opacity = (1 - k) * 0.85;
    b.m.material.color.setHSL(0.08 - k * 0.06, 1, 0.6 - k * 0.3);
  }
  boomLight.intensity = Math.max(0, boomLight.intensity - dt * 1200);
}

// ---- soft smoke puffs: muzzle smoke that builds up with sustained fire, and dust/smoke clouds that hang at bullet impacts
const puffs = []; let _puffTex = null, _flameTex = null;
function softPuffTex() { if (_puffTex) return _puffTex; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  for (let i = 0; i < 14; i++) { const x = 32 + rand(-12, 12), y = 32 + rand(-12, 12), r = rand(8, 20), gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
  return _puffTex = new THREE.CanvasTexture(c); }
function flameTex() { if (_flameTex) return _flameTex; const c = document.createElement('canvas'); c.width = 128; c.height = 32; const g = c.getContext('2d'); /* a ragged forward flame: hot at the muzzle (left), feathered tongues outward */
  for (let i = 0; i < 9; i++) { const y = 16 + rand(-6, 6), L = rand(60, 124), gr = g.createLinearGradient(0, 0, L, 0); gr.addColorStop(0, 'rgba(255,250,225,1)'); gr.addColorStop(0.25, 'rgba(255,200,90,0.9)'); gr.addColorStop(1, 'rgba(255,110,20,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, y - 4); g.quadraticCurveTo(L * 0.5, y - rand(1, 6), L, y + rand(-2, 2)); g.quadraticCurveTo(L * 0.5, y + rand(1, 6), 0, y + 4); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return _flameTex = t; }
function spawnPuff(p, v, size, grow, life, col, op, add, buoy = 0.25) {
  let o = puffs.find(x => !x.on); if (!o) { if (puffs.length >= 180) return; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: softPuffTex(), transparent: true, depthWrite: false })); sp.renderOrder = 3; scene.add(sp); o = { sp }; puffs.push(o); }
  o.on = true; o.t = 0; o.life = life; o.s0 = size; o.grow = grow; o.op = op; o.v = v.clone(); o.sp.visible = true; o.sp.position.copy(p); o.sp.material.color.setRGB(col[0], col[1], col[2]); o.sp.material.rotation = Math.random() * 6.28; o.spin = rand(-0.6, 0.6); o.fire = !!add; o.buoy = buoy;
  const bl = add ? THREE.AdditiveBlending : THREE.NormalBlending; if (o.sp.material.blending !== bl) { o.sp.material.blending = bl; o.sp.material.needsUpdate = true; } o.c0 = col; }
function updatePuffs(dt) { for (const o of puffs) if (o.on) { o.t += dt; const k = o.t / o.life; if (k >= 1) { o.on = false; o.sp.visible = false; continue; }
  o.v.multiplyScalar(Math.exp(-dt * 2.2)); o.v.y += dt * o.buoy; o.sp.position.addScaledVector(o.v, dt); o.sp.scale.setScalar(o.s0 * (1 + o.grow * Math.sqrt(k))); o.sp.material.rotation += o.spin * dt; o.sp.material.opacity = o.op * Math.min(1, k * 8) * (o.buoy > 0.5 ? 1 - k * k : (1 - k) * (1 - k)); if (o.fire) o.sp.material.color.setRGB(o.c0[0] * (1 - k * 0.5), o.c0[1] * (1 - k * 0.8), o.c0[2] * (1 - k)); } } /* fire cools from yellow to deep red */
let _heat = 0, _heatT = 0;
function muzzleSmoke(p, dir, kind, supp) { /* each shot leaves a wisp; holding the trigger thickens it */
  if (game.time - _heatT > 0.6) _heat = 0; _heatT = game.time; _heat = Math.min(12, _heat + 1); const n = kind === 'shotgun' ? 3 : 1, op = (supp ? 0.06 : 0.1) + _heat * 0.012;
  for (let i = 0; i < n; i++) spawnPuff(_tb.copy(p).addScaledVector(dir, 0.08 + Math.random() * 0.12), _ta.copy(dir).multiplyScalar(rand(0.4, 1.1)).add(new V3(rand(-0.1, 0.1), rand(0.05, 0.25), rand(-0.1, 0.1))), 0.12, 3.2, rand(0.9, 1.5), [0.82, 0.8, 0.78], op); }
const PUFFCOL = { metal: [0.6, 0.58, 0.55], wood: [0.62, 0.52, 0.4], grass: [0.55, 0.5, 0.4], dirt: [0.62, 0.52, 0.4], sand: [0.82, 0.72, 0.55], concrete: [0.75, 0.73, 0.7], glass: [0.85, 0.88, 0.9] };
function impactPuff(x, y, z, nx, ny, nz, k, near) { const c = PUFFCOL[k] || PUFFCOL.concrete, soft = k === 'grass' || k === 'dirt' || k === 'sand';
  spawnPuff(new V3(x, y, z), new V3(nx * 0.9, ny * 0.9 + 0.15, nz * 0.9), soft ? 0.28 : 0.2, soft ? 3.5 : 2.6, soft ? 1.6 : 1.1, c, near ? 0.55 : 0.4);
  if (soft) spawnPuff(new V3(x, y + 0.05, z), new V3(nx * 0.3, 1.2, nz * 0.3), 0.18, 2.2, 0.9, c, 0.35); /* a kicked-up plume */ }
