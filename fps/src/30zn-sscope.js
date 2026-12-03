// ---- #138 SPOTTER SCOPE (MW2023 tactical): press the tactical key to raise a handheld 4x scope (no firing while it's up). Any enemy you hold
//      inside the reticle for 0.4 s is marked for your whole team for 5 s: a red diamond over them and a blip on everyone's minimap.
EQUIP.sscope = { slot: 'tactical', name: 'SPOTTER SCOPE', short: 'SPOTTER', desc: 'Raise a 4x scope: enemies you hold in the reticle for a moment are marked for your team for 5 s. No firing while it\'s up.', use: true };
UNLOCK.sscope = 6;
const SS = { on: false, el: null, hold: new Map() };
{ const _eu = eqUse; eqUse = function (kind) { if (kind === 'sscope') return ssToggle(); return _eu.apply(this, arguments); }; }
function ssToggle() { if (!player.alive) return false; SS.on = !SS.on; if (SS.on) { wst.reloading = false; SS.hold.clear(); } sfx.play('switch', { vol: 0.6 }); return true; }
{ const _f3 = fire; fire = function () { if (SS.on) return; return _f3.apply(this, arguments); }; }
function ssTick(dt) {
  if (SS.on && (!player.alive || game.state !== 'play' || player.sprinting)) SS.on = false;
  let el = SS.el; if (!el) { if (!SS.on) return; el = SS.el = document.createElement('div'); el.id = 'sscope'; el.innerHTML = '<i></i><b></b><span></span>'; $('hud').prepend(el);
    const st = document.createElement('style'); st.textContent = '#sscope{position:absolute;inset:0;pointer-events:none;display:none;background:radial-gradient(circle at 50% 50%,rgba(0,0,0,0) 0,rgba(0,0,0,0) 33vmin,rgba(4,6,4,.97) 34vmin)}#sscope.on{display:block}#sscope i{position:absolute;left:50%;top:50%;width:66vmin;height:66vmin;margin:-33vmin 0 0 -33vmin;border-radius:50%;box-shadow:inset 0 0 40px 10px rgba(0,0,0,.75)}#sscope b{position:absolute;left:50%;top:50%;width:9vmin;height:9vmin;margin:-4.5vmin 0 0 -4.5vmin;border:2px solid rgba(255,90,70,.85);transform:rotate(45deg)}#sscope span{position:absolute;left:50%;top:calc(50% + 36vmin);transform:translateX(-50%);font-family:var(--hf);letter-spacing:.14em;font-size:12px;color:#ffcf6b;text-shadow:0 1px 2px #000}#sscope.lock b{border-color:#ffcf6b;box-shadow:0 0 14px rgba(255,200,100,.6)}';
    document.head.appendChild(st); }
  el.classList.toggle('on', SS.on); if (!SS.on) return;
  let locking = false, marked = 0;
  for (const e of enemies) { if (e.dead || isAlly(PLAYER_T, e) || e.prop !== undefined) { SS.hold.delete(e); continue; } const c = new V3(e.pos.x, e.pos.y + (e.h || 1.75) * 0.6, e.pos.z), v = c.clone().project(camera);
    const inRet = v.z < 1 && Math.abs(v.x) < 0.14 && Math.abs(v.y) < 0.14 * camera.aspect && c.distanceTo(camera.position) < 150 && los(camera.position.x, camera.position.y, camera.position.z, c.x, c.y, c.z);
    if (!inRet) { SS.hold.delete(e); continue; } const h = (SS.hold.get(e) || 0) + dt; SS.hold.set(e, h); locking = true;
    if (h >= 0.4 && !(e.ssT > game.time + 4.5)) { e.ssT = game.time + 5; e.radarT = Math.max(e.radarT || 0, game.time + 5); e.lastKnown = game.time; marked++; try { pingAt(e.pos.x, e.pos.y + 1.9, e.pos.z, e); } catch (er) {} } }
  if (marked) { sfx.play('beep', { vol: 0.5 }); try { gainXP(10 * marked, 'SPOTTED'); } catch (e) {} }
  el.classList.toggle('lock', locking); setHTML(el.querySelector('span'), locking ? 'MARKING…' : 'SPOTTER SCOPE · 4×');
}
KSFX.push(function ssLoop(dt) { try { ssTick(dt); } catch (e) {} return true; });
function ssReset() { SS.on = false; SS.hold.clear(); if (SS.el) SS.el.classList.remove('on'); }
