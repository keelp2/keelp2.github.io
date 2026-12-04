// ---- #131 STICKS AND STONES (BO-style party mode): bot FFA with only a crossbow (bolts), a combat knife and throwing knives.
//      A throwing-knife kill BANKRUPTS the victim: their score drops to zero. First to 20.
const snsOn = () => !MP.active && game.mode === 'botdm' && BD.mode === 'sns';
const SNS = { bank: 0 };
function snsGive(st) { const xi = widx('xbow'), kn = widx('knife') >= 0 ? widx('knife') : carry[2];
  if (st.me) { carry = [xi, kn, kn]; inv[xi] = { mag: 1, res: WEAPONS[xi].res }; player.grenades = 3; player.tacticals = 0; try { rebuildViewmodels(); } catch (e) {} wst.cur = xi; wst.switchT = 0.35; wst.reloading = false; vmModels.forEach((m, k) => { if (m) m.g.visible = k === xi; }); try { renderSlots(); } catch (e) {} return; }
  const e = enemies.find(o => o.stat === st && !o.dead); if (e) snsArm(e); }
function snsArm(e) { if (e.shieldW) { e.shieldW = e.sideW = null; try { charBackShield(e, false); } catch (er) {} } e.W = WEAPONS[widx('xbow')]; e.mag = 1; e.reloadT = 0; e.nadeKind = 'tknife'; e.grenades = 3; if (e.T) e.T.weapon = 'xbow'; try { setCharWeapon(e, 'xbow'); } catch (er) {} }
function snsStart() { SNS.bank = 0; for (const st of BD.stats) snsGive(st); }
function snsKill(kst, vst) { if (!snsOn() || !vst) return;
  const knifed = vst.me ? game.time - (player.knifedT || -9) < 0.25 : (() => { const e = enemies.find(o => o.stat === vst); return e && game.time - (e.knifedT || -9) < 0.25; })();
  if (kst && !kst.me) { const e = enemies.find(o => o.stat === kst && !o.dead); if (e) e.grenades = Math.min(3, (e.grenades || 0) + 1); }
  if (!knifed || !(vst.kills > 0)) return;
  const lost = vst.kills; vst.kills = 0; SNS.bank++;
  const who = vst.me ? 'You were' : vst.name + ' was', by = kst ? (kst.me ? 'you' : kst.name) : 'a knife';
  if (vst.me) { showMsg('BANKRUPT', `${by} took all ${lost} of your points`, 2); sfx.play('alarm'); }
  else if (kst && kst.me) { showMsg('BANKRUPTED', `${vst.name} lost ${lost} points`, 1.6); sfx.play('levelup'); }
  try { showHint(who + ' BANKRUPTED by ' + by + ' (−' + lost + ')', '#ffb347'); } catch (e) {}
}
{ const _ak = aonKill; aonKill = function (k, v) { _ak(k, v); snsKill(k, v); }; }
function snsBotTick(e) { if (!snsOn() || e.dead || !e.bot) return; if (e.W && e.W.id !== 'xbow' && !e.W.melee) snsArm(e); }
function snsTick() { if (!snsOn()) { const el = $('snshud'); if (el && el.style.display !== 'none') el.style.display = 'none'; return; }
  let el = $('snshud'); if (!el) { el = document.createElement('div'); el.id = 'snshud'; $('hud').appendChild(el); } el.style.display = '';
  const lead = BD.stats.reduce((a, b) => (b.kills > a.kills ? b : a)); setHTML(el, `<i>CROSSBOW · KNIFE · THROWING KNIVES</i><b>${lead.kills > 0 ? `LEADER ${lead.me ? 'YOU' : lead.name} ${lead.kills}` : 'NO LEADER YET'}</b><i>KNIFE KILLS BANKRUPT</i>`); }
