// ============================================================ DETAILED PROPS (Settings → Detailed props) — photoscanned CC0 models from Poly Haven
// Crates become real wooden / military crates (instanced, sized to the same collision box, so cover and gameplay don't change),
// explosive barrels become red steel drums, and kerbside clutter (tyres, sacks, bin bags, gas bottles) is scattered along walls.
// Models load only when the setting is on; until they arrive a map uses the procedural props, so nothing ever goes missing.
const DPROP_IDS = ['wooden_crate_02', 'wooden_military_crate', 'barrel_03', 'old_tyre', 'trashbag', 'cement_bag', 'propane_tank', 'sf_jersey', 'sf_barrier', 'sf_pallet', 'sf_drum', 'sf_drum2', 'sf_door', 'sf_door2', 'sf_metaldoor', 'sf_acunit', 'sf_hesco', 'sf_sandbags', 'sf_generator', 'sf_stall', 'sf_watertank', 'sf_dish', 'sf_tablechair', 'sf_sofa', 'sf_shelf', 'sf_balc_stone', 'sf_balc_iron']; /* sf_*: CC-BY Sketchfab models, see models/props/sf/CREDITS.md */
const DPROP = { models: {}, loading: false };
function dpropLoad() { const full = cinOn('props'); if ((!full && settings.quality === 'low') || !window.BP_GLTF) return; /* light Sketchfab props on every tier but Low; heavy photoscans only with Detailed props */
  const req = DPROP.req || (DPROP.req = {}), ids = (full ? DPROP_IDS : DPROP_IDS.filter(k => k.startsWith('sf_'))).filter(k => !req[k]); ids.forEach(k => { req[k] = 1; }); if (!ids.length) return;
  const next = i => { if (i >= ids.length) return; const id = ids[i];
    window.BP_GLTF.load(id.startsWith('sf_') ? 'models/props/sf/' + id.slice(3) + '.glb?v=1' : 'models/props/' + id + '/model.gltf', g => { const parts = []; g.scene.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(g.scene), sz = bb.getSize(new V3()), c = bb.getCenter(new V3());
      g.scene.traverse(m => { if (m.isMesh) { m.material.envMapIntensity = 0.9; parts.push({ geo: m.geometry, mat: m.material, mtx: m.matrixWorld.clone() }); } });
      DPROP.models[id] = { parts, size: sz, base: new V3(c.x, bb.min.y, c.z) }; next(i + 1); }, undefined, () => next(i + 1)); };
  next(0); }
addEventListener('bp-gltf', dpropLoad);
const dpropReady = () => cinOn('props') && DPROP.models.wooden_crate_02 && DPROP.models.barrel_03;
/* called while a map is built, before its meshes are merged: crates handed over to the models are skipped by the merge */
function dpropClaim(L) { const crates = !dpropReady() ? [] : L.boxes.filter(b => b.m === 'crate' && !b.noRender && b.x1 - b.x0 < 3.2 && b.z1 - b.z0 < 3.2 && b.y1 - b.y0 < 2.6); for (const b of crates) b.noRender = true;
  const M = DPROP.models; /* real concrete barriers for the lane cover, real pallets for pallet stacks, real oil drums */
  L._sfJersey = M.sf_jersey ? L.boxes.filter(b => b.m === 'concrete' && b.jersey && !b.noRender) : []; for (const b of L._sfJersey) b.noRender = true;
  L._sfPallet = M.sf_pallet ? L.boxes.filter(b => b.pallet && !b.noRender) : []; for (const b of L._sfPallet) b.noRender = true;
  const all = L.boxes.concat(L.decor || []); /* facade door panels and AC boxes */
  L._sfDoor = M.sf_door ? all.filter(b => b.m === 'dark' && !b.noRender && Math.abs(b.y1 - b.y0 - 2.2) < 0.02 && Math.abs(Math.max(b.x1 - b.x0, b.z1 - b.z0) - 1.1) < 0.02 && Math.min(b.x1 - b.x0, b.z1 - b.z0) < 0.1) : []; for (const b of L._sfDoor) b.noRender = true;
  L._sfAC = M.sf_acunit ? all.filter(b => b.m === 'acunit' && !b.noRender) : []; for (const b of L._sfAC) b.noRender = true;
  L._sfHesco = M.sf_hesco ? L.boxes.filter(b => b.m === 'hesco' && !b.noRender && Math.min(b.x1 - b.x0, b.z1 - b.z0) >= 0.8) : []; for (const b of L._sfHesco) b.noRender = true;
  L._sfBags = M.sf_sandbags ? L.boxes.filter(b => b.m === 'sandbag' && b.noRender && b.y0 < 0.05 && Math.abs(b.y1 - b.y0 - 1.0) < 0.02) : []; if (L._sfBags.length) L.props = L.props.filter(p => p.k !== 'sandbags');
  L._sfGen = M.sf_generator ? L.boxes.filter(b => b.generator && !b.noRender) : []; for (const b of L._sfGen) b.noRender = true;
  L._sfStall = M.sf_stall ? L.props.filter(p => p.k === 'stall') : []; if (L._sfStall.length) L.props = L.props.filter(p => p.k !== 'stall');
  L._sfRoof = M.sf_watertank ? L.props.filter(p => (p.k === 'fueltank' || p.k === 'mast') && p.s < 0.6) : []; if (L._sfRoof.length) { const set = new Set(L._sfRoof); L.props = L.props.filter(p => !set.has(p)); }
  L._sfFurn = M.sf_tablechair ? L.boxes.filter(b => b.furn && !b.noRender) : []; for (const b of L._sfFurn) b.noRender = true;
  L._sfDrum = M.sf_drum ? L.props.filter(p => p.k === 'drum') : []; if (L._sfDrum.length) L.props = L.props.filter(p => p.k !== 'drum');
  return crates; }
function dpropInstance(id, mats, group) { const M = DPROP.models[id]; if (!M || !mats.length) return; const nm = new THREE.Matrix4(), out = new THREE.Matrix4();
  const norm = new THREE.Matrix4().makeScale(1 / M.size.x, 1 / M.size.y, 1 / M.size.z).multiply(new THREE.Matrix4().makeTranslation(-M.base.x, -M.base.y, -M.base.z)); /* model → unit box, standing on y = 0 */
  for (const p of M.parts) { const im = new THREE.InstancedMesh(p.geo, p.mat, mats.length); im.castShadow = im.receiveShadow = true;
    mats.forEach((m, i) => { out.copy(m).multiply(norm).multiply(p.mtx); im.setMatrixAt(i, out); }); im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); group.add(im); } }
function dpropBuild(L, crates, group) {
  if (crates && crates.length) { const big = [], mil = []; const R = seeded(hashStr(world.def.name + 'crates'));
    for (const b of crates) { const sx = b.x1 - b.x0, sy = b.y1 - b.y0, sz = b.z1 - b.z0, yaw = R() < 0.5 ? 0 : Math.PI / 2, m = new THREE.Matrix4().compose(new V3((b.x0 + b.x1) / 2, b.y0, (b.z0 + b.z1) / 2), new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), yaw), yaw ? new V3(sz, sy, sx) : new V3(sx, sy, sz));
      (sy < sx * 0.7 && DPROP.models.wooden_military_crate ? mil : big).push(m); } /* long low crates read as military ammo crates */
    dpropInstance('wooden_crate_02', big, group); dpropInstance('wooden_military_crate', mil, group); }
  { const R = seeded(hashStr(world.def.name + 'sfprops')), Y = new V3(0, 1, 0), J = { sf_jersey: [], sf_barrier: [] }, P = [], D = { sf_drum: [], sf_drum2: [] };
    for (const b of L._sfJersey || []) { const lx = b.x1 - b.x0, lz = b.z1 - b.z0, len = Math.max(lx, lz), n = Math.max(1, Math.round(len / 2.2)), along = lx >= lz, seg = len / n;
      for (let i = 0; i < n; i++) { const c = (along ? b.x0 : b.z0) + seg * (i + 0.5), k = R() < 0.5 ? 'sf_jersey' : 'sf_barrier', jit = (R() - 0.5) * 0.12, pos = along ? new V3(c, b.y0, (b.z0 + b.z1) / 2 + jit * 0.3) : new V3((b.x0 + b.x1) / 2 + jit * 0.3, b.y0, c);
        const Mk = DPROP.models[k], longZ = Mk.size.z >= Mk.size.x; /* stand each block along the wall: its long side on the box's long side */
        const yaw = (along ? (longZ ? Math.PI / 2 : 0) : (longZ ? 0 : Math.PI / 2)) + jit, w = Math.min(lx, lz) * 1.15; J[k].push(new THREE.Matrix4().compose(pos, new THREE.Quaternion().setFromAxisAngle(Y, yaw), longZ ? new V3(w, b.y1 - b.y0, seg * 0.97) : new V3(seg * 0.97, b.y1 - b.y0, w))); } }
    for (const b of L._sfPallet || []) { const sx = b.x1 - b.x0, sz = b.z1 - b.z0, h = b.y1 - b.y0, n = Math.max(1, Math.round(h / 0.16)), ph = h / n;
      for (let i = 0; i < n; i++) P.push(new THREE.Matrix4().compose(new V3((b.x0 + b.x1) / 2 + (R() - 0.5) * 0.06, b.y0 + i * ph, (b.z0 + b.z1) / 2 + (R() - 0.5) * 0.06), new THREE.Quaternion().setFromAxisAngle(Y, (R() < 0.5 ? 0 : Math.PI / 2) + (R() - 0.5) * 0.08), new V3(sx, ph, sz))); }
    { const BS = [], BI = [], q = new THREE.Quaternion(); for (const b of L._balc || []) { const out = new V3(Math.sin(b.yaw), 0, Math.cos(b.yaw)); q.setFromAxisAngle(Y, b.yaw);
        if (b.iron && DPROP.models.sf_balc_iron) BI.push(new THREE.Matrix4().compose(new V3(b.x, b.y + 0.5, b.z).addScaledVector(out, 0.12), q.clone(), new V3(1.95, 0.95, 0.14)));
        else if (!b.iron && !b.mash && DPROP.models.sf_balc_stone) BS.push(new THREE.Matrix4().compose(new V3(b.x, b.y - 0.16, b.z).addScaledVector(out, 0.62), q.clone(), new V3(2.5, 1.2, 1.25))); }
      dpropInstance('sf_balc_stone', BS, group); dpropInstance('sf_balc_iron', BI, group); }
    for (const p of L._sfDrum || []) { const c = new THREE.Color(p.c || 0x2244aa), k = c.b > c.r || R() < 0.45 ? 'sf_drum' : 'sf_drum2'; D[k].push(new THREE.Matrix4().compose(new V3(p.x, p.y, p.z), new THREE.Quaternion().setFromAxisAngle(Y, R() * 6.28), new V3(0.6, 0.9, 0.6))); }
    const DR = { sf_door: [], sf_door2: [], sf_metaldoor: [] }, AC = [], solidAt = (x, y, z) => L.boxes.some(b => !b.noRender && b.m !== 'acunit' && x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1 && z > b.z0 && z < b.z1);
    for (const b of L._sfDoor || []) { const k = ['sf_door', 'sf_door2', 'sf_metaldoor'][Math.floor(R() * 3)], Mk = DPROP.models[k], longZ = Mk.size.z >= Mk.size.x, alongX = b.x1 - b.x0 > b.z1 - b.z0, yaw = alongX ? (longZ ? Math.PI / 2 : 0) : (longZ ? 0 : Math.PI / 2);
      DR[k].push(new THREE.Matrix4().compose(new V3((b.x0 + b.x1) / 2, b.y0, (b.z0 + b.z1) / 2), new THREE.Quaternion().setFromAxisAngle(Y, yaw), longZ ? new V3(0.09, 2.2, 1.12) : new V3(1.12, 2.2, 0.09))); }
    for (const b of L._sfAC) { const sx = b.x1 - b.x0, sz = b.z1 - b.z0, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, cy = (b.y0 + b.y1) / 2, thinX = sx < sz; /* the fan (model +z) faces away from the wall it hangs on */
      let dir = 1; if (thinX) { if (solidAt(b.x1 + 0.25, cy, cz)) dir = -1; } else if (solidAt(cx, cy, b.z1 + 0.25)) dir = -1;
      const yaw = thinX ? (dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (dir > 0 ? 0 : Math.PI); AC.push(new THREE.Matrix4().compose(new V3(cx, b.y0, cz), new THREE.Quaternion().setFromAxisAngle(Y, yaw), new V3(Math.max(sx, sz), b.y1 - b.y0, Math.min(sx, sz)))); }
    const HS = [], SB = [], tile = (b, cell, out, hgt, jit) => { const lx = b.x1 - b.x0, lz = b.z1 - b.z0, along = lx >= lz, len = along ? lx : lz, t = along ? lz : lx, n = Math.max(1, Math.round(len / cell)), seg = len / n, h = b.y1 - b.y0, rows = hgt ? Math.max(1, Math.round(h / hgt)) : 1, rh = h / rows;
      for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) { const c = (along ? b.x0 : b.z0) + seg * (i + 0.5); out.push(new THREE.Matrix4().compose(along ? new V3(c, b.y0 + r * rh, (b.z0 + b.z1) / 2) : new V3((b.x0 + b.x1) / 2, b.y0 + r * rh, c), new THREE.Quaternion().setFromAxisAngle(Y, (R() < 0.5 ? 0 : Math.PI) + (R() - 0.5) * jit), along ? new V3(seg * 1.01, rh, t) : new V3(t, rh, seg * 1.01))); } };
    for (const b of L._sfHesco || []) tile(b, Math.min(b.x1 - b.x0, b.z1 - b.z0), HS, Math.max(1.0, Math.min(b.x1 - b.x0, b.z1 - b.z0)), 0.02);
    for (const b of L._sfBags || []) tile(b, 1.0, SB, 0, 0.12);
    { const GN = []; for (const b of L._sfGen || []) { const lx = b.x1 - b.x0, lz = b.z1 - b.z0, Mg = DPROP.models.sf_generator, mLongZ = Mg.size.z >= Mg.size.x, bLongX = lx >= lz, yaw = (mLongZ === bLongX ? Math.PI / 2 : 0) + (R() < 0.5 ? 0 : Math.PI); GN.push(new THREE.Matrix4().compose(new V3((b.x0 + b.x1) / 2, b.y0, (b.z0 + b.z1) / 2), new THREE.Quaternion().setFromAxisAngle(Y, yaw), mLongZ ? new V3(Math.min(lx, lz), b.y1 - b.y0, Math.max(lx, lz)) : new V3(Math.max(lx, lz), b.y1 - b.y0, Math.min(lx, lz)))); } dpropInstance('sf_generator', GN, group); }
    { const ST = [], PL = [], WT = [], DS = [], FU = { sf_tablechair: [], sf_sofa: [], sf_shelf: [] };
      for (const p of L._sfStall || []) { ST.push(new THREE.Matrix4().compose(new V3(p.x, p.y, p.z), new THREE.Quaternion().setFromAxisAngle(Y, p.ry || 0), new V3(2.9, 2.6, 2.3)));
        for (let i = 0; i < 5; i++) PL.push(new THREE.Matrix4().compose(new V3(p.x, p.y + i * 0.17, p.z), new THREE.Quaternion().setFromAxisAngle(Y, (p.ry || 0) + (R() - 0.5) * 0.1), new V3(1.45, 0.17, 1.45))); } /* goods stacked on pallets under the canvas = the counter you take cover behind */
      for (const p of L._sfRoof || []) { if (p.k === 'fueltank') WT.push(new THREE.Matrix4().compose(new V3(p.x, p.y, p.z), new THREE.Quaternion().setFromAxisAngle(Y, R() * 6.28), new V3(2.3, 1.35, 1.25)));
        else DS.push(new THREE.Matrix4().compose(new V3(p.x, p.y + 0.6, p.z), new THREE.Quaternion().setFromAxisAngle(Y, R() * 6.28), new V3(0.9, 0.8, 0.9))); }
      for (const b of L._sfFurn || []) { const k = 'sf_' + b.furn, Mk = DPROP.models[k]; if (!Mk) continue; const lx = b.x1 - b.x0, lz = b.z1 - b.z0, mLongZ = Mk.size.z >= Mk.size.x, bLongX = lx >= lz, yaw = (mLongZ === bLongX ? Math.PI / 2 : 0) + (b.flip ? Math.PI : 0);
        FU[k].push(new THREE.Matrix4().compose(new V3((b.x0 + b.x1) / 2, b.y0, (b.z0 + b.z1) / 2), new THREE.Quaternion().setFromAxisAngle(Y, yaw), mLongZ ? new V3(Math.min(lx, lz), b.y1 - b.y0, Math.max(lx, lz)) : new V3(Math.max(lx, lz), b.y1 - b.y0, Math.min(lx, lz)))); }
      dpropInstance('sf_stall', ST, group); dpropInstance('sf_pallet', PL, group); dpropInstance('sf_watertank', WT, group); dpropInstance('sf_dish', DS, group); for (const k in FU) dpropInstance(k, FU[k], group); }
    dpropInstance('sf_hesco', HS, group); dpropInstance('sf_sandbags', SB, group);
    for (const k in DR) dpropInstance(k, DR[k], group); dpropInstance('sf_acunit', AC, group);
    for (const k in J) dpropInstance(k, J[k], group); dpropInstance('sf_pallet', P, group); for (const k in D) dpropInstance(k, D[k], group); }
  /* kerbside clutter along walls: purely visual, never in a doorway or a lane you walk */
  const kinds = ['old_tyre', 'trashbag', 'cement_bag', 'propane_tank'].filter(k => DPROP.models[k]); if (!kinds.length || !world.nav) return;
  const R = seeded(hashStr(world.def.name + 'clutter')), byKind = {}, nav = world.nav; let placed = 0;
  for (let tries = 0; tries < 900 && placed < 46; tries++) { const n = nav.randomNode(); if (n < 0) continue; const [x, y, z] = nav.nodePos(n); if (y - TH(x, z) > 0.3) continue;
    let wall = null; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (anyOverlap(x + dx * 1.1, y + 0.3, z + dz * 1.1, 0.15, 1.2)) { wall = [dx, dz]; break; } if (!wall) continue;
    const px = x + wall[0] * 0.65, pz = z + wall[1] * 0.65; if (anyOverlap(px, y + 0.05, pz, 0.25, 0.6)) continue;
    const k = kinds[Math.floor(R() * kinds.length)], M = DPROP.models[k], s = { old_tyre: 0.75, trashbag: 0.7, cement_bag: 0.65, propane_tank: 0.55 }[k] * (0.85 + R() * 0.3), yaw = R() * 6.28;
    const dims = M.size.clone().multiplyScalar(s / Math.max(M.size.x, M.size.z)); (byKind[k] || (byKind[k] = [])).push(new THREE.Matrix4().compose(new V3(px, y, pz), new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), yaw), dims)); placed++; }
  for (const k in byKind) dpropInstance(k, byKind[k], group); }
/* explosive barrels: a red steel drum in place of the wooden barrel (same collision, same explosion) */
function dpropBarrel(b) { const M = DPROP.models.barrel_03; if (!M || !cinOn('props')) return; for (const c of b.mesh.children) c.visible = false;
  const g = new THREE.Group(), s = new V3(0.8 / M.size.x, 1.1 / M.size.y, 0.8 / M.size.z); for (const p of M.parts) { const mat = p.mat.clone(); mat.color = new THREE.Color().setRGB(2.6, 0.62, 0.42); /* the scan is blue-grey steel: push it to a warning red */ const m = new THREE.Mesh(p.geo, mat); m.applyMatrix4(p.mtx); m.castShadow = true; g.add(m); }
  g.scale.copy(s); g.position.set(-M.base.x * s.x, -M.base.y * s.y, -M.base.z * s.z); b.mesh.add(g); }

/* Mashrabiya: carved wooden lattice oriels over some upper windows of desert houses (procedural, every tier; two instanced draws for the whole map) */
let _mashTex = null;
function mashTex() { if (_mashTex) return _mashTex; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.clearRect(0, 0, 128, 128); g.strokeStyle = '#7a5434'; g.lineWidth = 3;
  for (let i = -128; i <= 256; i += 21.33) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 128, 128); g.stroke(); g.beginPath(); g.moveTo(i, 128); g.lineTo(i + 128, 0); g.stroke(); }
  g.fillStyle = '#5a3c22'; for (let y = 0; y <= 128; y += 21.33) for (let x = 0; x <= 128; x += 21.33) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); } g.lineWidth = 5; g.strokeRect(0, 0, 128, 128);
  _mashTex = new THREE.CanvasTexture(c); _mashTex.colorSpace = THREE.SRGBColorSpace; _mashTex.anisotropy = 4; _mashTex.wrapS = _mashTex.wrapT = THREE.RepeatWrapping; return _mashTex; }
function mashBuild(L, group) { const S = (L._balc || []).filter(b => b.mash); if (!S.length) return;
  const W = 1.9, H = 2.1, D = 0.6, lat = new THREE.BufferGeometry(), sol = [];
  { const pl = (w, h) => new THREE.PlaneGeometry(w, h), front = pl(W, H); front.translate(0, H / 2, D); const l = pl(D, H); l.rotateY(-Math.PI / 2); l.translate(-W / 2, H / 2, D / 2); const r = pl(D, H); r.rotateY(Math.PI / 2); r.translate(W / 2, H / 2, D / 2);
    const parts = [front, l, r], pos = [], uv = [], nor = []; for (const q of parts) { const ng = q.toNonIndexed(); pos.push(...ng.attributes.position.array); nor.push(...ng.attributes.normal.array); const U = ng.attributes.uv.array; for (let i = 0; i < U.length; i += 2) uv.push(U[i] * 3, U[i + 1] * 3.3); }
    lat.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lat.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); lat.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); }
  const box = (w, h, d, x, y, z) => { const b = new THREE.BoxGeometry(w, h, d); b.translate(x, y, z); return b.toNonIndexed(); }, solidParts = [box(W + 0.2, 0.16, D + 0.12, 0, H + 0.08, D / 2), box(W + 0.12, 0.14, D + 0.08, 0, -0.07, D / 2), box(W * 0.7, 0.3, D * 0.6, 0, -0.29, D * 0.32)];
  const sg = new THREE.BufferGeometry(), sp = [], sn = []; for (const q of solidParts) { sp.push(...q.attributes.position.array); sn.push(...q.attributes.normal.array); } sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute('normal', new THREE.Float32BufferAttribute(sn, 3));
  const lm = new THREE.MeshStandardMaterial({ map: mashTex(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.8, color: 0xd8b890 }), wm = new THREE.MeshStandardMaterial({ color: 0x5c3e24, roughness: 0.85 });
  const LI = new THREE.InstancedMesh(lat, lm, S.length), WI = new THREE.InstancedMesh(sg, wm, S.length), Y = new V3(0, 1, 0), mtx = new THREE.Matrix4(), q = new THREE.Quaternion();
  S.forEach((b, i) => { q.setFromAxisAngle(Y, b.yaw); mtx.compose(new V3(b.x, b.y + 0.55, b.z), q, new V3(1, 1, 1)); LI.setMatrixAt(i, mtx); WI.setMatrixAt(i, mtx); });
  for (const I of [LI, WI]) { I.castShadow = true; I.receiveShadow = true; I.computeBoundingSphere(); group.add(I); } }

/* ---------- swinging doors (CoD MW style): every door opening gets a planked door hung on its frame. They start ajar or open (so routes stay open)
   and swing away from whoever walks into them — you, bots, remote players — and blasts throw them wide. Visual only (no collision, bullets pass),
   all doors in one instanced mesh so they cost a single draw call. ---------- */
const DOORS = { list: [], mesh: null };
let _doorTex = null;
function doorTex() { if (_doorTex) return _doorTex; const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#6b4a2e'; g.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 5; i++) { const x = i * 25.6; g.fillStyle = `hsl(28,${30 + (i * 7) % 12}%,${22 + (i * 13) % 8}%)`; g.fillRect(x + 1, 0, 24, 256); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, 0, 1.5, 256); for (let k = 0; k < 40; k++) { g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(x + 2 + Math.random() * 20, Math.random() * 256, 1, 20 + Math.random() * 60); } }
  g.fillStyle = '#4a3220'; g.fillRect(0, 30, 128, 14); g.fillRect(0, 212, 128, 14); g.fillStyle = '#2a2a2a'; g.fillRect(104, 120, 14, 8); /* braces and the handle */
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return _doorTex = t; }
function doorsBuild(L, group) { DOORS.list = []; if (DOORS.mesh && DOORS.mesh.parent) DOORS.mesh.parent.remove(DOORS.mesh); DOORS.mesh = null; const D = L._doors || []; if (!D.length) return;
  const geo = new THREE.BoxGeometry(1, 1, 0.05); geo.translate(0.5, 0.5, 0); const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ map: doorTex(), roughness: 0.85 }), D.length); m.castShadow = true; m.receiveShadow = true;
  let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  D.forEach((d, i) => { const w = d.b - d.a - 0.04, h = Math.min(2.2, d.y1 - d.y0 - 0.03), base = d.ax === 'x' ? 0 : -Math.PI / 2, side = R() < 0.5 ? -1 : 1;
    const hx = d.ax === 'x' ? d.a + 0.02 : d.c, hz = d.ax === 'x' ? d.c : d.a + 0.02; DOORS.list.push({ hx, hy: d.y0 + 0.02, hz, w, h, base, th: side * (1.1 + R() * 0.5), v: 0, i }); }); /* hinge at one jamb; 63–92° open */
  m.frustumCulled = false; group.add(m); DOORS.mesh = m; doorsWrite(true); }
const _dM = new THREE.Matrix4(), _dQ = new THREE.Quaternion(), _dS = new THREE.Vector3(), _dP = new THREE.Vector3(), _dY = new THREE.Vector3(0, 1, 0);
function doorsWrite(all) { const m = DOORS.mesh; if (!m) return; let ch = false; for (const d of DOORS.list) { if (!all && !d.dirty) continue; d.dirty = false; ch = true; _dQ.setFromAxisAngle(_dY, d.base + d.th); _dS.set(d.w, d.h, 1); _dP.set(d.hx, d.hy, d.hz); _dM.compose(_dP, _dQ, _dS); m.setMatrixAt(d.i, _dM); } if (ch) m.instanceMatrix.needsUpdate = true; }
function doorsTick(dt) { if (!DOORS.mesh || !DOORS.list.length) return; const movers = []; if (player.alive) movers.push(player.pos); for (const e of enemies) if (!e.dead) movers.push(e.pos); for (const r of remoteList) if (!r.dead) movers.push(r.pos);
  for (const d of DOORS.list) { let push = 0; for (const p of movers) { const dx = p.x - d.hx, dz = p.z - d.hz; if (dx * dx + dz * dz > (d.w + 0.6) ** 2 || Math.abs(p.y - d.hy) > 2) continue;
      const a = Math.atan2(-dz, dx) - d.base, la = d.th; let diff = Math.atan2(Math.sin(a - la), Math.cos(a - la)); const r = Math.hypot(dx, dz); if (r < d.w + 0.4 && Math.abs(diff) < 0.55) push += (diff > 0 ? -1 : 1) * (0.55 - Math.abs(diff)) * 9; } /* the leaf swings away from whoever is pressing on it */
    if (push) d.v += push * dt * 6; d.v *= Math.exp(-dt * 5); if (Math.abs(d.v) > 0.002) { d.th = clamp(d.th + d.v * dt, -1.75, 1.75); if (Math.abs(d.th) >= 1.75) d.v *= -0.3; d.dirty = true; } }
  doorsWrite(false); }
function doorsBlast(p, r) { for (const d of DOORS.list) { const dx = d.hx - p.x, dz = d.hz - p.z, q = Math.hypot(dx, dz); if (q < r + 1.5) { d.v += (d.th >= 0 ? 1 : -1) * 6 * (1 - q / (r + 1.5)); d.dirty = true; } } }
/* #157 door bash (MW2019): sprint into a closed door and it slams open with a bang (it swings hard enough to bounce off the stop); bots
   near it hear it. Walking still eases it open as before. */
function doorBash(dt) { const P = player; if (!P.alive || !P.sprinting || !DOORS.list.length || game.time < (DOORS.bashT || 0)) return; const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
  for (const d of DOORS.list) { if (Math.abs(d.th) > 0.45) continue; const dx = P.pos.x - d.hx, dz = P.pos.z - d.hz, r = Math.hypot(dx, dz); if (r > d.w + 0.5 || Math.abs(P.pos.y - d.hy) > 2) continue;
    const a = Math.atan2(-dz, dx) - d.base; let diff = Math.atan2(Math.sin(a - d.th), Math.cos(a - d.th)); if (Math.abs(diff) > 0.7) continue;
    const cx = d.hx + Math.cos(d.base + d.th) * d.w * 0.5, cz = d.hz - Math.sin(d.base + d.th) * d.w * 0.5; if (fx * (cx - P.pos.x) + fz * (cz - P.pos.z) < 0.1) continue; /* only a door you're running at */
    d.v += (diff > 0 ? -1 : 1) * 16; d.dirty = true; DOORS.bashT = game.time + 0.6;
    try { sfx.play('kwall', { vol: 0.9 }); sfx.play('board', { vol: 0.6 }); } catch (e) {} try { game.shake = Math.min(1, (game.shake || 0) + 0.25); camPunch.v += rand(-0.6, 0.6); } catch (e) {} try { noise(P.pos, 25, PLAYER_T); } catch (e) {} break; } }
{ const _dt = doorsTick; doorsTick = function (dt) { try { doorBash(dt); } catch (e) {} return _dt.apply(this, arguments); }; }
