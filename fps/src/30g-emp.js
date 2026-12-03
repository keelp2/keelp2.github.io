// ---- EMP (15-kill streak): fries the other side's electronics for 40 s. Victims get HUD static, no minimap/radar and can't
//      call streaks; your EMP also knocks out their airborne UAV and their deployed field upgrades.
KS_DEFS.emp = { n: 15, name: 'EMP', desc: 'Fries enemy electronics for 40 s: their HUD and radar go to static, no streaks, and their UAV and gadgets die' };
KS_ORDER.splice(KS_ORDER.indexOf('nuke'), 0, 'emp');
KS_ICON.emp = '<svg viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4" opacity=".8"/><path d="M5.5 5.5l2.5 2.5M16 16l2.5 2.5M18.5 5.5 16 8M8 16l-2.5 2.5" opacity=".5"/></g><path fill="currentColor" d="M13 7l-3 6h2.5l-1 4 3.5-6H12.5z"/></svg>';
KS_FEED.emp = 'EMP';
const _empSup = supportStart; supportStart = function () { if (game.empT > 0 && supOn() && SURV.support.length) { showHint('EMP · YOUR STREAKS ARE OFFLINE', '#ff6b5a'); return; }
  if (SURV.support[0] === 'emp' && supOn() && player.alive && game.state === 'play') { if (SURV.open) closeBuy(); SURV.support.shift(); return empFire(); } return _empSup(); };
function empFire() { game.empFoeT = 40; showMsg('EMP DEPLOYED', 'Enemy electronics down for 40 s', 1800); sfx.play('wave'); empFlash();
  for (let i = FU.items.length - 1; i >= 0; i--) { const it = FU.items[i]; if (it.bot && !isAlly(PLAYER_T, it.bot)) { try { sparks.burst(it.x, it.y + 0.4, it.z, 12, 3, 0.6, 0.8, 1, 0.3, 0.5); } catch (e) {} fieldRemove(it); FU.items.splice(i, 1); } }
  if (MP.active) try { netSend({ t: 'emp', team: mpTeamOf(PLAYER_T), by: MP.myId }); } catch (e) {} }
function empHit(by) { const T = 40 * (hasPerk('bh') ? 0.4 : 1); game.empT = T; game.jamT = Math.max(game.jamT || 0, T); empFlash(); showMsg('ENEMY EMP', (by ? String(by).toUpperCase().slice(0, 18) + ' · ' : '') + 'electronics down for 40 s', 1800); sfx.play('low');
  for (let i = FU.items.length - 1; i >= 0; i--) if (!FU.items[i].bot) { fieldRemove(FU.items[i]); FU.items.splice(i, 1); } }
function empFlash() { const f = document.createElement('div'); f.className = 'empflash'; $('hud').appendChild(f); setTimeout(() => f.remove(), 900); }
KSFX.push(function empTick(dt) { game.empT = Math.max(0, (game.empT || 0) - dt); game.empFoeT = Math.max(0, (game.empFoeT || 0) - dt); if (game.empT > 0) game.jamT = Math.max(game.jamT || 0, game.empT);
  const h = $('hud'); if (h) h.classList.toggle('emp', game.empT > 0); return true; });
function empReset() { game.empT = game.empFoeT = game.auavT = 0; player.jugg = false; const h = $('hud'); if (h) h.classList.remove('emp'); }

// ---- ADVANCED UAV (12 kills): a satellite pass for 30 s — every enemy on your minimap, all the time, with a facing arrow.
KS_DEFS.auav = { n: 12, name: 'ADVANCED UAV', desc: 'A satellite sweep for 30 s: every enemy on your minimap constantly, with the way they face' };
KS_ORDER.splice(KS_ORDER.indexOf('gunship'), 0, 'auav');
KS_ICON.auav = '<svg viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.6"><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M3 7h5v10H3zM16 7h5v10h-5z"/><path d="M8 12h1M15 12h1M12 15v4M9.5 21h5"/></g></svg>';
const _auavSup = supportStart; supportStart = function () { if (SURV.support[0] === 'auav' && supOn() && player.alive && game.state === 'play' && !(game.empT > 0)) { SURV.support.shift(); game.auavT = 30; showHint('ADVANCED UAV ONLINE', '#7ac4ff'); sfx.play('wave'); if (MP.active) try { netSend({ t: 'auav', team: mpTeamOf(PLAYER_T), by: MP.myId }); } catch (e) {} return; } return _auavSup(); };
KSFX.push(function auavTick(dt) { game.auavT = Math.max(0, (game.auavT || 0) - dt); if (game.empT > 0) game.auavT = 0; return true; });
