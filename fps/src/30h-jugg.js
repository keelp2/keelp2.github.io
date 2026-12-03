// ---- JUGGERNAUT (15-kill streak): you suit up in heavy bomb-disposal armour — six times the health, a belt-fed GPMG with
//      bottomless ammo, no sprinting, slow and loud. Lasts until you die. Bots on a 10-streak can suit up too.
KS_DEFS.jugg = { n: 15, name: 'JUGGERNAUT', desc: 'Suit up in heavy armour: 6x health, a belt-fed GPMG with endless ammo, slow and no sprint, until you die' };
KS_ORDER.splice(KS_ORDER.indexOf('emp'), 0, 'jugg');
KS_ICON.jugg = '<svg viewBox="0 0 24 24"><g fill="currentColor"><path d="M8 2h8l2 3v4l-2 1H8L6 9V5z"/><rect x="9" y="5" width="6" height="2" fill="#000" opacity=".55"/><path d="M5 11h14l1 6-3 1v4h-3v-4h-4v4H7v-4l-3-1z"/></g></svg>';
KS_FEED.jugg = 'JUGGERNAUT';
const _juggSup = supportStart; supportStart = function () { if (SURV.support[0] === 'jugg' && supOn() && player.alive && game.state === 'play' && !(game.empT > 0)) { SURV.support.shift(); return juggSuit(); } return _juggSup(); };
function juggSuit() { const hp = Math.round(player.maxHp * 6); Object.assign(player, { jugg: true, maxHp: hp, hp, regenCap: hp });
  const mi = widx('mg'); if (mi >= 0) { carry = carry.slice(); carry[0] = mi; inv[mi] = { mag: WEAPONS[mi].mag, res: Infinity }; try { rebuildViewmodels(); } catch (e) {} try { switchTo(mi); } catch (e) { wst.cur = mi; } }
  const f = document.createElement('div'); f.className = 'juggfade'; $('hud').appendChild(f); setTimeout(() => f.remove(), 1300);
  showMsg('JUGGERNAUT', 'Heavy armour on · GPMG · no sprint', 1800); sfx.play('switch'); sfx.play('land', { vol: 1 }); camPunch.v -= 4; }
KSFX.push(function juggTick(dt) { const h = $('hud'); if (player.jugg && (!player.alive || game.state === 'menu')) player.jugg = false; if (h) h.classList.toggle('jugg', !!player.jugg && player.alive);
  if (player.jugg && player.alive) { const mi = carry[0], s = inv[mi]; if (s && WEAPONS[mi] && WEAPONS[mi].id === 'mg') s.res = Infinity; player.jbT = (player.jbT || 0) - dt; if (player.jbT <= 0) { player.jbT = 3.2; sfx.play('low', { vol: 0.25 }); } } return true; });
/* bot juggernauts: a 10-kill bot gets the suit — far more health, a GPMG and a bulkier silhouette */
function botJugg(e) { if (!e || e.dead || e.jugg) return; e.jugg = true; e.hp += 500; const mi = widx('mg'); if (mi >= 0) { e.W = WEAPONS[mi]; e.mag = e.W.mag; try { setCharWeapon(e, 'mg'); } catch (er) {} } if (e.inner) e.inner.scale.multiplyScalar(1.12);
  showHint((isAlly(PLAYER_T, e) ? 'FRIENDLY' : 'ENEMY') + ' JUGGERNAUT · ' + String(e.name || '').toUpperCase(), isAlly(PLAYER_T, e) ? '#7ac4ff' : '#ff6b5a'); }
