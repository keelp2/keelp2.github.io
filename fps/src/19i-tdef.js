// ---- TEAM DEFENDER (MW3): the first kill of the match drops a flag. Grab it and your team scores double for every kill while you
//      carry it. The carrier shows on everyone's radar; when they die the flag drops where they fell for anyone to grab.
const tdefOn = () => !MP.active && game.mode === 'botdm' && BD.mode === 'tdef';
const TD = { g: null, pos: null, carrier: null, steerT: 0 };
const tdTeam = c => (c === 'me' ? 0 : c.team);
const tdName = c => (c === 'me' ? 'YOU' : String(c.name || 'BOT').toUpperCase());
function tdefReset() { if (TD.g && TD.g.parent) TD.g.parent.remove(TD.g); TD.g = null; TD.pos = null; TD.carrier = null; }
function tdefKill(kt, at) { if (!tdefOn()) return; const pts = TD.carrier && tdTeam(TD.carrier) === kt ? 2 : 1; BD.teamKills[kt] += pts;
  if (!TD.g) { TD.g = ctfMakeFlag(-1); TD.pos = new V3(at.x, TH(at.x, at.z) + 0.02, at.z); TD.g.position.copy(TD.pos); OBJ.group.add(TD.g); showMsg('FLAG DROPPED', 'Grab it: your team scores double while you carry it', 1.8); sfx.play('cd'); } }
function tdefSetCol(t) { const m = TD.g.userData.mesh.material, c = objColor(t); m.color.setHex(c); m.emissive.setHex(c); }
function tdefTick(dt) { if (!tdefOn() || !TD.g) return;
  if (TD.carrier) { const c = TD.carrier, alive = c === 'me' ? player.alive : !c.dead, p = c === 'me' ? player.pos : c.pos;
    if (!alive) { TD.pos.set(p.x, TH(p.x, p.z) + 0.02, p.z); const t = tdTeam(c); TD.carrier = null; tdefSetCol(-1); showMsg(t === 0 ? 'FLAG LOST' : 'ENEMY CARRIER DOWN', 'The flag is up for grabs', 1.2); sfx.play(t === 0 ? 'wave' : 'levelup'); }
    else TD.pos.set(p.x, p.y + (c === 'me' ? 0.2 : 0.9), p.z); }
  else { let who = null; if (player.alive && Math.hypot(player.pos.x - TD.pos.x, player.pos.z - TD.pos.z) < 1.6 && Math.abs(player.pos.y - TD.pos.y) < 2.5) who = 'me';
    if (!who) for (const e of enemies) if (!e.dead && e.bot && e.team >= 0 && Math.hypot(e.pos.x - TD.pos.x, e.pos.z - TD.pos.z) < 1.6 && Math.abs(e.pos.y - TD.pos.y) < 2.5) { who = e; break; }
    if (who) { TD.carrier = who; const t = tdTeam(who); tdefSetCol(t); showMsg(who === 'me' ? 'YOU HAVE THE FLAG' : t === 0 ? 'FRIENDLY HAS THE FLAG' : 'ENEMY HAS THE FLAG', who === 'me' ? 'Double points per kill · everyone can see you' : tdName(who) + (t === 0 ? ' · double points' : ' · they score double'), 1.6); sfx.play(t === 0 ? 'levelup' : 'wave'); if (who === 'me') { try { gainXP(10); } catch (e) {} } } }
  TD.g.position.copy(TD.pos); TD.g.visible = !(TD.carrier === 'me' && settings.view !== 'third'); TD.g.scale.setScalar(TD.carrier ? 0.6 : 1);
  const cl = TD.g.userData.cloth; cl.rotation.y = Math.atan2(camera.position.x - TD.pos.x, camera.position.z - TD.pos.z) + Math.sin(game.time * 1.7) * 0.45; const pa = TD.g.userData.mesh.geometry.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i) + 0.575; pa.setZ(i, Math.sin(x * 5 - game.time * 7) * 0.09 * x); } pa.needsUpdate = true;
  /* bots: hunt the enemy carrier, escort your own, rush a loose flag */
  if ((TD.steerT -= dt) > 0) return; TD.steerT = 0.8; const c = TD.carrier, ct = c ? tdTeam(c) : -1;
  const near = enemies.filter(e => !e.dead && e.bot && e.team >= 0 && e !== c).sort((a, b) => a.pos.distanceTo(TD.pos) - b.pos.distanceTo(TD.pos));
  near.forEach((e, i) => { if (e.state === 'engage' && e.visible && e.target) return; if (!c) { if (i < 4) { e.investigate = TD.pos.clone(); e.repathT = 0; } return; }
    if (ct !== e.team) { if (i < 5 || Math.random() < 0.3) { e.investigate = TD.pos.clone(); e.repathT = 0; } } /* everyone sees the carrier */
    else if (i < 2) objGo(e, objSpot(TD.pos.x, TD.pos.y, TD.pos.z, 3, 7), 0); });
  if (c && c !== 'me' && !(c.state === 'engage' && c.visible) && !c.roam) { /* the carrier plays it safe: hangs back near its own team */ const mates = enemies.filter(o => !o.dead && o.team === c.team && o !== c); if (mates.length) { const m = mates[Math.floor(Math.random() * mates.length)]; objGo(c, objSpot(m.pos.x, m.pos.y, m.pos.z, 2, 6), rand(2, 5)); } } }
function tdefHud(h) { if (!tdefOn()) return; const c = TD.carrier, t = c ? tdTeam(c) : -1, col = t === 0 ? '#3fa7ff' : t === 1 ? '#ff5a5a' : '#e8e8e8';
  const st = !TD.g ? 'FIRST KILL DROPS THE FLAG' : !c ? 'FLAG IS LOOSE' : c === 'me' ? 'YOU HAVE THE FLAG · ×2' : t === 0 ? 'FRIENDLY FLAG · ×2' : 'ENEMY FLAG · THEY SCORE ×2';
  const html = `<span class="of sd" style="width:auto;padding:0 10px;border-radius:8px;border-color:${col};color:${col}">${st}</span>`; if (h._h !== html) { h._h = html; h.innerHTML = html; } }
function tdefWpts(add) { if (!tdefOn() || !TD.g || TD.carrier === 'me') return; const t = TD.carrier ? tdTeam(TD.carrier) : -1; add('tdef', TD.pos.x, TD.pos.y + (TD.carrier ? 1.6 : 2.9), TD.pos.z, !TD.carrier ? 'FLAG' : t === 0 ? 'DEFEND' : 'KILL', t === 0 ? '#3fa7ff' : t === 1 ? '#ff5a5a' : '#ffffff', 0); }
function tdefRadar(zone) { if (!tdefOn() || !TD.g) return; const t = TD.carrier ? tdTeam(TD.carrier) : -1; zone(TD.pos.x, TD.pos.z, 1.4, t === 0 ? '#3fa7ff' : t === 1 ? '#ff5a5a' : '#ffffff', 'F', 0, '#fff'); }
