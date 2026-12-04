// ---- KILL ORDER (MW2023): each side has a High Value Target, marked for everyone through walls. Only killing the enemy HVT scores;
//      when an HVT falls (or leaves), a new one is picked from that side's living players. Bots escort their own HVT and hunt the enemy one.
const koOn = () => !MP.active && game.mode === 'botdm' && BD.mode === 'ko';
const KO = { hvt: [null, null], gone: [0, 0], steerT: 0 };
function koInit() { KO.hvt = [null, null]; KO.gone = [0, 0]; KO.steerT = 0; BD.teamKills = [0, 0]; }
function koAliveOf(st) { if (!st) return null; if (st.me) return player.alive ? { me: true, pos: player.pos } : null; const e = enemies.find(o => !o.dead && o.stat === st); return e ? { e, pos: e.pos } : null; }
function koPick(t) { const pool = BD.stats.filter(st => st.team === t && koAliveOf(st)); if (!pool.length) { KO.hvt[t] = null; return; } const st = pool[Math.floor(Math.random() * pool.length)]; KO.hvt[t] = st;
  if (st.me) showMsg('YOU ARE THE HIGH VALUE TARGET', 'Stay alive · your team will escort you', 2.5); else showHint((t === 0 ? 'NEW FRIENDLY HVT · ' : 'NEW ENEMY HVT · ') + String(st.name).toUpperCase(), t === 0 ? '#7ac4ff' : '#ff7a7a'); }
function koIsHvt(victim) { const st = victim === 'me' ? BD.stats[0] : victim && victim.stat; return !!st && (KO.hvt[0] === st || KO.hvt[1] === st); }
function koKill(victim, killerTeam) { if (!koOn()) return; const st = victim === 'me' ? BD.stats[0] : victim.stat; if (!st || KO.hvt[st.team] !== st || killerTeam === st.team) return;
  BD.teamKills[killerTeam]++; KO.hvt[st.team] = null; KO.gone[st.team] = 0;
  if (killerTeam === 0) { showMsg('HVT ELIMINATED', String(st.name).toUpperCase(), 1.8); sfx.play('levelup'); } else { showMsg(st.me ? 'YOU WERE ELIMINATED' : 'YOUR HVT WAS ELIMINATED', '', 1.8); sfx.play('wave'); } }
function koTick(dt) { if (!koOn()) return; for (const t of [0, 1]) { const st = KO.hvt[t]; if (st && koAliveOf(st)) { KO.gone[t] = 0; continue; } KO.gone[t] += dt; if (KO.gone[t] > 1.5) { KO.gone[t] = 0; koPick(t); } }
  KO.steerT -= dt; if (KO.steerT > 0) return; KO.steerT = 0.6;
  for (const e of enemies) { if (e.dead || !e.bot || e.team < 0 || e.state === 'engage' || (e.visible && e.target)) continue; const mine = KO.hvt[e.team], foe = KO.hvt[1 - e.team];
    if (mine === e.stat) { if (!e.roam || !(e.holdT > 0)) { if (Math.random() < 0.5) objGo(e, objSpot(e.pos.x, e.pos.y, e.pos.z, 2, 8), rand(4, 8), true); } continue; } /* the HVT plays it safe */
    const fa = koAliveOf(foe), ma = koAliveOf(mine), roleHunt = (BD.stats.indexOf(e.stat) % 3) !== 0; /* two in three hunt, one in three escorts */
    if (fa && (roleHunt || !ma)) { if (!e.roam || Math.hypot(e.roam.x - fa.pos.x, e.roam.z - fa.pos.z) > 6) { objGo(e, objSpot(fa.pos.x, fa.pos.y, fa.pos.z, 2, 7), 0); e.lastKnown && e.lastKnown.copy(fa.pos); } }
    else if (ma) { if (Math.hypot(e.pos.x - ma.pos.x, e.pos.z - ma.pos.z) > 7 || !e.roam) objGo(e, objSpot(ma.pos.x, ma.pos.y, ma.pos.z, 2, 6), rand(2, 4), true); } } }
function koHud(h) { if (!koOn()) return; const nm = st => st ? (st.me ? 'YOU' : String(st.name).toUpperCase()) : '—';
  const html = `<span class="of sd" style="width:auto;padding:0 10px;border-radius:8px;color:#cfe8ff;border-color:#3fa7ff;background:rgba(0,16,40,.5)">PROTECT · ${nm(KO.hvt[0])}</span> <span class="of sd" style="width:auto;padding:0 10px;border-radius:8px;color:#ffc4c4;border-color:#ff5a5a;background:rgba(40,0,0,.5)">KILL · ${nm(KO.hvt[1])}</span>`; if (h._h !== html) { h._h = html; h.innerHTML = html; } }
function koWpts(add) { if (!koOn()) return; for (const t of [0, 1]) { const st = KO.hvt[t], a = koAliveOf(st); if (!a || a.me) continue; add('ko' + t, a.pos.x, a.pos.y + 2.45, a.pos.z, t === 0 ? 'PROTECT' : 'HVT', t === 0 ? '#7ac4ff' : '#ff3a3a', 0); } }
function koRadar(zone) { if (!koOn()) return; for (const t of [0, 1]) { const a = koAliveOf(KO.hvt[t]); if (a) zone(a.pos.x, a.pos.z, 2.2, t === 0 ? '#3fa7ff' : '#ff3a3a', 'HVT', 0, '#fff'); } }
