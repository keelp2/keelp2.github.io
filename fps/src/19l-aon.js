// ---- ALL OR NOTHING (MW3): bot FFA with an empty pistol, a knife and two throwing knives (a kill hands one back). Every kill in a life
//      grants the next perk: Scavenger (kills refill the pistol — your only way to get bullets), Lightweight, Amped, Dead Silence.
const aonOn = () => !MP.active && game.mode === 'botdm' && BD.mode === 'aon';
const AON = { k: 0 }, AON_PERKS = [['scav', 'SCAVENGER', 'kills give you pistol ammo'], ['light', 'LIGHTWEIGHT', 'move faster'], ['amped', 'AMPED', 'faster swaps'], ['silent', 'DEAD SILENCE', 'silent footsteps']];
function modePerk(id) { if (!aonOn()) return false; const i = AON_PERKS.findIndex(p => p[0] === id); return i >= 0 && AON.k > i; }
function aonGive(st) { const pi = widx('pistol'), kn = widx('knife') >= 0 ? widx('knife') : carry[2];
  if (st.me) { AON.k = 0; carry = [pi, kn, kn]; inv[pi] = { mag: 0, res: 0 }; player.grenades = 2; player.tacticals = 0; try { rebuildViewmodels(); } catch (e) {} wst.cur = kn; wst.switchT = 0.35; wst.reloading = false; vmModels.forEach((m, k) => { if (m) m.g.visible = k === kn; }); try { renderSlots(); } catch (e) {} return; }
  if (st.T) st.T.weapon = 'knife'; const e = enemies.find(o => o.stat === st && !o.dead); if (e) aonArm(e); }
function aonArm(e) { if (e.shieldW) { e.shieldW = e.sideW = null; try { charBackShield(e, false); } catch (er) {} } e.aonK = 0; e.W = WEAPONS[widx('knife')]; e.mag = e.W.mag; e.reloadT = 0; e.nadeKind = 'tknife'; e.grenades = 2; e.T.rush = true; if (e.T) e.T.weapon = 'knife'; try { setCharWeapon(e, 'knife'); } catch (er) {} }
function aonStart() { AON.k = 0; for (const st of BD.stats) aonGive(st); }
function aonKill(kst, vst) { if (!aonOn()) return;
  if (kst && kst.me) { AON.k++; player.grenades = Math.min(2, (player.grenades || 0) + 1); const P = AON_PERKS[AON.k - 1]; if (P) { showMsg(P[1], P[2], 1.6); sfx.play('levelup'); }
    if (AON.k === 1) { const pi = widx('pistol'); if (inv[pi]) inv[pi].res += WEAPONS[pi].mag; } } /* Scavenger's first refill comes with the perk */
  else if (kst) { const e = enemies.find(o => o.stat === kst && !o.dead); if (e) { e.aonK = (e.aonK || 0) + 1; e.grenades = Math.min(2, (e.grenades || 0) + 1); if (e.W.melee) { e.W = WEAPONS[widx('pistol')]; e.mag = e.W.mag; e.T.rush = undefined; try { setCharWeapon(e, 'pistol'); } catch (er) {} } else e.mag = e.W.mag; } }
  if (vst && vst.me) AON.k = 0; }
function aonBotTick(e) { if (!aonOn() || e.dead || !e.bot) return; if (!e.W.melee && e.mag <= 0) { e.W = WEAPONS[widx('knife')]; e.mag = e.W.mag; e.T.rush = true; try { setCharWeapon(e, 'knife'); } catch (er) {} } e.reloadT = 0; }
function aonTick() { if (!aonOn()) { const el = $('aonhud'); if (el && el.style.display !== 'none') el.style.display = 'none'; return; }
  let el = $('aonhud'); if (!el) { el = document.createElement('div'); el.id = 'aonhud'; $('hud').appendChild(el); } el.style.display = '';
  setHTML(el, AON_PERKS.map((p, i) => `<i class="${AON.k > i ? 'on' : ''}">${i + 1} · ${p[1]}</i>`).join('')); }
