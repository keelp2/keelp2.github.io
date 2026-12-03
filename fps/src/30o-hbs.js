// ---- HEARTBEAT SENSOR (MW2019 tactical): press the tactical key to raise a hand-held scanner in the left hand. While it's up you can't fire;
//      its green screen pulses every 2 s and shows enemies within 30 m in a 90° cone in front of you (GHOST hides you from enemy sensors).
//      A 30 s battery per life. Some bots carry one and turn toward whatever it shows.
EQUIP.hbs = { slot: 'tactical', name: 'HEARTBEAT SENSOR', short: 'HEARTBEAT', desc: 'Raise a scanner: every 2 s it shows enemies within 30 m in front of you. 30 s battery per life; no firing while it\'s up. Ghost hides from it.', use: true };
UNLOCK.hbs = 7;
const HB = { on: false, bat: 1, pulse: 0, blips: [], up: 0, mesh: null, cv: null, ctx: null, tex: null, alive: false };
function hbsMesh() { if (HB.mesh) return HB.mesh; const g = new THREE.Group(), M = (c, r = 0.6, m = 0.2) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.115, 0.022), M(0x2b2f2a, 0.7)); g.add(body);
  const bez = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.07, 0.004), M(0x111311, 0.4)); bez.position.set(0, 0.016, 0.012); g.add(bez);
  HB.cv = document.createElement('canvas'); HB.cv.width = HB.cv.height = 128; HB.ctx = HB.cv.getContext('2d'); HB.tex = new THREE.CanvasTexture(HB.cv);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.058, 0.062), new THREE.MeshBasicMaterial({ map: HB.tex, toneMapped: false })); scr.position.set(0, 0.016, 0.0145); g.add(scr);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.005, 0.05, 8), M(0x161816, 0.5)); ant.position.set(0.026, 0.078, 0); g.add(ant);
  for (const y of [-0.03, -0.045]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.004, 10), M(0x5a6150, 0.5)); b.rotation.x = Math.PI / 2; b.position.set(-0.014 + (y < -0.04 ? 0.028 : 0), y, 0.012); g.add(b); }
  const glove = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.05, 0.05), M(0x3b3428, 0.95, 0)); glove.position.set(0.004, -0.06, -0.012); g.add(glove); /* the gloved left hand gripping its base */
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.14, 10), M(0x5b5a44, 0.95, 0)); cuff.rotation.set(1.25, 0, 0.35); cuff.position.set(-0.02, -0.1, 0.05); g.add(cuff);
  g.visible = false; vmScene.add(g); return HB.mesh = g; }
function hbsKind() { try { return eqKind('tactical') === 'hbs'; } catch (e) { return false; } }
function eqUse(kind) { if (kind === 'hbs') return hbsToggle(); if (kind === 'stim') return stimUse(); return false; }
function hbsToggle() { if (!player.alive) return false; if (HB.bat <= 0) { showHint('HEARTBEAT SENSOR · BATTERY DEAD', '#ff6b5a'); return false; } HB.on = !HB.on; if (HB.on) { wst.reloading = false; HB.pulse = 0.35; } sfx.play('switch'); return true; }
function hbsScan() { const out = [], fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
  for (const e of enemies) { if (e.dead || e.prop !== undefined || (typeof isAlly === 'function' && isAlly(PLAYER_T, e))) continue; const dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z, d = Math.hypot(dx, dz); if (d > 30 || d < 0.5) continue; if ((dx * fx + dz * fz) / d < Math.SQRT1_2) continue; out.push({ dx, dz, d }); }
  return out; }
function hbsDraw() { const c = HB.ctx, W = 128; if (!c) return; c.fillStyle = '#041208'; c.fillRect(0, 0, W, W); const ox = 64, oy = 118, R = 104;
  c.strokeStyle = 'rgba(80,255,120,.28)'; c.lineWidth = 1; for (const k of [1, 2, 3]) { c.beginPath(); c.arc(ox, oy, R * k / 3, -Math.PI * 0.75, -Math.PI * 0.25); c.stroke(); }
  c.beginPath(); c.moveTo(ox, oy); c.lineTo(ox + Math.cos(-Math.PI * 0.75) * R, oy + Math.sin(-Math.PI * 0.75) * R); c.moveTo(ox, oy); c.lineTo(ox + Math.cos(-Math.PI * 0.25) * R, oy + Math.sin(-Math.PI * 0.25) * R); c.stroke();
  const ph = 1 - HB.pulse / 2; if (ph < 0.5) { c.strokeStyle = `rgba(120,255,150,${0.7 * (1 - ph * 2)})`; c.lineWidth = 2; c.beginPath(); c.arc(ox, oy, R * ph * 2, -Math.PI * 0.75, -Math.PI * 0.25); c.stroke(); }
  const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw), rx = -fz, rz = fx;
  for (const b of HB.blips) { const a = Math.max(0, 1 - b.age / 2.2); if (a <= 0) continue; const f = (b.dx * fx + b.dz * fz) / 30, s = (b.dx * rx + b.dz * rz) / 30; c.fillStyle = `rgba(150,255,170,${a})`; c.shadowColor = '#7fff9a'; c.shadowBlur = 8; c.beginPath(); c.arc(ox - s * R, oy - f * R, 4.5, 0, 7); c.fill(); c.shadowBlur = 0; }
  c.fillStyle = 'rgba(120,255,150,.85)'; c.font = '10px monospace'; c.fillText('30m', 4, 12); c.fillText(Math.ceil(HB.bat * 100) + '%', 96, 12); c.fillRect(4, 16, 120 * HB.bat, 2);
  HB.tex.needsUpdate = true; }
function hbsTick(dt) { const m = hbsMesh(); if (game.state === 'play') try { pradBots(dt); } catch (er) {}
  if (!player.alive || game.state !== 'play') { if (!player.alive && HB.alive) { HB.bat = 1; HB.on = false; HB.blips = []; } HB.alive = player.alive; HB.up = 0; m.visible = false; return; } HB.alive = true;
  if (HB.on && (!hbsKind() || ng.on || game.fin || SURV.tgt || PRED.on)) HB.on = false;
  HB.up = clamp(HB.up + (HB.on ? dt : -dt) * 5, 0, 1); m.visible = HB.up > 0.01;
  if (HB.on) { HB.bat = Math.max(0, HB.bat - dt / 30); if (HB.bat <= 0) { HB.on = false; showHint('HEARTBEAT SENSOR · BATTERY DEAD', '#ff6b5a'); }
    if ((HB.pulse -= dt) <= 0) { HB.pulse = 2; for (const b of HB.blips) b.age = Math.max(b.age, 2); HB.blips = HB.blips.filter(b => b.age < 2.2).concat(hbsScan().map(b => ({ ...b, age: 0 }))); sfx.play('cd', { vol: 0.12 }); } }
  for (const b of HB.blips) b.age += dt;
  if (m.visible) { const k = 1 - (1 - HB.up) ** 3, bob = Math.sin(player.bob || 0) * 0.006; m.position.set(-0.095 + 0.02 * (1 - k), -0.075 - 0.2 * (1 - k) + bob, -0.27); m.rotation.set(0.5, 0.3, 0.08); m.scale.setScalar(0.62); hbsDraw(); }
  hbsBots(dt); }
/* bots that carry a sensor check it every 2 s and turn toward the player if it shows them (Ghost hides you) */
function hbsBots(dt) { if (MP.active || !player.alive) return; HB.botT = (HB.botT || 0) - dt; if (HB.botT > 0) return; HB.botT = 2; if (hasPerk('ghost')) return;
  for (const e of enemies) { if (e.dead || !e.bot || !e.hbs || isAlly(PLAYER_T, e) || e.target === PLAYER_T && e.visible) continue; const dx = player.pos.x - e.pos.x, dz = player.pos.z - e.pos.z, d = Math.hypot(dx, dz); if (d > 30) continue; if (Math.abs(angDiff(e.yaw, Math.atan2(dx, dz))) > Math.PI / 4) continue;
    e.lastKnown.set(player.pos.x, player.pos.y, player.pos.z); e.investigate = e.lastKnown.clone(); e.alertT = Math.max(e.alertT || 0, 3); } }
