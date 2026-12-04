// ============================================================ WORLD STATE
let world = null;
let enemies = [], pickups = [], barrels = [], grenades = [], remoteList = [];
const RN = [0, 0, 0];
function rayAABB(ox, oy, oz, dx, dy, dz, x0, y0, z0, x1, y1, z1, tmax) {
  let tmin = 0, t1 = tmax, ax = -1, sg = 0;
  if (Math.abs(dx) < 1e-9) { if (ox < x0 || ox > x1) return -1; } else {
    const inv = 1 / dx; let a = (x0 - ox) * inv, b = (x1 - ox) * inv, s = -1; if (a > b) { const t = a; a = b; b = t; s = 1; }
    if (a > tmin) { tmin = a; ax = 0; sg = s; } if (b < t1) t1 = b; if (tmin > t1) return -1;
  }
  if (Math.abs(dy) < 1e-9) { if (oy < y0 || oy > y1) return -1; } else {
    const inv = 1 / dy; let a = (y0 - oy) * inv, b = (y1 - oy) * inv, s = -1; if (a > b) { const t = a; a = b; b = t; s = 1; }
    if (a > tmin) { tmin = a; ax = 1; sg = s; } if (b < t1) t1 = b; if (tmin > t1) return -1;
  }
  if (Math.abs(dz) < 1e-9) { if (oz < z0 || oz > z1) return -1; } else {
    const inv = 1 / dz; let a = (z0 - oz) * inv, b = (z1 - oz) * inv, s = -1; if (a > b) { const t = a; a = b; b = t; s = 1; }
    if (a > tmin) { tmin = a; ax = 2; sg = s; } if (b < t1) t1 = b; if (tmin > t1) return -1;
  }
  RN[0] = RN[1] = RN[2] = 0; if (ax >= 0) RN[ax] = sg;
  return tmin;
}
const _glassHits = []; let RAY_SEND = true;
function raycast(o, d, maxT, withEnemies, ignore, shoot) { // shoot: a bullet/blade, so glass doesn't stop it but shatters
  let best = maxT, hb = null, he = null, head = false, nx = 0, ny = 0, nz = 0; if (shoot) _glassHits.length = 0;
  for (const b of world.boxes) {
    if (b.dead) continue;
    if (b.glass && shoot) { const t = rayAABB(o.x, o.y, o.z, d.x, d.y, d.z, b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, maxT); if (t >= 0) _glassHits.push([t, b.glass]); continue; }
    const t = rayAABB(o.x, o.y, o.z, d.x, d.y, d.z, b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, best);
    if (t >= 0 && t < best) { if (b.noRender && !b.pole) { const r = propRefine(b, o, d, t, best); if (r === null) continue; if (r) { best = r.t; hb = b; nx = r.nx; ny = r.ny; nz = r.nz; continue; } } best = t; hb = b; nx = RN[0]; ny = RN[1]; nz = RN[2]; }
  }
  if (shoot) { const dh = doorRay(o, d, best); if (dh) { best = dh.t; hb = dh.box; nx = dh.nx; ny = dh.ny; nz = dh.nz; } } /* swinging doors stop sight and bullets (the player's rounds punch through the wood) */
  if (withEnemies) for (const list of [enemies, remoteList]) for (const e of list) {
    if (e.dead || e === ignore) continue;
    { const bh = boneRayHit(e, o, d, best); if (bh !== undefined) { if (bh) { best = bh.t; he = e; head = bh.head; hb = null; nx = -d.x; ny = -d.y; nz = -d.z; } continue; } } /* skinned characters: per-bone capsules that follow the animation */
    const s = e.s, x = e.pos.x, y = e.pos.y, z = e.pos.z, hy = y + e.h * 0.8;
    let t = rayAABB(o.x, o.y, o.z, d.x, d.y, d.z, x - 0.2 * s, hy, z - 0.2 * s, x + 0.2 * s, y + e.h * 1.02, z + 0.2 * s, best);
    if (t >= 0 && t < best) { best = t; he = e; head = true; hb = null; nx = RN[0]; ny = RN[1]; nz = RN[2]; }
    t = rayAABB(o.x, o.y, o.z, d.x, d.y, d.z, x - 0.33 * s, y, z - 0.33 * s, x + 0.33 * s, hy, z + 0.33 * s, best);
    if (t >= 0 && t < best) { best = t; he = e; head = false; hb = null; nx = RN[0]; ny = RN[1]; nz = RN[2]; }
  }
  if (TERR) { const tt = terrRay(o.x, o.y, o.z, d.x, d.y, d.z, best); if (tt >= 0 && tt < best) { best = tt; hb = TERR.box; he = null; const hx = o.x + d.x * tt, hz = o.z + d.z * tt, gx = TH(hx + 0.3, hz) - TH(hx - 0.3, hz), gz = TH(hx, hz + 0.3) - TH(hx, hz - 0.3), l = Math.hypot(gx, 0.6, gz); nx = -gx / l; ny = 0.6 / l; nz = -gz / l; } }
  if (shoot) for (const [t, g] of _glassHits) if (t < best) breakPane(g, RAY_SEND);
  return { t: best, box: hb, enemy: he, head, nx, ny, nz };
}
/* ---- #163 HITBOXES (CoD-style): a skinned soldier is hit where you SEE them, not by a box around their spawn height. Capsules run
   bone-to-bone along the live animated skeleton (head sphere, neck, chest, waist, upper/fore arms, hands, thighs, shins, feet), so crouch,
   prone, lean, reload and death-pose all move the hitboxes with the body. The bone matrices are the ones last drawn, so you hit what was on
   your screen. Returns undefined (no skeleton: use the old boxes), null (missed) or { t, head }. */
const HB_SEGS = [['Neck', 'Head', 0.075], ['LeftArm', 'LeftForeArm', 0.085], ['RightArm', 'RightForeArm', 0.085],
  ['LeftForeArm', 'LeftHand', 0.052], ['RightForeArm', 'RightHand', 0.052], ['LeftShoulder', 'LeftArm', 0.075], ['RightShoulder', 'RightArm', 0.075],
  ['LeftUpLeg', 'LeftLeg', 0.135], ['RightUpLeg', 'RightLeg', 0.135], ['LeftLeg', 'LeftFoot', 0.105], ['RightLeg', 'RightFoot', 0.105], ['LeftFoot', 'LeftToeBase', 0.055], ['RightFoot', 'RightToeBase', 0.055]];
const _hbA = new V3(), _hbB = new V3(), _hbC = new V3(), _hbP = new V3(), _hbQ = new V3();
/* the torso is chained through whichever spine bones the rig has (the troop rig has Spine + Spine2, Mixamo has Spine/1/2), starting from the
   pelvis = the midpoint of the thighs — the troop rig's 'Hips' bone sits ~0.35 m off the body, so it can't anchor anything */
const HB_TORSO = [['Spine', 0.15], ['Spine1', 0.155], ['Spine2', 0.165], ['Neck', 0.15]];
const bonePos = (b, v) => { const m = b.matrixWorld.elements; return v.set(m[12], m[13], m[14]); };
function rayCapsule(o, d, a, b, r, maxT) { /* ray vs capsule (segment a-b, radius r): nearest t or -1 */
  const bax = b.x - a.x, bay = b.y - a.y, baz = b.z - a.z, oax = o.x - a.x, oay = o.y - a.y, oaz = o.z - a.z;
  const baba = bax * bax + bay * bay + baz * baz, bard = bax * d.x + bay * d.y + baz * d.z, baoa = bax * oax + bay * oay + baz * oaz, rdoa = d.x * oax + d.y * oay + d.z * oaz, oaoa = oax * oax + oay * oay + oaz * oaz;
  const A = baba - bard * bard, B = baba * rdoa - baoa * bard, C = baba * oaoa - baoa * baoa - r * r * baba; let best = -1;
  if (A > 1e-9) { const h = B * B - A * C; if (h >= 0) { const t = (-B - Math.sqrt(h)) / A, y = baoa + t * bard; if (y > 0 && y < baba && t >= 0 && t < maxT) return t; } }
  for (const c of [a, b]) { const ox = o.x - c.x, oy = o.y - c.y, oz = o.z - c.z, bb = ox * d.x + oy * d.y + oz * d.z, cc = ox * ox + oy * oy + oz * oz - r * r, h = bb * bb - cc; if (h >= 0) { const t = -bb - Math.sqrt(h); if (t >= 0 && t < maxT && (best < 0 || t < best)) best = t; } }
  return best; }
function raySphere(o, d, c, r, maxT) { const ox = o.x - c.x, oy = o.y - c.y, oz = o.z - c.z, bb = ox * d.x + oy * d.y + oz * d.z, cc = ox * ox + oy * oy + oz * oz - r * r, h = bb * bb - cc; if (h < 0) return -1; const t = -bb - Math.sqrt(h); return t >= 0 && t < maxT ? t : -1; }
function boneRayHit(e, o, d, maxT) { const B = e.bones; if (!B || !B.Hips || !B.Head || !e.skinned || e.hbOff) return undefined;
  const s = (e.s || 1) * (e.jugg ? (e.juggS ? JUGG_S * 1.1 : 1.3) : 1), hp = bonePos(B.Hips, _hbA); /* the armour suit is bulkier: so is what you can hit */ if (!e.group || !e.group.visible) return null;
  /* broad phase: a sphere round the hips that holds any pose */
  { const ox = o.x - hp.x, oy = o.y - hp.y, oz = o.z - hp.z; if (ox * ox + oy * oy + oz * oz > 1.35 * 1.35 * s * s && raySphere(o, d, hp, 1.35 * s, maxT) < 0) return null; }
  let best = maxT, head = false, any = false;
  /* head: a sphere centred between the head bone and the top of the skull (helmet included) */
  { const hb = bonePos(B.Head, _hbB), top = B.HeadTop_End ? bonePos(B.HeadTop_End, _hbC) : _hbC.copy(hb).add(new V3(0, 0.18 * s, 0)); const c = hb.lerp(top, B.HeadTop_End ? 0.5 : 0.62), t = raySphere(o, d, c, 0.17 * s, best); /* #164 helmet top and brim */ if (t >= 0) { best = t; head = true; any = true; } }
  { let p0; if (B.LeftUpLeg && B.RightUpLeg) { const l = bonePos(B.LeftUpLeg, _hbB), r = bonePos(B.RightUpLeg, _hbC); const t = rayCapsule(o, d, l, r, 0.18 * s, best); if (t >= 0) { best = t; head = false; any = true; } p0 = _hbP.copy(l).add(r).multiplyScalar(0.5); } else p0 = _hbP.copy(hp);
    for (const [nb, r] of HB_TORSO) { const bb = B[nb]; if (!bb) continue; const q = bonePos(bb, _hbQ), t = rayCapsule(o, d, p0, q, r * s, best); if (t >= 0) { best = t; head = false; any = true; } p0.copy(q); }
    for (const f of [B.LeftFoot, B.RightFoot]) if (f) { const t = raySphere(o, d, bonePos(f, _hbB), 0.12 * s, best); if (t >= 0) { best = t; head = false; any = true; } } }
  for (const [na, nb, r] of HB_SEGS) { const ba = B[na], bb = B[nb]; if (!ba || !bb) continue; const t = rayCapsule(o, d, bonePos(ba, _hbB), bonePos(bb, _hbC), r * s, best); if (t >= 0 && t < best) { best = t; head = false; any = true; } }
  return any ? { t: best, head } : null; }
/* #163: a hidden collision box that stands in for a prop model (market stall, cart, palm/oak trunk, pallet...) is only as solid as the model:
   the ray is re-tested against the model's own meshes inside the box. Missing the model = the round carries on (no invisible corners on a
   rotated cart, no shot eaten by the air beside a leaning palm). Boxes with no model inside stay solid. Returns null (pass), false (keep box), {t,n}. */
const _prRC = new THREE.Raycaster(), _prO = new V3(), _prD = new V3(), _prMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
function propVis(b) { if (b._vis !== undefined && b._visW === world) return b._vis; b._visW = world; const L = []; const bb = new THREE.Box3(new V3(b.x0 - 0.05, b.y0 - 0.05, b.z0 - 0.05), new V3(b.x1 + 0.05, b.y1 + 0.05, b.z1 + 0.05)), wb = new THREE.Box3();
  if (world.group) { world.group.updateMatrixWorld(true); world.group.traverse(m => { if (!m.isMesh || m.isSkinnedMesh || m.isInstancedMesh || !m.geometry || !m.visible) return; const mt = Array.isArray(m.material) ? m.material[0] : m.material; if (!mt || mt.transparent && mt.opacity < 0.6) return;
    const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); if (!g.boundingBox) g.computeBoundingBox(); const sc = m.matrixWorld.getMaxScaleOnAxis(); if (g.boundingSphere.radius * sc > 9) return; /* merged map chunks are not prop models */
    wb.copy(g.boundingBox).applyMatrix4(m.matrixWorld); if (wb.intersectsBox(bb)) L.push(m); }); }
  /* scenery props are merged into big per-material meshes: rebuild just this prop's solid parts as stand-alone meshes for the ray test */
  if (typeof PROPPARTS !== 'undefined') for (const P of PROPPARTS) { if (P.x < bb.min.x - 3 || P.x > bb.max.x + 3 || P.z < bb.min.z - 3 || P.z > bb.max.z + 3) continue;
    for (const q of P.parts) { const g = q.g; if (!g.boundingBox) g.computeBoundingBox(); wb.copy(g.boundingBox).applyMatrix4(q.m); if (!wb.intersectsBox(bb)) continue;
      const m = new THREE.Mesh(g, _prMat); m.matrixAutoUpdate = false; m.matrix.copy(q.m); m.matrixWorld.copy(q.m); L.push(m); } }
  return b._vis = L.length ? L : null; }
function propRefine(b, o, d, t, maxT) { const V = propVis(b); if (!V) return false; const span = Math.hypot(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0);
  _prRC.set(_prO.set(o.x, o.y, o.z), _prD.set(d.x, d.y, d.z)); _prRC.near = Math.max(0, t - 0.05); _prRC.far = Math.min(maxT, t + span + 0.05); const h = _prRC.intersectObjects(V, false)[0];
  if (!h) return null; const n = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : new V3(-d.x, -d.y, -d.z); return { t: h.distance, nx: n.x, ny: n.y, nz: n.z }; }
/* ray vs every door panel: an oriented 0.06 m slab hinged at (hx,hy,hz), rotated base+th about Y, w wide and h tall */
function doorRay(o, d, maxT) { if (typeof DOORS === 'undefined' || !DOORS.list.length) return null; let best = maxT, hit = null;
  for (const D of DOORS.list) { const cx = D.hx - o.x, cz = D.hz - o.z, along = cx * d.x + cz * d.z; if (along < -D.w - 0.5 || along > best + D.w + 0.5) continue; const px = cx - d.x * along, pz = cz - d.z * along; if (px * px + pz * pz > (D.w + 0.4) ** 2) continue;
    const A = D.base + D.th, c = Math.cos(A), s = Math.sin(A); /* local axes: x = (c,0,-s), z = (s,0,c) */
    const ox = o.x - D.hx, oy = o.y - D.hy, oz = o.z - D.hz, lox = ox * c - oz * s, loz = ox * s + oz * c, ldx = d.x * c - d.z * s, ldz = d.x * s + d.z * c;
    const t = rayAABB(lox, oy, loz, ldx, d.y, ldz, 0, 0, -0.03, D.w, D.h, 0.03, best); if (t >= 0 && t < best) { best = t; const nl = RN[2] || 0, nxl = RN[0] || 0; hit = { t, nx: nxl * c + nl * s, ny: RN[1] || 0, nz: -nxl * s + nl * c, box: D.box || (D.box = { m: 'wood', door: D, x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, z1: 0 }) }; } }
  return hit; }
function los(ax, ay, az, bx, by, bz) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.hypot(dx, dy, dz); if (d < 1e-3) return true;
  const ix = dx / d, iy = dy / d, iz = dz / d;
  for (const b of world.boxes) { if (b.dead || b.barrel || b.seeThru) continue; const t = rayAABB(ax, ay, az, ix, iy, iz, b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, d - 0.05); if (t >= 0) { if (b.noRender && !b.pole && propVis(b) && propRefine(b, { x: ax, y: ay, z: az }, { x: ix, y: iy, z: iz }, t, d - 0.05) === null) continue; return false; } }
  if (TERR && terrRay(ax, ay, az, ix, iy, iz, d - 0.05) >= 0) return false; // behind a crest
  if (doorRay({ x: ax, y: ay, z: az }, { x: ix, y: iy, z: iz }, d - 0.05)) return false; // a closed door
  return true;
}

