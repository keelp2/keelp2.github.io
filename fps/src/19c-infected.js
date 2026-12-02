// ============================================================ INFECTED (bot matches): one infected starts with a knife; every survivor they kill turns.
// Survivors (team 0) win if anyone is left when the clock (4 min) runs out; the infected (team 1) win when nobody is left to infect.
const infOn = () => !MP.active && game.mode === 'botdm' && BD.mode === 'inf';
function infArm(st) { if (st.me) { const kn = widx('knife') >= 0 ? widx('knife') : carry[2]; carry = [kn, kn, kn]; inv[kn] = { mag: 1, res: 0 }; try { rebuildViewmodels(); } catch (e) {} wst.cur = kn; vmModels.forEach((m, k) => { if (m) m.g.visible = k === kn; }); try { renderSlots(); } catch (e) {} player.infected = true; return; }
  if (st.T) st.T.weapon = 'knife'; const e = enemies.find(o => o.stat === st && !o.dead); if (e) { e.team = 1; e.W = WEAPONS[widx('knife')]; try { setCharWeapon(e, 'knife'); } catch (er) {} } }
function infStart() { BD.matchT = 240; BD.limit = 1e9; const bots = BD.stats.filter(s => !s.me); for (const s of BD.stats) s.team = 0; for (const e of enemies) e.team = 0; player.infected = false;
  const z = bots[Math.floor(Math.random() * bots.length)]; if (z) { z.team = 1; infArm(z); } showMsg('INFECTED', (z ? z.name : 'Someone') + ' is patient zero — survive 4:00', 3); }
function infTurn(vst) { if (!infOn() || !vst || vst.team === 1) return; vst.team = 1; infArm(vst); if (vst.me) { showMsg('YOU ARE INFECTED', 'Knife the survivors', 2.4); sfx.play('wave'); } else showHint(vst.name.toUpperCase() + ' HAS BEEN INFECTED', '#ff7a7a');
  const left = BD.stats.filter(s => s.team === 0); if (left.length === 1) showMsg(left[0].me ? 'LAST SURVIVOR' : left[0].name + ' IS THE LAST SURVIVOR', '', 2.2); if (!left.length) endBotMatch('Everyone was infected'); }
function infTick() { if (!infOn()) return; BD.teamKills = [BD.stats.filter(s => s.team === 0).length, BD.stats.filter(s => s.team === 1).length]; }
// ---- Infected online (lobby Mode: Infected = TDM + obj 'inf'): team 0 survivors, team 1 infected. The host picks patient zero before 'start',
// turns each survivor who dies (to the infected, or by their own hand), sends every team change as 'oinf', and ends it when nobody is left;
// the 4:00 clock running out is a survivor win. Every client re-arms itself (knife, +12% speed) and the host its bots on each change.
const mpInf = () => MP.active && MP.mode === 'tdm' && MP.obj === 'inf';
function mpInfTeams() { const ids = Object.keys(MP.players); for (const id of ids) MP.players[id].team = 0; const z = ids[Math.floor(Math.random() * ids.length)]; if (z) MP.players[z].team = 1; return z; } /* host, before 'start' */
function mpInfCount() { const ps = Object.values(MP.players); MP.teamScore = [ps.filter(p => p.team === 0).length, ps.filter(p => p.team === 1).length]; return MP.teamScore; }
function mpInfArm(id) { const p = MP.players[id]; if (!p || p.team !== 1) return;
  if (id === MP.myId) { if (player.alive) infArm({ me: true }); player.infected = true; return; }
  if (MP.isHost && p.bot) { p.weapon = 'knife'; const e = enemies.find(o => o.netId === id && !o.dead); if (e) { e.W = WEAPONS[widx('knife')]; e.mag = 1; try { setCharWeapon(e, 'knife'); } catch (er) {} } } }
function mpInfSync() { if (!mpInf()) return; mpInfCount();
  for (const id in MP.players) { const p = MP.players[id], t = p.team === 1 ? 1 : 0; if (p._inft === t) continue; const prev = p._inft; p._inft = t; if (t !== 1) continue; mpInfArm(id);
    if (prev === undefined) { showMsg('INFECTED', (id === MP.myId ? 'You are' : String(p.name || 'Someone') + ' is') + ' patient zero — survivors hold out 4:00', 3); continue; }
    if (id === MP.myId) { showMsg('YOU ARE INFECTED', 'Knife the survivors', 2.4); sfx.play('wave'); } else showHint(String(p.name || 'SOMEONE').toUpperCase() + ' HAS BEEN INFECTED', '#ff7a7a');
    const left = Object.keys(MP.players).filter(k => MP.players[k].team === 0); if (left.length === 1) showMsg(left[0] === MP.myId ? 'LAST SURVIVOR' : String(MP.players[left[0]].name || '') + ' IS THE LAST SURVIVOR', '', 2.2); } }
function mpInfStart() { if (!mpInf()) return; player.infected = false; MP.matchT = Math.min(MP.matchT, 240); for (const id in MP.players) delete MP.players[id]._inft; mpInfSync(); }
function mpInfDeath(d, k, v) { /* host: a survivor who dies turns; returns true when that ended the match */
  if (!v || v.team !== 0 || (k && k.team !== 1 && k !== v)) return false; v.team = 1; const tm = {}; for (const id in MP.players) tm[id] = MP.players[id].team; const m = { t: 'oinf', tm }; bcast(m); mpInfSync();
  if (!mpInfCount()[0]) { hostEndMatch('Everyone was infected'); return true; } return false; }
function mpInfOnMsg(d) { if (!d.tm || typeof d.tm !== 'object') return; for (const id in d.tm) if (MP.players[id]) MP.players[id].team = d.tm[id] === 1 ? 1 : 0; mpInfSync(); }
const mpInfWin = () => (MP.teamScore || [0])[0] > 0 ? 0 : 1; /* survivors win if anyone is left */
