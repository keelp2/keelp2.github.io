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
// ---- Gun Game online (lobby Mode: Gun Game = FFA + obj 'gun'): the host keeps everyone's rung in MP.players[id].gg, moves it on each 'die'
// (a knife kill also sets the victim back) and sends it with the scores; every client arms itself from its own rung, the host arms its bots.
const mpGg = () => MP.active && MP.mode === 'ffa' && MP.obj === 'gun';
function mpGgArm(id) { const p = MP.players[id]; if (!p) return; const L = ggLadder(), wid = L[Math.min(p.gg || 0, L.length - 1)];
  if (id === MP.myId) { if (player.alive) ggGive({ me: true, gg: p.gg || 0 }); return; }
  if (MP.isHost && p.bot) { p.weapon = wid; const e = enemies.find(o => o.netId === id && !o.dead); if (e) { e.W = WEAPONS[widx(wid)]; e.mag = e.W.mag; e.reloadT = 0; try { setCharWeapon(e, wid); } catch (er) {} } } }
function mpGgDeath(d, k, v) { /* host: returns true when the kill ended the match */
  const L = ggLadder(), W = WEAPONS[widx(d.w)];
  if (k && W && W.melee && (v.gg || 0) > 0) v.gg--;
  if (k) { k.gg = (k.gg || 0) + 1; if (k.gg >= L.length) { k.gg = L.length - 1; hostEndMatch(k.name + ' won Gun Game'); return true; } }
  return false; }
function mpGgSync() { /* apply rung changes (after a 'score' message, or on the host straight after a death) */
  if (!mpGg()) return; const L = ggLadder();
  for (const id in MP.players) { const p = MP.players[id], g = p.gg || 0; if (p._gga === g) continue; const prev = p._gga; p._gga = g; mpGgArm(id);
    if (prev === undefined) continue;
    if (id === MP.myId) { if (g < prev) { showMsg('SET BACK', 'Knifed: down to ' + WEAPONS[widx(L[g])].name, 1.8); sfx.play('wave'); } else { showMsg('WEAPON ' + (g + 1) + ' / ' + L.length, WEAPONS[widx(L[g])].name, 1.4); sfx.play('levelup'); } }
    else if (g > prev && g >= L.length - 2) showHint(String(p.name || 'SOMEONE').toUpperCase() + ' IS ON ' + (g === L.length - 1 ? 'THE KNIFE' : 'THE LAST GUN') + '!', '#ff7a7a'); } }
function mpGgStart() { if (!mpGg()) return; for (const id in MP.players) { MP.players[id].gg = 0; delete MP.players[id]._gga; } mpGgSync(); }
function ggHudHtml(stats) { const L = ggLadder(), me = stats.find(s => s.me) || { gg: 0 }, i = Math.min(me.gg || 0, L.length - 1), top = Math.max(...stats.map(s => s.gg || 0)), lead = stats.find(s => (s.gg || 0) === top), nm = k => WEAPONS[widx(L[k])].short || WEAPONS[widx(L[k])].name;
  return `<span class="of sd" style="width:auto;padding:0 10px;border-radius:8px;color:#ffcf6b;border-color:#ffcf6b">GUN ${i + 1}/${L.length} · ${nm(i)}${i + 1 < L.length ? ' → ' + nm(i + 1) : ''}</span><span class="of sd" style="width:auto;padding:0 10px;border-radius:8px">LEADER ${lead && lead.me ? 'YOU' : (lead ? lead.name : '-').toUpperCase()} · ${top + 1}</span>`; }
const mpGgStats = () => Object.keys(MP.players).map(id => ({ name: MP.players[id].name || '', gg: MP.players[id].gg || 0, me: id === MP.myId }));
function mpGgTick() { if (!mpGg()) return; const h = $('objhud'); if (!h) return; const html = ggHudHtml(mpGgStats()); if (h._h !== html) { h._h = html; h.innerHTML = html; } }
