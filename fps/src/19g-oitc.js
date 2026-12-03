// ---- ONE IN THE CHAMBER (Black Ops party mode, bot FFA): everyone has a pistol with ONE round and a knife. Any hit kills. A kill
//      earns you a round. Three lives each; the last one standing wins.
const oitcOn = () => !MP.active && game.mode === 'botdm' && BD.mode === 'oitc';
const OITC_LIVES = 3;
function oitcGive(st) { const pi = widx('pistol'), kn = widx('knife') >= 0 ? widx('knife') : carry[2];
  if (st.me) { carry = [pi, pi, kn]; inv[pi] = { mag: 1, res: 0 }; player.grenades = player.tacticals = 0; try { rebuildViewmodels(); } catch (e) {} wst.cur = pi; wst.switchT = 0.35; wst.reloading = false; vmModels.forEach((m, k) => { if (m) m.g.visible = k === pi; }); try { renderSlots(); } catch (e) {} return; }
  if (st.T) st.T.weapon = 'pistol'; const e = enemies.find(o => o.stat === st && !o.dead); if (e) oitcArmBot(e, 1); }
function oitcArmBot(e, rounds) { e.oitcR = rounds; e.grenades = 0; if (e.shieldW) { e.shieldW = e.sideW = null; try { charBackShield(e, false); } catch (er) {} } const id = rounds > 0 ? 'pistol' : 'knife'; e.W = WEAPONS[widx(id)]; e.mag = rounds > 0 ? rounds : e.W.mag; e.reloadT = 0; e.T.rush = rounds <= 0 || undefined; try { setCharWeapon(e, id); } catch (er) {} }
function oitcStart() { for (const st of BD.stats) { st.lives = OITC_LIVES; oitcGive(st); } BD.limit = 999; }
/* every kill: +1 round to the killer; every death: a life gone, and at zero you're out */
function oitcKill(kst, vst) { if (!oitcOn()) return;
  if (kst) { if (kst.me) { const pi = widx('pistol'); if (inv[pi]) inv[pi].mag++; showHint('+1 ROUND', '#ffcf6b'); } else { const e = enemies.find(o => o.stat === kst && !o.dead); if (e) oitcArmBot(e, (e.oitcR || 0) + 1); } }
  if (!vst) return; vst.lives = Math.max(0, (vst.lives == null ? OITC_LIVES : vst.lives) - 1);
  if (vst.lives <= 0) { BD.respawn = BD.respawn.filter(r => r.st !== vst); if (vst.me) showMsg('ELIMINATED', 'Out of lives', 2); else showHint(String(vst.name).toUpperCase() + ' IS OUT', '#ff7a7a'); }
  const alive = BD.stats.filter(s => s.lives > 0); if (alive.length <= 1) { const w = alive[0]; setTimeout(() => endBotMatch(w ? (w.me ? 'You' : w.name) + ' won One in the Chamber' : 'Nobody survived'), 50); }
  else if (vst.me && vst.lives <= 0) setTimeout(() => endBotMatch('You were eliminated · ' + alive.length + ' left'), 50); }
/* bots: when the round is spent they go to the knife and run at you; nobody ever reloads */
function oitcBotTick(e) { if (!oitcOn() || e.dead || !e.bot) return; if (e.W && e.W.id === 'pistol' && e.mag <= 0) oitcArmBot(e, 0); e.reloadT = 0; }
function oitcTick() { if (!oitcOn()) { const el = $('oitchud'); if (el && el.style.display !== 'none') el.style.display = 'none'; return; }
  const pi = widx('pistol'); if (inv[pi]) inv[pi].res = 0; let el = $('oitchud'); if (!el) { el = document.createElement('div'); el.id = 'oitchud'; $('hud').appendChild(el); } el.style.display = '';
  const me = BD.stats[0], left = BD.stats.filter(s => s.lives > 0).length;
  setHTML(el, `<b>${'♥'.repeat(Math.max(0, me.lives || 0))}<s>${'♥'.repeat(Math.max(0, OITC_LIVES - (me.lives || 0)))}</s></b><span>${left} LEFT</span>`); }
