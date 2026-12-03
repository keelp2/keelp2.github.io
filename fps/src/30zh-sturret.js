// ---- #128 SHIELD TURRET (MW2019, 8 kills): set down a tripod GPMG with a ballistic shield on the front and man it. You keep your feet
//      planted and traverse ±75°; the gun never runs dry and barely climbs; the shield soaks most fire from the front arc.
//      45 s, or leave early with SPACE or a weapon swap. Kills are killstreak kills (they don't chain your streak).
KS_DEFS.sturret = { n: 8, name: 'SHIELD TURRET', desc: 'Deploy and man a shielded machine gun: wide arc, endless belt, frontal armour, 45 s' };
KS_ORDER.splice(KS_ORDER.indexOf('edrop') + 1, 0, 'sturret');
KS_ICON.sturret = '<svg viewBox="0 0 24 24"><g fill="currentColor"><path d="M4 6h16v8l-8 5-8-5z" opacity=".55"/><rect x="9" y="8" width="13" height="2.4" rx=".6"/><path d="M8 16 4 22h1.6l3.6-5zM16 16l4 6h-1.6l-3.6-5zM11.3 17h1.4v5h-1.4z"/></g></svg>';
KS_FEED.sturret = 'SHIELD TURRET';
const STU = { on: false, g: null, t: 0, base: 0, seat: null, saved: null, mg: -1, prevSp: false };
const _stSup = supportStart; supportStart = function () { if (SURV.support[0] === 'sturret' && supOn() && player.alive && game.state === 'play' && !PRED.on) { if (SURV.open) closeBuy(); if (STU.on) return; SURV.support.shift(); return sturretStart(); } return _stSup(); };
function sturretModel() { const g = new THREE.Group(), piv = new THREE.Group(); g.add(piv); g.userData.piv = piv;
  const steel = new THREE.MeshStandardMaterial({ color: 0x4a4f45, metalness: 0.7, roughness: 0.45 }), dark = new THREE.MeshStandardMaterial({ color: 0x23251f, metalness: 0.6, roughness: 0.5 });
  for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.5, l = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 1.0, 6), dark); l.position.set(Math.sin(a) * 0.3, 0.42, Math.cos(a) * 0.3); l.rotation.set(Math.cos(a) * 0.62, 0, -Math.sin(a) * 0.62); g.add(l); }
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.5, 10), steel); col.position.y = 0.95; g.add(col);
  try { const gun = buildGun('mg', {}, false).g; gun.rotation.y = Math.PI; gun.scale.setScalar(1.15); gun.position.set(0, 1.28, 0.15); piv.add(gun); g.userData.gun = gun; } catch (e) {}
  const plate = (w, h, x, y, z, ry = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.03), steel); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; piv.add(m); return m; };
  plate(1.0, 0.62, 0, 0.98, -0.45); /* main plate, below the sight line */ plate(0.16, 0.5, -0.44, 1.5, -0.47); plate(0.16, 0.5, 0.44, 1.5, -0.47); plate(1.04, 0.09, 0, 1.76, -0.48); /* armoured window frame */
  plate(0.34, 0.7, -0.62, 1.05, -0.36, 0.5); plate(0.34, 0.7, 0.62, 1.05, -0.36, -0.5); /* angled wings */
  for (const x of [-0.3, 0, 0.3]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.012, 8), dark); r.rotation.x = Math.PI / 2; r.position.set(x, 1.12, -0.47); piv.add(r); }
  return g; }
function sturretStart() {
  const y = player.yaw, fx = -Math.sin(y), fz = -Math.cos(y); STU.seat = new V3(player.pos.x, player.pos.y, player.pos.z); STU.base = y; STU.t = 45; STU.on = true;
  const g = STU.g = sturretModel(); g.position.set(player.pos.x + fx * 0.75, player.pos.y, player.pos.z + fz * 0.75); g.rotation.y = y; scene.add(g);
  STU.mg = widx('mg'); STU.saved = { carry: carry.slice(), cur: wst.cur, inv: inv[STU.mg] ? Object.assign({}, inv[STU.mg]) : null };
  carry = [STU.mg, carry[1], carry[2]]; inv[STU.mg] = { mag: 200, res: 0 }; try { rebuildViewmodels(); } catch (e) {} switchTo(STU.mg); wst.switchT = 0.5; try { renderSlots(); } catch (e) {}
  sfx.play('slide'); sfx.play('pickup'); showMsg('SHIELD TURRET', 'SPACE or swap weapons to leave · 45 s', 1.6); STU.prevSp = true;
}
function sturretEnd() { if (!STU.on) return; STU.on = false; player.mounted = false;
  if (STU.g) { const g = STU.g; STU.g = null; let k = 0; KSFX.push(function stGone(dt) { k += dt; g.position.y -= dt * (k > 1 ? 1.5 : 0); if (k > 2.2) { scene.remove(g); return false; } return true; }); }
  const S = STU.saved; STU.saved = null; if (S) { carry = S.carry; if (S.inv) inv[STU.mg] = S.inv; else delete inv[STU.mg]; try { rebuildViewmodels(); } catch (e) {} if (player.alive) switchTo(carry.includes(S.cur) ? S.cur : carry[0]); try { renderSlots(); } catch (e) {} }
}
function sturretTick(dt) {
  if (!STU.on) return;
  if (!player.alive || game.state !== 'play') return sturretEnd();
  STU.t -= dt; const sp = !!keys.Space; if ((sp && !STU.prevSp) || STU.t <= 0 || (wst.cur !== STU.mg && wst.switchT <= 0)) { if (STU.t <= 0) showHint('SHIELD TURRET EXPIRED', '#ffcf6b'); return sturretEnd(); } STU.prevSp = sp;
  player.pos.x = STU.seat.x; player.pos.z = STU.seat.z; player.vel.x = player.vel.z = 0; player.mounted = true; player.sprinting = false;
  let d = player.yaw - STU.base; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) > 1.31) player.yaw = STU.base + Math.sign(d) * 1.31;
  if (STU.g) STU.g.userData.piv.rotation.y = player.yaw - STU.base; if (STU.g && STU.g.userData.gun) STU.g.userData.gun.visible = false;
  const s = inv[STU.mg]; if (s) { s.mag = 200; wst.reloading = false; }
  const el = $('sturhud') || (() => { const e = document.createElement('div'); e.id = 'sturhud'; e.style.cssText = 'position:absolute;left:50%;bottom:150px;transform:translateX(-50%);font-family:var(--hf);color:#fff;letter-spacing:.14em;font-size:12px;text-shadow:0 1px 2px #000;white-space:nowrap'; $('hud').appendChild(e); return e; })();
  el.style.display = STU.on ? '' : 'none'; setHTML(el, `SHIELD TURRET · ${Math.ceil(STU.t)} s · SPACE TO LEAVE`);
}
KSFX.push(function stLoop(dt) { try { sturretTick(dt); } catch (e) {} const el = $('sturhud'); if (el && !STU.on && el.style.display !== 'none') el.style.display = 'none'; return true; });
{ const _dp = damagePlayer; damagePlayer = function (d, from, attacker, head) { /* the shield soaks most of what comes from the front arc */
    if (STU.on && from && STU.g && player.alive) { const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw), dx = from.x - player.pos.x, dz = from.z - player.pos.z, L = Math.hypot(dx, dz) || 1;
      if ((dx * fx + dz * fz) / L > 0.45 && L > 1.2) { d *= 0.12; try { const sp = STU.g.position; sparks.burst(sp.x + fx * -0.3, sp.y + 1.1, sp.z + fz * -0.3, 6, 3, 1, 0.9, 0.6, 0.3, 0.3); sfx.play('ric', { vol: 0.5 }); } catch (e) {} } }
    return _dp.call(this, d, from, attacker, head); }; }
{ const _f1 = fire; fire = function () { if (STU.on && wst.cur === STU.mg) { const k0 = game.ksKind; game.ksKind = 'sturret'; try { return _f1.apply(this, arguments); } finally { game.ksKind = k0; } } return _f1.apply(this, arguments); }; }
function sturretReset() { if (STU.g) scene.remove(STU.g); STU.g = null; STU.on = false; STU.saved = null; }
