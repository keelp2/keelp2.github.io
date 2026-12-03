// ---- BALLISTIC VESTS (MW3 support streak, 8 kills): drop a bag of body armour at your feet. You and your teammates (bots too) who walk
//      over it put on a vest: +50% health until death, and a plate carrier shows on the model. Enemy bots can't use your bag.
KS_DEFS.vest = { n: 8, name: 'BALLISTIC VESTS', desc: 'Drop a bag of body armour: you and teammates who grab a vest get +50% health until death' };
KS_ORDER.splice(KS_ORDER.indexOf('air3'), 0, 'vest');
KS_ICON.vest = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M7 2h3l2 2 2-2h3l3 4-2 3v12H6V9L4 6zM9 11h6v2H9zm0 4h6v2H9z"/></svg>';
KS_FEED.vest = 'BALLISTIC VESTS';
const VESTS = [];
function vestMesh() { const g = new THREE.Group(), bagM = new THREE.MeshStandardMaterial({ color: 0x4b5235, roughness: 0.9 }), bag = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.42, 0.55), bagM); bag.position.y = 0.21; g.add(bag);
  const strapM = new THREE.MeshStandardMaterial({ color: 0x22251c, roughness: 0.8 }); for (const x of [-0.25, 0.25]) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.44, 0.57), strapM); s.position.set(x, 0.21, 0); g.add(s); }
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.42), new THREE.MeshStandardMaterial({ color: 0x3a3d33, roughness: 0.7 })); plate.position.set(0.12, 0.45, 0); plate.rotation.z = 0.15; g.add(plate);
  const lbl = makeNameTag('VESTS', '#7ac4ff'); lbl.position.y = 1.0; lbl.scale.multiplyScalar(0.55); g.add(lbl); return g; }
function vestOn(o) { /* a plate carrier over the torso of a bot */ if (!o || !o.inner || o.vestMesh) return; const m = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.5, 0.32), new THREE.MeshStandardMaterial({ color: 0x3c4130, roughness: 0.85 })); m.position.set(0, 1.28 / (o.s || 1), 0.0); m.scale.setScalar(1 / (o.s || 1)); o.inner.add(m); o.vestMesh = m; }
function vestDrop(at, team) { const g = vestMesh(), y = TH(at.x, at.z); g.position.set(at.x, y, at.z); scene.add(g); const V = { g, x: at.x, z: at.z, y, team, t: 60, used: new Set() }; VESTS.push(V);
  showMsg('BALLISTIC VESTS', 'Walk over the bag to put on body armour', 1.6); sfx.play('slide', { vol: 0.6 }); sfx.play('switch');
  (game.ksMarks || (game.ksMarks = [])).push(V.mk = { x: at.x, z: at.z, col: '#7ac4ff', t: 'VESTS' }); }
function vestGive(who) { if (who === 'me') { if (player.vest) return false; const add = Math.round(player.maxHp * 0.5); player.vest = true; player.maxHp += add; player.hp += add; player.regenCap = player.maxHp; showHint('BALLISTIC VEST ON · +50% HEALTH', '#7ac4ff'); sfx.play('pickup'); return true; }
  if (who.vest) return false; who.vest = true; const add = Math.round((who.maxHp || who.hp || 100) * 0.5); who.hp += add; if (who.maxHp) who.maxHp += add; vestOn(who); return true; }
function vestTick(dt) { if (player.vest && !player.alive) player.vest = false;
  for (const V of VESTS.slice()) { V.t -= dt; if (V.t <= 0 || game.state === 'menu' || game.state === 'mpover' || !world) { scene.remove(V.g); game.ksMarks = (game.ksMarks || []).filter(m => m !== V.mk); VESTS.splice(VESTS.indexOf(V), 1); continue; }
    V.g.rotation.y += dt * 0.4;
    if (player.alive && !V.used.has('me') && Math.hypot(player.pos.x - V.x, player.pos.z - V.z) < 1.4 && Math.abs(player.pos.y - V.y) < 2.5 && vestGive('me')) V.used.add('me');
    for (const e of enemies) { if (e.dead || !e.bot || !isAlly(PLAYER_T, e) || e.vest) continue; const d = Math.hypot(e.pos.x - V.x, e.pos.z - V.z);
      if (d < 1.4) vestGive(e); else if (d < 18 && !(e.state === 'engage' && e.visible && e.target) && !e.vestGo) { e.vestGo = true; e.investigate = new V3(V.x, V.y, V.z); e.repathT = 0; } } } }
function vestReset() { for (const V of VESTS) scene.remove(V.g); VESTS.length = 0; player.vest = false; }
const _vestSup = supportStart; supportStart = function () { if (SURV.support[0] === 'vest' && supOn() && player.alive && game.state === 'play') { SURV.support.shift(); vestDrop(player.pos.clone().add(new V3(Math.sin(player.yaw) * -1.2, 0, Math.cos(player.yaw) * -1.2)), 0); return; } return _vestSup(); };
