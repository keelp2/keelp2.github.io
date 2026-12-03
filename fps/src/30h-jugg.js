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
function botJugg(e) { if (!e || e.dead || e.jugg) return; e.jugg = true; e.hp += 500; const mi = widx('mg'); if (mi >= 0) { e.W = WEAPONS[mi]; e.mag = e.W.mag; try { setCharWeapon(e, 'mg'); } catch (er) {} } if (e.inner) e.inner.scale.multiplyScalar(1.12);
  showHint((isAlly(PLAYER_T, e) ? 'FRIENDLY' : 'ENEMY') + ' JUGGERNAUT · ' + String(e.name || '').toUpperCase(), isAlly(PLAYER_T, e) ? '#7ac4ff' : '#ff6b5a'); }
/* #170 the suit you can SEE: armour plates hung on the skeleton (so they move with every pose), on bots, online players (net flag jg), your own
   third-person body and replay ghosts. Bone-parented, upright to the body at the moment it is put on, with the bone's scale cancelled. */
const JA = {};
function juggArmor(o) { const B = o && o.bones; if (!B || o.juggA || !o.group) return; o.juggA = [];
  const mt = JA.m || (JA.m = MAT({ color: 0x3b4632, roughness: 0.58, metalness: 0.25 })), dk = JA.d || (JA.d = MAT({ color: 0x1b1e1c, roughness: 0.45, metalness: 0.45 })), vz = JA.v || (JA.v = MAT({ color: 0x0c1012, roughness: 0.08, metalness: 0.9 }));
  const G = JA.g || (JA.g = { sph: new THREE.SphereGeometry(1, 18, 12), box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 14) });
  o.group.updateMatrixWorld(true); const gq = o.group.getWorldQuaternion(new THREE.Quaternion()), bq = new THREE.Quaternion(), ws = new V3();
  const add = (bn, geo, mat, off, sc, rx = 0) => { const b = B[bn]; if (!b) return; const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.userData.jugg = true;
    const wp = new V3().setFromMatrixPosition(b.matrixWorld).add(new V3(...off).applyQuaternion(gq)); b.worldToLocal(wp); m.position.copy(wp); b.getWorldScale(ws); m.scale.set(sc[0] / ws.x, sc[1] / ws.y, sc[2] / ws.z);
    b.getWorldQuaternion(bq); m.quaternion.copy(bq.invert()).multiply(gq); if (rx) m.rotateX(rx); b.add(m); o.juggA.push(m); };
  /* #190 a hulking bomb suit: oversized helmet + full-face visor, high blast collar, slab chest/back/belly plates, groin flap, stacked pauldrons,
     limbs wrapped in overlapping armour along each bone (orientation-free, so it fits every pose), heavy boots */
  const seg = (a, b, r0, r1, mat, n = 3) => { const A = B[a], Bb = B[b]; if (!A || !Bb) return; const pa = new V3().setFromMatrixPosition(A.matrixWorld), pb = new V3().setFromMatrixPosition(Bb.matrixWorld); A.getWorldScale(ws);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, r = r0 + (r1 - r0) * t, m = new THREE.Mesh(G.sph, mat); m.castShadow = true; m.userData.jugg = true; const wp = pa.clone().lerp(pb, t); A.worldToLocal(wp); m.position.copy(wp); m.scale.set(r / ws.x, r / ws.y, r / ws.z); A.add(m); o.juggA.push(m); } };
  add('Head', G.sph, mt, [0, 0.08, -0.01], [0.215, 0.215, 0.235]); add('Head', G.box, vz, [0, 0.06, 0.17], [0.26, 0.12, 0.07]); add('Head', G.box, dk, [0, 0.135, 0.15], [0.27, 0.035, 0.08]); /* helmet, visor, brow */
  add('Neck', G.cyl, dk, [0, 0.0, 0], [0.21, 0.13, 0.21]); add('Spine2', G.cyl, mt, [0, 0.21, -0.02], [0.23, 0.1, 0.2]); /* blast collar */
  add('Spine2', G.box, mt, [0, 0.03, 0.02], [0.68, 0.54, 0.5]); add('Spine2', G.box, dk, [0, 0.03, 0.285], [0.5, 0.4, 0.06]); add('Spine2', G.box, dk, [0, 0.03, -0.27], [0.52, 0.42, 0.07]); /* chest, front + back plates */
  add('Spine', G.box, mt, [0, -0.04, 0.03], [0.58, 0.3, 0.46]); add('Spine', G.box, dk, [0, -0.06, 0.26], [0.42, 0.2, 0.05]); add('Hips', G.box, mt, [0, -0.06, 0.03], [0.5, 0.22, 0.4]); add('Hips', G.box, dk, [0, -0.22, 0.2], [0.3, 0.26, 0.05]); /* belly, hips, groin flap */
  for (const sd of ['Left', 'Right']) { add(sd + 'Arm', G.sph, mt, [0, 0.05, 0], [0.2, 0.16, 0.2]); add(sd + 'Arm', G.sph, dk, [0, 0.11, 0], [0.17, 0.08, 0.17]); /* stacked pauldron */
    seg(sd + 'Arm', sd + 'ForeArm', 0.115, 0.1, mt); seg(sd + 'ForeArm', sd + 'Hand', 0.1, 0.085, dk); add(sd + 'Hand', G.sph, dk, [0, 0, 0], [0.07, 0.07, 0.07]); /* arms + gauntlets */
    seg(sd + 'UpLeg', sd + 'Leg', 0.15, 0.125, mt, 4); add(sd + 'Leg', G.sph, dk, [0, 0, 0.06], [0.1, 0.1, 0.08]); seg(sd + 'Leg', sd + 'Foot', 0.115, 0.095, mt, 4); add(sd + 'Foot', G.box, dk, [0, -0.04, 0.05], [0.17, 0.12, 0.3]); } } /* thighs, knee cop, shins, boots */
function juggArmorOff(o) { if (!o || !o.juggA) return; for (const m of o.juggA) if (m.parent) m.parent.remove(m); o.juggA = null; }
KSFX.push(function juggLookTick() { for (const e of enemies) { if (e.jugg && !e.juggA && !e.dead) juggArmor(e); else if (!e.jugg && e.juggA) juggArmorOff(e); }
  for (const r of remoteList) { if (r.jugg && !r.juggA && !r.dead) juggArmor(r); else if (!r.jugg && r.juggA) juggArmorOff(r); }
  if (typeof avatar !== 'undefined' && avatar) { if (player.jugg && player.alive && !avatar.juggA) juggArmor(avatar); else if (!player.jugg && avatar.juggA) juggArmorOff(avatar); } });
