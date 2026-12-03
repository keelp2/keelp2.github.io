// ---- CRANKED (CoD MW3-style TDM variant): your first kill cranks you — a 30 s fuse starts, every kill resets it and you move,
//      reload and swap faster. Let it run out and you explode. Bots play by the same rules.
const CRANK_T = 30, CR = { t: 0, beep: 0 };
const crankOn = () => (game.state === 'play' || game.state === 'dying') && ((!MP.active && game.mode === 'botdm' && BD.mode === 'crank') || (MP.active && MP.mode === 'tdm' && MP.obj === 'crank'));
const cranked = () => crankOn() && CR.t > 0 && player.alive;
function crankReset() { CR.t = 0; CR.beep = 0; }
function crankMe() { if (!crankOn()) return; const was = CR.t > 0; CR.t = CRANK_T; if (!was) { showMsg('CRANKED', 'Keep killing — ' + CRANK_T + ' s fuse resets on every kill', 1600); try { announce && announce('cranked'); } catch (e) {} } sfx.play('pickup'); }
function crankBot(e) { if (crankOn() && e && !e.dead && (!MP.active || MP.isHost)) e.crankT = CRANK_T; } /* online the host runs its bots' fuses */
function crankBlow(p, net) { if (net !== false && MP.active) try { bcast({ t: 'crk', p: v3a(p) }); } catch (e) {} try { explosionFx(p.clone(), 2.6); } catch (e) {} try { const s = spatial(p); sfx.boom(s.dist, s.pan, 1.1, s.pos); } catch (e) {} }
function crankTick(dt) { if (!crankOn()) { if (CR.t) crankReset(); crankHud(); return; }
  if (!player.alive) CR.t = 0;
  if (CR.t > 0) { CR.t -= dt; const s = Math.ceil(CR.t); if (CR.t < 5 && s !== CR.beep) { CR.beep = s; sfx.play('tick'); }
    if (CR.t <= 0) { CR.t = 0; crankBlow(player.pos.clone().add(new V3(0, 1, 0))); player.protT = 0; damagePlayer(99999, 'blast', 'world'); showHint('YOUR FUSE RAN OUT', '#ff6b5a'); } }
  for (const e of enemies) { if (e.dead || !(e.crankT > 0)) continue; e.crankT -= dt; if (e.crankT <= 0) { e.crankT = 0; crankBlow(e.pos.clone().add(new V3(0, 1, 0))); e.protT = 0; e.damage(99999, false, { x: 0, z: 0 }, null); } }
  crankHud(); }
function crankHud() { let el = $('crhud'); if (!el) { el = document.createElement('div'); el.id = 'crhud'; $('hud').appendChild(el); }
  if (!crankOn() || !(CR.t > 0)) { if (el.style.display !== 'none') el.style.display = 'none'; return; } el.style.display = '';
  const pc = (CR.t / CRANK_T * 100).toFixed(1), html = `<b>CRANKED</b><i><u style="width:${pc}%"></u></i><em>${CR.t.toFixed(1)}</em>`; el.classList.toggle('low', CR.t < 8); el.innerHTML = html; }
const crankMove = () => (cranked() ? 1.12 : 1), crankFast = () => (cranked() ? 0.7 : 1) * shRel();
