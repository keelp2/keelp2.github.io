// ---- GUNFIGHT (CoD-style 2v2): you + one bot vs two bots, one life per round, both teams get the same random loadout (a new one every
//      two rounds), 40 s rounds then an overtime flag in the middle of the map (stand on it with no enemy on it for 3 s), first to 6 rounds.
const gfOn = () => !MP.active && game.mode === 'botdm' && BD.mode === 'gf';
const GF_PRIM = () => WEAPONS.filter(w => w.slot === 'primary' && !w.melee && w.cat !== 'LAUNCHER').map(w => w.id), GF_SEC = () => WEAPONS.filter(w => w.slot === 'secondary' && w.cat === 'PISTOL').map(w => w.id);
function gfInit() { OBJ.gf = { round: 0, wins: [0, 0], roundT: 0, endT: 0, ot: false, cap: 0, capTeam: -1, lo: null, flag: null, steerT: 0 }; gfNextRound(); }
function gfRoll() { OBJ.gf.lo = { p: pick(GF_PRIM()), s: pick(GF_SEC()), l: pick(['frag', 'semtex', 'tknife', 'molotov']), t: pick(['flash', 'stun', 'smoke']) }; }
function gfArmMe() { const L = OBJ.gf.lo, p = widx(L.p), s = widx(L.s), kn = widx('knife') >= 0 ? widx('knife') : carry[2]; carry = [p, s, kn];
  for (const i of [p, s]) inv[i] = { mag: WEAPONS[i].mag, res: isFinite(WEAPONS[i].res) ? WEAPONS[i].mag * 2 : WEAPONS[i].res }; /* a tight ammo budget, like the real mode */
  try { rebuildViewmodels(); } catch (e) {} wst.cur = p; wst.switchT = 0.35; wst.reloading = false; vmModels.forEach((m, k) => { if (m) m.g.visible = k === p; }); try { renderSlots(); } catch (e) {} player.grenades = 1; player.tacticals = 1; }
function gfFlagPos() { const [x0, z0, x1, z1] = world.L.bounds, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; /* open ground nearest the middle: nothing solid within 1.6 m at waist height */
  for (let r = 0; r <= 24; r += 1.5) for (let a = 0; a < 6.28; a += r ? 1.2 / r : 7) { const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, q = objSpot(x, 0, z, 0, 0.8);
    if (q && !pointInBox(q.x, q.y + 1, q.z, 1.6) && !pointInBox(q.x, q.y + 0.4, q.z, 1.2)) return q; }
  return objSpot(cx, 0, cz, 0, 1.5); }
function gfNextRound() { const G = OBJ.gf; G.round++; if ((G.round - 1) % 2 === 0) gfRoll(); G.roundT = 40; G.endT = 0; G.ot = false; G.cap = 0; G.capTeam = -1; if (G.flag) { OBJ.group.remove(G.flag.g); G.flag = null; }
  for (const st of BD.stats) if (!st.me && st.T) st.T.weapon = G.lo.p;
  for (const e of enemies) { if (e.group && e.group.parent) e.group.parent.remove(e.group); } enemies.length = 0; BD.respawn = [];
  for (const st of BD.stats) if (!st.me) { spawnBot(st); const e = enemies[enemies.length - 1]; if (e) { e.grenades = 1; e.nadeKind = G.lo.l === 'tknife' || G.lo.l === 'molotov' ? (G.lo.l === 'tknife' ? 'tknife' : 'frag') : G.lo.l; } }
  if (!player.alive) mpRespawn(); { const [x, y, z] = teamSpawn(0); player.pos.set(x, y, z); player.yaw = Math.atan2(x, z); player.hp = player.maxHp; } player.protT = game.time + 1.5; gfArmMe();
  const W = n => (WEAPONS[widx(n)] || {}).short || n; showMsg('ROUND ' + G.round, `${W(G.lo.p)} · ${W(G.lo.s)} · ${EQUIP[G.lo.l].short} · ${EQUIP[G.lo.t].short}`, 3.2); sfx.play('cdhit'); }
function gfRoundEnd(win, why) { const G = OBJ.gf; if (G.endT > 0) return; if (win >= 0) G.wins[win]++; BD.teamKills = G.wins.slice(); G.endT = 4;
  showMsg(win < 0 ? 'ROUND DRAW' : win === 0 ? 'ROUND WON' : 'ROUND LOST', why, 3.5); sfx.play(win === 0 ? 'levelup' : 'wave'); }
function gfAlive(t) { return (t === 0 && player.alive ? 1 : 0) + enemies.filter(e => !e.dead && e.team === t).length; }
function gfHpFrac(t) { let s = t === 0 && player.alive ? player.hp / player.maxHp : 0; for (const e of enemies) if (!e.dead && e.team === t) s += e.hp / e.maxHp; return s; }
function gfTick(dt) { const G = OBJ.gf; if (!G) return; BD.matchT = Math.max(0.06, G.roundT); /* #299 Gunfight is first to 6 rounds: TIME is the round clock, no match clock cutting a round off */
  if (G.endT > 0) { G.endT -= dt; if (G.endT <= 0) { if (G.wins[0] >= BD.limit || G.wins[1] >= BD.limit) checkBotEnd(); else gfNextRound(); } return; }
  const a0 = gfAlive(0), a1 = gfAlive(1); if (!a1) return gfRoundEnd(0, 'Enemy team eliminated'); if (!a0) return gfRoundEnd(1, 'Your team was eliminated');
  G.roundT -= dt;
  if (!G.ot && G.roundT <= 0) { G.ot = true; G.roundT = 12; const p = gfFlagPos(), g = new THREE.Group(); g.position.copy(p).y += 0.03;
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 3, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; g.add(ring);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 8), new THREE.MeshStandardMaterial({ color: 0x9a9a9a, metalness: 0.8, roughness: 0.4 })); pole.position.y = 1.3; g.add(pole);
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.55), new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: 0.9 })); cloth.position.set(0.47, 2.3, 0); g.add(cloth);
    OBJ.group.add(g); G.flag = { g, ring, cloth, p }; showMsg('OVERTIME', 'Capture the flag in the middle', 2.6); sfx.play('cd'); }
  if (G.ot && G.flag) { const F = G.flag, inR = (x, z) => Math.hypot(x - F.p.x, z - F.p.z) < 3;
    const n0 = (player.alive && inR(player.pos.x, player.pos.z) ? 1 : 0) + enemies.filter(e => !e.dead && e.team === 0 && inR(e.pos.x, e.pos.z)).length, n1 = enemies.filter(e => !e.dead && e.team === 1 && inR(e.pos.x, e.pos.z)).length;
    const who = n0 && !n1 ? 0 : n1 && !n0 ? 1 : -1; if (who >= 0) { if (G.capTeam !== who) { G.capTeam = who; G.cap = 0; } G.cap += dt / 3; if (G.cap >= 1) return gfRoundEnd(who, 'Overtime flag captured'); } else if (!n0 && !n1) G.cap = Math.max(0, G.cap - dt / 3);
    const col = G.capTeam < 0 || G.cap <= 0 ? 0xffffff : G.capTeam === 0 ? 0x5aa8ff : 0xff5a4a; F.ring.material.color.setHex(col); F.cloth.material.color.setHex(col); F.cloth.rotation.y = Math.sin(game.time * 2) * 0.3;
    if ((G.steerT -= dt) <= 0) { G.steerT = 0.8; for (const e of enemies) if (!e.dead) objGo(e, objSpot(F.p.x, 0, F.p.z, 0, 2), 6); } /* everyone rushes the flag */
    if (G.roundT <= 0) { const h0 = gfHpFrac(0), h1 = gfHpFrac(1); return h0 > h1 + 0.01 ? gfRoundEnd(0, 'More health left at the end of overtime') : h1 > h0 + 0.01 ? gfRoundEnd(1, 'The enemy had more health left') : gfRoundEnd(-1, 'Dead even'); } } }
function gfHud() { const h = $('objhud'), G = OBJ.gf; if (!h || !G) return; const m = Math.max(0, Math.ceil(G.roundT)), tm = Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0');
  const pip = (t, n) => Array.from({ length: 2 }, (_, i) => `<i style="position:static;display:inline-block;width:9px;height:9px;margin:0 2px;border-radius:50%;background:${i < n ? (t ? '#ff6a5a' : '#6ab0ff') : 'rgba(255,255,255,.2)'}"></i>`).join('');
  const cap = G.ot && G.cap > 0 ? `<em class="sdp">${G.capTeam === 0 ? 'CAPTURING' : 'ENEMY CAPTURING'} <i style="width:${Math.round(G.cap * 100)}%"></i></em>` : G.ot ? '<em class="sdp">OVERTIME · TAKE THE FLAG</em>' : '';
  const html = `<span class="of sd" style="width:auto;padding:0 10px;border-radius:8px;display:inline-flex;flex-direction:row;align-items:center">${pip(0, gfAlive(0))}</span><span class="of sd" style="color:#7ac4ff">R${G.round}</span><span class="of sd${G.ot ? ' con' : ''}" style="width:62px;border-radius:8px">${tm}</span><span class="of sd" style="width:auto;padding:0 10px;border-radius:8px;display:inline-flex;flex-direction:row;align-items:center">${pip(1, gfAlive(1))}</span>` + cap;
  if (h._h !== html) { h._h = html; h.innerHTML = html; } }
