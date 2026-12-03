// ---- #159 WEAPON CHARMS (MW2019): a small trinket clipped to the left side of the receiver on a short chain. It is a real pendulum in
//      view-model space: it keeps its place in the world when you turn or look up/down, lags when you strafe/jump/land, kicks with recoil and
//      always falls toward true "down" (so it swings forward when you look at your feet). Picked per gun in the gunsmith; career kills unlock more.
const CHARMS = [
  { id: 'none', name: 'NONE', kills: 0 }, { id: 'tag', name: 'DOG TAG', kills: 0 }, { id: 'round', name: 'LUCKY ROUND', kills: 25 },
  { id: 'dice', name: 'HIGH ROLLER', kills: 100 }, { id: 'pin', name: 'PIN PULLED', kills: 250 }, { id: 'duck', name: 'DUCK OF DUTY', kills: 500 },
  { id: 'skull', name: 'BONE COLLECTOR', kills: 1000 }, { id: 'star', name: 'GOLD STAR', kills: 2000 }];
const CH = { on: null, b: new V3(), bp: new V3(), py: 0, pp: 0, pv: new V3(), acc: 0, kick0: 0 };
const careerKills = () => (STATS.ai.kills || 0) + (STATS.pvp.kills || 0);
const charmUnlocked = C => settings.unlockAll === true || careerKills() >= (C.kills || 0);
function charmMesh(id) { const g = new THREE.Group(), S = (c, m = 0.6, r = 0.4) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r }), add = (geo, mat, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); g.add(o); return o; };
  const steel = S(0xb8bcc2, 0.9, 0.3), brass = S(0xc9a046, 0.95, 0.3);
  /* the clip ring and a 3-link ball chain hanging from the pivot along -y */
  add(new THREE.TorusGeometry(0.0042, 0.0011, 6, 12), steel, 0, -0.003, 0).rotation.y = Math.PI / 2;
  for (let i = 0; i < 4; i++) add(new THREE.SphereGeometry(0.0016, 6, 5), steel, 0, -0.009 - i * 0.0042, 0);
  const y0 = -0.026;
  if (id === 'tag') { const t = add(new THREE.BoxGeometry(0.0016, 0.026, 0.017), steel, 0, y0 - 0.013, 0); t.geometry.translate(0, 0, 0); add(new THREE.CylinderGeometry(0.0085, 0.0085, 0.0017, 14), steel, 0, y0 - 0.026, 0).rotation.z = Math.PI / 2;
    add(new THREE.BoxGeometry(0.0019, 0.0014, 0.011), S(0x30343a, 0.4, 0.6), -0.0001, y0 - 0.008, 0); add(new THREE.BoxGeometry(0.0019, 0.0014, 0.008), S(0x30343a, 0.4, 0.6), -0.0001, y0 - 0.012, 0); }
  else if (id === 'round') { add(new THREE.CylinderGeometry(0.0048, 0.0048, 0.024, 12), brass, 0, y0 - 0.013, 0); add(new THREE.ConeGeometry(0.0046, 0.014, 12), S(0xb87333, 0.9, 0.35), 0, y0 - 0.032, 0).rotation.x = Math.PI; add(new THREE.CylinderGeometry(0.0052, 0.0052, 0.0016, 12), brass, 0, y0 - 0.0008, 0); }
  else if (id === 'dice') { add(new THREE.BoxGeometry(0.016, 0.016, 0.016), S(0xf2efe6, 0.05, 0.35), 0, y0 - 0.008, 0); const pip = new THREE.SphereGeometry(0.0016, 6, 4), pm = S(0x161616, 0.1, 0.5);
    for (const [y, z] of [[-0.004, -0.004], [0, 0], [-0.012, 0.004]]) add(pip, pm, -0.008, y0 - 0.004 + y, z); for (const [y, x] of [[-0.004, -0.004], [-0.012, 0.004]]) add(pip, pm, x, y0 - 0.004 + y, 0.008); }
  else if (id === 'pin') { add(new THREE.TorusGeometry(0.0095, 0.0013, 6, 18), steel, 0, y0 - 0.009, 0).rotation.y = Math.PI / 2; const lv = add(new THREE.BoxGeometry(0.0022, 0.03, 0.0055), S(0x4b5320, 0.3, 0.6), 0, y0 - 0.03, 0.004); lv.rotation.x = 0.25;
    add(new THREE.CylinderGeometry(0.0009, 0.0009, 0.016, 6), steel, 0, y0 - 0.02, -0.004); }
  else if (id === 'duck') { const yel = S(0xffd21f, 0.0, 0.55); add(new THREE.SphereGeometry(0.0095, 12, 9), yel, 0, y0 - 0.016, 0).scale.set(1, 0.8, 1.25); add(new THREE.SphereGeometry(0.0062, 12, 9), yel, 0, y0 - 0.006, -0.0055);
    add(new THREE.ConeGeometry(0.0028, 0.0065, 8), S(0xff7a1a, 0, 0.5), 0, y0 - 0.007, -0.0128).rotation.x = -Math.PI / 2; const eye = new THREE.SphereGeometry(0.0011, 6, 4), em = S(0x101010, 0, 0.3); add(eye, em, -0.0042, y0 - 0.0045, -0.009); add(eye, em, 0.0042, y0 - 0.0045, -0.009);
    add(new THREE.ConeGeometry(0.0035, 0.007, 8), yel, 0, y0 - 0.014, 0.0115).rotation.x = Math.PI / 2 + 0.5; }
  else if (id === 'skull') { const bone = S(0xe8e0cc, 0.05, 0.5), dk = S(0x111111, 0, 0.6); add(new THREE.SphereGeometry(0.0085, 12, 9), bone, 0, y0 - 0.009, 0).scale.set(0.9, 1, 1); add(new THREE.BoxGeometry(0.011, 0.006, 0.01), bone, 0, y0 - 0.0175, -0.0015);
    const eye = new THREE.SphereGeometry(0.0022, 6, 4); add(eye, dk, -0.0065, y0 - 0.011, -0.003).scale.set(0.5, 1, 1); add(eye, dk, -0.0065, y0 - 0.011, 0.003).scale.set(0.5, 1, 1); add(new THREE.SphereGeometry(0.0012, 5, 4), dk, -0.0072, y0 - 0.0148, 0); }
  else if (id === 'star') { const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, r = i % 2 ? 0.0055 : 0.013; const x = Math.sin(a) * r, y = Math.cos(a) * r; i ? sh.lineTo(x, y) : sh.moveTo(x, y); } sh.closePath();
    const st = add(new THREE.ExtrudeGeometry(sh, { depth: 0.003, bevelEnabled: true, bevelSize: 0.0008, bevelThickness: 0.0008, bevelSegments: 1 }), S(0xe0b23a, 1, 0.22), 0, y0 - 0.012, 0); st.rotation.y = Math.PI / 2; st.geometry.center(); }
  g.scale.setScalar(1.7); g.traverse(o => { if (o.isMesh) { o.renderOrder = 1; o.userData.charm = 1; } }); return g; }
/* where the charm clips on: the left face of the receiver, behind the magwell, found by casting a ray at the gun's own meshes */
function charmAnchor(m) { const g = m.g, meshes = [], prev = g.matrix.clone(); g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), bb = new THREE.Box3();
  g.traverse(o => { if (!o.isMesh || o.isSkinnedMesh || !o.geometry || o.userData.optic || o.userData.charm || (o.parent && (o.parent.userData.hand || o.parent.userData.arm)) || o.userData.hand || o.userData.arm || (o.material && (o.material.blending === THREE.AdditiveBlending || o.material.transparent && o.material.opacity < 0.9))) return; meshes.push(o); o.geometry.computeBoundingBox(); bb.union(o.geometry.boundingBox.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld))); });
  if (!meshes.length || bb.isEmpty()) return null; const len = bb.max.z - bb.min.z, sy = m.sightY != null ? m.sightY : (bb.max.y + bb.min.y) / 2, rc = new THREE.Raycaster();
  for (const fz of [0.6, 0.55, 0.66, 0.5, 0.72]) for (const dy of [0.04, 0.03, 0.055, 0.02, 0.07]) { const z = bb.min.z + len * fz, y = sy - dy; const o = new V3(bb.min.x - 0.3, y, z).applyMatrix4(g.matrixWorld), d = new V3(1, 0, 0).transformDirection(g.matrixWorld);
      rc.set(o, d); rc.far = 1; const h = rc.intersectObjects(meshes, false)[0]; if (h) { const p = h.point.clone().applyMatrix4(inv); if (p.x < 0.02) return new V3(p.x - 0.013, y, z); } }
  return new V3(bb.min.x - 0.002, sy - 0.04, bb.min.z + len * 0.6); }
function charmAttach(m, w) { const cid = (settings.charm || {})[w.id], C = CHARMS.find(c => c.id === cid); if (!C || C.id === 'none' || w.melee || !charmUnlocked(C)) return; const at = charmAnchor(m); if (!at) return;
  const pivot = new THREE.Object3D(); pivot.position.copy(at); m.g.add(pivot); const hang = charmMesh(C.id); pivot.add(hang); m.charm = { pivot, hang, id: C.id, L: 0.05 }; }
{ const _mg = makeGun; makeGun = function (w) { const m = _mg.apply(this, arguments); try { charmAttach(m, w); } catch (e) { CH.err = String(e); } return m; }; }
/* the pendulum, simulated in the view-model camera's frame (the camera sits at the origin of vmScene) */
const _chQ = new THREE.Quaternion(), _chE = new THREE.Euler(), _chD = new V3(), _chW = new V3(), _chG = new V3(), _chA = new V3(), _chI = new THREE.Quaternion();
KSFX.push(function charmTick(dt) { const m = vmModels[wst.cur], C = m && m.charm; if (!C || !m.g.visible) { CH.on = null; return; }
  dt = Math.min(dt, 0.05); C.pivot.updateWorldMatrix(true, false); const pw = C.pivot.getWorldPosition(_chW), P = player;
  if (CH.on !== C) { CH.on = C; CH.b.set(pw.x, pw.y - C.L, pw.z); CH.bp.copy(CH.b); CH.py = P.yaw; CH.pp = P.pitch; CH.pv.copy(P.vel); }
  let dy = P.yaw - CH.py; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const dp = clamp(P.pitch - CH.pp, -0.4, 0.4); dy = clamp(dy, -0.4, 0.4); CH.py = P.yaw; CH.pp = P.pitch;
  /* turning: the bob keeps its place in the world, so in the camera frame it (and its last position) rotate the other way */
  _chQ.setFromEuler(_chE.set(-dp, -dy, 0, 'XYZ')); for (const v of [CH.b, CH.bp]) v.applyQuaternion(_chQ);
  /* moving: the frame's acceleration (strafe, jump, land) is an inertial push the other way; recoil kicks the gun up and back */
  _chA.copy(P.vel).sub(CH.pv).multiplyScalar(-1 / Math.max(dt, 1e-3)); CH.pv.copy(P.vel); _chA.clampLength(0, 60); _chA.applyQuaternion(_chI.setFromEuler(_chE.set(-P.pitch, -P.yaw, 0, 'XYZ')));
  const kick = vm.kick || 0; if (kick > CH.kick0 + 0.02) _chA.add(_chD.set((Math.random() - 0.5) * 30, 25, 40).multiplyScalar(Math.min(1, (kick - CH.kick0) * 4))); CH.kick0 = kick;
  _chG.set(0, -Math.cos(P.pitch), Math.sin(P.pitch)).multiplyScalar(9.8).add(_chA); CH.g = _chG; CH.a = _chA.length();
  CH.acc += dt; const h = 1 / 120; let n = 0; while (CH.acc >= h && n++ < 8) { CH.acc -= h; const vx = (CH.b.x - CH.bp.x) * 0.975, vy = (CH.b.y - CH.bp.y) * 0.975, vz = (CH.b.z - CH.bp.z) * 0.975; CH.bp.copy(CH.b); CH.b.x += vx + _chG.x * h * h; CH.b.y += vy + _chG.y * h * h; CH.b.z += vz + _chG.z * h * h;
    _chD.copy(CH.b).sub(pw); const l = _chD.length() || 1; CH.b.copy(pw).addScaledVector(_chD, C.L / l); }
  /* never swing into the gun: keep the bob on the outside (left) of the receiver */
  const inv = m.g.matrixWorld.clone().invert(), lb = CH.b.clone().applyMatrix4(inv); if (lb.x > C.pivot.position.x) { lb.x = C.pivot.position.x; CH.b.copy(lb.applyMatrix4(m.g.matrixWorld));
    const lp = CH.bp.clone().applyMatrix4(inv); lp.x = Math.min(lp.x, C.pivot.position.x); CH.bp.copy(lp.applyMatrix4(m.g.matrixWorld)); } /* inelastic: the wall takes the swing's sideways speed, it doesn't feed it */
  /* point the charm (built hanging along -y) from the pivot toward the bob, in the gun's local frame */
  _chD.copy(CH.b).sub(pw).normalize(); m.g.getWorldQuaternion(_chQ); _chD.applyQuaternion(_chQ.invert()); C.hang.quaternion.setFromUnitVectors(_chA.set(0, -1, 0), _chD); });
/* gunsmith: a CHARM row under the camo row */
function charmPanel(right, sel, redraw) { if (sel.melee) return; const cb = document.createElement('div'); cb.className = 'attrow'; cb.innerHTML = `<small>${esc(sel.short)} CHARM</small>`; const grp = document.createElement('div'); grp.className = 'seg sm'; const cur = (settings.charm || {})[sel.id] || 'none', K = careerKills();
  for (const C of CHARMS) { const lk = !charmUnlocked(C), bt = document.createElement('button'); bt.className = (C.id === cur ? 'on' : '') + (lk ? ' locked' : ''); bt.textContent = C.name; if (lk) bt.title = `${Math.min(K, C.kills)}/${C.kills} career kills`;
    bt.onclick = () => { if (lk) { sfx.play('hit'); showMenuToast(`${C.name} charm: ${bt.title}`); return; } settings.charm = Object.assign({}, settings.charm, { [sel.id]: C.id }); saveSettings(); try { rebuildViewmodels(); } catch (e) {} redraw(); }; grp.appendChild(bt); }
  cb.appendChild(grp); right.appendChild(cb); }
/* #169: watch for entering/leaving a piloted killstreak (or the shield turret / tablet) and lock the trigger until it is released */
KSFX.push(function ksLockTick() { const piloting = !!(PRED.on || SURV.tgt || (typeof STU !== 'undefined' && STU.on)); if (piloting !== KSLOCK.was) { KSLOCK.on = true; KSLOCK.was = piloting; } if (!mouseL && !piloting) KSLOCK.on = false; });
