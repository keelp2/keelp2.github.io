// ---- #146 TACTICAL STANCE (MW2023): a third aim state between hip-fire and ADS. Tap LEFT ALT (or N) to cant the gun sideways:
//      the cone tightens to ~45% of hip-fire while you keep hip-fire movement speed. ADS, sprinting or swapping drops it.
const TS = { on: false, k: 0, cur: -1 };
document.addEventListener('keydown', e => { if ((e.code === 'AltLeft' || e.code === 'KeyN') && !e.repeat && game.state === 'play' && player.alive) { e.preventDefault(); const w = WEAPONS[wst.cur]; if (w.melee || w.shield || w.scope && w.zoom > 3) return; TS.on = !TS.on; TS.cur = wst.cur; sfx.play('switch', { vol: 0.35 }); } });
{ const _cs = currentSpread; currentSpread = function (w) { return _cs(w) * lerp(1, 0.45, TS.k * (1 - wst.ads)); }; }
KSFX.push(function tsTick(dt) { if (TS.on && (wst.ads > 0.35 || player.sprinting || wst.cur !== TS.cur || !player.alive || game.state !== 'play')) TS.on = false; TS.k = damp(TS.k, TS.on ? 1 : 0, 14, dt); return true; });
