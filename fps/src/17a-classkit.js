// ---- #191 EVERY CLASS READS AT A GLANCE (CoD operators): the shipped soldiers are one light and one armoured model per faction, so
//      Assault, Scout and Grenadier looked identical. Each class now wears its own kit on top, riding the bones through every animation:
//      ASSAULT  headset, flipped-up night vision, radio pack with whip antenna, rifle-mag pouches
//      SCOUT    shemagh scarf, wraparound shades, binoculars, slim hydration pack, single-ear headset
//      HEAVY    ammo backpack with a belt run to the gun, shoulder plates, steel mandible guard, groin plate
//      BREACHER twin-filter respirator, red shotgun-shell bandolier, sledgehammer on the back, knee pads
//      GRENADIER crossed 40 mm bandoliers, frags on the belt, a yellow gas canister on the back
//      RECON    ghillie suit (built in 17-realistic-characters)
//      Pieces are merged per bone and material, so a whole kit costs a handful of draw calls.
const CK = { g: null, m: {} };
function ckMat(k, c, r = 0.85, mt = 0) { return CK.m[k] || (CK.m[k] = MAT({ color: c, roughness: r, metalness: mt })); }
function ckGeo() { if (CK.g) return CK.g; const G = { box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 12), sph: new THREE.SphereGeometry(1, 14, 10),
    half: new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), tor: new THREE.TorusGeometry(1, 0.36, 8, 18), cone: new THREE.ConeGeometry(1, 1, 12) };
  for (const k in G) { const g = G[k].index ? G[k].toNonIndexed() : G[k]; g.deleteAttribute('uv'); G[k] = g; } return (CK.g = G); }
/* merge a list of [geometry, matrix] into one non-indexed geometry */
function ckMerge(list) { let n = 0; for (const [g] of list) n += g.attributes.position.count; const P = new Float32Array(n * 3), N = new Float32Array(n * 3); let o = 0;
  const v = new V3(), nm = new THREE.Matrix3(); for (const [g, m] of list) { nm.getNormalMatrix(m); const p = g.attributes.position, q = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); P[o] = v.x; P[o + 1] = v.y; P[o + 2] = v.z; v.fromBufferAttribute(q, i).applyMatrix3(nm).normalize(); N[o] = v.x; N[o + 1] = v.y; N[o + 2] = v.z; o += 3; } }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3)); out.computeBoundingSphere(); return out; }
function classKit(o, tid, f) { const B = o.bones; if (!B || !B.Head || !B.Spine2) return; const cls = tid[1]; if (cls === 'r') return;
  const G = ckGeo(), s = o.rsign || 1; o.group.updateMatrixWorld(true);
  const gq = o.group.getWorldQuaternion(new THREE.Quaternion()), gs = o.group.getWorldScale(new V3()).x, pieces = new Map();
  const M = {
    blk: ckMat('blk', 0x1a1b1c, 0.6, 0.2), rub: ckMat('rub', 0x232323, 0.9), lens: ckMat('lens', 0x10181c, 0.1, 0.8), steel: ckMat('steel', 0x55595c, 0.45, 0.7),
    gear: f ? ckMat('gearG', 0x3f4630, 0.9) : ckMat('gearC', 0x8a7a5a, 0.9), gear2: f ? ckMat('gear2G', 0x2f3424, 0.9) : ckMat('gear2C', 0x6b5d44, 0.9),
    scarf: f ? ckMat('scarfG', 0x4e5638, 0.98) : ckMat('scarfC', 0xc2b08a, 0.98), brass: ckMat('brass', 0xb8933e, 0.35, 0.8), red: ckMat('red', 0x8e1d18, 0.55, 0.1),
    gold: ckMat('gold', 0xc8a447, 0.4, 0.6), frag: ckMat('frag', 0x3c4a2c, 0.6, 0.2), yel: ckMat('yel', 0xd8b31c, 0.5, 0.2), wood: ckMat('wood', 0x6a4a2c, 0.8) };
  /* a piece on bone `bn`: offset `off` (metres, body frame: x right, y up, z forward) from the bone in this pose, scale `sc`, euler `rot` in the body frame */
  const _e = new THREE.Euler(), _q = new THREE.Quaternion(), bw = new THREE.Matrix4(), part = new THREE.Matrix4();
  const add = (bn, geo, mat, off, sc, rot = [0, 0, 0]) => { const b = B[bn]; if (!b) return; const wp = new V3().setFromMatrixPosition(b.matrixWorld).add(new V3(off[0] * s, off[1], off[2]).multiplyScalar(gs).applyQuaternion(gq));
    _q.copy(gq).multiply(new THREE.Quaternion().setFromEuler(_e.set(rot[0], rot[1] * s, rot[2] * s))); part.compose(wp, _q, new V3(sc[0], sc[1], sc[2]).multiplyScalar(gs));
    bw.copy(b.matrixWorld).invert().multiply(part); const k = bn + '|' + mat.uuid; if (!pieces.has(k)) pieces.set(k, { b, mat, list: [] }); pieces.get(k).list.push([geo, bw.clone()]); };
  /* head frame: top of the skull, centre of the head, face */
  const hp = B.Head.getWorldPosition(new V3()), tp = (B.HeadTop_End || B.Head).getWorldPosition(new V3()); if (!B.HeadTop_End) tp.y += 0.2;
  const ht = (tp.y - hp.y) / gs, hc = ht * 0.5, face = 0.1; /* head centre height above the Head bone; the face is ~0.1 m forward of it */
  const H = (geo, mat, x, y, z, sc, rot) => add('Head', geo, mat, [x, y, z], sc, rot), C = (geo, mat, x, y, z, sc, rot) => add('Spine2', geo, mat, [x, y, z], sc, rot);
  const headset = both => { for (const sd of both ? [-1, 1] : [-1]) { H(G.cyl, M.blk, sd * 0.098, hc - 0.01, 0.0, [0.045, 0.03, 0.05], [0, 0, Math.PI / 2]); H(G.cyl, M.rub, sd * 0.088, hc - 0.01, 0.0, [0.05, 0.012, 0.056], [0, 0, Math.PI / 2]); }
    H(G.box, M.blk, -0.06, hc - 0.06, 0.07, [0.006, 0.006, 0.09], [0, 0.6, 0]); H(G.sph, M.blk, -0.035, hc - 0.075, 0.105, [0.012, 0.012, 0.012]); };
  const belt = -0.37;
  if (cls === 'a') { /* ASSAULT */
    headset(true);
    H(G.box, M.blk, 0, hc + 0.075, 0.115, [0.05, 0.035, 0.018], [-0.35, 0, 0]); /* shroud */
    H(G.box, M.blk, 0, hc + 0.1, 0.135, [0.03, 0.03, 0.04], [-0.35, 0, 0]); /* mount arm */
    for (const sd of [-1, 1]) H(G.cyl, M.blk, sd * 0.024, hc + 0.13, 0.15, [0.019, 0.07, 0.019], [-0.25, 0, 0]); /* folded-up tubes */
    for (const sd of [-1, 1]) H(G.cyl, M.lens, sd * 0.024, hc + 0.167, 0.16, [0.016, 0.004, 0.016], [-0.25, 0, 0]);
    C(G.box, M.gear, 0.02, -0.1, -0.2, [0.17, 0.24, 0.09]); C(G.box, M.blk, 0.02, 0.03, -0.2, [0.13, 0.03, 0.07]); /* radio pack */
    C(G.cyl, M.blk, 0.09, 0.32, -0.21, [0.006, 0.5, 0.006], [0, 0, -0.1]); C(G.cyl, M.blk, 0.08, 0.06, -0.21, [0.016, 0.04, 0.016]);
    for (const x of [-0.085, 0, 0.085]) { C(G.box, M.gear, x, -0.2, 0.15, [0.075, 0.13, 0.05]); C(G.box, M.gear2, x, -0.13, 0.155, [0.078, 0.025, 0.055]); }
    for (const sd of [1]) C(G.cyl, M.gear2, sd * 0.17, belt, -0.08, [0.045, 0.08, 0.03]);
  } else if (cls === 's') { /* SCOUT */
    headset(false);
    H(G.box, M.lens, 0, hc + 0.005, face + 0.01, [0.15, 0.032, 0.01]); for (const sd of [-1, 1]) H(G.box, M.blk, sd * 0.08, hc + 0.008, face - 0.04, [0.006, 0.012, 0.1]); /* shades */
    C(G.tor, M.scarf, 0, 0.2, 0.0, [0.105, 0.115, 0.075], [Math.PI / 2 - 0.25, 0, 0]); C(G.tor, M.scarf, 0, 0.16, 0.02, [0.12, 0.13, 0.08], [Math.PI / 2 - 0.15, 0, 0]); /* shemagh wraps */
    C(G.cone, M.scarf, 0.02, 0.05, 0.14, [0.1, 0.2, 0.03], [Math.PI + 0.12, 0, 0.1]); /* tail draped down the chest */
    C(G.box, M.gear, 0, -0.08, -0.19, [0.22, 0.34, 0.06]); C(G.cyl, M.blk, 0.09, 0.12, -0.17, [0.006, 0.16, 0.006], [0.35, 0, 0.5]); /* hydration pack + tube */
    for (const sd of [-1, 1]) { C(G.cyl, M.blk, sd * 0.032, -0.08, 0.17, [0.026, 0.1, 0.026]); C(G.cyl, M.lens, sd * 0.032, -0.135, 0.17, [0.02, 0.006, 0.02]); } C(G.box, M.blk, 0, -0.06, 0.17, [0.03, 0.03, 0.03]); /* binoculars */
    for (const sd of [-1, 1]) C(G.box, M.gear2, sd * 0.16, belt, 0.05, [0.07, 0.09, 0.05]);
  } else if (cls === 'h') { /* HEAVY */
    H(G.half, M.steel, 0, hc - 0.07, 0.02, [0.12, 0.085, 0.125], [Math.PI, 0, 0]); /* mandible guard */
    H(G.box, M.blk, 0, hc - 0.03, face + 0.03, [0.12, 0.012, 0.012]);
    C(G.box, M.gear2, 0, -0.12, -0.25, [0.38, 0.44, 0.2]); C(G.box, M.gear, 0, 0.12, -0.26, [0.36, 0.06, 0.18]); C(G.box, M.gear, 0, 0.04, -0.33, [0.37, 0.12, 0.09], [0.25, 0, 0]); /* lid flap over the top */ for (const y of [-0.05, -0.15, -0.25]) C(G.box, M.gear2, 0, y, -0.354, [0.33, 0.022, 0.012]); /* MOLLE webbing rows */ for (const sd of [-1, 1]) { C(G.box, M.gear, sd * 0.215, -0.17, -0.26, [0.07, 0.2, 0.13]); C(G.box, M.blk, sd * 0.07, -0.02, -0.36, [0.03, 0.06, 0.012]); } /* side pouches, buckles */ C(G.cyl, M.rub, 0, 0.13, -0.3, [0.012, 0.16, 0.012], [0, 0, Math.PI / 2]); /* carry handle */ /* ammo pack */
    for (let i = 0; i < 9; i++) { const t = i / 8; C(G.box, M.brass, 0.19 + Math.sin(t * Math.PI) * 0.06, -0.3 + t * 0.12, -0.18 + t * 0.32, [0.025, 0.055, 0.03], [0, 0, 0.3]); } /* belt feed to the gun */
    for (const sd of [-1, 1]) { add(sd * s > 0 ? 'RightArm' : 'LeftArm', G.half, M.gear2, [sd * 0.03, 0.04, 0], [0.11, 0.08, 0.12], [0, 0, -sd * 0.35]);
      add(sd * s > 0 ? 'RightArm' : 'LeftArm', G.half, M.steel, [sd * 0.035, 0.06, 0], [0.08, 0.05, 0.09], [0, 0, -sd * 0.35]); }
    add('Hips', G.box, M.gear2, [0, -0.1, 0.13], [0.2, 0.22, 0.04], [-0.1, 0, 0]); add('Hips', G.box, M.steel, [0, -0.08, 0.155], [0.14, 0.15, 0.015], [-0.1, 0, 0]);
  } else if (cls === 'b') { /* BREACHER */
    H(G.box, M.rub, 0, hc - 0.055, face + 0.015, [0.09, 0.08, 0.06], [-0.2, 0, 0]); H(G.cyl, M.blk, 0, hc - 0.065, face + 0.05, [0.03, 0.03, 0.03], [Math.PI / 2 - 0.2, 0, 0]); /* respirator */
    for (const sd of [-1, 1]) { H(G.cyl, M.blk, sd * 0.065, hc - 0.075, face + 0.01, [0.04, 0.05, 0.04], [Math.PI / 2 - 0.3, sd * 0.7, 0]); H(G.cyl, M.gear2, sd * 0.07, hc - 0.074, face + 0.035, [0.034, 0.012, 0.034], [Math.PI / 2 - 0.3, sd * 0.7, 0]); }
    H(G.box, M.lens, 0, hc + 0.015, face + 0.012, [0.15, 0.045, 0.012]); /* goggles */
    for (let i = 0; i < 12; i++) { const t = i / 11, x = lerp(-0.16, 0.15, t), y = lerp(0.16, -0.36, t); C(G.box, M.blk, x, y, 0.165, [0.05, 0.035, 0.02], [0, 0, -1.0]); C(G.cyl, M.red, x - 0.005, y + 0.01, 0.18, [0.011, 0.05, 0.011], [0, 0, -1.0 + Math.PI / 2]); } /* shell bandolier */
    C(G.cyl, M.wood, -0.03, -0.05, -0.22, [0.018, 0.78, 0.018], [0, 0, 0.6]); C(G.box, M.steel, 0.2, 0.25, -0.22, [0.2, 0.08, 0.08], [0, 0, 0.6]); /* sledgehammer */
    for (const sd of [-1, 1]) add(sd * s > 0 ? 'RightLeg' : 'LeftLeg', G.half, M.rub, [0, 0.0, 0.06], [0.07, 0.06, 0.08], [Math.PI / 2, 0, 0]);
  } else if (cls === 'g') { /* GRENADIER */
    for (const sd of [-1, 1]) for (let i = 0; i < 9; i++) { const t = i / 8, x = sd * lerp(-0.17, 0.15, t), y = lerp(0.17, -0.32, t), a = -sd * 0.95;
      C(G.box, M.gear2, x, y, 0.165, [0.06, 0.045, 0.02], [0, 0, a]); C(G.cyl, M.gold, x, y, 0.185, [0.017, 0.035, 0.017], [Math.PI / 2, 0, 0]); } /* crossed 40 mm bandoliers */
    for (let i = 0; i < 4; i++) { const x = -0.16 + i * 0.105; C(G.sph, M.frag, x, belt - 0.02, 0.15 - Math.abs(x) * 0.25, [0.034, 0.042, 0.034]); C(G.cyl, M.blk, x, belt + 0.025, 0.15 - Math.abs(x) * 0.25, [0.012, 0.02, 0.012]); }
    C(G.cyl, M.yel, 0, -0.12, -0.24, [0.085, 0.4, 0.085]); for (const y of [-0.26, 0.02]) C(G.cyl, M.blk, 0, y, -0.24, [0.088, 0.03, 0.088]); C(G.cyl, M.blk, 0, 0.12, -0.24, [0.03, 0.05, 0.03]); /* gas canister */
    C(G.box, M.gear, 0, -0.14, -0.17, [0.28, 0.3, 0.06]);
  }
  o.kit = []; for (const { b, mat, list } of pieces.values()) { const m = new THREE.Mesh(ckMerge(list), mat); m.castShadow = true; m.frustumCulled = false; m.userData.kit = true; b.add(m); o.kit.push(m); } }
{ const _m = makeTroopChar; makeTroopChar = function (kind, opt, gl, tid, faction) { const o = _m.apply(this, arguments); try { if (o) classKit(o, tid, faction); } catch (e) { console.warn('class kit failed', e); } return o; }; }
{ const _j = juggArmor, _o = juggArmorOff; juggArmor = function (o) { const r = _j.apply(this, arguments); if (o && o.kit) for (const m of o.kit) m.visible = false; return r; };
  juggArmorOff = function (o) { const r = _o.apply(this, arguments); if (o && o.kit) for (const m of o.kit) m.visible = true; return r; }; }
/* #203 READABLE ON LOWER GRAPHICS: below High there is no environment light, so the soldiers' PBR materials lose their ambient fill and
   render as near-black silhouettes against bright streets. Give every soldier material a fill (emissive lift from its own colour/texture)
   so enemies keep the tone and contrast they have on High; gameplay must not depend on the graphics tier. */
function charFill(o) { if (HQ || !o || !o.group) return; o.group.traverse(m => { if (!m.isMesh) return; for (const M of Array.isArray(m.material) ? m.material : [m.material]) {
    if (!M || M.userData.fill || !M.emissive || !M.color || M.transparent || M.alphaTest > 0 || M.alphaMap) continue; /* cut-out ghillie/foliage cards glow white */ M.userData.fill = true; const k = M.isMeshLambertMaterial ? 0.2 : 0.3;
    if (M.map) M.emissiveMap = M.map; M.emissive.copy(M.color).multiplyScalar(M.map ? k * 0.8 : k); /* the tint applies to the texture too (pale ghillie maps glowed white) */ M.needsUpdate = true; } }); }
{ const _mc = makeCharacter; makeCharacter = function () { const o = _mc.apply(this, arguments); try { charFill(o); } catch (e) {} return o; }; }
