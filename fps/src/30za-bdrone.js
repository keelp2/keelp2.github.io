// ---- BOMB DRONE (MW2023-style, 5 kills): fly a small quad-rotor carrying a charge from its grainy camera feed, then fire to detonate it
//      (it also goes off on contact with an enemy, or when its 20 s battery runs flat). Reuses the recon drone's flight model and overlay.
//      Enemy bots on a 5-kill life send one at you: it buzzes in at head height and can be shot down.
KS_DEFS.bdrone = { n: 5, name: 'BOMB DRONE', desc: 'Fly a quad-rotor with a charge strapped under it; fire to detonate it on the enemy' };
KS_ORDER.splice(KS_ORDER.indexOf('air'), 0, 'bdrone');
KS_ICON.bdrone = '<svg viewBox="0 0 24 24"><g fill="currentColor"><rect x="8" y="9" width="8" height="4" rx="1"/><rect x="3" y="7" width="6" height="1.4" rx=".7"/><rect x="15" y="7" width="6" height="1.4" rx=".7"/><rect x="10" y="14" width="4" height="3" fill="#ff5a4a"/><path d="M11 17h2v3h-2z"/></g></svg>';
KS_FEED.bdrone = 'BOMB DRONE';
const BDR = { bots: [] };
(() => { const st = document.createElement('style'); st.textContent = '#predov.bomb::after{content:"";position:absolute;inset:0;pointer-events:none;opacity:.18;background:repeating-linear-gradient(0deg,rgba(255,255,255,.35) 0 1px,transparent 1px 3px);animation:bdn .12s steps(2) infinite}@keyframes bdn{50%{transform:translateY(1px)}}#predov.bomb .pret{border-color:#ff5a4a}'; document.head.appendChild(st); })();
function bdroneCharge(g) { const c = new THREE.Group(); c.add(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.1), new THREE.MeshStandardMaterial({ color: 0x8a7a55, roughness: 0.9 }))); const led = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff2010 })); led.position.set(0, 0.035, 0.04); led.name = 'led'; c.add(led); c.position.y = -0.07; g.add(c); return c; }
const _bdSup = supportStart; supportStart = function () { if (SURV.support[0] === 'bdrone' && supOn() && player.alive && game.state === 'play' && !PRED.on) { if (SURV.open) closeBuy(); SURV.support.shift(); return bdroneStart(); } return _bdSup(); };
function bdroneStart() { droneStart(); DR.bomb = true; DR.armed = false; DR.life = 20; DR.hp = 2; bdroneCharge(DR.g); const ov = $('predov'); if (ov) { ov.classList.add('bomb'); ov.querySelector('.ptop b').textContent = 'BOMB DRONE'; } renderer.domElement.style.filter = 'saturate(0.15) contrast(1.35) brightness(1.1)'; showHint('BOMB DRONE · FIRE TO DETONATE', '#ff6b5a'); }
function bdroneBoom(why) { const p = DR.pos.clone(); DR.bomb = false; const ov = $('predov'); if (ov) ov.classList.remove('bomb'); droneEnd(why); game.ksKind = 'bdrone'; game.ownSupport = true; try { explosion(p, 5.5, 260, MP.active ? MP.myId : 'player'); } finally { game.ksKind = null; game.ownSupport = false; } }
{ const _dt = droneTick; droneTick = function (dt) { if (!DR.bomb) return _dt(dt);
    if (!player.alive || game.state !== 'play') { DR.bomb = false; const ov = $('predov'); if (ov) ov.classList.remove('bomb'); return droneEnd(); }
    if (DR.t + dt > DR.life) return bdroneBoom('BOMB DRONE · BATTERY FLAT');
    { const fire = mouseL || (gp.on && gp.fire); if (!fire && DR.t > 0.15) DR.armed = true; if (fire && DR.armed) { mouseL = false; return bdroneBoom(); } } /* the trigger has to be let go once: holding RT/fire while calling it in used to blow it up at your feet */
    for (const list of [enemies, remoteList]) for (const e of list) if (!e.dead && !isAlly(PLAYER_T, e) && Math.hypot(e.pos.x - DR.pos.x, e.pos.y + 1 - DR.pos.y, e.pos.z - DR.pos.z) < 1.3) return bdroneBoom();
    const led = DR.g.getObjectByName('led'); if (led) led.visible = (game.time * 4 | 0) % 2 === 0;
    const r = _dt(dt); if (!DR.on) { DR.bomb = false; const ov = $('predov'); if (ov) ov.classList.remove('bomb'); } /* shot down */
    else { const ov = $('predov'); if (ov) setHTML(ov.querySelector('.phelp'), gp.on ? '<kbd>STICKS</kbd> fly · <kbd>RT</kbd> detonate' : '<kbd>WASD</kbd> fly · <kbd>SPACE</kbd>/<kbd>C</kbd> up/down · <kbd>CLICK</kbd> detonate'); }
    return r; }; }
{ const _de = droneEnd; droneEnd = function (msg) { if (DR.bomb && DR.on && msg === 'DRONE LANDED') return bdroneBoom(); return _de(msg); }; } /* the land key detonates it too */
/* ---- enemy bots' bomb drones: fly at you, buzz, blow up within 2 m; shootable */
function botBombDrone(e) { if (MP.active || !player.alive || !(e instanceof Enemy)) return false; const foe = !isAlly(PLAYER_T, e); if (!foe) return false; const g = droneMesh(); bdroneCharge(g); g.scale.setScalar(1.3); const p = new V3(e.pos.x, e.pos.y + 1.8, e.pos.z); g.position.copy(p); scene.add(g);
  BDR.bots.push({ g, pos: p, owner: e, t: 0, hp: 1, buzz: 0 }); showHint('ENEMY BOMB DRONE · ' + String(e.name || '').toUpperCase(), '#ff6b5a'); sfx.play('switch'); return true; }
function bdroneBotTick(dt) { for (let i = BDR.bots.length - 1; i >= 0; i--) { const B = BDR.bots[i]; B.t += dt; const tgt = new V3(player.pos.x, player.pos.y + 1.4, player.pos.z), d = tgt.clone().sub(B.pos), L = d.length();
    let dead = B.hp <= 0 || B.t > 25 || !player.alive || game.state !== 'play';
    if (!dead && (L < 2 || B.boom)) { scene.remove(B.g); BDR.bots.splice(i, 1); game.ksKind = 'bdrone'; try { explosion(B.pos.clone(), 5.5, 260, B.owner); } finally { game.ksKind = null; } continue; }
    if (!dead) { const hd = Math.hypot(d.x, d.z), step = 9 * dt; if (B.alt == null) B.alt = Math.max(B.pos.y, tgt.y + 2.5);
      const seen = L < 10 && los(B.pos.x, B.pos.y, B.pos.z, tgt.x, tgt.y, tgt.z);
      if (hd > 4 && !seen) { let moved = false; for (const turn of [0, 0.9 * (B.side || 1), -0.9 * (B.side || 1)]) { const a = Math.atan2(d.x, d.z) + turn, h2 = new V3(Math.sin(a), 0, Math.cos(a)); if (raycast(B.pos, h2, step + 0.6, false).t > step + 0.5) { B.pos.addScaledVector(h2, step * (turn ? 0.8 : 1)); moved = true; break; } } /* cruise: straight at you, or veer round whatever is in the way */
        if (!moved) { B.alt = Math.min(tgt.y + 18, B.pos.y + 1.5); if ((B.sideT = (B.sideT || 0) - dt) <= 0) { B.sideT = 1.5; B.side = -(B.side || 1); } }
        B.pos.y += clamp(B.alt - B.pos.y, -4 * dt, 6 * dt); if (moved && hd > 12) B.alt = Math.max(tgt.y + 2.5, B.alt - dt * 0.8); }
      else { d.normalize(); const h = raycast(B.pos, d, step + 0.3, false); if (h.t > step + 0.2) B.pos.addScaledVector(d, step); else if (L < 4.5) { B.boom = true; } else B.pos.y += 6 * dt; } /* dive at you; blocked right next to you, it goes off anyway */
      B.pos.y = Math.max(B.pos.y, TH(B.pos.x, B.pos.z) + 1.0);
      B.g.position.copy(B.pos); B.g.rotation.y = Math.atan2(d.x, d.z) + Math.PI; for (const q of B.g.userData.rot) q.rotation.y += dt * 60; const led = B.g.getObjectByName('led'); if (led) led.visible = (game.time * 6 | 0) % 2 === 0;
      if ((B.buzz -= dt) <= 0) { B.buzz = 0.35; sfx.play('tick', Object.assign({ vol: 0.5 }, spatial(B.pos))); } }
    if (dead) { if (B.hp <= 0) { try { sparks.burst(B.pos.x, B.pos.y, B.pos.z, 20, 5, 1, 0.8, 0.4, 0.4, 0.8); spawnBoom(B.pos.clone(), 0.8); showHint('BOMB DRONE DOWN', '#5dff9a'); gainXP && gainXP(50); } catch (er) {} } scene.remove(B.g); BDR.bots.splice(i, 1); } } }
{ const _cs = clayShot; clayShot = function (o, d, maxT) { for (const B of BDR.bots) { const v = B.pos.clone().sub(o), t = v.dot(d); if (t > 0 && t < maxT && v.addScaledVector(d, -t).lengthSq() < 0.16) B.hp--; } return _cs.apply(this, arguments); }; }
{ const _pb = pradBots; pradBots = function (dt) { _pb(dt); try { bdroneBotTick(dt); } catch (er) {} }; }
function bdroneReset() { for (const B of BDR.bots) scene.remove(B.g); BDR.bots.length = 0; if (DR.bomb) { DR.bomb = false; const ov = $('predov'); if (ov) ov.classList.remove('bomb'); } }
