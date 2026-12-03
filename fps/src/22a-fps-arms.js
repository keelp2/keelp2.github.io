// ============================================================ FIRST-PERSON ARMS (rigged, CC-BY — models/arms/CREDITS.md)
// One skinned arms rig per viewmodel gun. Every frame both arms are solved with two-bone IK in the gun's space: the shoulder
// is pinned behind the grip, the wrist goes to the grip (right) and to the support-hand target (left — which the reload / inspect
// choreography already moves), the elbow bends toward a pole, and each hand is turned to wrap its grip. Classic arms remain on Low.
const ARMS = { gl: null, loading: false };
function armsLoad() { if (ARMS.loading || !window.BP_GLTF) return; ARMS.loading = true; window.BP_GLTF.load('models/arms/arms.gltf?v=1', gl => { ARMS.gl = gl; try { rebuildViewmodels(); } catch (e) {} }, undefined, () => {}); }
addEventListener('bp-gltf', armsLoad); setTimeout(armsLoad, 0);
const armsReady = () => !!(ARMS.gl && window.BP_SkeletonUtils && settings.quality !== 'low' && settings.arms !== 'classic');
const _av = new V3(), _av2 = new V3(), _am = new THREE.Matrix4();
function armsBasis(f, s) { const F = f.clone().normalize(), Sd = s.clone().addScaledVector(F, -s.dot(F)).normalize(), U = new V3().crossVectors(F, Sd); return new THREE.Matrix4().makeBasis(F, Sd, U); }
function armsAttach(parts, g, R, L, kind) {
  const root = window.BP_SkeletonUtils.clone(ARMS.gl.scene); root.scale.setScalar(1.15); g.add(root); g.updateMatrixWorld(true);
  const gi = new THREE.Matrix4().copy(g.matrixWorld).invert(), B = {}; root.traverse(o => { if (o.isBone) B[o.name.replace(/_\d+$/, '')] = o; if (o.isSkinnedMesh) { o.frustumCulled = false; o.castShadow = false; o.renderOrder = 1;
      if (/Arm/.test(o.material.name) && typeof sleeveMat !== 'undefined') { const m = sleeveMat.clone(); m.side = THREE.DoubleSide; o.material = m; } else if (/Hand/.test(o.material.name)) { const m = o.material.clone(); m.color.setHex(0x7d7264); o.material = m; } } }); /* full tactical gloves (the rig's bare fingertips read as pink blobs at viewmodel size) */
  const pos = b => new V3().setFromMatrixPosition(_am.multiplyMatrices(gi, b.matrixWorld)), quat = b => { const q = new THREE.Quaternion(); _am.multiplyMatrices(gi, b.matrixWorld).decompose(_av, q, _av2); return q; };
  const side = sd => { const a1 = B['Arm_1' + sd], a2 = B['Arm_2' + sd], h1 = B['Hand_1' + sd], f3 = B['Finger_3_1' + sd], th = B['Finger_1_1' + sd]; if (!a1 || !a2 || !h1) return null;
    const P1 = pos(a1), P2 = pos(a2), P3 = pos(h1), F = pos(f3), T = pos(th);
    return { a1, a2, h1, l1: P1.distanceTo(P2), l2: P2.distanceTo(P3), d1: P2.clone().sub(P1).normalize(), d2: P3.clone().sub(P2).normalize(), q1: quat(a1), q2: quat(a2), q3: quat(h1), pq: quat(a1.parent),
      basis0: armsBasis(F.clone().sub(P3), T.clone().sub(P3)) }; };
  const A = { root, R: side('R'), L: side('L'), gi };
  if (!A.R || !A.L) { g.remove(root); return null; }
  A.gripR = R.clone(); A.restL = L ? L.clone() : null;
  /* the hands' wrap: right palm on the back of the pistol grip, fingers round to the left; left hand under the handguard, fingers up the far side */
  A.wantR = armsBasis(new V3(-1, -0.3, -0.35), new V3(-0.25, 0.75, -0.6)); A.wantL = armsBasis(new V3(0.9, 0.45, -0.15), new V3(0.1, 0.25, -1));
  A.rollR = -1.57; A.rollL = 0; A.curlAxis = 'x'; A.curlR = 0.95; A.curlL = 0.7;
  A.fingers = { R: [], L: [] }; root.traverse(o => { if (!o.isBone) return; const n = o.name.replace(/_\d+$/, ''), mm = /^Finger_(\d)_(\d)(R|L)$/.exec(n); if (mm && +mm[2] >= 1) A.fingers[mm[3]].push({ b: o, f: +mm[1], j: +mm[2], q0: o.quaternion.clone() }); });
  if (ARMCFG_GUN[kind]) A.cfg = ARMCFG_GUN[kind]; /* a pistol keeps the cupped support hand under the grip */
  parts.arms = A; armsPose(parts); return A; }
function armsCurl(A) { const ax = A.curlAxis === 'z' ? new V3(0, 0, 1) : A.curlAxis === 'y' ? new V3(0, 1, 0) : new V3(1, 0, 0), q = new THREE.Quaternion();
  for (const sd of ['R', 'L']) for (const F of A.fingers[sd]) { let c = sd === 'R' ? A.curlR : A.curlL; if (F.f === 1) c *= 0.35; /* thumb */ if (sd === 'R' && F.f === 2) c *= 0.25; /* trigger finger stays straighter */
    F.b.quaternion.copy(F.q0).multiply(q.setFromAxisAngle(ax, c * (F.j === 1 ? 0.6 : 1))); } }
function armsSolve(S, Ar, T, pole, handQ) {
  const a1 = Ar.a1, par = a1.parent; par.updateMatrixWorld(true);
  const pw = new THREE.Matrix4().copy(Ar.giNow).multiply(par.matrixWorld), pwi = pw.clone().invert(); a1.position.copy(S).applyMatrix4(pwi);
  const D = T.clone().sub(S), dl = Math.min(Math.max(D.length(), 1e-4), (Ar.l1 + Ar.l2) * 0.999), dir = D.normalize(), a = (Ar.l1 * Ar.l1 - Ar.l2 * Ar.l2 + dl * dl) / (2 * dl), h = Math.sqrt(Math.max(0, Ar.l1 * Ar.l1 - a * a));
  const pd = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize(), E = S.clone().addScaledVector(dir, a).addScaledVector(pd, h), W = S.clone().addScaledVector(dir, dl);
  const pq = new THREE.Quaternion(); pw.decompose(_av, pq, _av2);
  const q1 = new THREE.Quaternion().setFromUnitVectors(Ar.d1, E.clone().sub(S).normalize()).multiply(Ar.q1); a1.quaternion.copy(pq.clone().invert().multiply(q1));
  const rd2 = Ar.d2.clone().applyQuaternion(q1.clone().multiply(Ar.q1.clone().invert())), q2 = new THREE.Quaternion().setFromUnitVectors(rd2, W.clone().sub(E).normalize()).multiply(q1).multiply(Ar.q1.clone().invert()).multiply(Ar.q2);
  Ar.a2.quaternion.copy(q1.clone().invert().multiply(q2));
  if (handQ) Ar.h1.quaternion.copy(q2.clone().invert().multiply(handQ.clone().multiply(Ar.q3)));
}
/* tuned against side/under/first-person renders of every gun: right palm on the right of the pistol grip, fingers wrapping its front, thumb high;
   left hand under the handguard on the near side, fingers wrapping the far side (no more fingers over the top); shoulders pinned low behind the
   camera relative to the grip, so the support arm reaches forward naturally instead of rising from a shoulder in front of your face */
const ARMCFG = { wR: [0.02, 0.025, 0.047], sR: [0.12, -0.27, 0.46], wL: [-0.03, -0.06, 0.2], sL: [-0.4, -0.38, 0.15], sLg: true, poleR: [0.5, -1, 0.1], poleL: [-1, -0.8, 0.3], hfR: [0, -0.5, -0.85], htR: [-0.2, 0.85, -0.5], hfL: [0.55, 0.25, -0.8], htL: [-0.3, 0.9, 0], rollR: 0, rollL: 1.57, curlR: 1.75, curlL: 1.1, curlAxis: 'x' };
/* long guns: support hand slid back under the handguard toward the mag well, forearm angled in from low left (as in CoD);
   pistols keep the old two-handed cup */
const ARMCFG_GUN = { pistol: { wL: [-0.05, 0, 0.035], sL: [-0.33, -0.17, 0.29], poleL: [-0.6, -1, 0.15] }, smg: { wL: [-0.04, -0.02, 0.04], sL: [-0.38, -0.3, 0.2] } }; /* short SMG: hand stays forward so the glove shows */
function armsPose(m) { const A = m.arms; if (!A) return; const g = A.root.parent; if (!g) return; { const C = Object.assign({}, ARMCFG, A.cfg || {}), k = JSON.stringify([C.hfR, C.htR, C.hfL, C.htL]); if (A._ck !== k) { A._ck = k; A.wantR = armsBasis(new V3(...C.hfR), new V3(...C.htR)); A.wantL = armsBasis(new V3(...C.hfL), new V3(...C.htL)); } A.rollR = C.rollR; A.rollL = C.rollL; A.curlR = C.curlR; A.curlL = C.curlL; A.curlAxis = C.curlAxis; } armsCurl(A);
  /* everything in the gun group's own space: the root bone's world matrix is taken relative to g */
  g.updateMatrixWorld(true); const gi = new THREE.Matrix4().copy(g.matrixWorld).invert(); A.R.giNow = A.L.giNow = gi;
  const C = Object.assign({}, ARMCFG, A.cfg || {}), v3 = a => new V3(a[0], a[1], a[2]); const R = A.gripR, wR = R.clone().add(v3(C.wR)), SR = R.clone().add(v3(C.sR)); /* wrist sits back from the palm point along the fingers */
  const qR = new THREE.Quaternion().setFromAxisAngle(new V3().setFromMatrixColumn(A.wantR, 0), A.rollR).multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().multiplyMatrices(A.wantR, A.R.basis0.clone().transpose())));
  armsSolve(SR, A.R, wR, v3(C.poleR), qR);
  if (A.restL && m.lhand) { const LH = m.lhand; LH.updateMatrix(); const Lnow = A.restL.clone().applyMatrix4(LH.matrix), wL = Lnow.clone().add(v3(C.wL).applyQuaternion(LH.quaternion)), SL = (C.sLg ? R : A.restL).clone().add(v3(C.sL));
    const qL = LH.quaternion.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new V3().setFromMatrixColumn(A.wantL, 0), A.rollL)).multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().multiplyMatrices(A.wantL, A.L.basis0.clone().transpose())));
    armsSolve(SL, A.L, wL, v3(C.poleL), qL); }
  else { const SL = R.clone().add(new V3(-0.2, -0.28, 0.42)); armsSolve(SL, A.L, R.clone().add(new V3(-0.06, -0.03, 0.02)), new V3(-0.6, -1, 0.1), null); }
}
