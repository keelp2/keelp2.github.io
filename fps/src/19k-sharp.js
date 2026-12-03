// ---- SHARPSHOOTER (MW3): bot FFA where everyone carries the same random gun, swapped for a new one every 45 s. Kills in one life
//      unlock perks: 2 — Sleight of Hand (faster reloads/swaps), 4 — Steady Aim (tighter spread), 6 — Stopping Power (double damage).
const shOn = () => !MP.active && game.mode === 'botdm' && BD.mode === 'sharp';
const SH = { id: null, t: 45, k: 0, warned: false };
const SH_PERKS = [[2, 'SLEIGHT OF HAND', 'faster reloads and swaps'], [4, 'STEADY AIM', 'tighter spread'], [6, 'STOPPING POWER', 'double damage']];
function shPool() { return WEAPONS.filter(w => !w.melee && !w.shield && !w.launcher && !w.rocket && !w.ks && w.cat !== 'LAUNCHER' && w.id !== 'mg' && w.id !== 'knife' && w.id !== 'tknife').map(w => w.id); }
function shPick() { const P = shPool().filter(id => id !== SH.id); return P[Math.floor(Math.random() * P.length)] || 'pistol'; }
function shGive(st) { const id = SH.id, i = widx(id); if (i < 0) return;
  if (st.me) { const kn = widx('knife') >= 0 ? widx('knife') : carry[2]; carry = [i, i, kn]; inv[i] = { mag: WEAPONS[i].mag, res: WEAPONS[i].res * 2 }; try { rebuildViewmodels(); } catch (e) {} wst.cur = i; wst.switchT = 0.35; wst.reloading = false; vmModels.forEach((m, k) => { if (m) m.g.visible = k === i; }); try { renderSlots(); } catch (e) {} return; }
  if (st.T) st.T.weapon = id; const e = enemies.find(o => o.stat === st && !o.dead); if (e) shArm(e); }
function shArm(e) { const i = widx(SH.id); if (i < 0) return; if (e.shieldW) { e.shieldW = e.sideW = null; try { charBackShield(e, false); } catch (er) {} } e.W = WEAPONS[i]; e.mag = e.W.mag; e.reloadT = 0; if (e.T) e.T.weapon = SH.id; try { setCharWeapon(e, SH.id); } catch (er) {} }
function shStart() { SH.id = shPick(); SH.t = 45; SH.k = 0; SH.warned = false; for (const st of BD.stats) shGive(st); }
function shKill(kst, vst) { if (!shOn()) return; if (kst && kst.me) { SH.k++; const P = SH_PERKS.find(p => p[0] === SH.k); if (P) { showMsg(P[1], P[2], 1.6); sfx.play('levelup'); } } if (vst && vst.me) SH.k = 0; }
function shTick(dt) { if (!shOn()) { const el = $('shhud'); if (el && el.style.display !== 'none') el.style.display = 'none'; return; }
  SH.t -= dt; if (SH.t <= 5 && !SH.warned) { SH.warned = true; showHint('WEAPON SWAP IN 5', '#ffcf6b'); sfx.play('cd'); }
  if (SH.t <= 0) { SH.id = shPick(); SH.t = 45; SH.warned = false; for (const st of BD.stats) if (!st.me || player.alive) shGive(st); showMsg('NEW WEAPON', WEAPONS[widx(SH.id)].name, 1.6); sfx.play('switch'); }
  let el = $('shhud'); if (!el) { el = document.createElement('div'); el.id = 'shhud'; $('hud').appendChild(el); } el.style.display = '';
  const perks = SH_PERKS.map(p => `<i class="${SH.k >= p[0] ? 'on' : ''}">${p[0]} · ${p[1]}</i>`).join('');
  setHTML(el, `<b>${WEAPONS[widx(SH.id)].name}</b><span>SWAP IN ${Math.max(0, Math.ceil(SH.t))}</span>${perks}`); }
const shRel = () => (shOn() && SH.k >= 2 ? 0.6 : 1), shAim = () => (shOn() && SH.k >= 4 ? 0.55 : 1), shDmg = () => (shOn() && SH.k >= 6 ? 2 : 1);
