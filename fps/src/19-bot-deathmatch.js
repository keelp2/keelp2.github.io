// ============================================================ BOT DEATHMATCH
const BD = { stats: [], limit: 20, time: 480, matchT: 0, respawn: [], lastAttacker: null };
function botProfile(i) {
  const keys = Object.keys(CLASSES), c = keys[i % keys.length], C = CLASSES[c], lo = DEFAULT_LO[c];
  const prims = WEAPONS.filter(w => w.slot === 'primary' && !w.bowBolt).map(w => w.id), shield = Math.random() < 0.08 && widx('shield') >= 0, weapon = shield ? 'shield' : Math.random() < 0.2 ? lo[0] : pick(prims); // bots carry the whole arsenal; the odd one runs a riot shield
  return { name: BOT_NAMES[i % BOT_NAMES.length], cls: c, color: PCOLORS[(i + 1) % PCOLORS.length], T: { model: C.model, name: BOT_NAMES[i % BOT_NAMES.length], hp: C.hp, speed: 4.6 * C.speed, scale: CHAR[C.model].scale, weapon, sight: 90, reaction: 0.35, score: 0, rush: shield || undefined, martyr: Math.random() < 0.1 || undefined, laststand: Math.random() < 0.1 || undefined } };
}
// Spawn selection: never in an enemy's line of sight, not too close, near teammates in TDM, and spread across the map
// Interior rooms, upper floors and rooftops worth holding: bots go there and use the stairs to get there.
function navPosts() { const nav = world.nav; if (nav._posts) return nav._posts; const out = [], seen = new Set(), up = new V3(0, 1, 0), o = new V3();
  const S = nav.safe || [], step = Math.max(1, Math.floor(S.length / 5000)), off = Math.floor(Math.random() * step);
  for (let i = off; i < S.length && out.length < 400; i += step) { const n = S[i]; const [x, y, z] = nav.nodePos(n), key = Math.round(x / 4) + ',' + Math.round(y / 2) + ',' + Math.round(z / 4); if (seen.has(key)) continue; seen.add(key);
    if (y - TH(x, z) > 2.2) { out.push(n); continue; } o.set(x, y + 1.2, z); const h = raycast(o, up, 5, false); if (h.t < 5) out.push(n); }
  return (nav._posts = out); }
function pickSpawn(foes, friends, list, _fb) {
  // Anti spawn-camp: never spawn in an enemy's sight or within ~18 m of one; if every listed spawn
  // (e.g. a TDM home base being camped) is compromised, the spawn "flips" to the safest spot on the map.
  const L = world.L, nav = world.nav, cands = (list || L.enemySpawns.concat([[L.spawn.x, L.spawn.z]], L.teamSpawns ? L.teamSpawns[0].concat(L.teamSpawns[1]) : [])).map(([x, z]) => [x, TH(x, z) + 0.05, z]);
  const [bx0, bz0, bx1, bz1] = L.bounds, inside = (x, z, m) => x > bx0 + m && x < bx1 - m && z > bz0 + m && z < bz1 - m; // never at the very edge of the map
  const MS = Math.min(bx1 - bx0, bz1 - bz0), SAFE = clamp(MS * 0.4, 9, 18), EDGE = Math.min(9, MS * 0.15), FR = clamp(MS * 0.3, 4, 14); /* small maps (Salvage Yard) scale the rules down like CoD's Shipment */
  for (let i = 0; i < (list ? 0 : _fb === 2 ? 240 : 56); i++) { const n = nav.randomNode(); if (n < 0) continue; const [x, y, z] = nav.nodePos(n); if (y - TH(x, z) < 0.3 && inside(x, z, EDGE) && nav.nodeAt(x, y, z, 1) >= 0 && nav.freeAt(x, y, z)) cands.push([x, y + 0.05, z]); }
  if (friends && friends.length) for (const f of friends) for (let i = 0; i < 3; i++) { const a = Math.random() * 6.28, r = rand(FR * 0.5, FR), k = nav.nodeAt(f.x + Math.cos(a) * r, f.y, f.z + Math.sin(a) * r, 2); if (k >= 0 && (!nav.safeMask || nav.safeMask[k])) { const [x, y, z] = nav.nodePos(k); if (inside(x, z, Math.min(6, EDGE))) cands.push([x, y + 0.05, z]); } }
  let best = cands[0], bs = -1e9, bestSafe = false;
  for (const c of cands) {
    if (!nav.freeAt(c[0], c[1], c[2])) continue;
    let md = 1e9, seen = 0; for (const p of foes) { const d = Math.hypot(p.x - c[0], p.z - c[2]); md = Math.min(md, d); if (d < 90 && seen < 3 && los(p.x, p.y + 1.6, p.z, c[0], c[1] + 1.5, c[2])) seen++; }
    const safe = md > SAFE && !seen;
    let sc = (md < SAFE ? md * 4 - 140 : Math.min(md, 50)) - seen * 90 + rand(0, 8) + (safe ? 200 : 0);
    if (friends && friends.length) { let fd = 1e9; for (const f of friends) fd = Math.min(fd, Math.hypot(f.x - c[0], f.z - c[2])); sc += 30 - Math.min(fd, 60) * 0.6; }
    else if (md > 95) sc -= (md - 95) * 0.4; // FFA: near the action, not the far corner
    if (sc > bs) { bs = sc; best = c; bestSafe = safe; }
  }
  if (!bestSafe && list && !_fb && foes.length) return pickSpawn(foes, friends, null, true); // home spawn camped → flip
  if (!bestSafe && !list && _fb !== 2 && foes.length) return pickSpawn(foes, friends, null, 2); // nothing safe among the first picks: search the whole map harder
  return best;
}
function dmSpawnPoint(avoid, near, list) { return pickSpawn(avoid, near, list); }
function dmSpawnPointOld(avoid, near, list) {
  const L = world.L, cands = list ? list.map(([x, z]) => [x, TH(x, z) + 0.05, z]) : L.enemySpawns.map(([x, z]) => [x, TH(x, z) + 0.05, z]).concat([[L.spawn.x, L.spawn.y + 0.05, L.spawn.z]]);
  let best = cands[0], bs = -1e9;
  for (const c of cands) { let md = 1e9; for (const p of avoid) md = Math.min(md, Math.hypot(p.x - c[0], p.z - c[2]));
    let sc = Math.min(md, 60) + rand(0, 10); if (near && near.length) { let nd = 1e9; for (const p of near) nd = Math.min(nd, Math.hypot(p.x - c[0], p.z - c[2])); sc = (md > 14 ? 100 : md) - nd * 0.8 + rand(0, 4); }
    if (sc > bs) { bs = sc; best = c; } }
  return best;
}
const TEAMC = [0x3fa7ff, 0xff5a5a];
function combatants() { return enemies.filter(e => !e.dead).map(e => ({ pos: e.pos, team: e.team })).concat(player.alive ? [{ pos: player.pos, team: BD.teams ? 0 : -1 }] : []); }
function teamSpawn(team) { const all = combatants(); if (!BD.teams) return dmSpawnPoint(all.map(c => c.pos)); const ts = world.L.teamSpawns, foes = all.filter(c => c.team !== team).map(c => c.pos), mates = all.filter(c => c.team === team).map(c => c.pos);
  if (ts && ts[team] && (!foes.length || game.time - (BD.startT || 0) < 6)) return pickSpawn(foes, null, ts[team]); // match start: home base
  if (ts && ts[team]) return pickSpawn(foes, mates, ts[team].concat(mates.length ? [] : ts[team])); return dmSpawnPoint(all.filter(c => c.team !== team).map(c => c.pos), all.filter(c => c.team === team).map(c => c.pos)); }
function spawnBot(st) {
  const [x, y, z] = teamSpawn(st.team);
  const k = world.nav.nearestFree(x + rand(-2, 2), z + rand(-2, 2), 6), [cx, cz] = k >= 0 ? world.nav.center(k) : [x, z];
  const e = new Enemy('bot', cx, cz, 1, { T: st.T, name: st.name, sash: st.color, y: 0, faction: BD.teams ? st.team : hashStr(st.name) & 1 }); e.stat = st; e.team = st.team; e.protT = game.time + 2.5; enemies.push(e); if (oitcOn()) oitcArmBot(e, 1); if (shOn()) shArm(e); if (aonOn()) aonArm(e); if (snsOn()) snsArm(e); e.hbs = Math.random() < 0.12; e.prad = Math.random() < 0.15; /* some bots carry a heartbeat sensor */
  if (BD.teams) laneStart(e);
  if (BD.teams && st.team === 0) { e.tag = makeNameTag(st.name, TEAMC[0], clanOf(st)); e.tag.position.y = 2.25 / e.s; e.inner.add(e.tag); }
}
function laneStart(e) { /* each life opens by pushing one lane (south / mid / north, spread across the team), so all three lanes see fights like CoD */
  const [bx0, bz0, bx1, bz1] = world.L.bounds, w = bz1 - bz0, mates = enemies.filter(o => o !== e && !o.dead && o.team === e.team && o.lane !== undefined), cnt = [0, 0, 0]; for (const o of mates) cnt[o.lane]++;
  e.lane = cnt.indexOf(Math.min(...cnt)); if (Math.random() < 0.2) e.lane = Math.floor(Math.random() * 3);
  const pick = fx => { for (let q = 0; q < 10; q++) { const x = fx + rand(-0.06, 0.06) * (bx1 - bx0), z = bz0 + w * (e.lane / 3 + rand(0.08, 0.25)), n = world.nav.nearestSafe(x, 0, z, 6); if (n < 0) continue; const [px, py, pz] = world.nav.nodePos(n); if (Math.abs(pz - z) > w * 0.15) continue; return new V3(px, py, pz); } return null; };
  const cx = (bx0 + bx1) / 2, own = cx + (e.pos.x - cx) * 0.55, a = e.lane === 1 ? null : pick(own), b = pick(cx); /* off-mid lanes: first slip into the lane on your own half (out of the mid sightline), then push its centre */
  e.roam = a || b; e.laneNext = a ? b : null; e.roamPost = false; }
function startBotMatch() {
  sfx.init(); music.stop(); resize();
  if (!world || world.def !== MAPS[settings.map] || world.shadows !== QUALITY[settings.quality].shadows || (vehReady() && !world.vehOK)) { loadMap(settings.map); world.shadows = QUALITY[settings.quality].shadows; }
  resetRun(); game.mode = 'botdm'; game.phase = 'dm'; potgReset();
  BD.startT = game.time; BD.time = settings.botTime === undefined ? 600 : +settings.botTime; BD.matchT = BD.time || 1e9; BD.respawn = [];
  let n = clamp(settings.bots || 5, 1, 11); BD.sr = settings.botMode === 'sr'; const bm = BD.sr ? 'sd' : settings.botMode; BD.mode = ['tdm', 'kc', 'dom', 'sd', 'hp', 'hq', 'gun', 'inf', 'gf', 'crank', 'oitc', 'dz', 'ctf', 'tdef', 'demo', 'sharp', 'aon', 'jugg', 'prop', 'grind', 'ctl', 'ko', 'up', 'sns', 'pr', 'hpot', 'cyber', 'rein'].includes(bm) ? bm : 'ffa'; const teams = BD.teams = BD.mode !== 'ffa' && BD.mode !== 'gun' && BD.mode !== 'oitc' && BD.mode !== 'sharp' && BD.mode !== 'aon' && BD.mode !== 'jugg' && BD.mode !== 'sns' && BD.mode !== 'hpot'; BD.teamKills = [0, 0];
  if (BD.mode === 'gf') n = 3; /* gunfight is always 2v2 */
  BD.limit = BD.mode === 'pr' || BD.mode === 'cyber' || BD.mode === 'rein' ? 4 : BD.mode === 'up' ? 20 : BD.mode === 'ko' ? 15 : BD.mode === 'ctl' ? 3 : BD.mode === 'grind' ? 50 : BD.mode === 'prop' ? 2 : BD.mode === 'jugg' ? 15 : BD.mode === 'aon' ? 20 : BD.mode === 'sns' ? 20 : BD.mode === 'hpot' ? 25 : BD.mode === 'gf' ? 6 : BD.mode === 'sd' ? 4 : BD.mode === 'hp' || BD.mode === 'hq' ? 250 : BD.mode === 'dz' ? 200 : BD.mode === 'ctf' ? 3 : BD.mode === 'demo' ? 2 : BD.mode === 'tdef' ? 2 * +(settings.botLimitT || 50) : BD.mode === 'dom' ? 2 * +(settings.botLimitT || 50) : +(teams ? settings.botLimitT || 50 : settings.botLimitF || 30);
  BD.stats = [{ name: settings.name || 'You', me: true, cls: settings.cls, kills: 0, deaths: 0, color: teams ? TEAMC[0] : PCOLORS[0], team: teams ? 0 : -1 }];
  const allies = teams ? Math.floor(n / 2) : 0;
  for (let i = 0; i < n; i++) { const p = botProfile(i + Math.floor(Math.random() * 6)); p.name = BOT_NAMES[(i * 3 + 5) % BOT_NAMES.length]; p.T.name = p.name; p.kills = 0; p.deaths = 0; p.team = teams ? (i < allies ? 0 : 1) : -1; if (teams) p.color = TEAMC[p.team]; BD.stats.push(p); }
  const L = world.L; player.alive = true; player.pos.set(L.spawn.x, L.spawn.y + 0.05, L.spawn.z);
  for (const st of BD.stats) if (!st.me && st.team === 1) spawnBot(st);
  if (teams) { const [x, y, z] = teamSpawn(0); player.pos.set(x, y, z); } else { const [x, y, z] = dmSpawnPoint(enemies.map(e => e.pos)); player.pos.set(x, y, z); }
  for (const st of BD.stats) if (!st.me && st.team !== 1) spawnBot(st);
  player.yaw = Math.atan2(player.pos.x, player.pos.z); player.protT = game.time + 2.5; objReset();
  game.state = 'play'; showScreen(null); camera.fov = settings.fov; requestLock(); hudCache = {};
  const MN = { up: 'UPLINK', ko: 'KILL ORDER', ctl: 'CONTROL', pr: 'PRISONER RESCUE', cyber: 'CYBER ATTACK', rein: 'REINFORCE', grind: 'GRIND', prop: 'PROP HUNT', jugg: 'JUGGERNAUT', aon: 'ALL OR NOTHING', sns: 'STICKS AND STONES', hpot: 'HOT POTATO', sharp: 'SHARPSHOOTER', demo: 'DEMOLITION', tdef: 'TEAM DEFENDER', ctf: 'CAPTURE THE FLAG', dz: 'DROP ZONE', oitc: 'ONE IN THE CHAMBER', crank: 'CRANKED', tdm: 'TEAM DEATHMATCH', kc: 'KILL CONFIRMED', dom: 'DOMINATION', up: 'UPLINK', ko: 'KILL ORDER', ctl: 'CONTROL', pr: 'PRISONER RESCUE', cyber: 'CYBER ATTACK', rein: 'REINFORCE', sd: BD.sr ? 'SEARCH & RESCUE' : 'SEARCH & DESTROY', hp: 'HARDPOINT', hq: 'HEADQUARTERS', gun: 'GUN GAME', inf: 'INFECTED', gf: 'GUNFIGHT', ffa: 'FREE-FOR-ALL' }[BD.mode], obj = BD.mode === 'up' ? `grab the satellite drone mid-map · carry it into the enemy uplink for 2 points or throw it through the hoop for 1 · the carrier can't shoot · first to ${BD.limit}` : BD.mode === 'ko' ? `each side has a High Value Target, marked for everyone · only killing the enemy HVT scores · protect yours · first to ${BD.limit}` : BD.mode === 'pr' ? `rescue or guard two hostages · one life per round, teammates can revive you · first to ${BD.limit} rounds` : BD.mode === 'ctl' ? `attack and defend zones A and B · each side has ${CTL_LIVES} lives per round · capture both, or hold until time runs out · sides swap · first to ${BD.limit} rounds` : BD.mode === 'grind' ? `grab dog tags off the fallen, then bank them at A or B · carried tags drop when you die · first side to ${BD.limit} banked` : BD.mode === 'prop' ? 'two rounds, sides swap · props hide among the map clutter for 20 s · hunters get 2:00 to find them · props whistle every 20 s · no respawns' : BD.mode === 'gf' ? '2v2 · one life per round · everyone gets the same random loadout · overtime flag after 40 s · first to 6 rounds · no killstreaks' : BD.sr ? 'S&D with dog tags · plant or defuse at A / B · the fallen drop a tag: a teammate who grabs it brings them back, an enemy who grabs it finishes them · first to 4 rounds' : BD.mode === 'sd' ? 'one life per round · plant or defuse the bomb at A / B · first to 4 rounds' : BD.mode === 'crank' ? `a kill cranks you: faster moves, reloads and swaps, but kill again within ${CRANK_T} s or explode · first side to ${BD.limit}` : BD.mode === 'kc' ? `collect enemy dog tags to score · first side to ${BD.limit}` : BD.mode === 'dom' ? `capture and hold flags A, B and C · first side to ${BD.limit} points` : BD.mode === 'hp' ? `hold the hardpoint to score · it moves every minute · first side to ${BD.limit}` : BD.mode === 'demo' ? `${DM.att === 0 ? 'ATTACK: plant at A and B' : 'DEFEND A and B'} · 5 s plant, 7 s defuse · each site destroyed adds 2:30 · respawns on` : BD.mode === 'tdef' ? `the first kill drops a flag · carry it and your side scores double per kill · first side to ${BD.limit}` : BD.mode === 'ctf' ? `take the enemy flag and bring it to yours · your flag must be home to score · first to ${BD.limit} captures` : BD.mode === 'dz' ? `hold the drop zone to score · every 20 s held drops a care package · it moves every minute · first side to ${BD.limit}` : `first side to ${BD.limit} kills`;
  if (BD.mode === 'gun') ggStart(); if (BD.mode === 'inf') infStart(); if (BD.mode === 'oitc') oitcStart(); if (BD.mode === 'sharp') shStart(); if (BD.mode === 'aon') aonStart(); if (BD.mode === 'sns') snsStart(); if (BD.mode === 'hpot') hpotStart(); if (BD.mode === 'jugg') jgStart(); if (BD.mode === 'prop') propStart();
  startIntro(MN, teams ? `Coalition (${allies + 1}) vs Republican Guard (${n - allies}) · ${obj}` : (BD.mode === 'gun' ? `${BD.limit} weapons, one kill each · knife kills set them back · no killstreaks · ${n} bots` : BD.mode === 'jugg' ? `One player wears the Juggernaut suit · only Juggernaut kills score · kill it to take the suit · first to ${BD.limit} · ${n} bots` : BD.mode === 'hpot' ? `A ticking bomb is handed to one player · shoot or stab someone to pass it on · whoever holds it when it blows loses 3 points, everyone else alive gets 1 · first to ${BD.limit} · ${n} bots` : BD.mode === 'sns' ? `Crossbow, knife and throwing knives only · a throwing-knife kill bankrupts the victim's score · first to ${BD.limit} · ${n} bots` : BD.mode === 'aon' ? `Empty pistol, a knife and two throwing knives · kills earn perks — Scavenger brings bullets · first to ${BD.limit} · ${n} bots` : BD.mode === 'sharp' ? `Everyone gets the same random gun, swapped every 45 s · kills in a life unlock perks · first to ${BD.limit} · ${n} bots` : BD.mode === 'oitc' ? `One bullet · every hit kills · a kill earns a bullet · 3 lives · last one standing · ${n} bots` : `First to ${BD.limit} kills · ${n} bots`));
  if (!game.intro) showMsg(teams ? MN : BD.mode === 'oitc' || BD.mode === 'sharp' || BD.mode === 'aon' || BD.mode === 'sns' || BD.mode === 'hpot' || BD.mode === 'jugg' ? MN : 'BOT DEATHMATCH', teams ? `COALITION (${allies + 1}) vs REPUBLICAN GUARD (${n - allies}) · ${BD.mode === 'prop' ? 'HIDE, THEN HUNT' : BD.mode === 'demo' ? (DM.att === 0 ? 'ATTACK A AND B' : 'DEFEND A AND B') : 'FIRST TO ' + BD.limit}` : BD.mode === 'oitc' ? `ONE BULLET · 3 LIVES · LAST ONE STANDING · ${n} BOTS` : BD.mode === 'jugg' ? `ONLY JUGGERNAUT KILLS SCORE · FIRST TO ${BD.limit}` : BD.mode === 'hpot' ? `HIT SOMEONE TO PASS THE BOMB · FIRST TO ${BD.limit}` : BD.mode === 'sns' ? `KNIFE KILLS BANKRUPT · FIRST TO ${BD.limit}` : BD.mode === 'aon' ? `KNIVES ONLY · KILLS EARN PERKS · FIRST TO ${BD.limit}` : BD.mode === 'sharp' ? `SAME GUN FOR EVERYONE · NEW ONE EVERY 45 S · FIRST TO ${BD.limit}` : `FIRST TO ${BD.limit} KILLS · ${n} BOTS`, 3.5);
}
function botKilled(victim, killer, head) {
  const vs = victim.stat; if (vs) vs.deaths++; if (BD.teams && isAlly(PLAYER_T, victim)) (game.deathMarks || (game.deathMarks = [])).push({ x: victim.pos.x, z: victim.pos.z, t: game.time }); /* a teammate fell here: X on the minimap */
  let kname = 'the swamp';
  if (killer === PLAYER_T) crankMe(); else if (killer instanceof Enemy) crankBot(killer);
  if (killer === PLAYER_T) { const me = BD.stats[0]; me.kills++; game.kills++; ksKill(); if (head) game.heads++; statKill(head, 'bot'); kname = 'You'; hitMarker(true, head); if (head) sfx.play('head'); /* the HEADSHOT medal says it now */
    if (game.time - game.lastKill < 3) game.streak++; else game.streak = 1; game.lastKill = game.time;
    killMedals({ head, dist: victim.pos.distanceTo(player.pos), melee: !!WEAPONS[wst.cur].melee && !game.lastNadeKill && !game.ksKind, back: !!game.lastBackstab, victimKey: victim, victimStreak: victim.lifeK || 0, ks: !!game.ksKind });
    if ((victim.lifeK || 0) >= 5) feedEnded('You', victim.name, victim.lifeK, true); }
  else if (killer && killer.stat) { killer.stat.kills++; kname = killer.name; killer.lifeK = (killer.lifeK || 0) + 1; feedStreak(killer.name, killer.lifeK, false); try { botStreak(killer); } catch (e) {} if ((victim.lifeK || 0) >= 5) feedEnded(killer.name, victim.name, victim.lifeK, false); game.firstBlood = true; }
  if (BD.mode === 'inf' && vs && killer && (killer === PLAYER_T ? BD.stats[0].team : killer.team) === 1) infTurn(vs);
  oitcKill(killer === PLAYER_T ? BD.stats[0] : killer && killer.stat, vs); shKill(killer === PLAYER_T ? BD.stats[0] : killer && killer.stat, vs); aonKill(killer === PLAYER_T ? BD.stats[0] : killer && killer.stat, vs); jgKill(killer === PLAYER_T ? BD.stats[0] : killer && killer.stat, vs);
  ggKill(killer === PLAYER_T ? BD.stats[0] : killer && killer.stat, vs, killer === PLAYER_T ? !!WEAPONS[wst.cur].melee && !game.lastNadeKill && !game.ksKind : !!(killer && killer.W && killer.W.melee));
  victim.lifeK = 0;
  { const kt = killer === PLAYER_T ? 0 : killer && killer.team; if (BD.teams && killer && kt >= 0 && kt !== victim.team) { if (BD.mode === 'kc') objDropTag(victim.pos, victim.team, kt); else if (BD.mode === 'grind') grindDied(victim, victim.pos); else if (BD.mode === 'ko') koKill(victim, kt); else if (BD.mode === 'tdm' || BD.mode === 'crank') BD.teamKills[kt]++; else if (BD.mode === 'tdef') tdefKill(kt, victim.pos); } }
  const tc = t => (BD.teams && t >= 0 ? (t ? '#ff7a7a' : '#7ac4ff') : null), mine = killer === PLAYER_T;
  killFeed(kname, tc(killer ? (mine ? 0 : killer.team) : -1), mine ? killLabel() : killer && killer.W ? killer.W.short : '', head, victim.name, tc(victim.team), mine);
  if (vs && BD.mode !== 'sd' && BD.mode !== 'gf' && BD.mode !== 'prop' && BD.mode !== 'pr' && BD.mode !== 'cyber' && BD.mode !== 'rein' && !(BD.mode === 'ctl' && !ctlLife(vs.team)) && !(BD.mode === 'oitc' && !(vs.lives > 0))) BD.respawn.push({ st: vs, t: BD.mode === 'inf' && vs.team === 1 ? 1.2 : 3 }); /* S&D: one life per round */
  if (BD.sr && vs) srDrop(victim.pos, victim.team, vs);
  checkBotEnd();
}
function botPlayerDie() {
  { const kb = BD.lastAttacker instanceof Enemy ? BD.lastAttacker : null; if (kb) { game.nemesis = kb; kb.lifeK = (kb.lifeK || 0) + 1; feedStreak(kb.name, kb.lifeK, false); try { botStreak(kb); } catch (e) {} if ((game.lifeK || 0) >= 5) feedEnded(kb.name, 'Your', game.lifeK, true); } game.firstBlood = true; }
  ksReset(); if (SURV.tgt) supportCancel();
  const k = BD.lastAttacker instanceof Enemy ? BD.lastAttacker : null; BD.stats[0].deaths++;
  grindDied('me', player.pos); if (BD.mode === 'ctl') game.ctlOut = !ctlLife(0); if (BD.sr) srDrop(player.pos, 0, 'me'); if (k && k.stat) k.stat.kills++; if (BD.mode === 'inf' && k && k.team === 1) infTurn(BD.stats[0]); ggKill(k && k.stat, BD.stats[0], !!(k && k.W && k.W.melee)); oitcKill(k && k.stat, BD.stats[0]); shKill(k && k.stat, BD.stats[0]); aonKill(k && k.stat, BD.stats[0]); jgKill(k && k.stat, BD.stats[0]); if (BD.teams && k) { if (BD.mode === 'kc') objDropTag(player.pos, 0, k.team); else if (BD.mode === 'ko') koKill('me', k.team); else if (BD.mode === 'tdm' || BD.mode === 'crank') BD.teamKills[k.team]++; else if (BD.mode === 'tdef') tdefKill(k.team, player.pos); crankBot(k); }
  { const tc = t => (BD.teams && t >= 0 ? (t ? '#ff7a7a' : '#7ac4ff') : null); killFeed(k ? k.name : null, k ? tc(k.team) : null, k && k.W ? k.W.short : '', !!BD.lastHead, BD.stats[0].name, tc(0), true); }
  player.alive = false; try { martyrDrop(); } catch (e) {} sfx.voice('death', { self: true, pitch: settings.vpitch || 120, vol: 0.8 }); MP.respawnT = BD.mode === 'inf' && BD.stats[0].team === 1 ? 1.5 : 3.5; game.deadT = 0; mouseL = mouseR = false; wst.reloading = false;
  if (k && k._pid) potgKillcam(k._pid);
  if (k) { killedByCard({ name: k.name, card: botCard(k.name), lvl: 3 + Math.abs([...String(k.name)].reduce((h, c) => h * 7 + c.charCodeAt(0) | 0, 0)) % 48, color: BD.teams ? (k.team ? '#ff7a7a' : '#7ac4ff') : '#ff7a7a', weapon: k.W ? k.W.name : '', dist: k.pos.distanceTo(player.pos), head: !!BD.lastHead, hp: k.hp, maxHp: k.maxHp, nemesis: game.nemesis === k && (k.lifeK || 0) >= 2 }); showMsg('', '', 0.01); } else showMsg('ELIMINATED', '', 3); checkBotEnd(); if (k && k._pid) potgKillcam(k._pid);
}
function checkBotEnd() { if (BD.mode === 'gun' || BD.mode === 'inf' || BD.mode === 'oitc' || BD.mode === 'demo' || BD.mode === 'jugg' || BD.mode === 'prop') return; /* gun game ends on the knife kill */ if (BD.teams) { for (const t of [0, 1]) if (BD.teamKills[t] >= BD.limit) endBotMatch((t ? 'The Republican Guard' : 'The Coalition') + ' reached ' + BD.limit + (BD.mode === 'sd' || BD.mode === 'gf' || BD.mode === 'ctl' ? ' rounds' : BD.mode === 'dom' ? ' points' : BD.mode === 'up' ? ' points' : BD.mode === 'ko' ? ' HVT kills' : BD.mode === 'grind' ? ' banked tags' : BD.mode === 'kc' ? ' confirmed kills' : ' kills')); return; } const top = BD.stats.reduce((a, b) => (b.kills > a.kills ? b : a)); if (top.kills >= BD.limit) endBotMatch(top.name + ' reached the kill limit'); }
function updateBotMatch(dt) {
  BD.matchT -= dt; infTick(); if (BD.matchT <= 0) return endBotMatch(BD.mode === 'inf' ? 'The survivors held out' : BD.mode === 'demo' ? (DM.att === 0 ? 'Out of time · the sites held' : 'The sites held') : 'Time limit reached'); objTick(dt);
  for (let i = BD.respawn.length - 1; i >= 0; i--) { BD.respawn[i].t -= dt; if (BD.respawn[i].t <= 0 && !(BD.mode === 'hq' && hqHeld(BD.respawn[i].st.team))) { spawnBot(BD.respawn[i].st); BD.respawn.splice(i, 1); } }
  if (!player.alive && (BD.mode === 'sd' || BD.mode === 'gf' || BD.mode === 'prop' || BD.mode === 'pr' || BD.mode === 'cyber' || BD.mode === 'rein' || (BD.mode === 'ctl' && game.ctlOut))) game.deadT = (game.deadT || 0) + dt;
  if (!player.alive && BD.mode !== 'sd' && BD.mode !== 'gf' && BD.mode !== 'prop' && BD.mode !== 'pr' && BD.mode !== 'cyber' && BD.mode !== 'rein' && !(BD.mode === 'ctl' && game.ctlOut) && !(BD.mode === 'hq' && hqHeld(0) && MP.respawnT <= 0)) { MP.respawnT -= dt; game.deadT = (game.deadT || 0) + dt; if (MP.respawnT <= 0 && !(oitcOn() && !(BD.stats[0].lives > 0))) { mpRespawn(); if (ggOn()) ggGive(BD.stats[0]); if (oitcOn()) oitcGive(BD.stats[0]); if (shOn()) shGive(BD.stats[0]); if (aonOn()) aonGive(BD.stats[0]); if (snsOn()) snsGive(BD.stats[0]); if (infOn() && BD.stats[0].team === 1) infArm(BD.stats[0]); const myT = BD.mode === 'inf' ? BD.stats[0].team : 0; if (!game.tacSpawn) { const [x, y, z] = teamSpawn(myT); player.pos.set(x, y, z); player.yaw = Math.atan2(x, z); } } }
}
function endBotMatch(why) {
  if (game.outro || game.finalKC || (game.state !== 'play' && game.state !== 'paused')) return;
  let res; if (game.nukeWin) res = game.nukeWin; else if (BD.mode === 'demo') res = (DM.win >= 0 ? DM.win : 1 - DM.att) === 0 ? 'win' : 'loss'; else if (BD.teams) { const [b, r] = BD.teamKills; res = b === r ? 'draw' : b > r ? 'win' : 'loss'; } else { const top = BD.stats.reduce((a, b) => (jgOn() ? (b.jk || 0) > (a.jk || 0) : oitcOn() ? ((b.lives || 0) > (a.lives || 0) || ((b.lives || 0) === (a.lives || 0) && b.kills > a.kills)) : b.kills > a.kills) ? b : a); res = top.me ? 'win' : 'loss'; }
  if (game.state === 'paused') { game.state = 'play'; showScreen(null); } finalKillcam(() => startOutro(res, why, () => endBotMatchNow(why)));
}
function endBotMatchNow(why) {
  if (game.state !== 'play' && game.state !== 'paused') return;
  game.state = 'mpover'; if (document.pointerLockElement) document.exitPointerLock();
  const rows = BD.stats.slice().sort((a, b) => (BD.teams ? a.team - b.team : 0) || (BD.mode === 'gun' ? (b.gg || 0) - (a.gg || 0) : 0) || (BD.mode === 'oitc' ? (b.lives || 0) - (a.lives || 0) : 0) || (BD.mode === 'jugg' ? (b.jk || 0) - (a.jk || 0) : 0) || b.kills - a.kills || a.deaths - b.deaths);
  let won;
  if (BD.mode === 'inf') { const surv = BD.stats.filter(s => s.team === 0).length; won = surv > 0 ? BD.stats[0].team === 0 : BD.stats[0].team === 1; $('mpWinner').textContent = surv > 0 ? 'SURVIVORS WIN' : 'INFECTED WIN'; $('mpWhy').textContent = why + ' · ' + surv + ' survivor' + (surv === 1 ? '' : 's') + ' left'; }
  else if (BD.teams) { const [b, r] = BD.teamKills; won = b > r; $('mpWinner').textContent = b === r ? 'DRAW' : b > r ? 'COALITION VICTORY' : 'REPUBLICAN GUARD VICTORY'; $('mpWhy').textContent = `${why} · Coalition ${b} – ${r} Rep. Guard`; }
  else { won = rows[0].me; $('mpWinner').textContent = rows[0].me ? 'YOU WIN!' : rows[0].name.toUpperCase() + ' WINS'; $('mpWhy').textContent = why; }
  $('mpBoard').innerHTML = codBoard() + `<div class="mysum">${statEnd(BD.teams ? ({ kc: 'KILL CONFIRMED', dom: 'DOMINATION', up: 'UPLINK', ko: 'KILL ORDER', ctl: 'CONTROL', pr: 'PRISONER RESCUE', cyber: 'CYBER ATTACK', rein: 'REINFORCE', sd: BD.sr ? 'SEARCH & RESCUE' : 'SEARCH & DESTROY', hp: 'HARDPOINT', hq: 'HEADQUARTERS', dz: 'DROP ZONE', ctf: 'CAPTURE THE FLAG', tdef: 'TEAM DEFENDER', demo: 'DEMOLITION' }[BD.mode] || 'TEAM DEATHMATCH') : 'BOT FFA', BD.teams && BD.teamKills[0] === BD.teamKills[1] ? 'draw' : won ? 'win' : 'loss', BD.stats[0].deaths)}</div>`; $('mpToLobby').textContent = 'BACK TO MENU';
  showScreen('mpover'); voteStart();
}
function codBoard() { /* CoD-style scoreboard: one table per side (or one FFA table), score = 100 per kill, K/D */
  const row = (p, i) => `<tr class="${p.me ? 'me' : ''}"><td>${i + 1}</td><td><i style="background:#${new THREE.Color(p.color).getHexString()}"></i>${clanHtml(p)}${esc(p.name)}${p.me ? '' : ' <em>BOT</em>'}</td><td>${esc(CLASSES[p.cls] ? CLASSES[p.cls].name : '')}</td><td>${p.kills * 100}</td><td>${p.kills}</td><td>${p.deaths}</td><td>${(p.kills / Math.max(1, p.deaths)).toFixed(2)}</td></tr>`;
  const head = '<tr><th>#</th><th>PLAYER</th><th>CLASS</th><th>SCORE</th><th>K</th><th>D</th><th>K/D</th></tr>', sort = a => a.slice().sort((x, y) => (BD.mode === 'gun' ? (y.gg || 0) - (x.gg || 0) : 0) || (BD.mode === 'oitc' ? (y.lives || 0) - (x.lives || 0) : 0) || (BD.mode === 'jugg' ? (y.jk || 0) - (x.jk || 0) : 0) || y.kills - x.kills || x.deaths - y.deaths);
  if (!BD.teams) return `<div class="cbh"><b>${BD.mode === 'gun' ? 'GUN GAME' : BD.mode === 'oitc' ? 'ONE IN THE CHAMBER' : BD.mode === 'sharp' ? 'SHARPSHOOTER' : BD.mode === 'aon' ? 'ALL OR NOTHING' : BD.mode === 'sns' ? 'STICKS AND STONES' : BD.mode === 'hpot' ? 'HOT POTATO' : BD.mode === 'jugg' ? 'JUGGERNAUT' : 'FREE-FOR-ALL'}</b><span>${BD.mode === 'gun' ? BD.limit + ' WEAPONS' : BD.mode === 'oitc' ? BD.stats.filter(s => s.lives > 0).length + ' LEFT' : 'FIRST TO ' + BD.limit}</span></div><table class="sb cb">${head}${sort(BD.stats).map(row).join('')}</table>`;
  const side = t => { const ps = sort(BD.stats.filter(p => p.team === t)); return `<div class="cbt t${t}"><div class="cbh"><b>${BD.mode === 'inf' ? (t ? 'INFECTED' : 'SURVIVORS') : t ? 'REPUBLICAN GUARD' : 'COALITION'}</b><span>${BD.teamKills[t]}</span></div><table class="sb cb">${head}${ps.map(row).join('')}</table></div>`; };
  return `<div class="cbh top"><b>${{ kc: 'KILL CONFIRMED', dom: 'DOMINATION', up: 'UPLINK', ko: 'KILL ORDER', ctl: 'CONTROL', pr: 'PRISONER RESCUE', cyber: 'CYBER ATTACK', rein: 'REINFORCE', sd: BD.sr ? 'SEARCH & RESCUE' : 'SEARCH & DESTROY', hp: 'HARDPOINT', hq: 'HEADQUARTERS', dz: 'DROP ZONE', ctf: 'CAPTURE THE FLAG', tdef: 'TEAM DEFENDER', demo: 'DEMOLITION', inf: 'INFECTED' }[BD.mode] || 'TEAM DEATHMATCH'}</b><span>${BD.mode === 'inf' ? 'SURVIVE 4:00' : 'FIRST TO ' + BD.limit}</span></div>` + side(0) + side(1); }
function botTable(rows) {
  return `<table class="sb"><tr><th>#</th><th>PLAYER</th><th>CLASS</th><th>K</th><th>D</th></tr>` + rows.map((p, i) => `<tr class="${p.me ? 'me' : ''}"><td>${i + 1}</td><td><i style="background:#${new THREE.Color(p.color).getHexString()}"></i>${clanHtml(p)}${esc(p.name)}${p.me ? '' : ' 🤖'}</td><td>${esc(CLASSES[p.cls] ? CLASSES[p.cls].name : '')}</td><td>${p.kills}</td><td>${p.deaths}</td></tr>`).join('') + '</table>';
}

