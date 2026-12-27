// ============================================================ GROUND DETAIL (Settings → Ground detail) — wear and clutter on every floor
// Cracks, oil stains, tyre marks, kerb rubbish, gravel, wind-blown sand against walls, fallen leaves and (in the rain) puddles.
// Painted on canvases once, then laid flat as instanced decals: one draw call per kind. Purely visual — nothing collides, so online
// play and bots are untouched. Walls get the rubbish and drifts at their base, open ground gets the cracks, stains and tyre marks.
const GD = { tex: null };
function gdTextures() {
  if (GD.tex) return GD.tex; const T = {}, S = 256;
  const mk = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); fn(g, w, h, seeded(w * 7 + h + Object.keys(T).length * 131)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const blob = (g, x, y, r, R, col, a) => { for (let i = 0; i < 14; i++) { const rr = r * (0.35 + R() * 0.6), ox = (R() - 0.5) * r * 1.1, oy = (R() - 0.5) * r * 1.1, gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rr);
    gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.beginPath(); g.arc(x + ox, y + oy, rr, 0, 7); g.fill(); } };
  T.crack = mk(S, S, (g, w, h, R) => { const line = (x, y, a, len, wd, depth) => { g.lineCap = 'round'; let px = x, py = y; const pts = [[px, py]]; for (let i = 0; i < 9; i++) { a += (R() - 0.5) * 0.9; px += Math.cos(a) * len / 9; py += Math.sin(a) * len / 9; pts.push([px, py]); }
      g.strokeStyle = 'rgba(200,196,186,0.14)'; g.lineWidth = wd + 2; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0] + 1, p[1] + 1) : g.moveTo(p[0] + 1, p[1] + 1)); g.stroke();
      g.strokeStyle = 'rgba(18,16,14,0.85)'; g.lineWidth = wd; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke();
      if (depth < 3) for (let k = 0; k < 2; k++) if (R() < 0.7) { const p = pts[2 + (R() * 6 | 0)]; line(p[0], p[1], a + (R() < 0.5 ? 1 : -1) * (0.5 + R() * 0.8), len * 0.5, wd * 0.6, depth + 1); } };
    line(20, h / 2 + (R() - 0.5) * 60, (R() - 0.5) * 0.5, w - 40, 3.2, 0); });
  T.stain = mk(S, S, (g, w, h, R) => { blob(g, w / 2, h / 2, w * 0.3, R, '22,18,14', 0.55); blob(g, w / 2 + 20, h / 2 - 10, w * 0.14, R, '10,8,6', 0.5);
    for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(14,12,10,0.4)'; g.beginPath(); g.arc(w / 2 + (R() - 0.5) * w * 0.7, h / 2 + (R() - 0.5) * h * 0.7, 1 + R() * 4, 0, 7); g.fill(); } });
  T.tyre = mk(128, 512, (g, w, h, R) => { for (const x0 of [10, 78]) { for (let y = 0; y < h; y += 6) { const a = 0.32 * Math.min(1, y / 80, (h - y) / 80) * (0.6 + R() * 0.4); g.fillStyle = `rgba(20,18,16,${a})`; g.fillRect(x0 + (R() - 0.5) * 2, y, 40, 4); g.fillStyle = `rgba(20,18,16,${a * 0.5})`; g.fillRect(x0 + 6, y + 4, 28, 2); } } });
  T.litter = mk(S, S, (g, w, h, R) => { for (let i = 0; i < 9; i++) { const x = 30 + R() * (w - 60), y = 30 + R() * (h - 60), a = R() * 6.28; g.save(); g.translate(x, y); g.rotate(a);
      const kind = R(); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(-11, -7, 24, 16);
      if (kind < 0.45) { const v = 190 + R() * 50 | 0; g.fillStyle = `rgb(${v},${v - 5},${v - 18})`; g.beginPath(); g.moveTo(-12, -8); g.lineTo(9, -10); g.lineTo(13, 5); g.lineTo(-4, 9); g.lineTo(-13, 4); g.closePath(); g.fill(); g.strokeStyle = 'rgba(90,90,80,0.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-8, -4); g.lineTo(8, 2); g.stroke(); }
      else if (kind < 0.7) { g.fillStyle = ['#a8231c', '#c8ccd0', '#1f5a2a', '#d8b02a'][R() * 4 | 0]; g.fillRect(-9, -4, 18, 8); g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(-9, -3, 18, 2); g.fillStyle = '#8a8e92'; g.fillRect(8, -4, 2, 8); }
      else if (kind < 0.85) { g.fillStyle = 'rgba(70,56,40,0.95)'; g.fillRect(-14, -9, 26, 18); g.strokeStyle = 'rgba(40,30,20,0.8)'; g.strokeRect(-14, -9, 26, 18); }
      else { g.fillStyle = 'rgba(150,120,60,0.9)'; for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse((R() - 0.5) * 14, (R() - 0.5) * 10, 2.5, 1.2, R() * 3, 0, 7); g.fill(); } }
      g.restore(); } });
  T.gravel = mk(S, S, (g, w, h, R) => { for (let i = 0; i < 160; i++) { const x = w / 2 + (R() - 0.5) * w * 0.85 * R(), y = h / 2 + (R() - 0.5) * h * 0.85 * R(), r = 1.5 + R() * 6, v = 90 + R() * 90 | 0;
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(x + 1.5, y + 1.5, r, r * 0.8, 0, 0, 7); g.fill(); g.fillStyle = `rgb(${v},${v - 4},${v - 12})`; g.beginPath(); g.ellipse(x, y, r, r * (0.6 + R() * 0.3), R() * 3, 0, 7); g.fill(); } });
  T.drift = mk(S, 128, (g, w, h, R) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(176,150,110,0.85)'); gr.addColorStop(1, 'rgba(176,150,110,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-in'; const m = g.createLinearGradient(0, 0, w, 0); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(0.2, 'rgba(0,0,0,1)'); m.addColorStop(0.8, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = m; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over'; for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '120,100,70' : '210,190,150'},${0.3 * R()})`; g.fillRect(R() * w, R() * h * 0.7, 1.5, 1.5); } });
  T.leaves = mk(S, S, (g, w, h, R) => { const cols = ['#8a5a22', '#a8742c', '#6a4a20', '#b8902e', '#5a5226', '#93441e']; for (let i = 0; i < 70; i++) { const x = w / 2 + (R() - 0.5) * w * 0.9 * Math.sqrt(R()), y = h / 2 + (R() - 0.5) * h * 0.9 * Math.sqrt(R()), a = R() * 6.28, s = 4 + R() * 5;
      g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(1, 1, s, s * 0.5, 0, 0, 7); g.fill(); g.fillStyle = cols[R() * cols.length | 0]; g.beginPath(); g.ellipse(0, 0, s, s * 0.5, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(40,24,10,0.6)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(-s, 0); g.lineTo(s, 0); g.stroke(); g.restore(); } });
  T.puddle = mk(S, S, (g, w, h, R) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); blob(g, w / 2, h / 2, w * 0.3, R, '255,255,255', 0.9); g.fillStyle = '#000'; g.fillRect(0, 0, w, 3); g.fillRect(0, h - 3, w, 3); g.fillRect(0, 0, 3, h); g.fillRect(w - 3, 0, 3, h); }); T.puddle.colorSpace = THREE.NoColorSpace; /* #198 an alpha map is read from the colour channel: white puddle on solid black with a black border, or the whole square shows (the white squares in the rain) */
  T.damp = mk(S, S, (g, w, h, R) => { blob(g, w / 2, h / 2, w * 0.32, R, '30,26,22', 0.3); });
  return (GD.tex = T);
}
const GD_KIND = { // size [w, l] in metres, roughness, where it goes
  crack: { s: [1.6, 2.6], r: 0.95, open: 1, wall: 0.2, hard: 1, on: 'concrete stone' }, stain: { s: [1.4, 1.8], r: 0.7, open: 0.7, wall: 0.1, hard: 1, on: 'concrete stone metal dirt' }, tyre: { s: [1.1, 5], r: 0.9, open: 0.5, wall: 0, hard: 1, road: 1, ground: 1, on: 'concrete stone dirt' },
  litter: { s: [2.2, 2.2], r: 0.8, open: 0.25, wall: 1 }, gravel: { s: [1.3, 1.3], r: 0.95, open: 0.35, wall: 0.9, on: 'concrete stone dirt sand' }, drift: { s: [0.9, 2.4], r: 1, open: 0, wall: 0.8, wallOnly: 1, on: 'concrete stone dirt sand' },
  leaves: { s: [1.6, 1.6], r: 0.9, open: 0.5, wall: 0.6, soft: 1 }, damp: { s: [1.8, 2.2], r: 0.8, open: 0.35, wall: 0.4, on: 'concrete stone dirt' },
  puddle: { s: [2, 2.4], ground: 1, on: 'concrete stone dirt grass' },
};
function groundDetail(L, group) {
  if (!cinOn('ground') || !world || !world.nav) return; const N = world.nav, T = gdTextures(), rain = settings.weather === 'rain';
  const soft = /grass|mud|sand|dirt/i.test(L.ground || ''), road = /asphalt|cobble/i.test(L.ground || ''), [bx0, bz0, bx1, bz1] = L.bounds;
  const count = Math.min(700, Math.round((bx1 - bx0) * (bz1 - bz0) / (ULTRA ? 9 : 14))), lists = {}, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new V3(), ps = new V3();
  const wallNear = (x, y, z) => { let best = null, bd = 1.1; for (const b of N.bucket(x, z)) { if (b.y1 - y < 1.4 || b.y0 > y + 0.3 || b.noRender) continue;
      const cx = clamp(x, b.x0, b.x1), cz = clamp(z, b.z0, b.z1), d = Math.hypot(x - cx, z - cz); if (d > 0.02 && d < bd) { bd = d; best = [cx, cz, Math.atan2(x - cx, z - cz)]; } } return best; };
  const kinds = Object.keys(GD_KIND).filter(k => k !== 'puddle' && !(GD_KIND[k].hard && soft && k !== 'damp' && k !== 'stain') && !(GD_KIND[k].road && !road)).concat(rain ? ['puddle'] : []);
  for (let i = 0; i < count; i++) {
    const n = Math.floor(Math.random() * N.n); if (n < 0 || !N.nodeH) continue; let [x, y, z] = N.nodePos(n); x += (Math.random() - 0.5) * N.cs; z += (Math.random() - 0.5) * N.cs;
    const W = wallNear(x, y, z), surf = surfaceAt(x, y + 0.05, z), gl = y < 0.2;
    const wts = kinds.map(k => { const D = GD_KIND[k]; if ((D.on && !D.on.includes(surf)) || (D.ground && !gl)) return 0; return k === 'puddle' ? (W ? 0.2 : 1.2) : W ? D.wall : D.wallOnly ? 0 : D.open * (D.soft && !soft ? 0.4 : 1); });
    if (!wts.some(v => v > 0)) continue;
    let r = Math.random() * wts.reduce((a, b) => a + b, 0), k = kinds[0]; for (let j = 0; j < kinds.length; j++) { r -= wts[j]; if (r <= 0) { k = kinds[j]; break; } }
    const D = GD_KIND[k] || { s: [2, 2.4] }, s = 0.7 + Math.random() * 0.6; let yaw = Math.random() * 6.28, w = D.s[0] * s, l = D.s[1] * s;
    if (W && (k === 'drift' || k === 'litter' || k === 'gravel' || k === 'leaves')) { yaw = W[2]; const off = (k === 'drift' ? D.s[0] * s * 0.5 : 0.35 + Math.random() * 0.3); x = W[0] + Math.sin(yaw) * off; z = W[1] + Math.cos(yaw) * off; if (k === 'drift') { w = l; l = D.s[0] * s; } }
    // flat enough? (terrain) — keep decals off steep ground so they never float or sink
    const th = y < 0.2 ? TH(x, z) : y; if (y < 0.2 && Math.max(Math.abs(TH(x + 0.8, z) - th), Math.abs(TH(x, z + 0.8) - th), Math.abs(TH(x - 0.8, z) - th), Math.abs(TH(x, z - 0.8) - th)) > 0.12) continue;
    e.set(-Math.PI / 2, 0, 0); q.setFromEuler(e); const qy = new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), yaw); q.premultiply(qy);
    ps.set(x, (y < 0.2 ? th : y) + 0.015 + (lists[k] ? lists[k].length : 0) % 7 * 0.0012, z); sc.set(w, l, 1); m4.compose(ps, q, sc); (lists[k] || (lists[k] = [])).push(m4.clone());
  }
  const geo = new THREE.PlaneGeometry(1, 1);
  for (const k in lists) { const D = GD_KIND[k] || {}, puddle = k === 'puddle';
    const mat = MAT({ map: puddle ? null : T[k], alphaMap: puddle ? T.puddle : null, color: puddle ? 0x2a2b2c : 0xffffff, roughness: puddle ? 0.14 : D.r, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    if (puddle) { mat.opacity = 0.62; mat.envMapIntensity = 0.6; prefMat(mat, { k: 1, dist: 0.02 }); } else mat.envMapIntensity = 0.3; /* #311 puddles mirror the street */ /* dull grime, never a sky-blue sheen */
    const im = new THREE.InstancedMesh(geo, mat, lists[k].length); lists[k].forEach((M, j) => im.setMatrixAt(j, M)); im.receiveShadow = true; im.renderOrder = 1; im.frustumCulled = false; im.userData.gd = k; if (k === 'puddle') im.userData.prefHide = true; group.add(im); }
  GD.last = Object.fromEntries(Object.entries(lists).map(([k, v]) => [k, v.length]));
}
// Contact shadows: a soft dark footprint under every free-standing object on the ground (crates, barrels, sandbags, walls' bases),
// so nothing floats on Medium (no GTAO there) and props sit heavier on High too. One instanced draw call, built at map load.
let _csTex = null;
function contactShadowTex() { if (_csTex) return _csTex; const N = 128, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), id = g.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = Math.abs(x / (N - 1) * 2 - 1), v = Math.abs(y / (N - 1) * 2 - 1), d = Math.pow(Math.pow(u, 6) + Math.pow(v, 6), 1 / 6); /* rounded square */
    const a = Math.pow(clamp((1 - d) / 0.42, 0, 1), 1.6); const i = (y * N + x) * 4; id.data[i] = id.data[i + 1] = id.data[i + 2] = 0; id.data[i + 3] = a * 255; }
  g.putImageData(id, 0, 0); return (_csTex = new THREE.CanvasTexture(c)); }
function contactShadows(L, group) {
  if (GFX === 'low' || settings.cin_ground === 'off') return; const mats = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), p = new V3(), sc = new V3();
  for (const b of L.boxes.concat(L.decor || [])) { if (b.noRender || b.dead || b.glass || b.board || b.m === 'floor' || b.terrain) continue; const w = b.x1 - b.x0, d = b.z1 - b.z0, h = b.y1 - b.y0;
    if (h < 0.25 || w > 7 || d > 7 || w < 0.12 || d < 0.12) continue; const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, gy = TH(cx, cz); if (Math.abs(b.y0 - gy) > 0.15) continue; /* only things standing on the ground */
    const pad = Math.min(0.55, 0.18 + h * 0.12); p.set(cx, gy + 0.02, cz); sc.set((w + pad * 2) / 1, (d + pad * 2) / 1, 1); m4.compose(p, q, sc); mats.push(m4.clone()); if (mats.length > 1500) break; }
  if (!mats.length) return; const mat = new THREE.MeshBasicMaterial({ map: contactShadowTex(), color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, mats.length); mats.forEach((M, j) => im.setMatrixAt(j, M)); im.frustumCulled = false; im.renderOrder = 1; im.userData.cs = 1; group.add(im); GD.cs = mats.length;
}
