// ---- SNAPSHOT GRENADE (MW2019 tactical): on landing it fires a scanning flash; every enemy within 12 m is outlined in red through walls
//      for 2.5 s and pinged on your team's radar. A bot's snapshot tells its whole team where you are.
EQUIP.snap = { slot: 'tactical', name: 'SNAPSHOT GRENADE', short: 'SNAPSHOT', desc: 'Lands and takes an X-ray snapshot: enemies within 12 m are outlined through walls for 2.5 s and pinged on your radar.', fuse: 0.9, impact: true };
UNLOCK.snap = 5;
const SNAPS = [];
let _snapTex = null;
function snapTex() { if (_snapTex) return _snapTex; const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d');
  g.shadowColor = '#ff2a1a'; g.shadowBlur = 10; g.fillStyle = 'rgba(255,70,50,.85)';
  g.beginPath(); g.arc(32, 18, 10, 0, 7); g.fill(); /* head */
  g.beginPath(); g.moveTo(16, 32); g.lineTo(48, 32); g.lineTo(52, 70); g.lineTo(44, 72); g.lineTo(42, 120); g.lineTo(34, 120); g.lineTo(32, 80); g.lineTo(30, 120); g.lineTo(22, 120); g.lineTo(20, 72); g.lineTo(12, 70); g.closePath(); g.fill(); /* torso, arms and legs */
  _snapTex = new THREE.CanvasTexture(c); _snapTex.colorSpace = THREE.SRGBColorSpace; return _snapTex; }
function snapMark(e, dur = 2.5) { const old = SNAPS.find(s => s.e === e); if (old) { old.t = dur; return; }
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: snapTex(), depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending })); sp.renderOrder = 999; const h = (e.h || 1.75) * (e.s || 1); sp.scale.set(h * 0.5, h, 1); scene.add(sp); SNAPS.push({ e, sp, t: dur, h }); }
function snapBang(p, owner) { const sp = spatial(p); sfx.play('snap', Object.assign({ vol: 1 }, sp));
  { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); m.position.copy(p); fx.add(m); SNAPS.push({ ring: m, t: 0.45, t0: 0.45 }); } /* the scanning flash sweeps out to 12 m */
  try { sparks.burst(p.x, p.y + 0.1, p.z, 10, 2, 0.75, 0.9, 1, 0.2, 0.5); } catch (e) {}
  const mine = owner === 'player' || (MP.active && owner === MP.myId), ownerTeam = mine ? PLAYER_T : owner;
  if (mine) { let n = 0; for (const e of enemies) { if (e.dead || isAlly(PLAYER_T, e)) continue; if (Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < 12 && Math.abs(e.pos.y - p.y) < 6) { snapMark(e); try { pingAt(e.pos.x, e.pos.y + 1.9, e.pos.z, e); } catch (er) {} n++; } }
    if (typeof remoteList !== 'undefined') for (const r of remoteList) { if (!r || r.dead || !r.pos || isAlly(PLAYER_T, r)) continue; if (Math.hypot(r.pos.x - p.x, r.pos.z - p.z) < 12) { snapMark(r); n++; } }
    showHint(n ? 'SNAPSHOT · ' + n + (n > 1 ? ' ENEMIES' : ' ENEMY') + ' SPOTTED' : 'SNAPSHOT · NOTHING IN RANGE', n ? '#ff6b5a' : '#ffcf6b'); return; }
  if (owner && owner.bot && player.alive && !isAlly(PLAYER_T, owner) && Math.hypot(player.pos.x - p.x, player.pos.z - p.z) < 12 && Math.abs(player.pos.y - p.y) < 6) { /* you were caught: the bot's whole team knows */
    for (const e of enemies) if (!e.dead && e.bot && isAlly(owner, e)) { e.lastKnown.set(player.pos.x, player.pos.y, player.pos.z); e.investigate = e.lastKnown.clone(); e.alertT = Math.max(e.alertT || 0, 4); }
    showHint('SNAPSHOT · YOU\'VE BEEN SPOTTED', '#ff6b5a'); hud.flashT = Math.max(hud.flashT || 0, 0); }
  for (const e of enemies) if (!e.dead && e !== owner && owner && owner.bot && !isAlly(owner, e) && e.bot && Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < 12) { for (const m of enemies) if (!m.dead && m.bot && isAlly(owner, m)) { m.lastKnown.copy(e.pos); m.investigate = e.pos.clone(); } if (isAlly(PLAYER_T, e)) {} } }
function snapTick(dt) { for (let i = SNAPS.length - 1; i >= 0; i--) { const s = SNAPS[i]; s.t -= dt;
    if (s.ring) { const k = 1 - s.t / s.t0; s.ring.scale.setScalar(0.3 + 11.7 * k); s.ring.material.opacity = 0.45 * (1 - k); if (s.t <= 0) { fx.remove(s.ring); s.ring.geometry.dispose(); s.ring.material.dispose(); SNAPS.splice(i, 1); } continue; }
    const e = s.e, gone = s.t <= 0 || !e || e.dead || !e.pos || game.state === 'menu'; if (gone) { scene.remove(s.sp); s.sp.material.dispose(); SNAPS.splice(i, 1); continue; }
    s.sp.position.set(e.pos.x, e.pos.y + s.h * 0.5, e.pos.z); s.sp.material.opacity = Math.min(1, s.t * 2) * (0.75 + 0.25 * Math.sin(game.time * 18)); } }
