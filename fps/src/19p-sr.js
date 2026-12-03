// ---- SEARCH AND RESCUE (BO2/MW2019): Search & Destroy where the fallen drop a dog tag. A teammate who grabs your tag brings you back
//      for the round (at your side's spawn); an enemy who grabs it eliminates you for good. Runs as S&D with BD.sr set.
const SR = { tags: [] };
function srOn() { return !MP.active && game.mode === 'botdm' && BD.sr && BD.mode === 'sd'; }
function srClear() { for (const T of SR.tags) if (T.g.parent) T.g.parent.remove(T.g); SR.tags.length = 0; }
function srDrop(pos, team, who) { if (!srOn() || !OBJ.sd || OBJ.sd.endT > 0) return; objDropTag(pos, team, 1 - team); const K = OBJ.tags.pop(); if (!K) return; SR.tags = SR.tags.filter(T => T.who !== who || (T.g.parent && T.g.parent.remove(T.g), false)); SR.tags.push({ g: K.g, team, who, name: who === 'me' ? (BD.stats[0].name || 'You') : who.name }); }
function srTick(dt) { if (!srOn()) return; const S = OBJ.sd; if (!S || S.endT > 0) return; const who = [...(player.alive ? [{ c: 'me', team: 0, pos: player.pos }] : []), ...enemies.filter(e => !e.dead && e.bot).map(e => ({ c: e, team: e.team, pos: e.pos }))];
  for (let i = SR.tags.length - 1; i >= 0; i--) { const T = SR.tags[i]; T.g.rotation.y += dt * 2.5; T.g.children[0].position.y = T.g.children[1].position.y = Math.sin(game.time * 3) * 0.05;
    let w = null; for (const o of who) if (Math.hypot(o.pos.x - T.g.position.x, o.pos.z - T.g.position.z) < 1.3 && Math.abs(o.pos.y + 0.9 - T.g.position.y) < 1.6) { w = o; break; } if (!w) continue;
    OBJ.group.remove(T.g); SR.tags.splice(i, 1); const mine = w.c === 'me', mates = w.team === T.team;
    if (mates) { if (T.who === 'me') { if (!player.alive) { mpRespawn(); const [x, y, z] = teamSpawn(0); player.pos.set(x, y, z); player.yaw = Math.atan2(x, z); player.protT = game.time + 1.5; game.deadT = 0; showMsg('RESCUED', (w.c.name || 'A teammate') + ' recovered your tag', 2.5); } }
      else if (!enemies.some(e => !e.dead && e.stat === T.who)) { spawnBot(T.who); if (mine) { showHint('TEAMMATE RESCUED · ' + T.name, '#5dff9a'); gainXP && gainXP(50); } else if (T.team === 0) showHint(T.name + ' RESCUED', '#7ac4ff'); }
      sfx.play('pickup'); }
    else { if (mine) { showHint('KILL CONFIRMED · ' + T.name + ' IS OUT', '#ffb030'); gainXP && gainXP(25); } else if (T.who === 'me') showMsg('ELIMINATED', 'An enemy took your tag', 2.5); else if (T.team === 0) showHint(T.name + ' ELIMINATED · TAG TAKEN', '#ff7a7a'); sfx.play('pickup', { vol: 0.6 }); } } }
function srSteer() { if (!srOn() || !SR.tags.length) return; for (const e of enemies) { if (e.dead || !e.bot || e.state === 'engage' || (e.visible && e.target)) continue; let best = null, bd = 1e9;
    for (const T of SR.tags) { const d = Math.hypot(T.g.position.x - e.pos.x, T.g.position.z - e.pos.z), m = T.team === e.team; if (d > (m ? 30 : 22)) continue; if (d - (m ? 6 : 0) < bd) { bd = d - (m ? 6 : 0); best = T; } }
    if (best) { e.roam = new V3(best.g.position.x, best.g.position.y - 0.9, best.g.position.z); e.roamPost = false; e.holdT = 0; } } }
function srWpts(add) { if (!srOn()) return; SR.tags.forEach((T, i) => add('sr' + i + T.name, T.g.position.x, T.g.position.y + 0.5, T.g.position.z, T.team === 0 ? 'RESCUE' : 'DENY', T.team === 0 ? '#7ac4ff' : '#ffb030', 0)); }
{ const _nr = sdNextRound; sdNextRound = function () { srClear(); return _nr.apply(this, arguments); }; }
{ const _st = sdTick; sdTick = function (dt) { const r = _st.apply(this, arguments); try { srTick(dt); } catch (e) {} return r; }; }
{ const _os = objSteer; objSteer = function () { const r = _os.apply(this, arguments); try { srSteer(); } catch (e) {} return r; }; }
