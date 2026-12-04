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
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'); g.fillStyle = '#3d4036'; g.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 2600; k++) { const v = Math.random(); g.fillStyle = `rgba(${v < 0.5 ? '30,34,22' : '120,128,96'},${0.05 + Math.random() * 0.08})`; g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 3, 1); } /* canvas weave */
  g.strokeStyle = 'rgba(24,28,18,.55)'; g.lineWidth = 3; for (let y = 0; y <= 256; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); } /* quilting seams */
  g.strokeStyle = 'rgba(190,196,150,.22)'; g.lineWidth = 1; g.setLineDash([4, 4]); for (let y = 6; y <= 256; y += 64) for (const o of [0, -12]) { g.beginPath(); g.moveTo(0, y + o); g.lineTo(256, y + o); g.stroke(); } g.setLineDash([]); /* stitching */
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(3, 3);
  /* #295 a real normal map for the quilting: puffy cells between sewn seams, so the padding catches light instead of reading as flat clay */
  const N = 128, hc = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = (y % 32) / 32, u = (x % 64) / 64; hc[y * N + x] = Math.pow(Math.sin(Math.PI * v), 0.6) * (0.85 + 0.15 * Math.sin(Math.PI * u)) + (Math.random() - 0.5) * 0.06; }
  const nc = document.createElement('canvas'); nc.width = nc.height = N; const ng = nc.getContext('2d'), id = ng.createImageData(N, N), H = (x, y) => hc[((y + N) % N) * N + ((x + N) % N)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dx = (H(x - 1, y) - H(x + 1, y)) * 2.2, dy = (H(x, y - 1) - H(x, y + 1)) * 2.2, l = Math.hypot(dx, dy, 1), i = (y * N + x) * 4;
    id.data[i] = (dx / l * 0.5 + 0.5) * 255; id.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; id.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; id.data[i + 3] = 255; }
  ng.putImageData(id, 0, 0); const tn = new THREE.CanvasTexture(nc); tn.wrapS = tn.wrapT = THREE.RepeatWrapping; tn.repeat.set(6, 6);
  JA.fab = MAT({ map: t, normalMap: tn, normalScale: new THREE.Vector2(1.1, 1.1), color: 0xffffff, roughness: 0.9, metalness: 0 });
  /* hard plates: photo steel-plate albedo + normals tinted olive drab, satin, with worn edges from the texture itself */
  const ph = typeof USE_PHOTO !== 'undefined' && USE_PHOTO, pt = k => { const x = phLoader.load('tex/metal_plate_' + k + '.jpg'); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = maxAniso; x.colorSpace = k === 'diff' ? THREE.SRGBColorSpace : THREE.NoColorSpace; x.repeat.set(1.2, 1.2); return x; };
  /* painted olive-drab plate: mottled paint, grime blotches and bright scratch/chip wear over the photo plate's normals */
  const pc = document.createElement('canvas'); pc.width = pc.height = 256; const pg = pc.getContext('2d'); pg.fillStyle = '#545a46'; pg.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 90; k++) { const r = 8 + Math.random() * 30, x = Math.random() * 256, y = Math.random() * 256, gr = pg.createRadialGradient(x, y, 0, x, y, r), d = Math.random() < 0.6; gr.addColorStop(0, d ? 'rgba(34,38,26,.22)' : 'rgba(130,140,104,.16)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); pg.fillStyle = gr; pg.fillRect(x - r, y - r, 2 * r, 2 * r); }
  for (let k = 0; k < 140; k++) { const x = Math.random() * 256, y = Math.random() * 256, a = Math.random() * 6.28, l = 3 + Math.random() * 14; pg.strokeStyle = `rgba(${Math.random() < 0.5 ? '170,168,150' : '200,198,182'},${0.25 + Math.random() * 0.35})`; pg.lineWidth = 0.6 + Math.random(); pg.beginPath(); pg.moveTo(x, y); pg.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); pg.stroke(); }
  for (let k = 0; k < 40; k++) { pg.fillStyle = `rgba(150,150,136,${0.3 + Math.random() * 0.3})`; pg.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 3, 1 + Math.random() * 2); }
  const ptx = new THREE.CanvasTexture(pc); ptx.wrapS = ptx.wrapT = THREE.RepeatWrapping; ptx.colorSpace = THREE.SRGBColorSpace; ptx.anisotropy = maxAniso;
  JA.plate = MAT(Object.assign({ map: ptx, color: 0xffffff, roughness: 0.5, metalness: 0.25, envMapIntensity: 1.2 }, ph ? { normalMap: pt('nor'), normalScale: new THREE.Vector2(0.7, 0.7) } : {}));
  JA.rub = MAT({ color: 0x1c1d1b, roughness: 0.75, metalness: 0 });
  JA.visor = new THREE.MeshPhysicalMaterial({ color: 0x0c1418, roughness: 0.05, metalness: 0.6, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 2.2, side: THREE.DoubleSide });
  JA.steel = MAT({ color: 0x6b7068, roughness: 0.35, metalness: 0.8 });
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
  /* #295 helmet: EOD shell (slightly squared dome), a big flat-fronted clearcoat faceplate in a rubber gasket, brow ridge, ear cups and a rear vent */
  add('Head', G.sph, M.plate, [0, 0.11, -0.025], [0.19, 0.215, 0.205]); add('Head', G.cyl, M.plate, [0, 0.03, -0.02], [0.185, 0.14, 0.2]);
  add('Head', G.visor, M.rub, [0, 0.085, 0.0], [0.198, 0.205, 0.215]); add('Head', G.visor, M.visor, [0, 0.085, 0.012], [0.19, 0.19, 0.212]);
  add('Head', G.box, M.plate, [0, 0.165, 0.16], [0.25, 0.03, 0.06], [-0.3, 0, 0]);
  for (const x of [1, -1]) { add('Head', G.cyl, M.plate, [0.185 * x, 0.06, -0.03], [0.07, 0.035, 0.07], [0, 0, Math.PI / 2]); add('Head', G.cyl, M.steel, [0.205 * x, 0.06, -0.03], [0.03, 0.012, 0.03], [0, 0, Math.PI / 2]); }
  add('Head', G.box, M.plate, [0, -0.04, 0.12], [0.2, 0.08, 0.06], [0.25, 0, 0]); add('Head', G.cyl, M.steel, [0, 0.2, -0.17], [0.04, 0.045, 0.04], [1.2, 0, 0]);
  /* blast collar rising round the jaw, rubber rim */
  add('Spine2', G.collar, M.plate, [0, 0.265, -0.01], [0.22, 0.15, 0.2]); add('Spine2', G.torus, M.rub, [0, 0.345, -0.01], [0.165, 0.15, 0.3], [Math.PI / 2, 0, 0]);
  /* torso: quilted jacket (fitted, not inflated), curved chest plate with straps + buckles, back plate with a cooling pack, groin flap */
  add('Spine2', G.cap, M.fab, [0, 0.03, 0.0], [0.225, 0.14, 0.17]); add('Spine', G.cap, M.fab, [0, -0.03, 0.01], [0.215, 0.12, 0.17]); add('Hips', G.sph, M.fab, [0, 0.03, 0.0], [0.19, 0.13, 0.15]);
  add('Spine2', G.front, M.plate, [0, -0.02, -0.05], [0.26, 0.33, 0.255]); add('Spine2', G.back, M.plate, [0, 0.01, 0.03], [0.26, 0.31, 0.235]);
  for (const y of [0.0, -0.08]) { add('Spine', G.box, M.rub, [0, y + 0.06, 0.175], [0.3, 0.028, 0.03]); for (const x of [1, -1]) add('Spine', G.box, M.steel, [0.1 * x, y + 0.06, 0.19], [0.04, 0.034, 0.012]); }
  add('Spine2', G.box, M.plate, [0, 0.05, -0.27], [0.24, 0.26, 0.08]); add('Spine2', G.box, M.rub, [0, -0.09, -0.27], [0.25, 0.03, 0.085]); add('Spine2', G.box, M.plate, [0, 0.05, -0.31], [0.2, 0.22, 0.02]); add('Spine2', G.cyl, M.steel, [0.08, 0.2, -0.29], [0.018, 0.08, 0.018]);
  add('Hips', G.front, M.plate, [0, -0.05, 0.0], [0.2, 0.26, 0.185], [0.06, 0, 0]);
  for (const sd of ['Left', 'Right']) { const x = sd === 'Left' ? 1 : -1;
    /* one layered pauldron per shoulder (plate over a rubber lip), close to the arm, not petals */
    add(sd + 'Arm', G.shell, M.rub, [0, 0.025, 0], [0.125, 0.085, 0.135], [0, 0, -0.3 * x]); add(sd + 'Arm', G.shell, M.plate, [0, 0.04, 0], [0.12, 0.09, 0.13], [0, 0, -0.3 * x]);
    seg(sd + 'Arm', sd + 'ForeArm', 0.085, M.plate, G.half, 1, 1, -0.3, -0.05); seg(sd + 'ForeArm', sd + 'Hand', 0.075, M.plate, G.half, 1, 1, -0.2);
    add(sd + 'ForeArm', G.sph, M.plate, [0, 0, 0], [0.065, 0.065, 0.065]); /* elbow cop */
    /* quilted sleeves and trouser guards, fitted to the limb, ending above the soldier's own gloves and boots */
    seg(sd + 'Arm', sd + 'ForeArm', 0.072, M.fab, G.cap, 1, 1, 0.1); seg(sd + 'ForeArm', sd + 'Hand', 0.062, M.fab, G.cap, 1, 1, -0.1, -0.05);
    seg(sd + 'UpLeg', sd + 'Leg', 0.112, M.fab, G.cap, 1, 1, 0.12, -0.02); seg(sd + 'Leg', sd + 'Foot', 0.085, M.fab, G.cap, 1, 1.05, -0.05, -0.03);
    /* legs: the soldier's own trousers/boots show; armour = thigh + shin plates, knee cop, a boot toe-cap */
    seg(sd + 'UpLeg', sd + 'Leg', 0.13, M.plate, G.half, 1, 1, -0.3, 0.03); seg(sd + 'Leg', sd + 'Foot', 0.105, M.plate, G.half, 1, 1, -0.15, 0.02);
    add(sd + 'Leg', G.shell, M.plate, [0, 0.02, 0.05], [0.085, 0.1, 0.07], [Math.PI / 2, 0, 0]); add(sd + 'Leg', G.cyl, M.steel, [0, 0.02, 0.12], [0.02, 0.01, 0.02], [Math.PI / 2, 0, 0]); }
  o.group.scale.copy(s0); o.group.scale.multiplyScalar(JUGG_S); o.juggS = true; }
function juggArmorOff(o) { if (!o || !o.juggA) return; for (const m of o.juggA) if (m.parent) m.parent.remove(m); o.juggA = null; if (o.juggS && o.group) { o.group.scale.divideScalar(JUGG_S); o.juggS = false; } }
KSFX.push(function juggLookTick() { for (const e of enemies) { if (e.jugg && !e.juggA && !e.dead) juggArmor(e); else if (!e.jugg && e.juggA) juggArmorOff(e); }
  for (const r of remoteList) { if (r.jugg && !r.juggA && !r.dead) juggArmor(r); else if (!r.jugg && r.juggA) juggArmorOff(r); }
  if (typeof avatar !== 'undefined' && avatar) { if (player.jugg && player.alive && !avatar.juggA) juggArmor(avatar); else if (!player.jugg && avatar.juggA) juggArmorOff(avatar); } });
