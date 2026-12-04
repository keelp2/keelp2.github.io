// ---- JUGGERNAUT (15-kill streak): you suit up in heavy bomb-disposal armour — six times the health, a belt-fed GPMG with
//      bottomless ammo, no sprinting, slow and loud. Lasts until you die. Bots on a 10-streak can suit up too.
KS_DEFS.jugg = { n: 15, name: 'JUGGERNAUT', desc: 'Suit up in heavy armour: 6x health, a belt-fed GPMG with endless ammo, slow and no sprint, until you die' };
KS_ORDER.splice(KS_ORDER.indexOf('emp'), 0, 'jugg');
KS_ICON.jugg = '<svg viewBox="0 0 24 24"><g fill="currentColor"><path d="M8 2h8l2 3v4l-2 1H8L6 9V5z"/><rect x="9" y="5" width="6" height="2" fill="#000" opacity=".55"/><path d="M5 11h14l1 6-3 1v4h-3v-4h-4v4H7v-4l-3-1z"/></g></svg>';
KS_FEED.jugg = 'JUGGERNAUT';
const _juggSup = supportStart; supportStart = function () { if (SURV.support[0] === 'jugg' && supOn() && player.alive && game.state === 'play' && !(game.empT > 0)) { SURV.support.shift(); return juggSuit(); } return _juggSup(); };
function juggSuit() { const hp = Math.round(player.maxHp * 6); Object.assign(player, { jugg: true, maxHp: hp, hp, regenCap: hp });
  const mi = widx('mg'); if (mi >= 0) { carry = carry.slice(); carry[0] = mi; inv[mi] = { mag: WEAPONS[mi].mag, res: Infinity }; try { rebuildViewmodels(); } catch (e) {} try { switchTo(mi); } catch (e) { wst.cur = mi; } }
  const f = document.createElement('div'); f.className = 'juggfade'; $('hud').appendChild(f); setTimeout(() => f.remove(), 1300);
  showMsg('JUGGERNAUT', 'Heavy armour on · GPMG · no sprint', 1.8); sfx.play('switch'); sfx.play('land', { vol: 1 }); camPunch.v -= 4; }
KSFX.push(function juggTick(dt) { const h = $('hud'); if (player.jugg && (!player.alive || game.state === 'menu')) player.jugg = false; if (h) h.classList.toggle('jugg', !!player.jugg && player.alive);
  if (player.jugg && player.alive) { const mi = carry[0], s = inv[mi]; if (s && WEAPONS[mi] && WEAPONS[mi].id === 'mg') s.res = Infinity; player.jbT = (player.jbT || 0) - dt; if (player.jbT <= 0) { player.jbT = 3.2; sfx.play('low', { vol: 0.25 }); } } return true; });
/* bot juggernauts: a 10-kill bot gets the suit — far more health, a GPMG and a bulkier silhouette */
function botJugg(e) { if (!e || e.dead || e.jugg) return; e.jugg = true; e.hp += 500; const mi = widx('mg'); if (mi >= 0) { e.W = WEAPONS[mi]; e.mag = e.W.mag; try { setCharWeapon(e, 'mg'); } catch (er) {} }
  showHint((isAlly(PLAYER_T, e) ? 'FRIENDLY' : 'ENEMY') + ' JUGGERNAUT · ' + String(e.name || '').toUpperCase(), isAlly(PLAYER_T, e) ? '#7ac4ff' : '#ff6b5a'); }
/* #170 the suit you can SEE: armour plates hung on the skeleton (so they move with every pose), on bots, online players (net flag jg), your own
   third-person body and replay ghosts. Bone-parented, upright to the body at the moment it is put on, with the bone's scale cancelled. */
const JA = {};
/* #293 rebuilt as an original EOD-style bomb suit: quilted ballistic-fabric jacket and limb guards (capsules aligned along each bone),
   curved hard plates (chest, back, groin, shins, forearms), stacked shell pauldrons, a high blast collar, a domed helmet with a
   wrap-around tinted visor, a back-mounted cooling pack and heavy boots. The whole body is JUGG_S bigger, hitbox included. */
const JUGG_S = 1.22;
function juggMats() { if (JA.fab) return JA;
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'); g.fillStyle = '#56603f'; g.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 2600; k++) { const v = Math.random(); g.fillStyle = `rgba(${v < 0.5 ? '30,34,22' : '120,128,96'},${0.05 + Math.random() * 0.08})`; g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 3, 1); } /* canvas weave */
  g.strokeStyle = 'rgba(24,28,18,.55)'; g.lineWidth = 3; for (let y = 0; y <= 256; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); } /* quilting seams */
  g.strokeStyle = 'rgba(190,196,150,.22)'; g.lineWidth = 1; g.setLineDash([4, 4]); for (let y = 6; y <= 256; y += 64) for (const o of [0, -12]) { g.beginPath(); g.moveTo(0, y + o); g.lineTo(256, y + o); g.stroke(); } g.setLineDash([]); /* stitching */
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(2, 2);
  JA.fab = MAT({ map: t, color: 0xffffff, roughness: 0.92, metalness: 0 }); JA.plate = MAT({ color: 0x3a4430, roughness: 0.55, metalness: 0.12 }); JA.rub = MAT({ color: 0x1a1b1a, roughness: 0.8, metalness: 0 });
  JA.visor = MAT({ color: 0x1a2a2e, roughness: 0.06, metalness: 0.85, envMapIntensity: 1.6, transparent: true, opacity: 0.92 }); JA.steel = MAT({ color: 0x5b6058, roughness: 0.4, metalness: 0.7 });
  const S = (pS, pL, tS, tL) => new THREE.SphereGeometry(1, 28, 16, pS, pL, tS, tL);
  JA.geo = { sph: new THREE.SphereGeometry(1, 22, 14), cap: new THREE.CapsuleGeometry(1, 1, 6, 16), cyl: new THREE.CylinderGeometry(1, 1, 1, 22), collar: new THREE.CylinderGeometry(0.72, 1, 1, 24, 1, true), torus: new THREE.TorusGeometry(1, 0.22, 10, 26), box: new THREE.BoxGeometry(1, 1, 1),
    front: S(Math.PI / 2 - 0.72, 1.44, 0.55, 1.6), back: S(-Math.PI / 2 - 0.8, 1.6, 0.5, 1.7), visor: S(Math.PI / 2 - 0.95, 1.9, 0.95, 0.62), shell: S(0, Math.PI * 2, 0, Math.PI / 2), half: new THREE.CylinderGeometry(1, 1, 1, 18, 1, true, -0.9, 1.8) };
  for (const k in JA.geo) JA.geo[k].userData = { shared: 1 }; return JA; }
function juggArmor(o) { const B = o && o.bones; if (!B || o.juggA || !o.group) return; o.juggA = []; const M = juggMats(), G = M.geo;
  const s0 = o.group.scale.clone(); o.group.scale.set(1, 1, 1); o.group.updateMatrixWorld(true); const gq = o.group.getWorldQuaternion(new THREE.Quaternion()), bq = new THREE.Quaternion(), ws = new V3(), up = new V3(0, 1, 0);
  const put = (b, m) => { m.castShadow = true; m.userData.jugg = true; b.add(m); o.juggA.push(m); return m; };
  /* a piece upright to the body, offset in body space from a bone, sized in metres */
  const pelvis = B.LeftUpLeg && B.RightUpLeg ? new V3().setFromMatrixPosition(B.LeftUpLeg.matrixWorld).add(new V3().setFromMatrixPosition(B.RightUpLeg.matrixWorld)).multiplyScalar(0.5) : null; /* the Hips bone's origin isn't the pelvis in every rig */
  const add = (bn, geo, mat, off, sc, rot) => { const b = B[bn]; if (!b) return null; const m = new THREE.Mesh(geo, mat);
    const wp = (bn === 'Hips' && pelvis ? pelvis.clone() : new V3().setFromMatrixPosition(b.matrixWorld)).add(new V3(...off).applyQuaternion(gq)); b.worldToLocal(wp); m.position.copy(wp); b.getWorldScale(ws); m.scale.set(sc[0] / ws.x, sc[1] / ws.y, sc[2] / ws.z);
    b.getWorldQuaternion(bq); m.quaternion.copy(bq.invert()).multiply(gq); if (rot) m.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot))); return put(b, m); };
  /* a capsule (or half-cylinder guard) along the bone from a to b, so limbs are wrapped, not beaded */
  const seg = (a, b2, r, mat, geo = G.cap, sx = 1, sz = 1, ext = 0, off = 0) => { const A = B[a], Bb = B[b2]; if (!A || !Bb) return null; const pa = new V3().setFromMatrixPosition(A.matrixWorld), pb = new V3().setFromMatrixPosition(Bb.matrixWorld), d = pb.clone().sub(pa), L = d.length(); if (L < 1e-3) return null; d.divideScalar(L);
    const m = new THREE.Mesh(geo, mat), mid = pa.clone().lerp(pb, 0.5 + off); A.worldToLocal(mid); m.position.copy(mid); A.getWorldScale(ws); const k = 1 / ws.x, len = geo === G.cap ? Math.max(0.01, L * (1 + ext) - 2 * r) : L * (1 + ext);
    m.scale.set(r * sx * k, len * k, r * sz * k); const wq = new THREE.Quaternion().setFromUnitVectors(up, d); A.getWorldQuaternion(bq); m.quaternion.copy(bq.invert()).multiply(wq);
    /* turn the guard's open side away from the body front: spin about the limb so its face points forward (body +z) */
    if (geo === G.half) { const fwd = new V3(0, 0, 1).applyQuaternion(gq), lf = fwd.sub(d.clone().multiplyScalar(fwd.dot(d))).normalize(), zAxis = new V3(0, 0, 1).applyQuaternion(wq); const ang = Math.atan2(new V3().crossVectors(zAxis, lf).dot(d), zAxis.dot(lf)); m.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(up, ang)); }
    return put(A, m); };
  /* helmet: domed shell, wrap-around tinted visor, brow ridge, chin guard and a rear vent */
  add('Head', G.sph, M.plate, [0, 0.11, -0.02], [0.205, 0.24, 0.222]); add('Head', G.visor, M.visor, [0, 0.09, -0.005], [0.205, 0.225, 0.222]);
  add('Head', G.box, M.plate, [0, 0.19, 0.165], [0.27, 0.035, 0.07], [-0.35, 0, 0]);
  add('Head', G.sph, M.plate, [0, -0.04, 0.09], [0.13, 0.07, 0.1]); add('Head', G.cyl, M.steel, [0, 0.2, -0.19], [0.045, 0.05, 0.045], [1.2, 0, 0]);
  /* blast collar rising round the jaw, rubber rim */
  add('Spine2', G.collar, M.plate, [0, 0.27, -0.01], [0.24, 0.17, 0.22]); add('Spine2', G.torus, M.rub, [0, 0.355, -0.01], [0.18, 0.165, 0.3], [Math.PI / 2, 0, 0]);
  /* torso: padded jacket, curved chest plate with straps, back plate with a cooling pack, belly + hips, groin flap */
  add('Spine2', G.cap, M.fab, [0, 0.03, 0.0], [0.27, 0.16, 0.2]); add('Spine', G.cap, M.fab, [0, -0.02, 0.01], [0.24, 0.12, 0.18]); add('Hips', G.sph, M.fab, [0, 0.03, 0.0], [0.235, 0.17, 0.18]); seg('LeftUpLeg', 'RightUpLeg', 0.15, M.fab, G.cap, 1, 1, 0.35, 0);
  add('Spine2', G.front, M.plate, [0, -0.02, -0.06], [0.3, 0.36, 0.3]); add('Spine2', G.back, M.plate, [0, 0.01, 0.04], [0.3, 0.34, 0.27]);
  for (const y of [-0.12, -0.2]) add('Spine', G.box, M.rub, [0, y + 0.13, 0.205], [0.36, 0.03, 0.04]);
  add('Spine2', G.cap, M.rub, [0, 0.02, -0.29], [0.1, 0.16, 0.07]); add('Spine2', G.cyl, M.steel, [0.06, 0.18, -0.3], [0.02, 0.08, 0.02]);
  add('Hips', G.front, M.plate, [0, -0.04, 0.0], [0.25, 0.3, 0.215], [0.06, 0, 0]); add('Hips', G.back, M.plate, [0, 0.04, 0.0], [0.25, 0.22, 0.215]);
  for (const sd of ['Left', 'Right']) { const x = sd === 'Left' ? 1 : -1;
    /* stacked shell pauldrons tilted out over the shoulder */
    add(sd + 'Arm', G.shell, M.plate, [0, 0.04, 0], [0.16, 0.13, 0.17], [0, 0, -0.25 * x]); add(sd + 'Arm', G.shell, M.plate, [0.02 * x, -0.02, 0], [0.155, 0.1, 0.165], [0, 0, -0.5 * x]);
    seg(sd + 'Arm', sd + 'ForeArm', 0.1, M.fab, G.cap, 1, 1, 0.12); seg(sd + 'ForeArm', sd + 'Hand', 0.088, M.fab, G.cap, 1, 1, 0.05); seg(sd + 'ForeArm', sd + 'Hand', 0.1, M.plate, G.half, 1, 1, -0.15);
    add(sd + 'ForeArm', G.sph, M.plate, [0, 0, 0], [0.085, 0.085, 0.085]); /* elbow cop */ add(sd + 'Hand', G.sph, M.rub, [0, 0, 0], [0.065, 0.075, 0.065]); /* gauntlet */
    seg(sd + 'UpLeg', sd + 'Leg', 0.155, M.fab, G.cap, 1, 1.1, 0.22, -0.04); seg(sd + 'Leg', sd + 'Foot', 0.128, M.fab, G.cap, 1, 1.05, 0.08); seg(sd + 'Leg', sd + 'Foot', 0.14, M.plate, G.half, 1, 1, -0.12, 0.02); seg(sd + 'UpLeg', sd + 'Leg', 0.17, M.plate, G.half, 1, 1, -0.3, 0.05);
    add(sd + 'Leg', G.shell, M.plate, [0, 0.02, 0.06], [0.095, 0.11, 0.08], [Math.PI / 2, 0, 0]); /* knee cop */
    add(sd + 'Foot', G.cap, M.rub, [0, -0.045, 0.05], [0.075, 0.17, 0.065], [Math.PI / 2, 0, 0]); add(sd + 'Foot', G.box, M.rub, [0, -0.1, 0.05], [0.15, 0.035, 0.32]); } /* boots + sole */
  o.group.scale.copy(s0); o.group.scale.multiplyScalar(JUGG_S); o.juggS = true; }
function juggArmorOff(o) { if (!o || !o.juggA) return; for (const m of o.juggA) if (m.parent) m.parent.remove(m); o.juggA = null; if (o.juggS && o.group) { o.group.scale.divideScalar(JUGG_S); o.juggS = false; } }
KSFX.push(function juggLookTick() { for (const e of enemies) { if (e.jugg && !e.juggA && !e.dead) juggArmor(e); else if (!e.jugg && e.juggA) juggArmorOff(e); }
  for (const r of remoteList) { if (r.jugg && !r.juggA && !r.dead) juggArmor(r); else if (!r.jugg && r.juggA) juggArmorOff(r); }
  if (typeof avatar !== 'undefined' && avatar) { if (player.jugg && player.alive && !avatar.juggA) juggArmor(avatar); else if (!player.jugg && avatar.juggA) juggArmorOff(avatar); } });
