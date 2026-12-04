// ---- JUGGERNAUT (MW3 mode): bot FFA. One random player starts in the Juggernaut suit; only kills made AS the Juggernaut score, and
//      whoever kills the Juggernaut takes the suit. The Juggernaut is a pip on everyone's radar and every bot hunts it. First to 15.
const jgOn = () => !MP.active && game.mode === 'botdm' && BD.mode === 'jugg';
const JG = { who: null, startT: 0, huntT: 0 };
const jgEnt = st => (st && !st.me ? enemies.find(o => o.stat === st && !o.dead) : null);
function jgStart() { JG.who = null; JG.startT = 3; for (const st of BD.stats) st.jk = 0; }
function jgMake(st) { JG.who = st; if (!st) return; if (st.me) { if (player.alive) { juggSuit(); showMsg('YOU ARE THE JUGGERNAUT', 'Only your kills as the Juggernaut score', 1.8); } }
  else { const e = jgEnt(st); if (e) { botJugg(e); showMsg('NEW JUGGERNAUT', String(st.name).toUpperCase(), 1.4); } } sfx.play('wave'); }
function jgKill(kst, vst) { if (!jgOn()) return;
  if (kst && kst === JG.who && kst !== vst) { kst.jk = (kst.jk || 0) + 1; if (kst.jk >= BD.limit) setTimeout(() => endBotMatch((kst.me ? 'You' : kst.name) + ' scored ' + BD.limit + ' as the Juggernaut'), 50); }
  if (vst && vst === JG.who) { const nxt = kst && kst !== vst ? kst : null; JG.who = null; if (nxt) setTimeout(() => { if (jgOn() && !JG.who) jgMake(nxt); }, 50); else JG.startT = 2; } }
function jgAliveSt() { const a = BD.stats.filter(st => (st.me ? player.alive : !!jgEnt(st))); return a[Math.floor(Math.random() * a.length)] || null; }
function jgTick(dt) { if (!jgOn()) { const el = $('jghud'); if (el && el.style.display !== 'none') el.style.display = 'none'; return; }
  if (!JG.who && JG.startT > 0 && (JG.startT -= dt) <= 0) jgMake(jgAliveSt());
  const W = JG.who, e = jgEnt(W); if (W && !W.me && e && !e.jugg) botJugg(e); /* a respawning juggernaut never happens: it changes hands on death */
  if (W && W.me && player.alive && !player.jugg) juggSuit();
  if ((JG.huntT -= dt) <= 0) { JG.huntT = 1.2; const p = W ? (W.me ? (player.alive ? player.pos : null) : e && e.pos) : null; if (p) for (const o of enemies) if (!o.dead && o.bot && o !== e && !(o.state === 'engage' && o.visible && o.target) && Math.random() < 0.6) { o.investigate = p.clone(); o.repathT = 0; } }
  let el = $('jghud'); if (!el) { el = document.createElement('div'); el.id = 'jghud'; $('hud').appendChild(el); } el.style.display = '';
  setHTML(el, !W ? '<b>CHOOSING A JUGGERNAUT…</b>' : W.me ? `<b>YOU ARE THE JUGGERNAUT</b><span>${W.jk || 0} / ${BD.limit}</span>` : `<b>JUGGERNAUT · ${esc(String(W.name).toUpperCase())}</b><span>${W.jk || 0} / ${BD.limit}</span>`); }
function jgScore() { const me = BD.stats[0]; let lead = null; for (const p of BD.stats) if (!lead || (p.jk || 0) > (lead.jk || 0)) lead = p; setText('leftl', 'LEADER'); setText('left', lead && lead.jk > 0 ? esc(lead.name.slice(0, 10)) + ' ' + lead.jk : '–'); setText('scorel', 'JUGG KILLS'); setText('score', (me.jk || 0) + ' / ' + BD.limit); }
const _jgPips = decoyPips; decoyPips = function (cb) { _jgPips(cb); if (!jgOn() || !JG.who || JG.who.me) return; const e = jgEnt(JG.who); if (e) cb(e.pos.x, e.pos.z); };
