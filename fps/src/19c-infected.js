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
