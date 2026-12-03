// ---- PORTABLE RADAR (tactical): toss a small radar dish; once it settles it unfolds and sweeps every 3 s for 30 s, putting every
//      enemy within 35 m on your team's minimap until the next sweep. It beeps on each sweep; enemies can shoot it down.
EQUIP.prad = { slot: 'tactical', name: 'PORTABLE RADAR', short: 'RADAR', desc: 'Throw it down: for 30 s it sweeps every 3 s and shows enemies within 35 m on your minimap. Beeps, and can be shot.', fuse: 30 };
UNLOCK.prad = 8;
function pradTick(g, dt) { const age = 30 - g.t; if (age < 1 || g.vel.lengthSq() > 0.05) return; if (!g.up) { g.up = true; g.mesh.rotation.set(0, g.mesh.rotation.y, 0); sfx.play('switch', Object.assign({ vol: 0.6 }, spatial(g.pos))); }
  const dish = g.mesh.getObjectByName('dish'); if (dish) dish.rotation.y += dt * 3;
  if ((g.sw = (g.sw || 0) - dt) > 0) return; g.sw = 3; sfx.play('cd', Object.assign({ vol: 0.35 }, spatial(g.pos))); const mine = g.owner === 'player' || (MP.active && g.owner === MP.myId);
  if (mine) { for (const e of enemies) if (!e.dead && !isAlly(PLAYER_T, e) && Math.hypot(e.pos.x - g.pos.x, e.pos.z - g.pos.z) < 35) e.radarT = game.time + 3.1; }
  else if (g.owner instanceof Enemy && !isAlly(PLAYER_T, g.owner) && player.alive && !hasPerk('ghost') && Math.hypot(player.pos.x - g.pos.x, player.pos.z - g.pos.z) < 35) { for (const e of enemies) if (!e.dead && e.bot && isAlly(g.owner, e) && !(e.visible && e.target)) { e.lastKnown.copy(player.pos); if (Math.random() < 0.5) e.investigate = player.pos.clone(); } } }
function pradBots(dt) { /* offline: a few bots set a radar down at a held angle once per life */ if (MP.active) return; PRAD.t = (PRAD.t || 0) - dt; if (PRAD.t > 0) return; PRAD.t = 1.5;
  for (const e of enemies) { if (e.dead || !e.bot || !e.prad || e.pradUsed || e.visible || e.spawnT > 0 || Math.random() > 0.15) continue; if (grenades.some(g => g.kind === 'prad' && g.owner === e)) continue;
    const x = e.pos.x + Math.sin(e.yaw) * 0.7, z = e.pos.z + Math.cos(e.yaw) * 0.7; if (pointInBox(x, e.pos.y + 0.15, z, 0.1)) continue; const nm = nadeMesh('prad'); const pos = new V3(x, e.pos.y + 0.03, z); nm.g.position.copy(pos); fx.add(nm.g);
    grenades.push({ pos, vel: new V3(), mesh: nm.g, em: nm.em, t: 29, owner: e, kind: 'prad', stuck: true, spin: new V3() }); e.pradUsed = true; } }
const PRAD = {};
