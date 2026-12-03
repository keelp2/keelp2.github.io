// ---- GAS GRENADE (MW2019 tactical): bursts into a low yellow-green cloud for 8 s. Anyone caught in it (you too) coughs, slows to a
//      stagger, can't hold a steady aim and takes light damage; your vision blurs and closes in. Bots stagger and try to get out of it.
EQUIP.tgas = { slot: 'tactical', name: 'GAS GRENADE', short: 'GAS', desc: 'An 8 s cloud of tear gas: anyone inside coughs, slows, loses aim and takes light damage. It gets you too.', fuse: 1.3 };
UNLOCK.tgas = 6;
const GASC = [];
function gasBang(p, owner) { const sp = spatial(p); sfx.play('slide', Object.assign({ vol: 1 }, sp)); sfx.play('pin', Object.assign({ vol: 0.6 }, sp));
  makeSmoke(new V3(p.x, p.y - 0.2, p.z), { col: 0xc2c860, r: 4.6, h: 2.4, t: 8.5, op: 0.5, n: 90, size: 3.2, gas: true });
  GASC.push({ x: p.x, y: p.y, z: p.z, r: 4.6, t: 8, owner, own: clayOwnerEnt(owner), mine: owner === 'player' || (MP.active && owner === MP.myId) }); }
function gasIn(c, x, y, z) { return Math.hypot(x - c.x, z - c.z) < c.r && y > c.y - 1.5 && y < c.y + 2.8; }
function gasTick(dt) { const P = player; let inMe = false;
  for (let i = GASC.length - 1; i >= 0; i--) { const c = GASC[i]; c.t -= dt; if (c.t <= 0 || game.state === 'menu') { GASC.splice(i, 1); continue; }
    if (P.alive && gasIn(c, P.pos.x, P.pos.y + 1, P.pos.z) && (c.mine || !c.own || !isAlly(c.own, PLAYER_T))) inMe = true;
    for (const e of enemies) { if (e.dead || !gasIn(c, e.pos.x, e.pos.y + 1, e.pos.z)) continue; if (c.own && c.own !== e && isAlly(c.own, e)) continue;
      e.stunT = Math.max(e.stunT || 0, 0.7); e.gasD = (e.gasD || 0) + dt * 4; if (e.gasD >= 1) { const d = Math.floor(e.gasD); e.gasD -= d; if (e.hp > 12) e.hp -= d; }
      if (e.bot && !(e.gasOut > game.time)) { e.gasOut = game.time + 1.5; const dx = e.pos.x - c.x, dz = e.pos.z - c.z, l = Math.hypot(dx, dz) || 1; const n = world.nav.nearestSafe(c.x + dx / l * (c.r + 3), e.pos.y, c.z + dz / l * (c.r + 3), 4); if (n >= 0) { const [x, y, z] = world.nav.nodePos(n); e.investigate = new V3(x, y, z); } /* walk out the far side */
        if (Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z) < 25 && Math.random() < 0.5) sfx.play('cough', spatial(e.pos)); }
      if (c.mine && !e._gasHM) { e._gasHM = true; hitMarker(false, false, 'stun'); setTimeout(() => { e._gasHM = false; }, 2500); } } }
  P.gasT = inMe ? 0.9 : Math.max(0, (P.gasT || 0) - dt);
  if (inMe) { P.stunT = Math.max(P.stunT || 0, 0.9 * bhK()); P.gasD = (P.gasD || 0) + dt * 3; if (P.gasD >= 1) { const d = Math.floor(P.gasD); P.gasD -= d; if (P.hp > 15) { P.hp -= d; P.regenT = 0; } } P.sprinting = false; P.tacT = 0;
    if ((P.coughT = (P.coughT || 0) - dt) <= 0) { P.coughT = rand(0.9, 1.5); sfx.play('cough', { vol: 0.9 }); vm.kick = Math.max(vm.kick || 0, 0.35); P.pitch += rand(-0.012, 0.03); P.yaw += rand(-0.02, 0.02); } }
  let o = $('gasfx'); if (!o) { o = document.createElement('div'); o.id = 'gasfx'; $('hud').prepend(o); } /* first child: it blurs the world behind it, not the HUD */ const k = Math.min(1, (P.gasT || 0) / 0.9); if (Math.abs((o._k || 0) - k) > 0.02 || (k === 0) !== (o._k === 0)) { o._k = k; o.style.opacity = k.toFixed(2); o.style.display = k > 0 ? '' : 'none'; } }
const gasAim = () => (player.gasT > 0 ? 1 + 0.8 * bhK() : 1);
