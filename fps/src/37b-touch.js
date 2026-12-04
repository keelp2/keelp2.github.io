// ---- #230 TOUCH CONTROLS (CoD Mobile style): phones and tablets could open every menu but had no way to play. The first touch switches the
//      game into touch mode: a floating move stick on the left half (push to the rim to sprint), drag anywhere else on the right to look, and
//      thumb buttons for fire (one each side), aim (toggle), jump, crouch, reload, swap, grenade (hold to cook, release to throw), melee,
//      ability, streak and pause. No pointer lock on touch: the game runs without it, and losing it no longer pauses.
const TOUCH = { on: false, mx: 0, my: 0, stick: null, look: null, fire: 0, ads: false, el: null, shown: false };
function touchBuild() { if (TOUCH.el) return; const el = TOUCH.el = document.createElement('div'); el.id = 'touchui';
  const B = (act, label, cls) => `<button class="tb ${cls || ''}" data-act="${act}">${label}</button>`;
  el.innerHTML = `<div class="trot"><b>⟳</b>ROTATE TO LANDSCAPE<small>Touch controls are laid out for a sideways phone</small></div><div class="tstick"><i></i></div>` + B('fire', 'FIRE', 'fire') + B('fire', 'FIRE', 'fire2') + B('ads', 'AIM', 'ads') + B('jump', 'JUMP', 'jump') + B('crouch', 'CROUCH', 'crouch') + B('reload', 'R', 'reload') + B('swap', 'SWAP', 'swap') + B('nade', 'NADE', 'nade') + B('melee', 'KNIFE', 'melee') + B('ability', 'E', 'ability') + B('streak', 'STREAK', 'streak') + B('pause', 'II', 'pause') + B('score', '☰', 'score') + B('ping', '◎', 'ping') + B('tok', 'CONFIRM', 'tgtb tok') + B('tno', 'CANCEL', 'tgtb tno') + B('tspin', '⟲', 'tgtb tspin');
  document.body.appendChild(el);
  const stick = el.querySelector('.tstick'), knob = stick.firstChild, R = 56;
  const btnAt = t => { const e = document.elementFromPoint(t.clientX, t.clientY); return e && e.closest && e.closest('#touchui .tb'); };
  const press = (act, down, b) => { if (b) b.classList.toggle('on', down || (act === 'ads' && TOUCH.ads) || (act === 'crouch' && !!keys.KeyC));
    if (act === 'fire') { TOUCH.fire = Math.max(0, TOUCH.fire + (down ? 1 : -1)); return; }
    if (act === 'score') { keys.Tab = !!down; TOUCH.el.classList.toggle('sb', !!down); return; } /* #236 hold for the scoreboard, like holding Tab */
    if (!down) { if (act === 'nade' && ng.quick) nadeRelease(); return; }
    if (game.state !== 'play') return;
    if (act === 'tok') { tabletConfirm(); return; } if (act === 'tno') { supportCancel(); return; } if (act === 'tspin') { tabletRotate(0.5); return; } /* #237 targeting tablet */
    if (act === 'ads') { TOUCH.ads = !TOUCH.ads; b.classList.toggle('on', TOUCH.ads); }
    else if (act === 'jump') { player.jumpBuf = 0.14; if (keys.KeyC) keys.KeyC = false; }
    else if (act === 'crouch') { keys.KeyC = !keys.KeyC; b.classList.toggle('on', keys.KeyC); }
    else if (act === 'reload') { if (SURV.open) closeBuy(); else if (nearStation()) openBuy(nearStation()); else startReload(); }
    else if (act === 'swap') switchTo(wst.cur === carry[0] ? carry[1] : carry[0]);
    else if (act === 'nade') nadeQuickStart('lethal');
    else if (act === 'melee') quickMelee();
    else if (act === 'ability') { if (FU.c >= 1 && fieldOn()) fieldUse(); else useAbility(); }
    else if (act === 'streak') { if (supOn() && (SURV.support.length || SURV.tgt)) supportStart(); }
    else if (act === 'ping') pingNow();
    else if (act === 'pause') { TOUCH.fire = 0; pauseGame(); } };
  el.addEventListener('touchstart', e => { e.preventDefault(); for (const t of e.changedTouches) { const b = btnAt(t);
      if (b) { TOUCH['b' + t.identifier] = b; press(b.dataset.act, true, b); continue; }
      if (t.clientX < innerWidth * 0.42 && !TOUCH.stick && !SURV.tgt) { TOUCH.stick = { id: t.identifier, x: t.clientX, y: t.clientY }; stick.style.transform = `translate(${t.clientX - 70}px,${t.clientY - 70}px)`; stick.classList.add('on'); knob.style.transform = ''; }
      else if (!TOUCH.look) TOUCH.look = { id: t.identifier, x: t.clientX, y: t.clientY }; } }, { passive: false });
  el.addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) {
      if (TOUCH.stick && t.identifier === TOUCH.stick.id) { let dx = t.clientX - TOUCH.stick.x, dy = t.clientY - TOUCH.stick.y; const L = Math.hypot(dx, dy); if (L > R) { dx *= R / L; dy *= R / L; } knob.style.transform = `translate(${dx}px,${dy}px)`; const dz = v => Math.abs(v) < 0.12 ? 0 : v; TOUCH.mx = dz(dx / R); TOUCH.my = dz(dy / R); }
      else if (TOUCH.look && t.identifier === TOUCH.look.id) { const dx = t.clientX - TOUCH.look.x, dy = t.clientY - TOUCH.look.y; TOUCH.look.x = t.clientX; TOUCH.look.y = t.clientY; if (SURV.tgt) { const cv = document.querySelector('#tablet canvas'), w = (cv && cv.clientWidth) || 520, k = tabletScale() / w; tabletMove(dx * k, dy * k); } else touchLook(dx, dy); } } }, { passive: false });
  const end = e => { e.preventDefault(); for (const t of e.changedTouches) { const b = TOUCH['b' + t.identifier]; if (b) { press(b.dataset.act, false, b); delete TOUCH['b' + t.identifier]; continue; }
      if (TOUCH.stick && t.identifier === TOUCH.stick.id) { TOUCH.stick = null; TOUCH.mx = TOUCH.my = 0; stick.classList.remove('on'); knob.style.transform = ''; }
      if (TOUCH.look && t.identifier === TOUCH.look.id) TOUCH.look = null; } };
  el.addEventListener('touchend', end, { passive: false }); el.addEventListener('touchcancel', end, { passive: false }); }
function touchLook(dx, dy) { if (game.state !== 'play' || !player.alive) return; const zoom = lerp(1, adsZoomOf(WEAPONS[wst.cur]), wst.ads), s = 0.0048 * settings.sens / zoom * (1 - 0.65 * stunK());
  if (PRED.on) { predSteer(dx * 0.004, dy * 0.004 * (settings.invertY ? -1 : 1)); return; }
  const near = touchAA() ? aaTarget(0.9975) : null; const k = near ? 0.6 : 1; /* #231 slowdown over a target, like the controller */
  player.yaw -= dx * s * k; player.pitch = clamp(player.pitch - dy * s * k * (settings.invertY ? -1 : 1), -1.5, 1.5); mdx += dx * 0.5; mdy += dy * 0.5; }
const touchAA = () => settings.aimAssist !== false && settings.aimAssist !== 'off' && player.alive;
function touchOn() { if (TOUCH.on) return; TOUCH.on = true; document.body.classList.add('touch'); touchBuild(); }
addEventListener('touchstart', touchOn, { passive: true, capture: true });
function touchTick(dt) { if (!TOUCH.on) return; const show = game.state === 'play' && player.alive && !game.potg && !SURV.open && !(game.intro && game.intro.t < 3.95);
  if (show !== TOUCH.shown) { TOUCH.shown = show; TOUCH.el.classList.toggle('on', show); if (!show) { TOUCH.fire = 0; keys.Tab = false; TOUCH.mx = TOUCH.my = 0; TOUCH.stick = TOUCH.look = null; } }
  TOUCH.el.classList.toggle('tgt', !!SURV.tgt);
  if (game.state !== 'play') { if (TOUCH.ads) TOUCH.ads = false; return; }
  if (SURV.tgt) { TOUCH.fire = 0; mouseL = mL; return; } /* dragging aims the tablet; nothing fires */
  mouseL = TOUCH.fire > 0 || mL; mouseR = TOUCH.ads || mR;
  /* #231 touch aim assist: a light pull when you toggle AIM on, and rotational tracking while you move or fire with a target near the crosshair */
  if (touchAA() && settings.aimAssist !== 'precision') { if (TOUCH.ads && !TOUCH.wasAds) { const t = aaTarget(0.9965); if (t) { TOUCH.snapT = 0.12; TOUCH.sy = player.yaw + angDiff(player.yaw, yawTo(t)) * 0.6; TOUCH.sp = player.pitch + (pitchTo(t) - player.pitch) * 0.6; } }
    if (TOUCH.snapT > 0) { TOUCH.snapT -= dt; const k = 1 - Math.exp(-28 * dt); player.yaw += angDiff(player.yaw, TOUCH.sy) * k; player.pitch += (TOUCH.sp - player.pitch) * k; }
    else if (TOUCH.mx || TOUCH.my || TOUCH.fire > 0) { const near = aaTarget(0.997); if (near) { player.yaw += clamp(angDiff(player.yaw, yawTo(near)), -0.035, 0.035) * (TOUCH.ads ? 1.6 : 0.9) * dt * 5; player.pitch += clamp(pitchTo(near) - player.pitch, -0.02, 0.02) * dt * 3; } } }
  TOUCH.wasAds = TOUCH.ads;
  const run = TOUCH.my < -0.9 && !TOUCH.ads && !(TOUCH.fire > 0); if (run !== TOUCH.run) { TOUCH.run = run; keys.ShiftLeft = run; } /* push the stick to the rim to sprint */
  const sb = TOUCH.el.querySelector('.streak'); if (sb) sb.style.display = supOn() && (SURV.support.length || SURV.tgt) ? '' : 'none'; }
{ const _pg = pollGamepad; pollGamepad = function (dt) { const r = _pg.apply(this, arguments); try { touchTick(dt); } catch (e) {} return r; }; }
{ const _rl = requestLock; requestLock = function () { if (!TOUCH.on) return _rl.apply(this, arguments);
    try { if (settings.fullscreen !== false && document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); } catch (e) {}
    locked = true; const m = $('lockmsg'); if (m) m.style.display = 'none'; }; }
