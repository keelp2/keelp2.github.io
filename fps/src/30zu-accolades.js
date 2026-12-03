// ---- #155 ACCOLADES (MW2019/BO): after the match you get up to three accolade cards for how you played, each worth a bit of XP.
//      Built from the match: kills/deaths/heads/accuracy, your best life streak, distance moved, and the medals you earned.
function accState() { return game.acc || (game.acc = { dist: 0, best: 0, med: {}, last: null, still: 0 }); }
{ const _m = medal; medal = function (name) { try { const A = accState(); A.med[name] = (A.med[name] || 0) + 1; } catch (e) {} return _m.apply(this, arguments); }; }
KSFX.push(function accTick(dt) { if (game.state !== 'play' || !player.alive || game.statDone) return; const A = accState(), P = player.pos;
  if (A.last) { const d = Math.hypot(P.x - A.last.x, P.z - A.last.z); if (d < 3) A.dist += d; if (d < dt * 0.4) A.still += dt; } A.last = { x: P.x, z: P.z }; A.best = Math.max(A.best, game.lifeK | 0); });
const ACCO = [ /* [id, title, line, rank, test(s)] — higher rank shows first */
  ['nuke', 'UNSTOPPABLE', 'Best streak of 10+', 10, s => s.best >= 10],
  ['mvp', 'MOST KILLS', 'Top of the board', 9, s => s.top && s.k >= 3],
  ['ghost', 'UNTOUCHABLE', 'No deaths', 9, s => s.d === 0 && s.t > 60 && s.k >= 1],
  ['head', 'HEADHUNTER', 'Most of your kills were headshots', 8, s => s.h >= 3 && s.h / Math.max(1, s.k) >= 0.4],
  ['blood', 'BLOODTHIRSTY', 'Best streak of 5+', 7, s => s.best >= 5],
  ['aim', 'MARKSMAN', 'Accuracy of 40% or better', 7, s => s.shots >= 30 && s.acc >= 40],
  ['long', 'LONG RANGE', '3+ longshots', 6, s => (s.med.LONGSHOT | 0) >= 3],
  ['blade', 'BUTCHER', '2+ melee kills', 6, s => (s.med['MELEE KILL'] | 0) + (s.med.FINISHER | 0) >= 2],
  ['cq', 'CLOSE QUARTERS', '3+ point-blank kills', 5, s => (s.med['POINT BLANK'] | 0) >= 3],
  ['rev', 'AVENGER', '2+ revenge kills', 5, s => (s.med.REVENGE | 0) >= 2],
  ['buzz', 'BUZZKILL', 'Ended 2+ enemy streaks', 5, s => (s.med.BUZZKILL | 0) >= 2],
  ['run', 'MARATHON', 'Covered 800 m+', 4, s => s.dist >= 800],
  ['camp', 'STATIONARY', 'Barely moved all match', 4, s => s.t > 90 && s.dist < 150],
  ['spray', 'SPRAY AND PRAY', 'Lots of lead, little aim', 3, s => s.shots >= 400 && s.acc < 15],
  ['trig', 'TRIGGER HAPPY', '400+ rounds fired', 3, s => s.shots >= 400],
  ['sponge', 'BULLET SPONGE', '10+ deaths', 2, s => s.d >= 10],
  ['peace', 'PACIFIST', 'No kills at all', 1, s => s.k === 0 && s.t > 60],
  ['grunt', 'GRUNT', 'Showed up and fought', 0, s => s.k >= 1] ];
const ACCO_ICON = { nuke: 'star', mvp: 'star', ghost: 'shield', head: 'circle', blood: 'shield', aim: 'circle', long: 'circle', blade: 'hex', cq: 'hex', rev: 'shield', buzz: 'shield', run: 'hex', camp: 'hex', spray: 'circle', trig: 'circle', sponge: 'shield', peace: 'circle', grunt: 'hex' };
function accoPick(deaths) { const A = accState(); let top = false; try { if (game.mode === 'botdm' && BD.stats) { const me = BD.stats.find(p => p.me); top = !!me && BD.stats.every(p => p === me || p.kills < me.kills); } } catch (e) {}
  const s = { k: game.kills | 0, d: deaths | 0, h: game.heads | 0, shots: game.shots | 0, acc: game.shots ? Math.round(game.hits / game.shots * 100) : 0, best: Math.max(A.best, game.lifeK | 0), dist: Math.round(A.dist), t: game.runTime || game.time || 0, med: A.med, top };
  return ACCO.filter(a => { try { return a[4](s); } catch (e) { return false; } }).sort((a, b) => b[3] - a[3]).slice(0, 3); }
function accoRes(deaths) { const list = accoPick(deaths); if (!list.length) return ''; const xp = 150 * list.length; STATS.xp += xp; try { saveStats(); } catch (e) {}
  const card = (a, i) => { const [c] = a[3] >= 8 ? ['#ffcf3a'] : a[3] >= 5 ? ['#5ab8ff'] : ['#b8c2cc']; return `<div class="acc" style="animation-delay:${0.35 + i * 0.25}s"><svg viewBox="0 0 64 64"><g fill="${c}" stroke="rgba(0,0,0,.5)" stroke-width="2">${MEDAL_GLYPH[ACCO_ICON[a[0]] || 'hex']}</g><text x="32" y="38" text-anchor="middle" font-size="15" font-weight="800" fill="#111" font-family="Arial">${a[1].split(' ').map(w => w[0]).join('').slice(0, 2)}</text></svg><b>${a[1]}</b><small>${a[2]}</small><em>+150 XP</em></div>`; };
  return `<div class="accs"><h5>ACCOLADES</h5><div>${list.map(card).join('')}</div></div>`; }
{ const st = document.createElement('style'); st.textContent = '.accs{margin:12px auto 0;max-width:520px}.accs h5{margin:0 0 6px;font:700 11px/1 Rajdhani,Arial,sans-serif;letter-spacing:3px;color:#9aa4ae;text-align:left}.accs>div{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.acc{background:linear-gradient(180deg,rgba(255,255,255,.08),rgba(255,255,255,.02));border:1px solid rgba(255,255,255,.14);border-radius:4px;padding:8px 6px;display:flex;flex-direction:column;align-items:center;gap:3px;opacity:0;transform:translateY(8px) scale(.96);animation:accIn .45s cubic-bezier(.2,.8,.2,1) forwards}.acc svg{width:40px;height:40px}.acc b{font:700 13px/1.1 Rajdhani,Arial,sans-serif;letter-spacing:1px;text-align:center}.acc small{font-size:11px;color:#9aa4ae;text-align:center;line-height:1.2}.acc em{font-style:normal;font-size:11px;color:#ffcf6b;font-weight:700}@keyframes accIn{to{opacity:1;transform:none}}@media(max-width:480px){.accs>div{grid-template-columns:1fr}}'; document.head.appendChild(st); }
