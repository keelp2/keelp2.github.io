// ============================================================ #321 PROCEDURAL CITY — the skyline beyond urban maps
/* Instead of grey hills, urban maps (CROSSROADS, LOCKSIDE) sit inside a generated city that runs to the horizon:
   - a street grid of jittered avenues around the map, each block split into lots by recursive (BSP) subdivision;
   - buildings massed from the lot: mid-rise blocks near the map, a denser downtown cluster in one direction with towers on
     podiums and stepped setbacks; a share of tops broken off (the city has been fought over), rooftop plant and water tanks;
   - four painted facade styles (concrete grid, glass curtain wall, punched brick, plaster) tiled per floor and bay in metres,
     with randomly lit windows that glow on night maps;
   - distance haze in the map's fog colour, so the far towers melt into the sky like the old backdrop did.
   Outside the playable bounds and never collidable; one mesh per facade style (6 draw calls). */
const CITYTEX = {};
function cityFacade(style) {
  if (CITYTEX[style]) return CITYTEX[style]; const W = 256, H = 256, c = document.createElement('canvas'), e = document.createElement('canvas'); c.width = e.width = W; c.height = e.height = H;
  const g = c.getContext('2d'), ge = e.getContext('2d'), R = seeded(911 + style * 77); ge.fillStyle = '#000'; ge.fillRect(0, 0, W, H);
  /* the texture covers 4 bays x 4 floors: 3 m bays, 3.4 m floors */
  const base = ['#9a968c', '#6f7c86', '#8a5a44', '#c8b89a'][style], glass = ['#2c3640', '#38505e', '#2a3038', '#3a4048'][style];
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},${R() * 0.05})`; g.fillRect(R() * W, R() * H, 2 + R() * 10, 2 + R() * 10); }
  for (let fy = 0; fy < 4; fy++) for (let bx = 0; bx < 4; bx++) { const x = bx * 64, y = fy * 64;
    let wx, wy, ww, wh; if (style === 0) { wx = 8; wy = 14; ww = 48; wh = 34; } else if (style === 1) { wx = 2; wy = 4; ww = 60; wh = 56; } else if (style === 2) { wx = 18; wy = 12; ww = 28; wh = 38; } else { wx = 14; wy = 16; ww = 36; wh = 32; }
    const lit = R() < 0.32, dark = R() < 0.12; g.fillStyle = dark ? '#14181c' : glass; g.fillRect(x + wx, y + wy, ww, wh);
    g.fillStyle = `rgba(255,255,255,${0.05 + R() * 0.12})`; g.fillRect(x + wx, y + wy, ww, wh * 0.4); /* sky reflection in the top of each pane */
    if (style === 1) { g.fillStyle = 'rgba(20,24,28,0.8)'; g.fillRect(x, y + 60, 64, 4); g.fillRect(x + 31, y, 2, 64); } else { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x + wx, y + wy + wh, ww, 3); }
    if (style === 2) { g.fillStyle = 'rgba(220,210,190,0.5)'; g.fillRect(x + wx - 2, y + wy + wh, ww + 4, 4); }
    if (lit && !dark) { ge.fillStyle = `rgb(${200 + R() * 55 | 0},${160 + R() * 60 | 0},${90 + R() * 60 | 0})`; ge.fillRect(x + wx, y + wy, ww, wh); } }
  const t = new THREE.CanvasTexture(c), te = new THREE.CanvasTexture(e); for (const x of [t, te]) { x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 4; x.colorSpace = THREE.SRGBColorSpace; }
  return CITYTEX[style] = { t, te }; }
function cityHaze(mat, th) { /* fog-free material with its own aerial perspective toward the map's fog colour */
  const hc = new THREE.Color(th.fog); mat.onBeforeCompile = sh => { sh.uniforms.uHaze = { value: hc };
    sh.vertexShader = 'varying float vHz;\n' + sh.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n{ vec4 wq = modelMatrix * vec4(transformed, 1.0); vHz = clamp((length(wq.xz - cameraPosition.xz) - 40.0) / 260.0, 0.0, 1.0); }');
    sh.fragmentShader = 'uniform vec3 uHaze; varying float vHz;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, uHaze, pow(vHz, 0.8) * 0.72);\n#include <opaque_fragment>'); };
  mat.customProgramCacheKey = () => 'cityhaze'; return mat; }
function buildCity(L, th, group) {
  const [x0, z0, x1, z1] = L.bounds, R = seeded(hashStr('city' + (L.backdropSeed || x1 * 7 + z1))), M = 14, OUT = 300, night = !!(th.stars || th.night);
  const bx0 = x0 - M, bz0 = z0 - M, bx1 = x1 + M, bz1 = z1 + M, dt = R() * 6.283, dtx = Math.cos(dt), dtz = Math.sin(dt); /* downtown lies off one side */
  const lines = (a, b) => { const out = []; for (let v = a - OUT; v < b + OUT; v += 38 + R() * 34) out.push(v); return out; };
  const gx = lines(x0, x1), gz = lines(z0, z1), parts = [[], [], [], [], []]; /* per facade style: [x0,y0,z0,x1,y1,z1] */
  const box = (st, a, y0, b, c, y1, d) => parts[st].push([a, y0, b, c, y1, d]);
  const lot = (a, b, c, d) => { const w = c - a, h = d - b; if (Math.max(w, h) > 26 && R() < 0.9) { if (w > h) { const s = a + w * (0.35 + R() * 0.3); lot(a, b, s, d); lot(s, b, c, d); } else { const s = b + h * (0.35 + R() * 0.3); lot(a, b, c, s); lot(a, s, c, d); } return; }
    const cx = (a + c) / 2, cz = (b + d) / 2, inside = cx > bx0 - 2 && cx < bx1 + 2 && cz > bz0 - 2 && cz < bz1 + 2; if (inside) return;
    const ex = Math.max(bx0 - cx, cx - bx1, 0), ez = Math.max(bz0 - cz, cz - bz1, 0), dist = Math.hypot(ex, ez); if (dist > OUT || dist < 1) return;
    const dn = Math.max(0, (cx - (x0 + x1) / 2) * dtx + (cz - (z0 + z1) / 2) * dtz) / OUT, down = Math.exp(-Math.pow(dn * 1.6 - 1.1, 2) * 3) * (dist > 60 ? 1 : 0.2); /* the downtown peak */
    const i = 1.5, A = a + i, B = b + i, C = c - i, D = d - i; if (C - A < 6 || D - B < 6) return;
    let H = (10 + R() * 18) * (0.8 + dist / OUT * 0.6) + down * (40 + R() * 100), st = down > 0.4 ? (R() < 0.6 ? 1 : 0) : [0, 2, 3, 2, 3][R() * 5 | 0];
    H = Math.round(H / 3.4) * 3.4; const broken = R() < 0.14;
    if (H > 45 && R() < 0.7) { const p = 6.8 + (R() * 3 | 0) * 3.4; box(st === 1 ? 0 : st, A, 0, B, C, p, D); const k = 0.18 + R() * 0.12, w = C - A, h = D - B; /* podium + tower with setbacks */
      let ta = A + w * k, tb = B + h * k, tc = C - w * k, td = D - h * k, y = p, top = H * (broken ? 0.6 + R() * 0.25 : 1);
      while (y < top - 1) { const seg = Math.min(top - y, Math.max(13.6, (top - p) * (0.4 + R() * 0.3))); box(st, ta, y, tb, tc, y + seg, td); y += seg; const s = R() < 0.5 ? 1.5 : 0; ta += s; tb += s; tc -= s; td -= s; if (tc - ta < 6 || td - tb < 6) break; }
      if (!broken && R() < 0.5) box(4, (ta + tc) / 2 - 0.3, y, (tb + td) / 2 - 0.3, (ta + tc) / 2 + 0.3, y + 8 + R() * 12, (tb + td) / 2 + 0.3); /* antenna mast */ }
    else { const top = broken ? H * (0.55 + R() * 0.3) : H; box(st, A, 0, B, C, top, D);
      if (broken) { const nx = A + (C - A) * R() * 0.5; box(st, nx, top, B, Math.min(C, nx + (C - A) * 0.4), top + 3.4 * (1 + R() * 2 | 0), D); } /* a jagged stump left standing */
      else for (let k = 0; k < 1 + R() * 3; k++) { const ux = lerp(A + 2, C - 4, R()), uz = lerp(B + 2, D - 4, R()); box(4, ux, top, uz, ux + 1.5 + R() * 2, top + 1 + R() * 1.6, uz + 1.5 + R() * 2); } } }; /* roof plant */
  for (let i = 0; i + 1 < gx.length; i++) for (let j = 0; j + 1 < gz.length; j++) { const st = 6 + R() * 6; lot(gx[i] + st / 2, gz[j] + st / 2, gx[i + 1] - st / 2, gz[j + 1] - st / 2); }
  const BAY = 12, FLR = 13.6; /* texture repeat: 4 bays (12 m) x 4 floors (13.6 m) */
  parts.forEach((list, st) => { if (!list.length) return; const pos = [], nor = [], uv = [];
    const quad = (p0, p1, p2, p3, n, u0, v0, u1, v1) => { pos.push(...p0, ...p1, ...p2, ...p0, ...p2, ...p3); for (let k = 0; k < 6; k++) nor.push(...n); uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1); };
    for (const [a, y0, b, c, y1, d] of list) { const v0 = y0 / FLR, v1 = y1 / FLR;
      quad([a, y0, d], [c, y0, d], [c, y1, d], [a, y1, d], [0, 0, 1], a / BAY, v0, c / BAY, v1); quad([c, y0, b], [a, y0, b], [a, y1, b], [c, y1, b], [0, 0, -1], c / BAY, v0, a / BAY, v1);
      quad([c, y0, d], [c, y0, b], [c, y1, b], [c, y1, d], [1, 0, 0], d / BAY, v0, b / BAY, v1); quad([a, y0, b], [a, y0, d], [a, y1, d], [a, y1, b], [-1, 0, 0], b / BAY, v0, d / BAY, v1);
      quad([a, y1, d], [c, y1, d], [c, y1, b], [a, y1, b], [0, 1, 0], 0, 0, 0, 0); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    let mat; if (st === 4) mat = new THREE.MeshLambertMaterial({ color: 0x6a6a66, fog: false });
    else { const F = cityFacade(st); mat = new THREE.MeshLambertMaterial({ map: F.t, emissiveMap: F.te, emissive: night ? 0xffffff : 0x000000, emissiveIntensity: night ? 1.4 : 0, fog: false }); }
    cityHaze(mat, th); const m = new THREE.Mesh(geo, mat); m.userData.noAO = true; m.frustumCulled = false; group.add(m); });
}
