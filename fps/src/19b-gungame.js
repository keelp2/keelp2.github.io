// ============================================================ GUN GAME (bot matches): everyone climbs the same ladder of guns, one kill a rung.
// A knife kill sends the victim down a rung. The first to get a kill with the last weapon — the knife — wins.
const GG_LADDER = ['smg', 'vector', 'rifle', 'ak', 'scar', 'bullpup', 'shotgun', 'autoshotgun', 'lmg', 'dmr', 'sniper', 'revolver', 'knife'];
const ggOn = () => !MP.active && game.mode === 'botdm' && BD.mode === 'gun';
const ggLadder = () => GG_LADDER.filter(id => widx(id) >= 0);
function ggGive(st) { const L = ggLadder(), id = L[Math.min(st.gg || 0, L.length - 1)];
  if (st.me) { const i = widx(id), kn = widx('knife') >= 0 ? widx('knife') : carry[2]; carry = [i, i, kn]; inv[i] = { mag: WEAPONS[i].mag, res: WEAPONS[i].res * 2 }; try { rebuildViewmodels(); } catch (e) {} wst.cur = i; wst.switchT = 0.35; wst.reloading = false; vmModels.forEach((m, k) => { if (m) m.g.visible = k === i; }); try { renderSlots(); } catch (e) {} return; }
  if (st.T) st.T.weapon = id; const e = enemies.find(o => o.stat === st && !o.dead); if (e) { e.W = WEAPONS[widx(id)]; e.mag = e.W.mag; e.reloadT = 0; try { setCharWeapon(e, id); } catch (er) {} } }
function ggStart() { for (const st of BD.stats) { st.gg = 0; ggGive(st); } BD.limit = ggLadder().length; }
function ggKill(kst, vst, melee) { if (!ggOn()) return; const L = ggLadder();
  if (vst && melee && (vst.gg || 0) > 0) { vst.gg--; ggGive(vst); if (vst.me) { showMsg('SET BACK', 'Knifed: down to ' + WEAPONS[widx(L[vst.gg])].name, 1.8); sfx.play('wave'); } else if (kst && kst.me) showMsg('HUMILIATION', vst.name + ' set back', 1.4); }
  if (!kst) return; kst.gg = (kst.gg || 0) + 1;
  if (kst.gg >= L.length) { endBotMatch((kst.me ? 'You' : kst.name) + ' won Gun Game'); return; }
  ggGive(kst); if (kst.me) { showMsg('WEAPON ' + (kst.gg + 1) + ' / ' + L.length, WEAPONS[widx(L[kst.gg])].name, 1.4); sfx.play('levelup'); }
  else if (kst.gg >= L.length - 2) showHint(kst.name.toUpperCase() + ' IS ON ' + (kst.gg === L.length - 1 ? 'THE KNIFE' : 'THE LAST GUN') + '!', '#ff7a7a'); }
