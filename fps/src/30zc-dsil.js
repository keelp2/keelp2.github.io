// ---- DEAD SILENCE field upgrade (MW2019): 10 s of silent footsteps and a Lightweight-style speed boost; every kill while it runs
//      resets the timer to 10 s. A cold vignette and a draining bar under the crosshair show it's on.
FIELD.dsil = { name: 'DEAD SILENCE', short: 'SILENCE', desc: '10 s of silent footsteps and faster movement; each kill resets the timer.', charge: 55 };
const DSIL = { el: null };
const dsilOn = () => game.dsT > game.time && player.alive;
{ const _fu = fieldUse; fieldUse = function () { if (fieldOf() === 'dsil' && fieldOn()) { if (FU.c < 1) return _fu.apply(this, arguments); if (dsilOn()) return; FU.c = 0; dsilStart(); return; } return _fu.apply(this, arguments); }; }
function dsilStart() { game.dsT = game.time + 10; player._pkT = 0; sfx.play('switch', { vol: 0.7 }); showHint('DEAD SILENCE · 10 s', '#9ad8ff'); }
{ const _bk = botKilled; botKilled = function (victim, killer) { const r = _bk.apply(this, arguments); if (killer === PLAYER_T && dsilOn()) { game.dsT = game.time + 10; showHint('DEAD SILENCE · RESET', '#9ad8ff'); } return r; }; }
function dsilTick() { let el = DSIL.el; const on = dsilOn(); if (!el) { if (!on) return; el = DSIL.el = document.createElement('div'); el.id = 'dsilfx'; el.innerHTML = '<u></u>'; $('hud').prepend(el);
    const st = document.createElement('style'); st.textContent = '#dsilfx{position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .3s;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 55%,rgba(40,90,140,.38) 100%)}#dsilfx.on{opacity:1}#dsilfx u{position:absolute;left:50%;top:calc(50% + 34px);width:90px;height:3px;margin-left:-45px;background:rgba(154,216,255,.25);border-radius:2px;overflow:hidden}#dsilfx u::after{content:"";position:absolute;left:0;top:0;bottom:0;width:var(--w,100%);background:#9ad8ff}'; document.head.appendChild(st); }
  el.classList.toggle('on', on); if (on) el.firstChild.style.setProperty('--w', (100 * (game.dsT - game.time) / 10).toFixed(1) + '%'); else if (game.dsT && game.dsT <= game.time && game.dsT > game.time - 0.1) player._pkT = 0; }
{ const _ft = fieldTick; fieldTick = function (dt) { const r = _ft.apply(this, arguments); try { dsilTick(); } catch (e) {} return r; }; }
function dsilReset() { game.dsT = 0; if (DSIL.el) DSIL.el.classList.remove('on'); }
