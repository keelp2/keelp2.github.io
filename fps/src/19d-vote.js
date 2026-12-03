/* ===== map & mode vote between bot matches (CoD lobby): two map/mode picks plus RANDOM, bots vote over a 15 s timer, then straight into the next match ===== */
const VMN = { up: 'UPLINK', blitz: 'BLITZ', ko: 'KILL ORDER', ctl: 'CONTROL', pr: 'PRISONER RESCUE', cyber: 'CYBER ATTACK', rein: 'REINFORCE', grind: 'GRIND', sr: 'SEARCH & RESCUE', prop: 'PROP HUNT', jugg: 'JUGGERNAUT', aon: 'ALL OR NOTHING', sns: 'STICKS AND STONES', hpot: 'HOT POTATO', sharp: 'SHARPSHOOTER', demo: 'DEMOLITION', tdef: 'TEAM DEFENDER', ctf: 'CAPTURE THE FLAG', dz: 'DROP ZONE', oitc: 'ONE IN THE CHAMBER', crank: 'CRANKED', tdm: 'TEAM DEATHMATCH', kc: 'KILL CONFIRMED', dom: 'DOMINATION', sd: 'SEARCH & DESTROY', hp: 'HARDPOINT', hq: 'HEADQUARTERS', gun: 'GUN GAME', inf: 'INFECTED', gf: 'GUNFIGHT', ffa: 'FREE-FOR-ALL' }, VMODES = Object.keys(VMN);
let VOTE = { on: false };
function voteOpts() { const cur = settings.map, mode = VMN[settings.botMode] ? settings.botMode : 'ffa', maps = liveMaps().filter(i => i !== cur).sort(() => Math.random() - 0.5);
  return [{ map: maps[0], mode }, { map: maps[1], mode: pick(VMODES.filter(m => m !== mode)) }, { rand: true }]; }
function voteStart() {
  voteStop(); const el = $('mpVote'); if (!el || game.mode !== 'botdm') return;
  VOTE = { on: true, win: -1, opts: voteOpts(), votes: [0, 0, 0], mine: -1, t: 15, bots: BD.stats.filter(s => !s.me).map(() => ({ at: rand(1.5, 10), v: Math.random() < 0.45 ? 0 : Math.random() < 0.8 ? 1 : 2, done: false })), last: performance.now() };
  el.style.display = ''; voteRender(); VOTE.iv = setInterval(voteTick, 200);
}
function voteStop() { if (VOTE.iv) clearInterval(VOTE.iv); VOTE.on = false; VOTE.iv = 0; const el = $('mpVote'); if (el) el.style.display = 'none'; }
function voteCast(i) { if (!VOTE.on || VOTE.t <= 0) return; if (VOTE.mine >= 0) VOTE.votes[VOTE.mine]--; VOTE.mine = i; VOTE.votes[i]++; sfx.play('switch'); voteRender(); }
function voteRender() { /* the cards are built once per vote (so clicks and controller focus survive); ticks only update counts, highlights and the timer */
  const el = $('mpVote'); if (!el || !VOTE.opts) return;
  if (!el.querySelector('.vrow') || el._vote !== VOTE) { el._vote = VOTE;
    const card = (o, i) => `<button class="vcard" data-v="${i}" style="${o.rand ? '' : `background-image:linear-gradient(180deg,rgba(0,0,0,0) 35%,rgba(0,0,0,.85)),url(${MAPIMG(o.map)})`}"><em></em><b>${o.rand ? 'RANDOM' : esc(MAPS[o.map].name)}</b><span>${o.rand ? 'any map · any mode' : VMN[o.mode]}</span></button>`;
    el.innerHTML = `<div class="vhd"><b></b><span></span></div><div class="vrow">${VOTE.opts.map(card).join('')}</div>`; el.querySelectorAll('.vcard').forEach(b => b.onclick = () => voteCast(+b.dataset.v)); }
  const done = VOTE.win >= 0; el.querySelector('.vhd b').textContent = done ? 'NEXT MATCH' : 'VOTE FOR THE NEXT MATCH'; el.querySelector('.vhd span').textContent = done ? 'starting…' : Math.max(0, Math.ceil(VOTE.t)) + 's';
  el.querySelectorAll('.vcard').forEach((b, i) => { b.querySelector('em').textContent = VOTE.votes[i]; b.classList.toggle('mine', VOTE.mine === i); b.classList.toggle('win', VOTE.win === i); });
}
function voteTick() {
  if (game.state !== 'mpover' || game.mode !== 'botdm') return voteStop();
  const now = performance.now(), dt = (now - VOTE.last) / 1000; VOTE.last = now; if (VOTE.win >= 0) return; VOTE.t -= dt; const age = 15 - VOTE.t;
  let ch = false; for (const b of VOTE.bots) if (!b.done && age >= b.at) { b.done = true; VOTE.votes[b.v]++; ch = true; }
  if (VOTE.t <= 0) { const top = Math.max(...VOTE.votes), best = VOTE.votes.map((n, i) => n === top ? i : -1).filter(i => i >= 0); VOTE.win = pick(best); voteRender(); setTimeout(voteGo, 1600); return; }
  voteRender();
}
function voteGo() {
  if (game.state !== 'mpover' || game.mode !== 'botdm' || !VOTE.on) return voteStop();
  let o = VOTE.opts[VOTE.win]; if (o.rand) o = { map: pick(liveMaps().filter(i => i !== settings.map)), mode: pick(VMODES) };
  voteStop(); settings.map = o.map; settings.botMode = o.mode; saveSettings(); try { const s = $('botMode'); if (s) s.value = o.mode; } catch (e) {}
  $('botbtn').onclick();
}
