// ============================================================ KILLSTREAKS — pick 3 per loadout; each is earned once per life
// UAV 4 · Predator Missile 5 · Precision Airstrike 6 · Carpet Bombing 8 · Attack Helicopter 10. Dying resets the count;
// kills made BY a killstreak don't count toward the next one (modern CoD rules). Each streak looks and plays differently.
var KS_DEFS = {
  uav: { n: 4, name: 'UAV', desc: 'Enemies show on your radar for 30 s — even past its edge' },
  pred: { n: 5, name: 'PREDATOR MISSILE', desc: 'Fly a missile down from the sky: steer it, boost it, hit them' },
  air: { n: 6, name: 'PRECISION AIRSTRIKE', desc: 'Pick a spot on your tablet: 3 jets drop heavy bombs on it' },
  air3: { n: 8, name: 'CARPET BOMBING', desc: 'Lay a run on your tablet: a bomber walks 9 bombs down it' },
  heli: { n: 10, name: 'ATTACK HELICOPTER', desc: 'A gunship hunts enemies for 60 s — they can shoot it down' },
  nuke: { n: 25, name: 'TACTICAL NUKE', desc: '10 seconds after launch, everyone else dies and the match ends. You win.' } };
var KS_ORDER = ['uav', 'pred', 'air', 'air3', 'heli', 'nuke'], KS_DEFAULT = ['uav', 'pred', 'air'];
Object.assign(KS_ICON, {
  nuke: '<svg viewBox="0 0 24 24"><g fill="currentColor"><circle cx="12" cy="12" r="2.2"/><path d="M12 9.4 9.4 4.9A8 8 0 0 1 14.6 4.9z"/><path d="M14.3 13.3l5.2-.1a8 8 0 0 1-2.6 4.5z"/><path d="M9.7 13.3 7.1 17.7a8 8 0 0 1-2.6-4.5z"/></g><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
  pred: '<svg viewBox="0 0 24 24"><g fill="currentColor"><path d="M12 1.5c1.6 1.5 2.3 3.6 2.3 6v9.2l2.2 2.3v2.5l-2.6-1.4h-3.8l-2.6 1.4V19l2.2-2.3V7.5c0-2.4.7-4.5 2.3-6z"/><path d="M10.6 22h2.8l-1.4 1.5z" opacity=".7"/></g></svg>',
  heli: '<svg viewBox="0 0 24 24"><g fill="currentColor"><rect x="2" y="3.2" width="20" height="1.6" rx=".8"/><rect x="11.3" y="4" width="1.4" height="3"/><path d="M5 9.5c0-1.4 1.6-2.5 4-2.5h4.5c2.6 0 4.5 1.6 4.5 3.6v1.9c0 1-.8 1.5-1.8 1.5H8.5C6.4 14 5 12.2 5 9.5z"/><rect x="17" y="10" width="5.5" height="1.5" rx=".7"/><path d="M7 16h11l1 1.4H6z"/><rect x="9" y="14" width="1.2" height="2"/><rect x="15" y="14" width="1.2" height="2"/></g></svg>' });
Object.assign(KS_FEED, { pred: 'PREDATOR MISSILE', heli: 'ATTACK HELICOPTER' });
function ksPicked(lo = getLO()) { const v = Array.isArray(lo.streaks) ? lo.streaks.filter((id, i, a) => KS_DEFS[id] && a.indexOf(id) === i).slice(0, 3) : null; return (v && v.length ? v : KS_DEFAULT).slice().sort((a, b) => KS_DEFS[a].n - KS_DEFS[b].n); }
const STREAKS = () => { const hl = typeof hasPerk === 'function' && hasPerk('hard') ? 1 : 0; return ksPicked().map(id => [id, Math.max(2, KS_DEFS[id].n - hl), KS_DEFS[id].name, KS_DEFS[id].desc]); }; /* Hardline: one kill fewer */

// ---- shared bits: moving FX objects (planes, bombs, missile, gunship) ticked from supportTick
const KSFX = [];
function ksFxTick(dt) { try { uavTick(dt); } catch (e) {} for (let i = KSFX.length - 1; i >= 0; i--) if (KSFX[i](dt) === false) KSFX.splice(i, 1); }
const ksMat = (c, r = 0.55, m = 0.4) => MAT({ color: c, roughness: r, metalness: m });
// ---- aircraft: lathe-turned fuselages, extruded planforms, panel-lined paint, glowing afterburners, contrail ribbons
let _panTex = null;
function panelTex() { if (_panTex) return _panTex; const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), R = seeded(9191);
  g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, N, N); for (let i = 0; i < 2600; i++) { const v = 185 + R() * 40 | 0; g.fillStyle = `rgba(${v},${v},${v},0.25)`; g.fillRect(R() * N, R() * N, 2 + R() * 30, 1 + R() * 3); } /* paint wear */
  g.strokeStyle = 'rgba(60,60,60,0.55)'; g.lineWidth = 1.2; for (let y = 0; y < N; y += 64) { g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(N, y + 0.5); g.stroke(); } for (let row = 0; row < 8; row++) for (let x = (row % 2) * 48; x < N; x += 96) { g.beginPath(); g.moveTo(x + 0.5, row * 64); g.lineTo(x + 0.5, row * 64 + 64); g.stroke(); }
  g.fillStyle = 'rgba(70,70,70,0.5)'; for (let y = 4; y < N; y += 64) for (let x = 0; x < N; x += 8) g.fillRect(x, y, 1.5, 1.5); /* rivet rows */
  for (let i = 0; i < 30; i++) { const x = R() * N, y = R() * N, gr = g.createRadialGradient(x, y, 0, x, y, 30 + R() * 60); gr.addColorStop(0, 'rgba(40,36,30,0.18)'); gr.addColorStop(1, 'rgba(40,36,30,0)'); g.fillStyle = gr; g.fillRect(x - 90, y - 90, 180, 180); } /* exhaust and oil streaks */
  _panTex = new THREE.CanvasTexture(c); _panTex.colorSpace = THREE.SRGBColorSpace; _panTex.wrapS = _panTex.wrapT = THREE.RepeatWrapping; _panTex.anisotropy = 4; return _panTex; }
const acMat = (c, r = 0.55, m = 0.35) => { const t = MAT({ color: c, roughness: r, metalness: m, map: panelTex() }); return t; };
const _lathe = (pts, seg = 16) => { const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg); g.rotateX(Math.PI / 2); return g; }; /* lathe axis Y → nose along +Z */
const _uvs = (g, k) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * k, u.getY(i) * k); return g; }; /* extrude UVs are in metres: one texture tile ≈ 4 m of skin */
const _plan = (pts, th) => { const sh = new THREE.Shape(); pts.forEach(([x, z], i) => i ? sh.lineTo(x, -z) : sh.moveTo(x, -z)); const g = _uvs(new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: true, bevelThickness: th * 0.3, bevelSize: th * 0.4, bevelSegments: 1 }), 0.25); g.rotateX(-Math.PI / 2); g.translate(0, -th / 2, 0); return g; }; /* flat planform in XZ */
const _fin = (pts, th) => { const sh = new THREE.Shape(); pts.forEach(([y, z], i) => i ? sh.lineTo(z, y) : sh.moveTo(z, y)); const g = _uvs(new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: false }), 0.25); g.rotateY(-Math.PI / 2); g.translate(th / 2, 0, 0); return g; }; /* vertical fin in YZ */
function burnerMat() { const c = document.createElement('canvas'); c.width = 32; c.height = 128; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,250,230,1)'); gr.addColorStop(0.25, 'rgba(255,170,70,0.9)'); gr.addColorStop(0.7, 'rgba(255,90,30,0.35)'); gr.addColorStop(1, 'rgba(255,60,20,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 128); const t = new THREE.CanvasTexture(c); return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); }
/* a fading ribbon that follows a point: two crossed strips, so it reads from any angle (contrails, missile smoke) */
function trailRibbon(n, w, col, op) { const pos = new Float32Array(n * 4 * 3), cl = new Float32Array(n * 4 * 4), idx = []; for (let i = 0; i < n - 1; i++) for (const o of [0, 2]) { const a = i * 4 + o, b = a + 1, c2 = a + 4, d = a + 5; idx.push(a, c2, b, b, c2, d); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(cl, 4)); geo.setIndex(idx);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true })); m.frustumCulled = false; const pts = [];
  return { mesh: m, push(p) { pts.unshift(p.clone()); if (pts.length > n) pts.pop(); for (let i = 0; i < n; i++) { const q = pts[Math.min(i, pts.length - 1)] || p, k = i / (n - 1), ww = w * (0.4 + k * 1.6), a = i < pts.length ? op * (1 - k) * Math.min(1, i / 2) : 0;
      const o = i * 12; pos[o] = q.x - ww; pos[o + 1] = q.y; pos[o + 2] = q.z; pos[o + 3] = q.x + ww; pos[o + 4] = q.y; pos[o + 5] = q.z; pos[o + 6] = q.x; pos[o + 7] = q.y - ww; pos[o + 8] = q.z; pos[o + 9] = q.x; pos[o + 10] = q.y + ww; pos[o + 11] = q.z;
      for (let v = 0; v < 4; v++) { const c4 = (i * 4 + v) * 4; cl[c4] = col[0]; cl[c4 + 1] = col[1]; cl[c4 + 2] = col[2]; cl[c4 + 3] = a; } }
    geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true; } }; }
/* Real aircraft (Sketchfab, CC-BY — see models/aircraft/CREDITS.md) over the code-built ones: the code model keeps its moving and
   glowing parts (rotors + blur discs, afterburners, wingtip/tail points) and hides its body; the real model is fitted to its length. */
const AIRM = { ids: { heli: 0, jet: -Math.PI / 2, bomber: Math.PI }, m: {} };
function airLoad() { if (AIRM.loading || !window.BP_GLTF) return; AIRM.loading = true;
  for (const id in AIRM.ids) window.BP_GLTF.load('models/aircraft/' + id + '.glb?v=1', gl => { const w = new THREE.Group(), m = gl.scene; m.rotation.y = AIRM.ids[id]; w.add(m); m.traverse(o => { if (o.isMesh) { o.castShadow = true; if (o.material) o.material.envMapIntensity = 1.2; } }); AIRM.m[id] = w; }); }
addEventListener('bp-gltf', airLoad); setTimeout(airLoad, 0);
function airSkin(g, id, keep) {
  const M = AIRM.m[id]; if (!M) return g; /* the aircraft models are small (0.3–1.5 MB): every quality uses them */ g.updateMatrixWorld(true);
  const isKeep = o => { for (let p = o; p && p !== g; p = p.parent) if (keep.has(p)) return true; return false; }, body = new THREE.Box3();
  g.traverse(o => { if (o.isMesh && !isKeep(o)) { body.expandByObject(o); o.visible = false; } }); if (body.isEmpty()) return g;
  const m = M.clone(true); g.add(m); m.updateMatrixWorld(true); const blades = [];
  m.traverse(o => { if (!o.isMesh) return; const b = new THREE.Box3().setFromObject(o), s = b.getSize(new V3()), mn = Math.min(s.x, s.y, s.z), mx = Math.max(s.x, s.y, s.z); if (id === 'heli' && mn < mx * 0.04 && mx > 0.12 * 4) { o.visible = false; blades.push(b); } if (id === 'bomber' && mx < 1.1 && mx > mn * 5) o.visible = false; }); /* rotor blades (ours spin) and the B-1's loose bombs */
  const sb = new THREE.Box3(); m.traverse(o => { if (o.isMesh && o.visible) sb.expandByObject(o); });
  const k = (body.max.z - body.min.z) / Math.max(1e-6, sb.max.z - sb.min.z); m.scale.setScalar(k); m.updateMatrixWorld(true); sb.makeEmpty(); m.traverse(o => { if (o.isMesh && o.visible) sb.expandByObject(o); });
  m.position.set((body.min.x + body.max.x) / 2 - (sb.min.x + sb.max.x) / 2, body.min.y - sb.min.y, body.min.z - sb.min.z);
  if (id === 'heli') { m.updateMatrixWorld(true); sb.makeEmpty(); m.traverse(o => { if (o.isMesh && o.visible) sb.expandByObject(o); }); /* rotors onto the real mast and tail */
    const U = g.userData; if (U.rotor) U.rotor.position.y = sb.max.y - 0.06; if (U.tr) { U.tr.position.z = sb.min.z + 0.5; U.tr.position.y = sb.min.y + (sb.max.y - sb.min.y) * 0.75; U.tr.position.x = (sb.max.x + sb.min.x) / 2 + 0.3; } }
  g.userData.real = true; return g; }
function makeJet(big) { /* F-16-style fighter, or a B-52-style heavy bomber for carpet bombing */
  const g = new THREE.Group(), dark = ksMat(0x25292c, 0.45, 0.6), glassM = MAT({ color: big ? 0x10161c : 0x4a3e22, roughness: 0.04, metalness: 0.95 }), noz = ksMat(0x3a3530, 0.4, 0.8), burns = [];
  const add = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  if (!big) { const body = acMat(0x7d858c);
    add(_lathe([[0, -7.9], [0.5, -7.6], [0.62, -6.6], [0.78, -4], [0.82, -1], [0.78, 1.8], [0.62, 3.8], [0.45, 5.4], [0.22, 6.9], [0.02, 7.9]]), body).scale.set(0.95, 0.85, 1);
    add(new THREE.SphereGeometry(1, 16, 10), glassM, 0, 0.55, 3.9).scale.set(0.4, 0.42, 1.5);
    add(new THREE.BoxGeometry(1.0, 0.62, 2.6), body, 0, -0.62, 1.6); add(new THREE.BoxGeometry(0.86, 0.5, 0.06), dark, 0, -0.62, 2.92); /* chin intake */
    for (const sd of [-1, 1]) { const w = add(_plan([[0, 1.4], [0, -3.4], [4.9, -3.0], [4.9, -2.3]].map(([x, z]) => [x * sd, z]), 0.12), body, sd * 0.55, -0.05, 0);
      add(_plan([[0, 4.2], [0, 1.3], [0.45, 1.3]].map(([x, z]) => [x * sd, z]), 0.08), body, sd * 0.6, 0.05, 0); /* leading-edge strake */
      add(_plan([[0, -5.8], [0, -7.5], [2.4, -7.6], [2.4, -7.0]].map(([x, z]) => [x * sd, z]), 0.08), body, sd * 0.5, -0.1, 0);
      const aim = add(new THREE.CylinderGeometry(0.07, 0.07, 2.8, 8), ksMat(0xdadcd8, 0.4, 0.3), sd * 5.45, -0.02, -2.4); aim.rotation.x = Math.PI / 2; /* wingtip missiles */
      for (const px of [2.2, 3.4]) { add(new THREE.BoxGeometry(0.08, 0.32, 1.4), dark, sd * px, -0.3, -1.5); const bm = add(_lathe([[0, -1.4], [0.18, -1.2], [0.24, -0.4], [0.24, 0.5], [0.16, 1.1], [0, 1.4]], 10), ksMat(0x4a5040, 0.6, 0.3), sd * px, -0.62, -1.4); } } /* pylons + Mk-84s */
    add(_fin([[0.5, -4.6], [3.0, -7.0], [3.0, -7.8], [0.5, -7.6]], 0.1), body);
    const n1 = add(new THREE.CylinderGeometry(0.5, 0.58, 0.9, 14, 1, true), noz, 0, 0, -8.2); n1.rotation.x = Math.PI / 2;
    const ab = add(new THREE.ConeGeometry(0.46, 4.2, 14, 1, true), burnerMat(), 0, 0, -10.6); ab.rotation.x = -Math.PI / 2; burns.push(ab);
    const core = add(new THREE.ConeGeometry(0.25, 2, 10, 1, true), burnerMat(), 0, 0, -9.6); core.rotation.x = -Math.PI / 2; burns.push(core);
    g.userData.tips = [new V3(5.45, 0, -3.6), new V3(-5.45, 0, -3.6)]; g.userData.tail = new V3(0, 0, -9);
  } else { const body = acMat(0x5a6052, 0.6, 0.3);
    add(_lathe([[0, -16], [0.8, -15.4], [1.4, -12], [1.6, -4], [1.6, 6], [1.45, 11], [1.1, 13.6], [0.5, 15.2], [0, 15.8]], 18), body).scale.set(0.9, 1.15, 1);
    add(new THREE.BoxGeometry(1.8, 0.5, 2.2), glassM, 0, 1.25, 12.6);
    for (const sd of [-1, 1]) { add(_plan([[0, 5.5], [0, -2.5], [19, -11.5], [19, -9]].map(([x, z]) => [x * sd, z]), 0.4), body, sd * 1.2, 1.2, 0);
      for (const [px, pz] of [[5.2, 1.5], [10.6, -1.3]]) { add(new THREE.BoxGeometry(0.25, 1.1, 2.2), body, sd * px, 0.4, pz); for (const o of [-0.55, 0.55]) { const e = add(_lathe([[0.35, -2], [0.55, -1.6], [0.58, 1.2], [0.48, 1.8], [0.4, 1.9]], 12), dark, sd * px + o, -0.3, pz + 0.4); const ex = add(new THREE.CircleGeometry(0.38, 12), new THREE.MeshBasicMaterial({ color: 0x1a1410 }), sd * px + o, -0.3, pz - 1.62); ex.rotation.y = Math.PI; } }
      add(_plan([[0, -11], [0, -15], [7, -16.5], [7, -14.6]].map(([x, z]) => [x * sd, z]), 0.25), body, sd * 0.8, 0.6, 0); }
    add(_fin([[1.2, -9.5], [9, -13.8], [9, -16.2], [1.2, -16]], 0.3), body);
    g.userData.tips = [new V3(19.5, 1.2, -11), new V3(-19.5, 1.2, -11)]; g.userData.tail = new V3(0, 0, -16);
  }
  g.userData.burns = burns; g.traverse(m => { if (m.isMesh && !m.material.blending) m.castShadow = true; }); return airSkin(g, big ? 'bomber' : 'jet', new Set(burns));
}
// UAV: MQ-1-style, slender, long straight wings, inverted-V tail, pusher prop — it circles high over the map while yours is up
/* UAV: "MQ-9 Reaper Drone – Game Ready Military Asset" by The Aesthetic Modeler (racingrevved), CC BY 4.0 (models/killstreaks/CREDITS.md) */
const UAVM = { g: null, req: false };
function uavModelLoad() { if (UAVM.req || !window.BP_GLTF) return; UAVM.req = true; window.BP_GLTF.load('models/killstreaks/uav.glb?v=1', g => { UAVM.g = g; }, undefined, e => console.warn('uav model failed', e)); }
if (window.BP_GLTF) uavModelLoad(); else window.addEventListener('bp-gltf', uavModelLoad);
function makeUAVReal() { if (!UAVM.g) return null; const g = new THREE.Group(), m = UAVM.g.scene.clone(true); m.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(m), sz = bb.getSize(new V3()), k = 12.5 / sz.x; /* ~20 m span once the flight group's ×1.6 is applied */
  m.scale.setScalar(k); m.position.set(-(bb.min.x + bb.max.x) / 2 * k, -(bb.min.y + bb.max.y) / 2 * k, -(bb.min.z + bb.max.z) / 2 * k); g.add(m); g.updateMatrixWorld(true);
  let pn = null; m.traverse(o => { if (!pn && /^Cube\.009/.test(o.name) && !o.isMesh) pn = o; }); const prop = new THREE.Group();
  if (pn) { const pb = new THREE.Box3().setFromObject(pn), c = pb.getCenter(new V3()); prop.position.copy(c); g.add(prop); g.updateMatrixWorld(true); prop.attach(pn); } else g.add(prop);
  const lt = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff2a20 })); lt.position.set(0, -0.6, 0); g.add(lt); g.userData = { prop, lt }; return g; }
function makeUAV() { uavModelLoad(); const r = makeUAVReal(); if (r) return r; return makeUAVBox(); }
function makeUAVBox() { const g = new THREE.Group(), body = acMat(0x9aa0a4, 0.5, 0.3), dark = ksMat(0x2a2c2e, 0.5, 0.4); const add = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  add(_lathe([[0, -4.2], [0.25, -4], [0.4, -2.5], [0.45, 0], [0.48, 2.2], [0.38, 3.2], [0.1, 3.8], [0, 3.85]], 12), body).scale.set(0.9, 1, 1);
  add(new THREE.SphereGeometry(0.28, 10, 8), MAT({ color: 0x15181a, roughness: 0.05, metalness: 0.8 }), 0, -0.35, 2.4);
  for (const sd of [-1, 1]) { add(_plan([[0, 0.7], [0, -0.3], [7.4, -0.15], [7.4, 0.35]].map(([x, z]) => [x * sd, z]), 0.08), body, sd * 0.4, 0.15, 0); const t = add(_plan([[0, -2.9], [0, -3.9], [2.2, -3.95], [2.2, -3.4]].map(([x, z]) => [x * sd, z]), 0.05), body, sd * 0.2, -0.1, 0); t.rotation.z = sd * -0.75; }
  const prop = new THREE.Group(); prop.position.z = -4.3; for (let i = 0; i < 2; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.04), dark); b.rotation.z = i * Math.PI / 2; prop.add(b); } g.add(prop);
  const lt = add(new THREE.SphereGeometry(0.09, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff2a20 }), 0, -0.5, 0); g.userData = { prop, lt }; return g; }
const UAVFLY = { g: null, a: 0 };
function uavTick(dt) { const on = game.uavT > 0 && world && game.state === 'play';
  if (on && !UAVFLY.g) { UAVFLY.g = makeUAV(); UAVFLY.g.scale.setScalar(1.6); scene.add(UAVFLY.g); UAVFLY.a = Math.random() * 6.28; } if (!UAVFLY.g) return; if (!on) { scene.remove(UAVFLY.g); UAVFLY.g = null; return; }
  const [x0, z0, x1, z1] = world.L.bounds, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, R = Math.max(40, Math.min(x1 - x0, z1 - z0) * 0.45), g = UAVFLY.g; UAVFLY.a += dt * 14 / R;
  g.position.set(cx + Math.cos(UAVFLY.a) * R, 95, cz + Math.sin(UAVFLY.a) * R); g.rotation.set(0, Math.atan2(-Math.sin(UAVFLY.a), Math.cos(UAVFLY.a)), 0); g.rotateZ(0.22); g.userData.prop.rotation.z += dt * 60; g.userData.lt.visible = (game.time % 1.2) < 0.12; }
function makeBomb(big) { const g = new THREE.Group(), m = ksMat(0x2f3529), s = big ? 1.4 : 0.9;
  const b = new THREE.Mesh(new THREE.CapsuleGeometry ? new THREE.CapsuleGeometry(0.22 * s, 1.1 * s, 4, 8) : new THREE.CylinderGeometry(0.22 * s, 0.22 * s, 1.5 * s, 8), m); g.add(b);
  for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.4 * s, 0.32 * s), m); f.rotation.y = i * Math.PI / 2; f.position.set(Math.cos(i * Math.PI / 2) * 0.16 * s, 0.75 * s, Math.sin(i * Math.PI / 2) * 0.16 * s); g.add(f); }
  return g; }
/* a plane that crosses `over` at time tCross (s from now), heading `dir`, at altitude `alt` */
function flyover(over, dir, tCross, alt, speed, big, side = 0) {
  const g = makeJet(big), d = dir.clone().normalize(), lat = new V3(-d.z, 0, d.x), base = over.clone().addScaledVector(lat, side); base.y = Math.max(over.y, TH(over.x, over.z)) + alt;
  g.lookAt(d.x, 0, d.z); scene.add(g); let t = -tCross; const life = 260 / speed, U = g.userData, trails = [];
  if (U.tips) for (const tp of U.tips) trails.push([tp, trailRibbon(48, big ? 0.6 : 0.22, [1, 1, 1], big ? 0.55 : 0.45)]); if (U.tail) trails.push([U.tail, trailRibbon(40, big ? 1.4 : 0.7, [0.55, 0.53, 0.5], big ? 0.35 : 0.22)]); for (const [, r] of trails) scene.add(r.mesh); let tk = 0; const wp = new V3();
  KSFX.push(dt => { t += dt; if (t > life) { scene.remove(g); for (const [, r] of trails) { scene.remove(r.mesh); r.mesh.geometry.dispose(); } return false; } g.position.copy(base).addScaledVector(d, t * speed); g.rotation.set(0, Math.atan2(d.x, d.z), big ? 0 : Math.sin(t * 2) * 0.06);
    if (U.burns) for (const b of U.burns) { const f = 0.85 + Math.random() * 0.3; b.scale.set(f, 0.9 + Math.random() * 0.25, f); }
    tk -= dt; if (tk <= 0) { tk = 0.04; g.updateMatrixWorld(); for (const [lp, r] of trails) r.push(wp.copy(lp).applyMatrix4(g.matrixWorld)); } return true; });
  setTimeout(() => { const sp = spatial(over); sfx.boom(sp.dist + 40, sp.pan, 0.12, sp.pos); }, Math.max(0, tCross * 1000 - 300)); }
/* a bomb that falls onto p, landing exactly at tImpact (s from now) */
function dropBomb(p, tImpact, big, drift) { const g = makeBomb(big), fall = Math.min(1.6, tImpact), h0 = 9.81 * fall * fall / 2 + 2; let t = 0, born = false; const t0 = tImpact - fall;
  KSFX.push(dt => { t += dt; if (t < t0) return true; if (!born) { born = true; scene.add(g); } const u = t - t0; if (u >= fall) { scene.remove(g); return false; }
    g.position.set(p.x - drift.x * (fall - u) * 14, p.y + h0 - 9.81 * u * u / 2, p.z - drift.z * (fall - u) * 14); g.rotation.set(Math.atan2(14, 9.81 * u + 1) * 0.6 - Math.PI, Math.atan2(drift.x, drift.z), 0); return true; }); }
function bigFireball(p, big) { /* the extra punch on top of the normal explosion: a rising fireball column and a ground shockwave of dust */
  debris.burst(p.x, p.y + 0.5, p.z, big ? 40 : 22, big ? 12 : 8, 1, 0.55, 0.18, big ? 1.1 : 0.8, 0.4, 0, 1.4, 0);
  debris.burst(p.x, p.y + 0.2, p.z, big ? 30 : 26, big ? 9 : 11, 0.42, 0.36, 0.28, 1.4, 0.6, 0, 0.15, 0);
  game.shake = Math.min(1.4, game.shake + clamp(1 - p.distanceTo(player.pos) / (big ? 60 : 40), 0, 1) * (big ? 0.9 : 0.5)); }

// ---- airstrikes (all three kinds share one entry point; online, everyone simulates the same impact points)
function callAirstrike(at, kind, owner, pts, heading) {
  if (kind === true) kind = 'air3'; else if (!kind) kind = 'air';
  const carpet = kind === 'air3', pred = kind === 'pred', mine = !owner, n = pred ? 1 : carpet ? 9 : 3;
  if (!pred) { showHint(mine ? (carpet ? 'BOMBER INBOUND' : 'JETS INBOUND') : (carpet ? 'ENEMY CARPET BOMBING' : 'ENEMY AIRSTRIKE') + ' INBOUND', '#ff6b5a'); }
  const dir = heading ? heading.clone().setY(0).normalize() : pts && pts.length > 1 ? pts[pts.length - 1].clone().sub(pts[0]).setY(0).normalize() : new V3(rand(-1, 1), 0, rand(-1, 1)).normalize();
  const ground = (x, z) => { const h = raycast(new V3(x, 80, z), new V3(0, -1, 0), 100, false); return h.t < 100 ? 80 - h.t + 0.2 : TH(x, z) + 0.3; }; /* the first thing a falling bomb meets: a roof, a walkway, the street */
  if (!pts) { pts = []; for (let i = 0; i < n; i++) { const p = at.clone().addScaledVector(dir, carpet ? (i - (n - 1) / 2) * 5 : (i - 1) * 4.5); const sc = carpet ? 1.3 : 2.2; p.x += rand(-sc, sc); p.z += rand(-sc, sc); p.y = ground(p.x, p.z); pts.push(p); } }
  if (mine && MP.active) netSend({ t: 'air', k: kind, pts: pts.map(v3a), h: [Math.round(dir.x * 1000) / 1000, Math.round(dir.z * 1000) / 1000] });
  if (mine || owner) potgEvent('ks', { k: kind, pts: pts.map(v3a), h: [dir.x, dir.z] }); /* the replay re-flies the planes */
  const R = pred ? 9 : carpet ? 7.5 : 8.5, DMG = pred ? 320 : carpet ? 230 : 260, t0 = pred ? 0 : carpet ? 3.2 : 2.6, step = carpet ? 0.22 : 0.16;
  const mid = pts[Math.floor(pts.length / 2)];
  if (carpet) { flyover(mid, dir, t0 + step * (pts.length - 1) / 2, 46, 55, true); pts.forEach((p, i) => dropBomb(p, t0 + i * step, false, dir)); ambience.flyby && ambience.flyby(true); }
  else if (!pred) { [-9, 0, 9].forEach((sd, j) => flyover(mid, dir, t0 - 0.9 + j * 0.12, 34 + j * 2, 110, false, sd)); pts.forEach((p, i) => dropBomb(p, t0 + i * step, true, dir)); ambience.flyby && ambience.flyby(true); }
  pts.forEach((p, i) => setTimeout(() => { if (game.state !== 'play' && game.state !== 'dying') return; game.ownSupport = mine; game.ksKind = kind;
    try { explosion(p, R, DMG, mine ? 'player' : owner); bigFireball(p, !carpet); const gy = TH(p.x, p.z) + 0.3; if (!pred && p.y - gy > 2.2) explosion(new V3(p.x, gy, p.z), R * 0.85, DMG * 0.85, mine ? 'player' : owner); /* bombs punch through to the street below */ } finally { game.ownSupport = false; game.ksKind = null; } }, (t0 + i * step) * 1000));
}

// ---- Predator missile: you ride it down. Mouse / stick steer, click / RT boosts, it hits whatever it meets.
const PRED = { on: false };
function predStart() {
  SURV.support.shift(); const L = world.L, [x0, z0, x1, z1] = L.bounds; aimBasis();
  const tgt = player.pos.clone().addScaledVector(new V3(_f.x, 0, _f.z).normalize(), 30), start = tgt.clone().add(new V3(-_f.x * 70, 0, -_f.z * 70)); start.x = clamp(start.x, x0 - 40, x1 + 40); start.z = clamp(start.z, z0 - 40, z1 + 40); start.y = 120;
  const g = new THREE.Group(), m = ksMat(0xd8dcd6, 0.4, 0.5); const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 2.4, 8), m); body.rotation.x = Math.PI / 2; g.add(body);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.2, 8), new THREE.MeshBasicMaterial({ color: 0xffb050 })); flame.rotation.x = -Math.PI / 2; flame.position.z = -1.7; g.add(flame); g.visible = false; scene.add(g); /* you are the camera: the body would only block the view */
  const d = tgt.clone().sub(start).normalize();
  Object.assign(PRED, { on: true, g, flame, pos: start, yaw: Math.atan2(d.x, d.z), pitch: Math.asin(d.y), t: 0, boost: false, armed: false, life: 10, trail: 0, cruise: false });
  const ov = $('predov') || (() => { const o = document.createElement('div'); o.id = 'predov'; o.innerHTML = '<div class="pret"></div><div class="pbox"></div><div class="ptop"><b>PREDATOR MISSILE</b><span></span></div><div class="pbar"><u></u></div><div class="phelp"></div>'; $('hud').appendChild(o); return o; })();
  ov.classList.add('on'); $('hud').classList.add('predmode'); renderer.domElement.style.filter = 'grayscale(1) contrast(1.35) brightness(1.08)'; mouseL = mL = false; showHint('PREDATOR MISSILE AWAY', '#ff6b5a'); sfx.play('wave');
}
function predSteer(dx, dy) { if (!PRED.on) return; if (PRED.cruise && PRED.boost) { dx *= 0.3; dy *= 0.3; } /* a boosted cruise missile barely turns */ PRED.yaw -= dx; PRED.pitch = clamp(PRED.pitch - dy, -1.5, -0.25); }
function predEnd(boom) {
  if (!PRED.on) return; PRED.on = false; scene.remove(PRED.g); const ov = $('predov'); if (ov) ov.classList.remove('on'); $('hud').classList.remove('predmode'); renderer.domElement.style.filter = '';
  if (boom) { if (PRED.cruise) cruiseBoom(PRED.pos.clone()); else callAirstrike(PRED.pos.clone(), 'pred', null, [PRED.pos.clone()]); }
}
function predTick(dt) {
  if (!PRED.on) return; const P = PRED; if (!player.alive || game.state !== 'play') return predEnd(false);
  P.t += dt; { const fire = mouseL || (gp.on && (gp.fire || gp.aBtn)); if (!fire && P.t > 0.15) P.armed = true; if (fire && P.armed) P.boost = true; } /* let go of the trigger first, so the shot you were firing doesn't boost it */
  const sp = (P.boost ? 95 : 32) * (P.cruise ? 1.3 : 1), d = new V3(Math.sin(P.yaw) * Math.cos(P.pitch), Math.sin(P.pitch), Math.cos(P.yaw) * Math.cos(P.pitch)), step = sp * dt;
  const h = raycast(P.pos, d, step + 0.5, false), hitW = h.t < step + 0.49; let hitE = null; /* a miss reports the full ray length */
  for (const list of [enemies, remoteList]) for (const e of list) { if (e.dead) continue; if (Math.hypot(e.pos.x - P.pos.x, e.pos.y + 1 - P.pos.y, e.pos.z - P.pos.z) < 1.6 + step) hitE = e; }
  if (hitW || hitE || P.pos.y + d.y * step < TH(P.pos.x, P.pos.z) + 0.3 || P.t > P.life) { if (hitW) P.pos.addScaledVector(d, Math.max(0, h.t - 0.2)); return predEnd(true); }
  P.pos.addScaledVector(d, step); P.g.position.copy(P.pos); P.g.lookAt(P.pos.clone().add(d)); P.flame.scale.setScalar(P.boost ? 1.8 + Math.random() * 0.4 : 1 + Math.random() * 0.2);
  P.trail -= dt; if (P.trail <= 0) { P.trail = 0.02; debris.emit && debris.emit(P.pos.x - d.x * 3, P.pos.y - d.y * 3, P.pos.z - d.z * 3, rand(-0.3, 0.3), rand(0.2, 0.6), rand(-0.3, 0.3), 0.75, 0.75, 0.72, 1.2, 0.05); }
  camera.position.copy(P.pos).addScaledVector(d, 0.3); /* the nose camera: trail and body stay behind you */ camera.lookAt(P.pos.clone().addScaledVector(d, 10)); camera.fov = 62; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); sky.position.copy(camera.position); /* projecting the target boxes needs this frame's camera */
  const ov = $('predov'); if (!ov) return; ov.querySelector('.pbar u').style.width = (100 * (1 - P.t / P.life)).toFixed(1) + '%';
  setHTML(ov.querySelector('.ptop span'), `ALT ${Math.max(0, Math.round(P.pos.y - TH(P.pos.x, P.pos.z)))} m${P.boost ? ' · BOOST' : ''}`);
  setHTML(ov.querySelector('.phelp'), P.boost ? 'BOOSTING' : (gp.on ? '<kbd>STICKS</kbd> steer · <kbd class="kbig">A</kbd> / <kbd>RT</kbd> boost' : '<kbd>MOUSE</kbd> steer · <kbd class="kbig">CLICK</kbd> boost'));
  let html = ''; for (const list of [enemies, remoteList]) for (const e of list) { if (e.dead || isAlly(PLAYER_T, e)) continue; const v = new V3(e.pos.x, e.pos.y + 1, e.pos.z).project(camera); if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) continue;
    const sz = clamp(1400 / Math.max(8, e.pos.distanceTo(P.pos)), 16, 70); html += `<i style="left:${((v.x * 0.5 + 0.5) * 100).toFixed(2)}%;top:${((-v.y * 0.5 + 0.5) * 100).toFixed(2)}%;width:${sz.toFixed(0)}px;height:${(sz * 1.5).toFixed(0)}px"></i>`; } /* thermal: every enemy boxed in red */
  const bx = ov.querySelector('.pbox'); if (bx._h !== html) { bx._h = html; bx.innerHTML = html; }
}

// ---- Attack helicopter: circles the map, picks visible enemies, fires minigun bursts. Online it streams its position.
const HELI = { on: false, ghosts: {} };
function rotorBlurTex() { if (HELI.blurTex) return HELI.blurTex; const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  for (let b = 0; b < 4; b++) { const a0 = b * Math.PI / 2; for (let k = 0; k < 24; k++) { g.strokeStyle = `rgba(30,32,30,${0.05 * (1 - k / 24)})`; g.lineWidth = N * 0.5; g.beginPath(); g.arc(N / 2, N / 2, N * 0.25, a0 - k * 0.05, a0 - k * 0.05 - 0.04, true); g.stroke(); } }
  g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(N / 2, N / 2, N * 0.05, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; g.strokeStyle = 'rgba(40,40,36,0.25)'; g.lineWidth = 2; g.beginPath(); g.arc(N / 2, N / 2, N / 2 - 3, 0, 7); g.stroke(); /* blade-tip ring */
  return (HELI.blurTex = new THREE.CanvasTexture(c)); }
function makeHeli() { /* AH-64-style attack helicopter: narrow fuselage, stepped tandem canopy, engine nacelles, stub wings with rockets + Hellfires, chin gun */
  const g = new THREE.Group(), body = acMat(0x4a5240, 0.65, 0.25), dark = ksMat(0x1c1f1c, 0.5, 0.5), glassM = MAT({ color: 0x1a242a, roughness: 0.05, metalness: 0.85, flatShading: true });
  const add = (geo, m, x = 0, y = 0, z = 0, par = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); par.add(o); return o; };
  add(_lathe([[0, -1.8], [0.55, -1.6], [0.8, -0.8], [0.85, 0.6], [0.75, 2], [0.55, 3.2], [0.3, 4], [0, 4.3]], 12), body).scale.set(0.62, 1, 1);
  add(new THREE.SphereGeometry(1, 6, 5), glassM, 0, 0.55, 2.5).scale.set(0.42, 0.5, 0.75); add(new THREE.SphereGeometry(1, 6, 5), glassM, 0, 0.85, 1.25).scale.set(0.44, 0.55, 0.8);
  add(_lathe([[0.55, -7.4], [0.25, -6.8], [0.32, -3], [0.55, -1.6]], 10), body, 0, 0.35, 0).scale.set(0.8, 1, 1); /* tail boom */
  add(_fin([[0, -6.6], [1.9, -7.5], [1.9, -8.0], [-0.2, -7.6]], 0.12), body, 0, 0.45, 0);
  for (const sd of [-1, 1]) { const nac = add(_lathe([[0.2, -1.6], [0.42, -1.3], [0.45, 0.6], [0.36, 1.1], [0.3, 1.15]], 12), body, sd * 0.68, 0.75, -0.2); /* engines */
    add(new THREE.CircleGeometry(0.3, 12), new THREE.MeshBasicMaterial({ color: 0x0c0c0c }), sd * 0.68, 0.75, 0.96);
    add(_plan([[0, 0.55], [0, -0.45], [1.6, -0.35], [1.6, 0.4]].map(([x, z]) => [x * sd, z]), 0.1), body, sd * 0.45, 0.1, 0.2);
    const pod = add(new THREE.CylinderGeometry(0.24, 0.24, 1.6, 12), dark, sd * 1.75, -0.28, 0.25); pod.rotation.x = Math.PI / 2; add(new THREE.CircleGeometry(0.22, 12), ksMat(0x0a0a0a, 0.9, 0), sd * 1.75, -0.28, 1.06);
    for (const [hx, hy] of [[-0.1, -0.12], [0.1, -0.12], [-0.1, -0.38], [0.1, -0.38]]) { const h = add(_lathe([[0, -0.8], [0.08, -0.7], [0.08, 0.6], [0, 0.8]], 8), ksMat(0x3a3e34, 0.5, 0.4), sd * 1.05 + hx, hy - 0.08, 0.3); } /* Hellfire rack */
    add(new THREE.CylinderGeometry(0.28, 0.28, 0.16, 12), dark, sd * 0.85, -1.25, 1.4).rotation.z = Math.PI / 2; add(new THREE.BoxGeometry(0.08, 0.7, 0.12), dark, sd * 0.75, -0.9, 1.4); /* wheels */
    add(_plan([[0, -6.9], [0, -7.5], [1.2, -7.5], [1.2, -7.1]].map(([x, z]) => [x * sd, z]), 0.06), body, sd * 0.2, 0.25, 0); }
  add(new THREE.SphereGeometry(0.24, 10, 8), dark, 0, -0.68, 2.9); const gun = add(new THREE.CylinderGeometry(0.05, 0.06, 1.3, 8), dark, 0, -0.72, 3.5); gun.rotation.x = Math.PI / 2;
  const rotor = new THREE.Group(); rotor.position.y = 1.75; add(new THREE.CylinderGeometry(0.12, 0.16, 0.6, 10), dark, 0, 1.45, 0); add(new THREE.CylinderGeometry(0.3, 0.3, 0.16, 10), dark, 0, 0, 0, rotor);
  const bladeM = ksMat(0x1c1e1c, 0.5, 0.4); bladeM.transparent = true; bladeM.opacity = 0.55;
  for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 7.2), bladeM); b.geometry.translate(0, 0, 3.6); b.rotation.y = i * Math.PI / 2; rotor.add(b); }
  const disc = new THREE.Mesh(new THREE.CircleGeometry(7.3, 40), new THREE.MeshBasicMaterial({ map: rotorBlurTex(), transparent: true, depthWrite: false, side: THREE.DoubleSide })); disc.rotation.x = -Math.PI / 2; rotor.add(disc); g.add(rotor);
  const tr = new THREE.Group(); tr.position.set(0.24, 1.75, -7.6); for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.5, 0.16), bladeM); b.rotation.x = i * Math.PI / 4; tr.add(b); }
  const td = new THREE.Mesh(new THREE.CircleGeometry(0.78, 24), new THREE.MeshBasicMaterial({ map: rotorBlurTex(), transparent: true, depthWrite: false, side: THREE.DoubleSide })); td.rotation.y = Math.PI / 2; tr.add(td); g.add(tr);
  g.userData = { rotor, tr }; g.traverse(m => { if (m.isMesh && !m.material.transparent) m.castShadow = true; }); return airSkin(g, 'heli', new Set([rotor, tr])); }
function heliStart() {
  SURV.support.shift(); const [x0, z0, x1, z1] = world.L.bounds, c = new V3((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const g = makeHeli(); scene.add(g); Object.assign(HELI, { on: true, g, c, r: Math.max(18, Math.min(x1 - x0, z1 - z0) * 0.32), ang: Math.atan2(player.pos.z - c.z, player.pos.x - c.x), t: 60, hp: 1800, burst: 0, cd: 1.5, tgt: null, look: 0, send: 0, snd: 0, pos: new V3(), st: { shots: 0, hits: 0, seen: 0, blind: 0 }, aa: new Map() });
  showHint('ATTACK HELICOPTER INBOUND · 60 s', '#ff6b5a'); sfx.play('wave');
}
function heliTakeFire(dt) { /* offline: bots with nothing better to shoot put rounds into your gunship */
  const H = HELI; if (MP.active) return;
  for (const e of enemies) { if (e.dead || isAlly(PLAYER_T, e) || !e.W || (e.state === 'engage' && H.tgt !== e)) continue; /* idle bots, and whoever it is shooting at, fire back */ const d = e.pos.distanceTo(H.pos); if (d > 70) continue;
    let a = H.aa.get(e) || 0; a -= dt; if (a > 0) { H.aa.set(e, a); continue; } a = 0.45; H.aa.set(e, a);
    if (Math.random() > 0.4 || !los(e.pos.x, e.pos.y + 1.5, e.pos.z, H.pos.x, H.pos.y, H.pos.z)) continue;
    const from = new V3(e.pos.x, e.pos.y + 1.45, e.pos.z); for (let k = 0; k < 3 && HELI.on; k++) { const to = HELI.pos.clone().add(new V3(rand(-2.5, 2.5), rand(-1.5, 1.5), rand(-2.5, 2.5))); spawnTracer(from, to, 0xffd27a, 700, 0.014); if (Math.random() < 0.5) heliDamage(14, null); } }
}
function heliDamage(d, by) { const H = HELI; if (!H.on) return; H.hp -= d; sparks.burst(H.pos.x, H.pos.y, H.pos.z, 3, 4, 1, 0.8, 0.4, 0.25, 1); if (H.hp <= 0) heliDown(by); }
function heliDown(by) { const H = HELI, g = H.g, p = H.pos.clone(); H.on = false; if (MP.active) netSend({ t: 'heli', end: 1, down: 1, by: by || '' });
  showHint('YOUR ATTACK HELICOPTER WAS SHOT DOWN', '#ff6b5a'); feedLine(by ? pname(by) : 'Enemy fire', null, 'heli', false, 'Attack Helicopter', null, true); heliCrash(g, p); }
function heliCrash(g, p) { let vy = 0, t = 0; const spin = rand(2.5, 4); sparks.burst(p.x, p.y, p.z, 20, 8, 1, 0.6, 0.2, 0.6, 1); /* spirals down smoking, then a fireball where it lands */
  KSFX.push(dt => { t += dt; vy -= 9.81 * dt; g.position.y += vy * dt; g.rotation.y += spin * dt * 2; g.rotation.z = Math.sin(t * 3) * 0.3; g.userData.rotor.rotation.y += dt * 10;
    debris.emit && debris.emit(g.position.x, g.position.y, g.position.z, rand(-0.5, 0.5), rand(0.5, 1.5), rand(-0.5, 0.5), 0.2, 0.2, 0.2, 2, 0.05);
    if (g.position.y <= TH(g.position.x, g.position.z) + 1 || t > 6) { scene.remove(g); const q = g.position.clone(); q.y = TH(q.x, q.z) + 0.5; const sp = spatial(q); sfx.boom(sp.dist, sp.pan, 1, sp.pos); bigFireball(q, true); return false; } return true; }); }
/* a remote player's gunship: your rounds / rockets hit it if they pass within its body */
function heliGhostHit(o, dir, maxT) { for (const id in HELI.ghosts) { if (isAlly(PLAYER_T, id)) continue; const c = HELI.ghosts[id].g.position, w = c.clone().sub(o), along = w.dot(dir); if (along < 0 || along > maxT) continue; if (w.addScaledVector(dir, -along).length() < 2.6) return { id, t: along }; } return null; }
function heliTick(dt) {
  for (const id in HELI.ghosts) { const G = HELI.ghosts[id]; G.age += dt; G.g.position.lerp(G.p, 1 - Math.exp(-dt * 6)); G.g.rotation.y += angDiff(G.g.rotation.y, G.yaw) * (1 - Math.exp(-dt * 6)); G.g.userData.rotor.rotation.y += dt * 30; if (G.age > 2) { scene.remove(G.g); delete HELI.ghosts[id]; } }
  if (!HELI.on) return; const H = HELI; H.t -= dt; if (H.t <= 0 || game.state !== 'play' && game.state !== 'dying') { if (H.t <= 0) showHint('ATTACK HELICOPTER LEAVING', '#ffcf6b'); scene.remove(H.g); H.on = false; if (MP.active) netSend({ t: 'heli', end: 1 }); return; }
  H.ang += dt * 0.16; const ground = TH(H.c.x + Math.cos(H.ang) * H.r, H.c.z + Math.sin(H.ang) * H.r);
  H.pos.set(H.c.x + Math.cos(H.ang) * H.r, Math.max(ground, 0) + 24 + Math.sin(H.t * 0.9) * 1.2, H.c.z + Math.sin(H.ang) * H.r);
  if (H.t > 58) H.pos.y += (H.t - 58) * 30; /* swoops in */
  heliTakeFire(dt);
  H.g.position.copy(H.pos); const tg = H.tgt && !H.tgt.dead ? H.tgt : null, faceYaw = tg ? Math.atan2(tg.pos.x - H.pos.x, tg.pos.z - H.pos.z) : H.ang + Math.PI;
  H.g.rotation.y += angDiff(H.g.rotation.y, faceYaw) * (1 - Math.exp(-dt * 3)); H.g.rotation.x = 0.12; H.g.userData.rotor.rotation.y += dt * 32; H.g.userData.tr.rotation.x += dt * 50;
  H.snd -= dt; if (H.snd <= 0) { H.snd = 0.11; const sp = spatial(H.pos); sfx.play('heli', { pan: sp.pan, pos: sp.pos, vol: Math.max(0.15, sp.vol) }); }
  if (MP.active) { H.send -= dt; if (H.send <= 0) { H.send = 0.2; netSend({ t: 'heli', p: v3a(H.pos), y: Math.round(H.g.rotation.y * 100) / 100 }); } }
  H.look -= dt; if (H.look <= 0) { H.look = 0.3; let best = null, bd = 1e9; /* nearest enemy it can actually see */
    for (const list of [enemies, remoteList]) for (const e of list) { if (e.dead || isAlly(PLAYER_T, e)) continue; const d = e.pos.distanceTo(H.pos); if (d > 75 || d > bd) continue; if (!los(H.pos.x, H.pos.y - 1.2, H.pos.z, e.pos.x, e.pos.y + 1.2, e.pos.z)) continue; best = e; bd = d; }
    const cur = H.tgt && !H.tgt.dead ? H.tgt : null; if (cur && cur.pos.distanceTo(H.pos) < 80 && los(H.pos.x, H.pos.y - 1.2, H.pos.z, cur.pos.x, cur.pos.y + 1.2, cur.pos.z)) H.lost = 0; else if (cur) H.lost = (H.lost || 0) + 0.3;
    if (!cur || H.lost > 0.6) { if (best !== H.tgt) { H.tgt = best; H.lost = 0; if (best) H.cd = Math.max(H.cd, 0.5); } } } /* sticks with a target until it drops or slips out of sight: damage isn't wasted across several people who then heal */
  if (tg) H.st.seen += dt; else H.st.blind += dt;
  H.cd -= dt; if (!tg || H.cd > 0) return;
  H.burst = (H.burst || 0) + dt; if (H.burst > 1.1) { H.burst = 0; H.cd = rand(1.5, 2.3); return; }
  H.fire = (H.fire || 0) - dt; if (H.fire > 0) return; H.fire = 0.075;
  const mz = H.g.localToWorld(new V3(0, -1.1, 3)), aim = new V3(tg.pos.x + rand(-0.9, 0.9), tg.pos.y + rand(0.3, 1.7), tg.pos.z + rand(-0.9, 0.9)), dirv = aim.clone().sub(mz), L = dirv.length(); dirv.divideScalar(L);
  const h = raycast(mz, dirv, L + 1, false); const end = mz.clone().addScaledVector(dirv, Math.min(h.t, L + 1)); spawnTracer(mz, end, 0xffc070, 600, 0.03); H.st.shots++;
  if (MP.active) netSend({ t: 'shot', a: v3a(mz), b: v3a(end), w: 'heli' });
  { const sp = spatial(mz); sfx.gun('lmg', { dist: sp.dist, pan: sp.pan, pos: sp.pos, vol: 0.7 }); }
  if (h.t >= L - 0.4 && Math.hypot(end.x - tg.pos.x, end.z - tg.pos.z) < 0.75) { H.st.hits++; game.ksKind = 'heli'; try { bloodHit(end.clone(), dirv.clone(), false); tg.damage(20, false, { x: dirv.x * 2, z: dirv.z * 2 }, 'player'); } finally { game.ksKind = null; } }
  else impactFx && impactFx(end, -dirv.x, -dirv.y, -dirv.z, h.box, false);
}
function heliGhost(id, d) { if (d.hit && d.to === MP.myId) { heliDamage(clamp(num(d.hit), 0, 1000), id); return; } if (d.hit) return;
  if (d.end) { const G = HELI.ghosts[id]; if (G) { if (d.down) { heliCrash(G.g, G.g.position.clone()); feedLine(d.by ? pname(d.by) : 'Someone', null, 'heli', false, 'Attack Helicopter', null, d.by === MP.myId); if (d.by === MP.myId) { gainXP(150, 'HELICOPTER DOWN'); showHint('ATTACK HELICOPTER DESTROYED', '#9cff8a'); } } else scene.remove(G.g); delete HELI.ghosts[id]; } return; } const p = arrV3(d.p); if (!p) return;
  let G = HELI.ghosts[id]; if (!G) { G = HELI.ghosts[id] = { g: makeHeli(), p: p.clone(), yaw: 0, age: 0 }; G.g.position.copy(p); scene.add(G.g); showHint('ENEMY ATTACK HELICOPTER', '#ff6b5a'); }
  G.p.copy(p); G.yaw = num(d.y, 0); G.age = 0; }

// ---- loadout: the KILLSTREAKS slot (pick up to 3)
function ksLoadoutPanel(right, lo, rerender) {
  const cur = ksPicked(lo), grid = document.createElement('div'); grid.className = 'wcards kscards';
  const tip = document.createElement('div'); tip.className = 'kstip'; tip.innerHTML = `Pick <b>3</b> — earned by kills in a row (dying resets the count; kills made by a killstreak don't count unless you run Kill Chain). Use with <kbd>Z</kbd> / D-pad right.`; right.appendChild(tip);
  for (const id of KS_ORDER) { const D = KS_DEFS[id], on = cur.includes(id), b = document.createElement('button'); b.className = 'wcard kscard' + (on ? ' on' : '');
    b.innerHTML = `<i class="ksi">${KS_ICON[id]}</i><b>${D.name}</b><span>${D.desc}</span><em>${D.n} KILLS</em>${on ? '<i class="kson">✓</i>' : ''}`;
    b.onclick = () => { let v = cur.slice(); if (on) { if (v.length <= 1) { showMenuToast('Keep at least one killstreak'); return; } v = v.filter(x => x !== id); } else { if (v.length >= 3) { showMenuToast("You can carry 3 — tap one of yours to remove it first"); sfx.play("hit"); return; } v.push(id); } setLO('streaks', v); rerender(); };
    grid.appendChild(b); }
  right.appendChild(grid);
}

// ---- Tactical nuke: a 10 s countdown everyone sees, then a white-out; everyone but the caller (and their team) dies and the match ends
const NUKE = { t: 0, by: null };
function nukeLaunch(by) { if (NUKE.t > 0) return; NUKE.t = 10; NUKE.by = by; NUKE.beep = 0; if (by === 'me' || by === MP.myId) { if (MP.active) netSend({ t: 'nuke' }); }
  let o = $('nukeov'); if (!o) { o = document.createElement('div'); o.id = 'nukeov'; o.innerHTML = '<i class="nk"></i><b></b><small></small><div class="flash"></div>'; $('hud').appendChild(o); }
  o.querySelector('.nk').innerHTML = KS_ICON.nuke; o.querySelector('small').textContent = (by === 'me' || by === MP.myId) ? 'YOU LAUNCHED A TACTICAL NUKE' : (pname(by) || 'AN ENEMY').toUpperCase() + ' LAUNCHED A TACTICAL NUKE'; o.classList.add('on'); o.querySelector('.flash').style.opacity = 0; }
function nukeTick(dt) { if (NUKE.t <= 0 && !NUKE.phase) return; const o = $('nukeov');
  if (NUKE.t > 0) { NUKE.t -= dt; NUKE.beep -= dt; if (NUKE.beep <= 0) { NUKE.beep = 1; sfx.play('nukeSiren'); }
    if (o) { setHTML(o.querySelector('b'), String(Math.max(0, Math.ceil(NUKE.t)))); const pulse = Math.max(0, NUKE.beep - 0.6) / 0.4; o.style.background = `radial-gradient(ellipse at center, transparent 40%, rgba(255,40,20,${(0.12 + 0.3 * pulse).toFixed(3)}))`; } /* the screen throbs red with the siren */
    if (NUKE.t <= 0) nukeDetonate(); return; }
  NUKE.bt += dt; const t = NUKE.bt, fl = o && o.querySelector('.flash');
  if (NUKE.mush) nukeMushroom(t);
  if (!NUKE.hit) { if (fl) fl.style.opacity = clamp(1 - t / 0.9, 0.12, 1).toFixed(3); /* the first flash, then a glare that hangs */
    const r = NUKE.wave ? t * 55 : 0; if (NUKE.wave) { NUKE.wave.scale.setScalar(Math.max(1, r)); NUKE.wave.material.opacity = 0.75; NUKE.wave2.scale.setScalar(Math.max(1, r * 0.82)); }
    const d = Math.hypot(player.pos.x - NUKE.gz.x, player.pos.z - NUKE.gz.z); if (r >= d || t > 4.5) { NUKE.hit = true; NUKE.ht = t; game.shake = 1.8; rumble(1, 1, 1200); sfx.boom(0, 0, 3); nukeKill(); } }
  else { const u = t - NUKE.ht; if (fl) fl.style.opacity = (u < 1.5 ? clamp(u / 0.3, 0, 1) : clamp(1 - (u - 1.5) / 1.6, 0, 1)).toFixed(3); if (NUKE.wave) NUKE.wave.scale.setScalar(t * 55); } /* the shockwave hits you: white-out, then the burning aftermath fades back in */
  if (o) o.style.background = 'none';
  if (t > 9) { NUKE.phase = null; if (o) o.classList.remove('on'); for (const m of [NUKE.mush, NUKE.wave, NUKE.wave2]) if (m) scene.remove(m); NUKE.mush = NUKE.wave = NUKE.wave2 = null; } }
function nukeDetonate() { NUKE.phase = 'blast'; NUKE.bt = 0; NUKE.hit = false; const [x0, z0, x1, z1] = world.L.bounds; NUKE.gz = new V3((x0 + x1) / 2, 0, (z0 + z1) / 2); NUKE.gz.y = TH(NUKE.gz.x, NUKE.gz.z);
  const o = $('nukeov'); if (o) { o.querySelector('.flash').style.opacity = 1; setHTML(o.querySelector('b'), ''); }
  const d = Math.hypot(player.pos.x - NUKE.gz.x, player.pos.z - NUKE.gz.z); sfx.boom(d, 0, 3, { x: NUKE.gz.x, y: 20, z: NUKE.gz.z }); game.shake = 0.9; rumble(0.6, 0.6, 600);
  NUKE.mush = makeMushroom(); NUKE.mush.position.copy(NUKE.gz); scene.add(NUKE.mush);
  const w = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 72), new THREE.MeshBasicMaterial({ color: 0xd9b48a, transparent: true, opacity: 0.75, fog: false, depthWrite: false, side: THREE.DoubleSide })); w.rotation.x = -Math.PI / 2; w.position.copy(NUKE.gz).add(new V3(0, 0.6, 0)); scene.add(w); NUKE.wave = w;
  const w2 = new THREE.Mesh(new THREE.RingGeometry(0.7, 1, 72), new THREE.MeshBasicMaterial({ color: 0x8a6a50, transparent: true, opacity: 0.35, fog: false, depthWrite: false, side: THREE.DoubleSide })); w2.rotation.x = -Math.PI / 2; w2.position.copy(w.position).add(new V3(0, 0.3, 0)); scene.add(w2); NUKE.wave2 = w2;
  NUKE.sky0 = [skyMat.uniforms.top.value.clone(), skyMat.uniforms.bottom.value.clone(), scene.fog ? scene.fog.color.clone() : null]; }
/* the mushroom cloud: ~170 soft smoke puffs. The cap is a rolling torus (puffs roll up the outside and back under),
   the stem is a rising column, the base is a dust skirt racing outward; everything grows and cools from white-hot to dark smoke */
function puffTex() { if (NUKE.ptex) return NUKE.ptex; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  for (let i = 0; i < 34; i++) { const x = 64 + rand(-22, 22), y = 64 + rand(-22, 22), r = rand(20, 42), gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
  const fade = g.createRadialGradient(64, 64, 30, 64, 64, 64); fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = fade; g.fillRect(0, 0, 128, 128);
  return NUKE.ptex = new THREE.CanvasTexture(c); }
function makeMushroom() { const g = new THREE.Group(), tex = puffTex(), P = [];
  const mk = (kind, n) => { for (let i = 0; i < n; i++) { const m = new THREE.SpriteMaterial({ map: tex, transparent: true, fog: false, depthWrite: false, rotation: rand(0, 6.28) }), sp = new THREE.Sprite(m); sp.renderOrder = 6; g.add(sp);
    P.push({ sp, kind, th: rand(0, 6.28), ph: rand(0, 6.28), h: Math.random(), rr: Math.sqrt(Math.random()), sz: rand(0.75, 1.3), spin: rand(-0.4, 0.4) }); } };
  mk('cap', 130); mk('stem', 55); mk('skirt', 40); mk('ring', 26);
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const cx = cv.getContext('2d'), gr = cx.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,235,1)'); gr.addColorStop(0.35, 'rgba(255,170,70,.75)'); gr.addColorStop(1, 'rgba(255,90,20,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, 128, 128);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), blending: THREE.AdditiveBlending, transparent: true, fog: false, depthWrite: false })); glow.renderOrder = 7; g.add(glow);
  g.userData = { P, glow, last: 0 }; g.traverse(o => { o.frustumCulled = false; }); return g; }
const _hot = new THREE.Color(0xfff3d6), _fire = new THREE.Color(0xff7424), _smoke = new THREE.Color(0x5a4c44), _dark = new THREE.Color(0x2e2724), _pc = new THREE.Color();
function nukeMushroom(t) {
  const U = NUKE.mush.userData, dt = Math.min(0.05, t - U.last); U.last = t;
  const grow = 1 - Math.exp(-t / 2.6), H = 14 + 82 * grow, R = 6 + 30 * grow, r = 6 + 17 * grow, rs = 3.5 + 7 * grow, heat = clamp(1 - t / 6, 0, 1);
  for (const q of U.P) { const m = q.sp.material; let x, y, z, size, lit;
    if (q.kind === 'cap') { q.ph += dt * 0.55; q.th += dt * 0.05; const rr = r * (0.55 + 0.45 * q.rr); x = Math.cos(q.th) * (R + rr * Math.cos(q.ph)); z = Math.sin(q.th) * (R + rr * Math.cos(q.ph)); y = H + rr * Math.sin(q.ph) * 0.8; size = r * 1.45 * q.sz; lit = 0.5 - 0.5 * Math.sin(q.ph); } /* rolling: up the outside, back in underneath */
    else if (q.kind === 'stem') { q.h = (q.h + dt * 0.14) % 1; q.th += dt * 0.3; const rad = rs * (0.3 + 0.7 * q.rr) * (1 - 0.35 * q.h); x = Math.cos(q.th) * rad; z = Math.sin(q.th) * rad; y = q.h * H * 0.92; size = rs * 2.3 * q.sz; lit = 1 - q.h * 0.6; }
    else if (q.kind === 'ring') { q.th += dt * 0.12; const rad = R * 0.55 + r * 0.6; x = Math.cos(q.th) * rad; z = Math.sin(q.th) * rad; y = H * (0.5 + 0.06 * Math.sin(q.ph)); size = r * 0.8 * q.sz; lit = 0.35; } /* the condensation collar around the stem */
    else { const rad = (10 + 75 * grow) * (0.55 + 0.45 * q.rr); q.th += dt * 0.02; x = Math.cos(q.th) * rad; z = Math.sin(q.th) * rad; y = 3 + 4 * q.sz * grow; size = (10 + 18 * grow) * q.sz; lit = 0.2; } /* base surge */
    q.sp.position.set(x, y, z); q.sp.scale.setScalar(size); m.rotation += q.spin * dt;
    const h = clamp(heat * (0.6 + lit * 0.8), 0, 1); _pc.copy(_dark).lerp(_smoke, 0.4 + 0.6 * lit).lerp(_fire, clamp(h * 1.5, 0, 1)).lerp(_hot, clamp(h * 2 - 1.05, 0, 1)); m.color.copy(_pc);
    m.opacity = clamp(t / 0.4, 0, 1) * (q.kind === 'skirt' ? 0.6 : q.kind === 'ring' ? 0.55 : 1); }
  U.glow.position.set(0, H * 0.9, 0); U.glow.scale.setScalar(60 + 200 * heat); U.glow.material.opacity = 0.15 + 0.85 * heat; NUKE.mush.rotation.y += dt * 0.03;
  const k = clamp(t / 1.2, 0, 1) * (0.6 + 0.4 * heat); skyMat.uniforms.top.value.copy(NUKE.sky0[0]).lerp(new THREE.Color(0xb3471c), k); skyMat.uniforms.bottom.value.copy(NUKE.sky0[1]).lerp(new THREE.Color(0xffa255), k);
  if (scene.fog && NUKE.sky0[2]) scene.fog.color.copy(NUKE.sky0[2]).lerp(new THREE.Color(0xc06a34), k); skyMat.uniforms.hdriK.value = (HDRI.k || 0) * (1 - k); /* #309 the photographed sky burns away into the nuke glow */ }
function nukeCam() { /* after the blast: you're knocked down, and your view turns to the mushroom cloud */
  NUKE.camK = damp(NUKE.camK || 0, 1, 1.4, 1 / 60); const k = NUKE.camK, eye = camera.position.clone(); eye.y -= 0.7 * k; camera.position.copy(eye);
  const q0 = camera.quaternion.clone(); camera.lookAt(NUKE.gz.x, NUKE.gz.y + 55, NUKE.gz.z); const q1 = camera.quaternion.clone(); camera.quaternion.copy(q0).slerp(q1, k); camera.rotateZ(0.12 * k); }
function nukeKill() { const mine = NUKE.by === 'me' || NUKE.by === MP.myId;
  game.ksKind = 'nuke'; game.ownSupport = true;
  /* nobody survives a nuke, the caller included — but it's one continuous ending: no death screen, no respawn timer; the white-out fades straight into the result */
  game.nukeEnd = true; $('hud').classList.add('nukemode'); { const o = $('nukeov'); if (o) { o.querySelector('.nk').innerHTML = ''; o.querySelector('small').textContent = ''; } } mouseL = mouseR = false; if (SURV.tgt) supportCancel();
  try { if (!MP.active) { for (const e of enemies) if (!e.dead) { e.protT = 0; e.damage(99999, false, null, mine && !isAlly(PLAYER_T, e) ? 'player' : null); } game.nukeWin = mine ? 'win' : 'loss'; setTimeout(() => endBotMatch('Tactical nuke'), 1700); }
    else if (MP.isHost) { for (const e of enemies) if (!e.dead && e.netId) { e.mpAttacker = NUKE.by; e.damage(99999, false, null, null); } setTimeout(() => hostEndMatch('Tactical nuke', NUKE.by), 1700); } }
  finally { game.ksKind = null; game.ownSupport = false; } }
