// ---- #183 EVERYTHING YOU DO SHOWS ON YOUR BODY (CoD third person): other players, bots, your third-person view and every replay see
//      a character aim down sights (gun up to the eye), reload (gun rolled, support hand to the magazine, down to the pouch and back),
//      wind up and throw a grenade, bash / stab, sprint (gun canted low), inspect, kneel to plant / defuse / revive, pop a stim, and hold
//      a tablet (gun slung) while calling in or piloting a killstreak. Actions travel as a small bit field: `ac` on the network state,
//      index 11 in replay frames. Phases are timed locally from when each bit turned on (or off, for the grenade release).
const AC = { RL: 1, TH: 2, ML: 4, TB: 8, KN: 16, SP: 32, IN: 64, US: 128, PR: 256 };
function myActBits() { let b = 0; const P = player; if (!P || !P.alive) return 0;
  try { if (wst.reloading) b |= AC.RL; } catch (e) {}
  try { if (ng.on && !(ng.throwT > 0)) b |= AC.TH; } catch (e) {}
  try { if (wst.swingT > 0 || wst.quick) b |= AC.ML; } catch (e) {}
  try { if (SURV.tgt || PRED.on || DR.on || GS.on) b |= AC.TB; } catch (e) {}
  try { const S = OBJ.sd; if ((S && (S.plantP > 0 || S.defuseP > 0)) || DM.plantP > 0 || DM.defuseP > 0 || CY.plantP > 0 || CY.defP > 0 || (P.revK || 0) > 0.4) b |= AC.KN; } catch (e) {}
  try { if (P.sprinting) b |= AC.SP; } catch (e) {}
  try { if (wst.inspT > 0) b |= AC.IN; } catch (e) {}
  try { if (STIM.t > 0 || HB.on) b |= AC.US; } catch (e) {}
  if ((P.prone || 0) > 0.5 || P.diving) b |= AC.PR; /* #194 */
  return b; }
function botActBits(e) { let b = 0; if (!e || e.dead) return 0;
  if (e.reloadT > 0) b |= AC.RL; if (e._thT && game.time - e._thT < 0.3) b |= AC.TH; if (e.plantT > 0 || e.defuseT > 0) b |= AC.KN; return b; }
const botAds = e => !e.dead && !(e.reloadT > 0) && !(e.W && e.W.melee) && (e.visible && e.target && (e.aimT > 0 || e.state === 'engage' || e.seeT > 0.3) || game.time - (e._shotT || -9) < 0.8) ? 1 : 0; /* #291b: up on the sights whenever it is fighting, like a player, not only in the 'engage' state */
{ const P = Enemy.prototype; for (const k of ['throwNade', 'throwKnife']) { const _f = P[k]; if (_f) P[k] = function () { this._thT = game.time; return _f.apply(this, arguments); }; }
  const _sh = P.shoot; if (_sh) P.shoot = function () { this._shotT = game.time; return _sh.apply(this, arguments); }; }
const isAvatar = o => { try { return o === avatar; } catch (e) { return false; } };
function actSrc(o) { if (o._acForce) return o._acForce; if (isAvatar(o)) return [myActBits(), wst.ads];
  if (o.isRemote) return [o.acBits | 0, o.lastAd || 0];
  if (o instanceof Enemy) return [botActBits(o), botAds(o)];
  if (o.acBits !== undefined) return [o.acBits | 0, o.acAds || 0]; /* replay ghosts */
  return null; }
const _acV = new V3(), _acW = new V3(), _acF = new V3(), _acR = new V3(), _acP = new V3();
function tabletMesh() { const g = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.23, 0.022), new THREE.MeshStandardMaterial({ color: 0x4a5048, roughness: 0.55, metalness: 0.3 }));
  const s = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.19), new THREE.MeshBasicMaterial({ color: 0x7dffa8, toneMapped: false })); g.add(b, s); s.position.z = -0.0095; s.rotation.y = Math.PI; g.userData.noRec = true; return g; }
/* called at the top of animChar: undo last frame's offsets, update the action weights and phases, kneel when needed */
function charActBegin(o, dt) { const g = o.gunHolder;
  if (o._acB && g) { g.position.copy(o._acB[0]); g.rotation.copy(o._acB[1]); g.visible = true; } o._acB = null;
  if (o._acI) { o.inner.position.copy(o._acI[0]); o.inner.rotation.copy(o._acI[1]); o._acI = null; }
  const src = actSrc(o); if (!src) { o._acOn = false; return; } o._acOn = true; const [bits, ads] = src;
  const K = o._ak || (o._ak = { ads: 0, rl: 0, th: 0, ml: 0, tb: 0, kn: 0, sp: 0, in: 0, us: 0, pr: 0, clk: 0, rise: {}, fall: {}, prev: 0 }); K.clk += dt;
  const ch = bits ^ K.prev; for (const n in AC) { const v = AC[n]; if (ch & v) { if (bits & v) K.rise[n] = K.clk; else K.fall[n] = K.clk; } } K.prev = bits;
  const d = (k, on, r = 10) => { K[k] = damp(K[k], on ? 1 : 0, r, dt); };
  /* sprint: from the bit, or (bots / ghosts) from how fast the body really moves */
  const spd = Math.hypot(o._vx || 0, o._vz || 0), spr = (bits & AC.SP) || (!isAvatar(o) && !o.isRemote && spd > 5.9);
  d('ads', ads > 0.5 && !(bits & (AC.RL | AC.TB | AC.KN | AC.SP)), 12); d('rl', bits & AC.RL, 9); d('ml', bits & AC.ML, 14); d('tb', bits & AC.TB, 7); d('kn', bits & AC.KN, 7); d('sp', spr && !(bits & (AC.RL | AC.TB)), 8); d('in', bits & AC.IN, 6); d('us', bits & AC.US, 8); d('pr', bits & AC.PR, 6);
  const thOn = bits & AC.TH, relT = K.fall.TH !== undefined ? K.clk - K.fall.TH : 9; d('th', thOn || relT < 0.4, 12);
  K.thP = thOn ? Math.min(1, (K.clk - (K.rise.TH || 0)) / 0.3) * 0.45 : 0.45 + 0.55 * clamp(relT / 0.4, 0, 1);
  const W = WEAPONS.find(w => w.id === o.weaponId); K.rlP = clamp((K.clk - (K.rise.RL || 0)) / clamp(W && W.reload ? W.reload : 2.2, 1, 4), 0, 1); K.mlP = clamp((K.clk - (K.rise.ML || 0)) / 0.45, 0, 1);
  if (K.kn > 0.01 || K.pr > 0.01) { o._acCk = o.crouchK || 0; o.crouchK = K.pr > 0.3 ? 0 : Math.max(o.crouchK || 0, K.kn); } } /* prone: legs straight, not a crouch in mid-air */
/* before the arms' IK: move the gun */
function charActPre(o, dt) { const g = o.gunHolder, K = o._ak; if (!o._acOn || !g || !K || (o.gun && o.gun.shieldMesh)) return;
  o._acB = [g.position.clone(), g.rotation.clone()]; const s = o.rsign || 1, p = g.position, r = g.rotation;
  const low = Math.max(K.tb, K.kn, K.us * 0.8, K.th * 0.6), a = K.ads * (1 - low), sp = K.sp * (1 - K.ads), knife = o.gun && !o.gun.forePt;
  r.x += 0.95 * low; p.y -= 0.12 * low; p.x += 0.05 * s * low;
  p.y += 0.11 * a; p.x -= 0.09 * s * a; p.z += 0.03 * a; r.y += 0.22 * s * a; /* gun to the eye, stock in the shoulder */
  r.x += 0.55 * sp; r.z += 0.35 * s * sp; r.y -= 0.25 * s * sp; p.y -= 0.06 * sp; /* sprint: canted low across the body */
  r.x += 0.3 * K.rl; r.z -= 0.55 * s * K.rl; p.y -= 0.03 * K.rl; p.x -= 0.04 * s * K.rl; /* reload: rolled to show the mag well */
  r.z += 0.9 * s * K.in; r.y += 0.5 * s * K.in; r.x -= 0.15 * K.in; /* inspect */
  { const m = Math.sin(Math.PI * K.mlP) * K.ml; if (knife) { r.x += 1.2 * m; p.z += 0.25 * m; } else { p.z += 0.28 * m; r.x -= 0.35 * m; r.y += 0.4 * s * m; } } /* stab / rifle bash */
  { const k = clamp(1 - (game.time - (o.lastFired === undefined ? -99 : o.lastFired)) / 0.09, 0, 1); p.z -= 0.035 * k; r.x -= 0.06 * k; } /* recoil */
  if (K.tb > 0.6) g.visible = false; /* slung while the tablet is out */
  if (K.tb > 0.05) { if (!o._tab) { o._tab = tabletMesh(); o.inner.add(o._tab); } o._tab.visible = K.tb > 0.5; o._tab.position.set(0, 1.18 - 0.08 * (1 - K.tb), 0.34); o._tab.rotation.set(-0.85, 0, 0); } else if (o._tab) o._tab.visible = false;
  if (K.pr > 0.01) { /* #194 PRONE: the whole body lies on its belly along the view, head where the player's head is, rifle shouldered just off the ground */
    const k = smooth(0, 1, K.pr), I = o.inner; o._acI = [I.position.clone(), I.rotation.clone()];
    I.rotation.x += Math.PI / 2 * k; I.position.z -= 1.15 * k; I.position.y += 0.12 * k;
    p.lerp(_acV.set(0.1 * s, 1.5, -0.07), k); r.x -= Math.PI / 2 * k; r.y *= 1 - k; r.z *= 1 - k; }
  o.group.updateMatrixWorld(true); }
/* after the arms' IK: hands that leave the gun */
function charActPost(o, dt) { const K = o._ak, g = o.gunHolder; if (!o._acOn || !K || !g || !o.bones || (o.gun && o.gun.shieldMesh)) return;
  const s = o.rsign || 1, L = (x, y, z, v = _acV) => o.inner.localToWorld(v.set(x * s, y, z)), yaw = o.group.rotation.y;
  _acF.set(Math.sin(yaw), 0, Math.cos(yaw)); _acR.set(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(s); const pole = _acP.set(0, -1, 0).addScaledVector(_acR, -0.8);
  const fore = o.gun && o.gun.forePt ? o.gun.forePt.getWorldPosition(_acW).clone() : null, blend = (t, w) => { if (!fore) return t; return fore.clone().lerp(t, w); };
  if (K.tb > 0.5 && o._tab) { o._tab.updateMatrixWorld(true); const l = o._tab.localToWorld(new V3(-0.15, -0.03, -0.012)), r = o._tab.localToWorld(new V3(0.15, -0.03, -0.012)); ikArm(o, 'Left', s > 0 ? l : r, pole); ikArm(o, 'Right', s > 0 ? r : l, _acP.clone().set(0, -1, 0).addScaledVector(_acR, 0.8)); return; }
  if (K.kn > 0.3) { ikArm(o, 'Left', blend(L(-0.05, 0.42 + Math.sin(K.clk * 9) * 0.03, 0.48).clone(), K.kn), pole); return; } /* working the keypad / on a teammate */
  if (K.th > 0.05) { const q = K.thP, wind = L(-0.22, 1.62, -0.22).clone(), rel = L(-0.05, 1.55, 0.6).clone(), end = L(-0.1, 1.1, 0.32).clone();
    const t = q <= 0.45 ? (fore || end).clone().lerp(wind, smooth(0, 0.45, q)) : q < 0.75 ? wind.lerp(rel, smooth(0.45, 0.75, q)) : rel.lerp(end, smooth(0.75, 1, q)); ikArm(o, 'Left', blend(t, K.th), pole); return; }
  if (K.rl > 0.05 && fore) { const grip = o.gun.gripPt ? o.gun.gripPt.getWorldPosition(new V3()) : fore.clone(), mag = grip.lerp(fore, 0.4).add(new V3(0, -0.09, 0)), pouch = L(-0.15, 0.98, 0.12).clone(), p = K.rlP;
    const t = p < 0.15 ? fore.clone().lerp(mag, smooth(0, 0.15, p)) : p < 0.4 ? mag.clone().lerp(pouch, smooth(0.15, 0.4, p)) : p < 0.6 ? pouch.clone().lerp(mag, smooth(0.4, 0.6, p)) : p < 0.78 ? mag.clone().add(new V3(0, 0.03 * Math.sin((p - 0.6) / 0.18 * Math.PI), 0)) : mag.clone().lerp(fore, smooth(0.78, 1, p));
    ikArm(o, 'Left', blend(t, K.rl), pole); return; }
  if (K.us > 0.3) ikArm(o, 'Left', blend(L(-0.02, 1.3, 0.3).clone(), K.us), pole); }
{ const _a = animChar; animChar = function (o) { try { return _a.apply(this, arguments); } finally { if (o && o._acCk !== undefined) { o.crouchK = o._acCk; o._acCk = undefined; } } }; }
