// ---- CONTROL (MW2023 / BO4): rounds of attack and defend over two zones (A/B) on the defenders' half. Each side has a shared pool of 25
//      lives; once it's spent, that side stops respawning. Attackers win the round by capturing both zones (progress locks in thirds) or by
//      wiping the defenders once their lives are gone; defenders win by holding out until the clock runs out (time is added per capture,
//      and attackers standing on an unfinished zone force overtime). Sides swap every round; first to 3 round wins.
const ctlOn = () => !MP.active && game.mode === 'botdm' && BD.mode === 'ctl';
const CT = { zones: [], att: 0, lives: [25, 25], wins: [0, 0], round: 0, roundT: 0, endT: 0, steerT: 0 };
const CTL_LIVES = 25, CTL_TIME = 150, CTL_CAP = 15, CTL_R = 4.5;
function ctlInit() { CT.att = Math.random() < 0.5 ? 0 : 1; CT.wins = [0, 0]; CT.round = 0; BD.teamKills = [0, 0]; ctlRound(true); }
function ctlPlace() { for (const z of CT.zones) if (z.g && z.g.parent) z.g.parent.remove(z.g); CT.zones = sdSites().map(s => ({ name: s.name, x: s.x, z: s.z, y: s.y, p: 0, taken: false }));
  if (CT.att === 0) { const ts = world.L.teamSpawns, cen = a => a.reduce((s, p) => [s[0] + p[0] / a.length, s[1] + p[1] / a.length], [0, 0]), s0 = cen(ts[0]), s1 = cen(ts[1]); for (const st of CT.zones) { let x = s0[0] + s1[0] - st.x, z = s0[1] + s1[1] - st.z; const k = world.nav.nearestFree(x, z, 14); if (k >= 0) [x, z] = world.nav.center(k); st.x = x; st.z = z; } }
  for (const st of CT.zones) { st.y = TH(st.x, st.z); const g = new THREE.Group(); g.position.set(st.x, st.y + 0.03, st.z);
    const ringM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }), ring = new THREE.Mesh(new THREE.RingGeometry(CTL_R - 0.3, CTL_R, 48), ringM); ring.rotation.x = -Math.PI / 2; g.add(ring);
    const fillM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }), fill = new THREE.Mesh(new THREE.CircleGeometry(CTL_R - 0.3, 48), fillM); fill.rotation.x = -Math.PI / 2; fill.position.y = 0.01; g.add(fill);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3, 8), new THREE.MeshStandardMaterial({ color: 0x8a8a84, metalness: 0.6, roughness: 0.4 })); pole.position.y = 1.5; g.add(pole);
    const flagM = new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: 0.8 }), flag = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.55), flagM); flag.position.set(0.47, 2.65, 0); g.add(flag);
    const lbl = makeNameTag(st.name, '#ffffff'); lbl.position.y = 3.4; lbl.scale.multiplyScalar(1.4); g.add(lbl); OBJ.group.add(g); Object.assign(st, { g, ringM, fillM, flagM, flag }); } ctlPaint(); }
function ctlPaint() { for (const st of CT.zones) { const c = st.taken ? (CT.att === 0 ? 0x3fa7ff : 0xff5a5a) : (CT.att === 0 ? 0xff5a5a : 0x3fa7ff); st.ringM.color.setHex(c); st.fillM.color.setHex(c); st.flagM.color.setHex(c); } }
function ctlRound(first) { CT.round++; CT.lives = [CTL_LIVES, CTL_LIVES]; CT.roundT = CTL_TIME; CT.endT = 0; game.ctlOut = false; ctlPlace();
  if (!first) { for (const e of enemies) { if (e.group && e.group.parent) e.group.parent.remove(e.group); } enemies.length = 0; BD.respawn = [];
    for (const st of BD.stats) if (!st.me) spawnBot(st); if (!player.alive) mpRespawn(); const [x, y, z] = teamSpawn(0); player.pos.set(x, y, z); player.yaw = Math.atan2(x, z); player.hp = player.maxHp; player.protT = game.time + 1.5; }
  for (const e of enemies) { e.ctZ = null; e.ctH = null; }
  showMsg('ROUND ' + CT.round + (CT.att === 0 ? ' · ATTACK' : ' · DEFEND'), CT.att === 0 ? 'Capture zones A and B' : 'Hold zones A and B', 3); sfx.play('wave'); }
function ctlLife(team) { if (!ctlOn()) return true; if (CT.endT > 0) return true; if (CT.lives[team] > 0) { CT.lives[team]--; if (CT.lives[team] === 5 && team === 0) showHint('5 LIVES LEFT', '#ff6b5a'); if (CT.lives[team] === 0) showHint(team === 0 ? 'YOUR SIDE IS OUT OF LIVES' : 'THE ENEMY IS OUT OF LIVES', team === 0 ? '#ff6b5a' : '#5dff9a'); return true; } return false; }
function ctlAlive(t) { return (t === 0 && player.alive ? 1 : 0) + enemies.filter(e => !e.dead && e.team === t).length; }
function ctlEnd(win, why) { if (CT.endT > 0) return; CT.wins[win]++; BD.teamKills = CT.wins.slice(); CT.endT = 4; showMsg(win === 0 ? 'ROUND WON' : 'ROUND LOST', why, 3.5); sfx.play(win === 0 ? 'levelup' : 'wave'); }
function ctlCount(st) { let a = 0, d = 0; const att = CT.att; const inZ = (p) => Math.hypot(p.x - st.x, p.z - st.z) < CTL_R && Math.abs(p.y - st.y) < 3;
  if (player.alive && inZ(player.pos)) { if (att === 0) a++; else d++; } for (const e of enemies) if (!e.dead && e.team >= 0 && inZ(e.pos)) { if (e.team === att) a++; else d++; } return [a, d]; }
function ctlTick(dt) { if (!ctlOn()) return; BD.matchT = Math.max(0, CT.roundT) + 1.5;
  if (CT.endT > 0) { CT.endT -= dt; if (CT.endT <= 0) { if (CT.wins[0] >= BD.limit || CT.wins[1] >= BD.limit) { BD.matchT = 1e9; return endBotMatch((CT.wins[0] >= BD.limit ? 'The Coalition' : 'The Republican Guard') + ' won ' + BD.limit + ' rounds'); } CT.att = 1 - CT.att; ctlRound(false); } return; }
  const att = CT.att, def = 1 - att; let onPoint = false;
  for (const st of CT.zones) { if (st.taken) continue; const [a, d] = ctlCount(st); st.a = a; st.d = d; st.contested = a > 0 && d > 0;
    if (a > 0) onPoint = true;
    if (a > 0 && d === 0) { const before = st.p; st.p = Math.min(1, st.p + dt * (1 + 0.25 * (Math.min(a, 3) - 1)) / CTL_CAP); if (Math.floor(before * 3) < Math.floor(st.p * 3) && st.p < 1) sfx.play('tick', { vol: 0.8 });
      if (st.p >= 1) { st.taken = true; ctlPaint(); CT.roundT += 60; showMsg('ZONE ' + st.name + ' CAPTURED', '+1:00', 2); sfx.play(att === 0 ? 'levelup' : 'wave'); if (att === 0 && Math.hypot(player.pos.x - st.x, player.pos.z - st.z) < CTL_R && player.alive) try { gainXP(100, 'CAPTURE'); } catch (e) {} } }
    else if (a === 0) { const lock = Math.floor(st.p * 3 + 1e-6) / 3; st.p = Math.max(lock, st.p - dt / 30); } }
  if (CT.zones.length && CT.zones.every(z => z.taken)) return ctlEnd(att, 'Both zones captured');
  if (CT.lives[att] <= 0 && ctlAlive(att) === 0) return ctlEnd(def, 'Attackers out of lives');
  if (CT.lives[def] <= 0 && ctlAlive(def) === 0) return ctlEnd(att, 'Defenders out of lives');
  CT.roundT -= dt; if (CT.roundT <= 0) { if (onPoint) { CT.roundT = 0; if (!CT.ot) { CT.ot = true; showHint('OVERTIME', '#ffb030'); } } else { CT.ot = false; return ctlEnd(def, 'Time ran out'); } } else CT.ot = false;
  ctlSteer(dt); }
function ctlSteer(dt) { CT.steerT -= dt; if (CT.steerT > 0) return; CT.steerT = 0.5; const att = CT.att, open = CT.zones.filter(z => !z.taken);
  for (const e of enemies) { if (e.dead || !e.bot || e.team < 0 || !open.length) continue; const busy = e.state === 'engage' || (e.visible && e.target); if (busy) continue;
    if (e.team === att) { if (!e.ctZ || e.ctZ.taken) { const A = enemies.filter(o => !o.dead && o.bot && o.team === att); e.ctZ = open[Math.max(0, A.indexOf(e)) % open.length]; } const st = e.ctZ, d = Math.hypot(e.pos.x - st.x, e.pos.z - st.z);
      if (d < CTL_R - 1) { e.holdT = 1; if (Math.random() < 0.3) e.wantCrouch = 1; continue; } if (!e.roam || Math.hypot(e.roam.x - st.x, e.roam.z - st.z) > CTL_R - 1) objGo(e, objSpot(st.x, st.y, st.z, 0.5, CTL_R - 1.5), rand(4, 9), true); }
    else { const hot = open.filter(z => z.a > 0).sort((p, q) => Math.hypot(e.pos.x - p.x, e.pos.z - p.z) - Math.hypot(e.pos.x - q.x, e.pos.z - q.z))[0];
      if (hot && Math.hypot(e.pos.x - hot.x, e.pos.z - hot.z) < 45) { if (!e.roam || Math.hypot(e.roam.x - hot.x, e.roam.z - hot.z) > CTL_R) objGo(e, objSpot(hot.x, hot.y, hot.z, 0.5, CTL_R - 1), rand(3, 6), true); continue; }
      if (!e.ctH || e.ctH.taken) { const D = enemies.filter(o => !o.dead && o.bot && o.team !== att); e.ctH = open[Math.max(0, D.indexOf(e)) % open.length]; e.roam = null; }
      const st = e.ctH, onIt = e.roam && Math.hypot(e.roam.x - st.x, e.roam.z - st.z) <= 11; if (!onIt || (!(e.holdT > 0) && Math.random() < 0.12)) objGo(e, objSpot(st.x, st.y, st.z, 3, 10), rand(8, 16), true); } } }
function ctlHud(h) { if (!ctlOn()) return; const mine = CT.att === 0, pill = st => `<span class="of sd${st.contested ? ' con' : ''}" style="width:auto;padding:0 8px;border-radius:8px;${st.taken ? 'opacity:.45;' : ''}">${st.name} ${st.taken ? '✓' : Math.floor(st.p * 100) + '%'}</span>`;
  const html = `<span class="of sd" style="width:auto;padding:0 10px;border-radius:8px">R${CT.round} · ${mine ? 'ATTACK' : 'DEFEND'}</span> ${CT.zones.map(pill).join(' ')} <span class="of sd" style="width:auto;padding:0 8px;border-radius:8px;color:#7ac4ff">♥ ${CT.lives[0]}</span><span class="of sd" style="width:auto;padding:0 8px;border-radius:8px;color:#ff7a7a">♥ ${CT.lives[1]}</span>${CT.ot ? ' <span class="of sd con" style="width:auto;padding:0 8px;border-radius:8px">OVERTIME</span>' : ''}`; if (h._h !== html) { h._h = html; h.innerHTML = html; } }
function ctlWpts(add) { if (!ctlOn()) return; for (const st of CT.zones) { if (st.taken) continue; add('ct' + st.name, st.x, st.y + 3.9, st.z, (CT.att === 0 ? 'CAPTURE ' : 'DEFEND ') + st.name + (st.p > 0 ? ' ' + Math.floor(st.p * 100) + '%' : ''), st.contested ? '#ffb030' : CT.att === 0 ? '#ff7a7a' : '#7ac4ff', CTL_R); } }
function ctlRadar(zone) { if (!ctlOn()) return; for (const st of CT.zones) zone(st.x, st.z, CTL_R, st.taken ? '#888888' : st.contested ? '#ffb030' : CT.att === 0 ? '#ff5a5a' : '#3fa7ff', st.name, 0, '#fff'); }
