// ============================================================ PERKS — three slots per loadout, CoD style (one pick from each tier)
const PERKS = [
  [{ id: 'flak', name: 'FLAK JACKET', desc: 'Explosives, fire and killstreaks do half damage to you' }, { id: 'bh', name: 'BATTLE HARDENED', desc: 'Flashbangs, stuns, gas and EMPs hit you far less' }, { id: 'shrap', name: 'SHRAPNEL', desc: 'Spawn with an extra lethal; your explosives slow whoever they hit' }, { id: 'martyr', name: 'MARTYRDOM', desc: 'When you go down you drop a live grenade at your feet' }, { id: 'light', name: 'LIGHTWEIGHT', desc: 'Move 8% faster' }, { id: 'scav', name: 'SCAVENGER', desc: 'Every kill refills a magazine of reserve ammo for your guns' }, { id: 'restock', name: 'RESTOCK', desc: 'Your lethal equipment recharges every 25 seconds' }],
  [{ id: 'cold', name: 'COLD-BLOODED', desc: 'Enemies take longer to react when they spot you' }, { id: 'dtime', name: 'DOUBLE TIME', desc: 'Tactical sprint lasts twice as long and recharges faster; faster crouch-walk' }, { id: 'overkill', name: 'OVERKILL', desc: 'Carry two primary weapons: your secondary slot takes any primary' }, { id: 'hard', name: 'HARDLINE', desc: 'Every killstreak needs one kill fewer' }, { id: 'ghost', name: 'GHOST', desc: 'Enemy UAV sweeps never reveal you' }, { id: 'amped', name: 'AMPED', desc: 'Swap weapons almost twice as fast' }],
  [{ id: 'laststand', name: 'LAST STAND', desc: 'Instead of dying you go down on your sidearm for 10 s: get a kill to get back up' }, { id: 'silent', name: 'DEAD SILENCE', desc: 'Your footsteps make no sound to enemies' }, { id: 'quick', name: 'QUICK FIX', desc: 'Health starts coming back 2 seconds sooner' }, { id: 'tracker', name: 'TRACKER', desc: 'Enemies leave footprints you can follow for a few seconds' }, { id: 'alert', name: 'HIGH ALERT', desc: 'The edge of your screen pulses toward an unseen enemy aiming at you' }]];
function perksOf(lo = getLO()) { const v = Array.isArray(lo.perks) ? lo.perks : []; return PERKS.map((tier, i) => tier.some(p => p.id === v[i]) ? v[i] : tier[0].id); }
const bhK = () => (hasPerk('bh') ? 0.35 : 1); /* Battle Hardened scales tactical effects */
const hasPerk = id => { try { return perksOf().includes(id) || modePerk(id); } catch (e) { return false; } };
function setPerk(tier, id) { const lo = getLO(), v = perksOf(lo); v[tier] = id; setLO('perks', v); }
function perksPanel(right, lo, rerender) { const cur = perksOf(lo), tip = document.createElement('div'); tip.className = 'kstip'; tip.innerHTML = 'Pick <b>one perk from each tier</b>.'; right.appendChild(tip);
  PERKS.forEach((tier, t) => { const row = document.createElement('div'); row.className = 'wcards'; const h = document.createElement('small'); h.className = 'perkh'; h.textContent = 'PERK ' + (t + 1); right.appendChild(h);
    for (const P of tier) { const b = document.createElement('button'); b.className = 'wcard' + (cur[t] === P.id ? ' on' : ''); b.innerHTML = `<b>${P.name}</b><span>${P.desc}</span>`; b.onclick = () => { setPerk(t, P.id); sfx.play('mtap'); rerender(); }; row.appendChild(b); }
    right.appendChild(row); }); }

/* per-frame perk effects: Restock's recharge, Tracker's footprints, High Alert's edge pulse */
const PK = { rs: 0, prints: [], ha: null, haT: 0 };
const PRINT_GEO = new THREE.PlaneGeometry(0.16, 0.34).rotateX(-Math.PI / 2), PRINT_MAT = new THREE.MeshBasicMaterial({ color: 0xff3a28, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
function perkTick(dt) { if (game.state !== 'play' || !player.alive || !world) return; const t = game.time;
  if (hasPerk('restock') && player.grenades < cls().nadeMax) { PK.rs += dt; if (PK.rs >= 25) { PK.rs = 0; player.grenades++; showHint('RESTOCK · +1 ' + (EQUIP[eqKind('lethal')] || EQUIP.frag).short, '#5dff9a'); sfx.play('pickup'); } } else PK.rs = 0;
  const foes = enemies.filter(e => !e.dead && !isAlly(PLAYER_T, e));
  if (hasPerk('tracker')) for (const e of foes) { if (Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z) > 45) continue; const lp = e._pk || (e._pk = { x: e.pos.x, z: e.pos.z, s: 1 });
    if (Math.hypot(e.pos.x - lp.x, e.pos.z - lp.z) > 0.8) { const yaw = Math.atan2(e.pos.x - lp.x, e.pos.z - lp.z); lp.x = e.pos.x; lp.z = e.pos.z; lp.s = -lp.s;
      let m = PK.prints.find(q => q.t <= 0); if (!m) { if (PK.prints.length > 140) m = PK.prints.reduce((a, b) => a.t < b.t ? a : b); else { m = { mesh: new THREE.Mesh(PRINT_GEO, PRINT_MAT.clone()), t: 0 }; m.mesh.renderOrder = 2; PK.prints.push(m); } }
      if (m.mesh.parent !== world.group) world.group.add(m.mesh); m.t = 4; m.mesh.visible = true; m.mesh.rotation.y = yaw; m.mesh.position.set(e.pos.x + Math.cos(yaw) * 0.12 * lp.s, e.pos.y + 0.03, e.pos.z - Math.sin(yaw) * 0.12 * lp.s); } }
  for (const m of PK.prints) if (m.t > 0) { m.t -= dt; m.mesh.material.opacity = 0.8 * Math.min(1, m.t / 1.5); if (m.t <= 0) m.mesh.visible = false; }
  if (hasPerk('alert')) { const fx0 = -Math.sin(player.yaw), fz0 = -Math.cos(player.yaw); let best = null;
    for (const e of foes) { if (e.target !== PLAYER_T || !e.visible || !(e.seeT > 0.25 || e.aimT > 0)) continue; const dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z, L = Math.hypot(dx, dz) || 1, a = Math.atan2(fx0 * dz - fz0 * dx, fx0 * dx + fz0 * dz);
      if (Math.abs(a) > 0.85 && (!best || L < best.L)) best = { a, L }; }
    let el = PK.ha; if (!el) { el = PK.ha = document.createElement('div'); el.id = 'hialert'; $('hud').appendChild(el); }
    if (best && t > PK.haT) { PK.haT = t + 1.6; el.style.setProperty('--ha', (best.a * 180 / Math.PI).toFixed(0) + 'deg'); el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); sfx.play('tick', { vol: 0.25 }); } } }
function perkKill() { try { fieldKill(); } catch (e) {} if (!hasPerk('scav')) return; let got = false; for (const i of carry) { const W = WEAPONS[i], s = inv[i]; if (!W || W.melee || !s || !isFinite(s.res)) continue; const cap = (W.res || 0) + W.mag; if (s.res < cap) { s.res = Math.min(cap, s.res + W.mag); got = true; } } if (got) showHint('SCAVENGER · +AMMO', '#ffcf6b'); }

/* MARTYRDOM: going down drops a live frag where you fell (2.2 s fuse, credited to you) */
function martyrDrop() { if (!hasPerk('martyr') || game.mode === 'survival') return; const pos = new V3(player.pos.x, player.pos.y + 0.6, player.pos.z), vel = new V3(rand(-0.6, 0.6), 1.2, rand(-0.6, 0.6)), fuse = 2.2, own = MP.active ? MP.myId : 'player';
  const nm = nadeMesh('frag'); nm.g.position.copy(pos); fx.add(nm.g); grenades.push({ pos, vel, mesh: nm.g, em: nm.em, t: fuse, owner: own, kind: 'frag', martyr: true, spin: new V3(rand(4, 9), rand(-3, 3), rand(-2, 2)) });
  if (MP.active) netSend({ t: 'nade', p: v3a(pos), v: v3a(vel), f: fuse, k: 'frag', y: 0 }); sfx.play('pin', { vol: 0.8 }); }

/* LAST STAND: the killing hit drops you to the floor on your sidearm for 10 s instead (crawl, shoot). Any hit finishes you, the timer
   bleeds you out, a kill gets you back on your feet at 30 HP. Once per life. Uses the co-op downed plumbing (sidearm only, crawl speed). */
const LS = { on: false };
function lsCan() { return hasPerk('laststand') && !player.lsUsed && game.mode !== 'survival' && !(MP.active && MP.mode === 'surv') && !player.jugg && !game.fin; }
function lsDown() { Object.assign(LS, { on: true, t: 10, k0: game.kills }); player.lsUsed = true; player.downed = true; player.hp = 1; player.regenCap = 1; player.sprinting = false; player.lastDmgT = 0;
  const pi = carry[1]; if (pi !== undefined && wst.cur !== pi) switchTo(pi); sfx.play('fallhurt'); rumble(0.8, 0.8, 300); showMsg('LAST STAND', 'Get a kill to get back up', 2); }
function lsTick(dt) { if (!LS.on) { player.dnK = damp(player.dnK || 0, player.downed ? 1 : 0, player.downed ? 6 : 2.2, dt); return; }
  if (!player.alive || game.state === 'menu') { LS.on = false; player.downed = false; return; }
  LS.t -= dt; player.crouch = 1; player.dnK = damp(player.dnK || 0, 1, 6, dt); player.hp = Math.min(player.hp, 1); player.regenCap = 1;
  if (game.kills > LS.k0) { LS.on = false; player.downed = false; player.hp = player.regenCap = 30; player.protT = Math.max(player.protT || 0, game.time + 0.6); showHint('BACK ON YOUR FEET', '#5dff9a'); sfx.play('levelup'); return; }
  if (Math.ceil(LS.t) !== Math.ceil(LS.t + dt)) showHint('LAST STAND · ' + Math.max(0, Math.ceil(LS.t)) + ' s', '#ff6b5a');
  if (LS.t <= 0) { LS.on = false; player.downed = false; player.hp = 0; die(); } }
