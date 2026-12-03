// ---- DAILY CHALLENGES (CoD-style): three fresh challenges every day, picked from a pool by the date, each worth a chunk of XP.
//      Progress is saved with your career stats; completing one pops a banner mid-match and pays the XP on the spot.
const CH_POOL = [
  { id: 'ar', t: 'Get 15 kills with Assault Rifles', n: 15, xp: 1500, k: e => e.kill && e.cat === 'AR' },
  { id: 'smg', t: 'Get 15 kills with SMGs', n: 15, xp: 1500, k: e => e.kill && e.cat === 'SMG' },
  { id: 'lmg', t: 'Get 10 kills with LMGs', n: 10, xp: 1500, k: e => e.kill && e.cat === 'LMG' },
  { id: 'sg', t: 'Get 10 kills with Shotguns', n: 10, xp: 1500, k: e => e.kill && e.cat === 'SHOTGUN' },
  { id: 'sn', t: 'Get 5 kills with Sniper Rifles', n: 5, xp: 1800, k: e => e.kill && e.cat === 'SNIPER' },
  { id: 'mr', t: 'Get 8 kills with Marksman Rifles', n: 8, xp: 1500, k: e => e.kill && e.cat === 'MARKSMAN' },
  { id: 'pi', t: 'Get 8 kills with Handguns', n: 8, xp: 1500, k: e => e.kill && e.cat === 'PISTOL' },
  { id: 'hs', t: 'Get 10 headshot kills', n: 10, xp: 1800, k: e => e.kill && e.head },
  { id: 'sl', t: 'Get 3 kills while sliding', n: 3, xp: 2000, k: e => e.kill && e.slide },
  { id: 'hip', t: 'Get 10 hip-fire kills (without aiming)', n: 10, xp: 1500, k: e => e.kill && !e.ads && !e.melee && !e.nade },
  { id: 'air', t: 'Get 3 kills while in the air', n: 3, xp: 2000, k: e => e.kill && e.air },
  { id: 'mel', t: 'Get 3 melee kills', n: 3, xp: 1800, k: e => e.kill && e.melee },
  { id: 'nd', t: 'Get 3 lethal equipment kills', n: 3, xp: 1800, k: e => e.kill && e.nade },
  { id: 'st', t: 'Get a 5-kill streak', n: 1, xp: 2000, k: e => e.kill && e.streak === 5 },
  { id: 'win', t: 'Win 2 matches', n: 2, xp: 2000, k: e => e.match && e.result === 'win' },
  { id: 'play', t: 'Complete 3 matches', n: 3, xp: 1500, k: e => e.match && e.result !== 'run' },
];
const chDay = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
function chToday() { // the day's three challenges (seeded by the date, so they're the same all day and change at midnight)
  const day = chDay(); let C = STATS.ch; if (!C || C.day !== day) { const R = seeded(day), ids = CH_POOL.map(c => c.id), pick = [];
    while (pick.length < 3) { const id = ids.splice(Math.floor(R() * ids.length), 1)[0]; if (!(pick.includes('win') && id === 'play' || pick.includes('play') && id === 'win')) pick.push(id); }
    C = STATS.ch = { day, ids: pick, p: {}, done: {} }; }
  return C.ids.map(id => Object.assign({}, CH_POOL.find(c => c.id === id), { p: C.p[id] || 0, done: !!C.done[id] })).filter(c => c.t); }
function chEvent(e) { // e: { kill, head, cat, slide, ads, air, melee, nade, streak } or { match, result }
  try { const C = STATS.ch && STATS.ch.day === chDay() ? STATS.ch : (chToday(), STATS.ch);
    for (const c of chToday()) { if (c.done || !c.k(e)) continue; const p = C.p[c.id] = Math.min(c.n, (C.p[c.id] || 0) + 1);
      if (p >= c.n) { C.done[c.id] = 1; STATS.chDone = (STATS.chDone | 0) + 1; const go = () => { showMsg('CHALLENGE COMPLETE', c.t.toUpperCase() + ' · +' + c.xp + ' XP', 2.6); sfx.play('levelup'); };
        if (game.state === 'play') setTimeout(go, e.kill ? 900 : 0); gainXP(c.xp, 'CHALLENGE'); } }
  } catch (err) {} }
function chKill(head) { const w = WEAPONS[wst.cur] || {}, P = player;
  chEvent({ kill: 1, head: !!head, cat: game.lastNadeKill ? '' : w.cat, nade: !!game.lastNadeKill, melee: !game.lastNadeKill && !!w.melee, slide: !!P.sliding, ads: wst.ads > 0.6, air: !P.onGround && !P.onLadder, streak: game.streak | 0 }); }
function chPanel() { // the career-tab card: today's three, progress bars, time until they reset
  const L = chToday(), now = new Date(), mid = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1), h = Math.max(0, (mid - now) / 3.6e6);
  return `<div class="chal"><div class="chh"><b>DAILY CHALLENGES</b><small>New challenges in ${Math.floor(h)}h ${Math.floor(h % 1 * 60)}m</small></div>${L.map(c => `<div class="chi${c.done ? ' done' : ''}"><div><b>${c.t}</b><small>${c.done ? 'COMPLETE' : c.p + ' / ' + c.n}</small></div><i><u style="width:${Math.round(c.p / c.n * 100)}%"></u></i><em>+${c.xp} XP</em></div>`).join('')}</div>`; }
