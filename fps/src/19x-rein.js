// ---- #144 REINFORCE (MW2019): rounds with one life each over three flags. Capturing a flag (5 s alone on it) brings every dead teammate
//      back at that flag. Hold all three, or wipe the other team, to win the round. Time out: more flags, then more players alive. First to 4.
const reOn = () => !MP.active && game.mode === 'botdm' && BD.mode === 'rein';
const RE = { wins: [0, 0], round: 0, roundT: 0, endT: 0, steerT: 0 };
const RE_TIME = 150;
function reInit() { RE.wins = [0, 0]; RE.round = 0; BD.teamKills = [0, 0]; if (!OBJ.flags.length) objMakeFlags(); reRound(true); }
function reRound(first) { RE.round++; RE.roundT = RE_TIME; RE.endT = 0; for (const F of OBJ.flags) { F.owner = -1; F.prog = 0; F.cap = -1; }
  if (!first) { for (const e of enemies) { if (e.group && e.group.parent) e.group.parent.remove(e.group); } enemies.length = 0; BD.respawn = [];
    for (const st of BD.stats) if (!st.me) spawnBot(st); if (!player.alive) mpRespawn(); const [x, y, z] = teamSpawn(0); player.pos.set(x, y, z); player.yaw = Math.atan2(x, z); player.hp = player.maxHp; player.protT = game.time + 1.5; game.deadT = 0; }
  showMsg('ROUND ' + RE.round, 'One life · capture a flag to bring your team back', 3); sfx.play('wave'); }
function reAlive(t) { return (t === 0 && player.alive ? 1 : 0) + enemies.filter(e => !e.dead && e.team === t).length; }
function reEnd(win, why) { if (RE.endT > 0) return; if (win >= 0) RE.wins[win]++; BD.teamKills = RE.wins.slice(); RE.endT = 4; showMsg(win === 0 ? 'ROUND WON' : win === 1 ? 'ROUND LOST' : 'ROUND DRAWN', why, 3.5); sfx.play(win === 0 ? 'levelup' : 'wave'); }
function reReinforce(t, F) { let n = 0; const spot = () => { const a = Math.random() * 6.28, r = rand(1.5, 3.2); return [F.x + Math.cos(a) * r, F.z + Math.sin(a) * r]; };
  if (t === 0 && !player.alive) { mpRespawn(); const [x, z] = spot(); player.pos.set(x, TH(x, z), z); player.hp = player.maxHp; player.protT = game.time + 1.5; game.deadT = 0; n++; showMsg('REINFORCED', 'Back in at flag ' + F.name, 1.8); }
  for (const st of BD.stats) { if (st.me || st.team !== t || enemies.some(e => !e.dead && e.stat === st)) continue; spawnBot(st); const e = enemies[enemies.length - 1]; if (e && e.stat === st) { const [x, z] = spot(); e.pos.set(x, TH(x, z), z); if (e.group) e.group.position.copy(e.pos); e.protT = game.time + 1.5; n++; } }
  if (n) showHint((t === 0 ? 'REINFORCEMENTS · ' : 'ENEMY REINFORCEMENTS · ') + n + ' BACK AT ' + F.name, t === 0 ? '#5dff9a' : '#ff7a7a'); }
function reTick(dt) { if (!reOn()) return; BD.matchT = Math.max(0, RE.roundT) + 1.5;
  if (RE.endT > 0) { RE.endT -= dt; if (RE.endT <= 0) { if (RE.wins[0] >= BD.limit || RE.wins[1] >= BD.limit) { BD.matchT = 1e9; return endBotMatch((RE.wins[0] >= BD.limit ? 'The Coalition' : 'The Republican Guard') + ' won ' + BD.limit + ' rounds'); } reRound(false); } return; }
  const who = [...(player.alive ? [{ t: 0, pos: player.pos, me: true }] : []), ...enemies.filter(e => !e.dead && e.team >= 0).map(e => ({ t: e.team, pos: e.pos }))];
  for (const F of OBJ.flags) { const n = [0, 0]; let meOn = false; for (const w of who) if (Math.hypot(w.pos.x - F.x, w.pos.z - F.z) < 4 && Math.abs(w.pos.y - F.y) < 3) { n[w.t]++; if (w.me) meOn = true; }
    const solo = n[0] && !n[1] ? 0 : n[1] && !n[0] ? 1 : -1; F.contested = n[0] && n[1];
    if (solo >= 0 && solo !== F.owner) { if (F.cap !== solo) { F.cap = solo; F.prog = 0; } F.prog += dt * Math.min(3, n[solo]) / 5;
      if (F.prog >= 1) { F.owner = solo; F.prog = 0; F.cap = -1; if (meOn) { showMsg('FLAG ' + F.name + ' CAPTURED', '', 1.4); try { gainXP(50, 'CAPTURE'); } catch (e) {} } else showHint(solo === 0 ? 'WE HAVE ' + F.name : 'WE LOST ' + F.name, solo === 0 ? '#7ac4ff' : '#ff7a7a'); sfx.play(solo === 0 ? 'levelup' : 'wave'); reReinforce(solo, F); } }
    else if (solo < 0 && !F.contested) F.prog = Math.max(0, F.prog - dt * 0.2);
    const c = objColor(F.owner); F.clothM.color.setHex(c); F.ringM.color.setHex(F.contested ? 0xffd040 : c); F.cloth.rotation.y = Math.sin(game.time * 2 + F.x) * 0.25; }
  for (const t of [0, 1]) if (OBJ.flags.length && OBJ.flags.every(F => F.owner === t)) return reEnd(t, 'All three flags held');
  for (const t of [0, 1]) if (reAlive(t) === 0) return reEnd(1 - t, t === 0 ? 'Your team was eliminated' : 'Enemy team eliminated');
  RE.roundT -= dt; if (RE.roundT <= 0) { const f = t => OBJ.flags.filter(F => F.owner === t).length, a = f(0), b = f(1); if (a !== b) return reEnd(a > b ? 0 : 1, 'Time · more flags held'); const x = reAlive(0), y = reAlive(1); return reEnd(x > y ? 0 : y > x ? 1 : -1, 'Time ran out'); }
  reSteer(dt); }
function reSteer(dt) { RE.steerT -= dt; if (RE.steerT > 0) return; RE.steerT = 0.6; const FL = OBJ.flags; if (!FL.length) return;
  for (const t of [0, 1]) { const B = enemies.filter(e => !e.dead && e.bot && e.team === t), want = FL.filter(F => F.owner !== t), held = FL.filter(F => F.owner === t), load = new Map();
    B.forEach((e, k) => { if (e.state === 'engage' || (e.visible && e.target)) return; let F;
      if (held.length && k === 0 && want.length) F = held[0]; /* one anchor sits on what we have */
      else { const pool = want.length ? want : FL; let bs = 1e9; for (const f of pool) { const s = Math.hypot(f.x - e.pos.x, f.z - e.pos.z) + (load.get(f) || 0) * 20; if (s < bs) { bs = s; F = f; } } load.set(F, (load.get(F) || 0) + 1); }
      const d = Math.hypot(F.x - e.pos.x, F.z - e.pos.z), onIt = e.roam && Math.hypot(e.roam.x - F.x, e.roam.z - F.z) <= (F.owner === t ? 9 : 3);
      if (F.owner !== t) { if (!onIt || d < 3.5) objGo(e, objSpot(F.x, F.y, F.z, 0, 2.5), d < 3.5 ? 2 : 0.5, true); } else if (!onIt || (!(e.holdT > 0) && Math.random() < 0.15)) objGo(e, objSpot(F.x, F.y, F.z, 3, 9), rand(6, 12), true); }); } }
function reHud(h) { if (!reOn()) return; const P = s => `<span class="of sd" style="width:auto;padding:0 9px;border-radius:8px;white-space:nowrap;${s}">`, m = Math.max(0, Math.ceil(RE.roundT)), tm = Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0');
  const fl = OBJ.flags.map(F => { const c = '#' + new THREE.Color(objColor(F.owner)).getHexString(); return `<span class="of" style="border-color:${F.contested ? '#ffd040' : c};color:${c}">${F.name}${F.cap >= 0 && F.prog > 0 ? ' ' + Math.round(F.prog * 100) + '%' : ''}</span>`; }).join('');
  const html = `${P('')}R${RE.round} · ${RE.wins[0]}–${RE.wins[1]}</span>${fl}${P('color:#7ac4ff')}${reAlive(0)} UP</span>${P('color:#ff7a7a')}${reAlive(1)} UP</span><span class="of sd" style="width:62px;border-radius:8px">${tm}</span>`; if (h._h !== html) { h._h = html; h.innerHTML = html; } }
function reWpts(add) { if (!reOn()) return; for (const F of OBJ.flags) add('re' + F.name, F.x, F.y + 3.4, F.z, (F.owner === 0 ? 'DEFEND ' : 'CAPTURE ') + F.name, '#' + new THREE.Color(objColor(F.owner)).getHexString(), 4); }
function reRadar(zone) { if (!reOn()) return; for (const F of OBJ.flags) zone(F.x, F.z, 4, '#' + new THREE.Color(objColor(F.owner)).getHexString(), F.name, 0, '#000'); }
