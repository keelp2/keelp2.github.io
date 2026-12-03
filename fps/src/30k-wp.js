// ---- WHITE PHOSPHORUS (12-kill streak, MW-style): airbursts over the enemy's side of the map rain burning phosphorus — a wall
//      of white smoke for 20 s, enemies caught in it burn (damage over time) and stagger, and you see them through it: red
//      thermal boxes on screen and pips on your minimap. Bots inside can't see out (the smoke blocks sight like any smoke).
KS_DEFS.wp = { n: 12, name: 'WHITE PHOSPHORUS', desc: 'Airbursts blanket the enemy side in burning white smoke for 20 s: they burn and stagger, you see them through it' };
KS_ORDER.splice(KS_ORDER.indexOf('gunship'), 0, 'wp');
KS_ICON.wp = '<svg viewBox="0 0 24 24"><g fill="currentColor"><circle cx="12" cy="6" r="3"/><circle cx="7" cy="9" r="2.4"/><circle cx="17" cy="9" r="2.4"/><path d="M6 13l1 9M10 13l.5 8M14 13l-.5 8M18 13l-1 9" stroke="currentColor" stroke-width="1.6" fill="none"/></g></svg>';
KS_FEED.wp = 'WHITE PHOSPHORUS';
const WP = { on: false };
const _wpSup = supportStart; supportStart = function () { if (SURV.support[0] === 'wp' && supOn() && player.alive && game.state === 'play' && !(game.empT > 0)) { if (SURV.open) closeBuy(); SURV.support.shift(); return wpStart(); } return _wpSup(); };
function wpStart() { const [x0, z0, x1, z1] = world.L.bounds, foes = enemies.filter(e => !e.dead && !isAlly(PLAYER_T, e));
  let cx, cz; if (foes.length) { cx = foes.reduce((a, e) => a + e.pos.x, 0) / foes.length; cz = foes.reduce((a, e) => a + e.pos.z, 0) / foes.length; } else { const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2; cx = 2 * mx - player.pos.x; cz = 2 * mz - player.pos.z; }
  cx = clamp(cx, x0 + 4, x1 - 4); cz = clamp(cz, z0 + 4, z1 - 4); const R = clamp(Math.max(x1 - x0, z1 - z0) * 0.22, 14, 30);
  Object.assign(WP, { on: true, t: 0, life: 20, cx, cz, R, dmgT: 0, bursts: 0 }); showHint('WHITE PHOSPHORUS INBOUND', '#ff6b5a'); sfx.play('wave');
  const W0 = world; KSFX.push(function wpTick(dt) { if (world !== W0 || game.state === 'menu' || game.state === 'mpover' || !WP.on) { wpEnd(); return false; } return wpStep(dt); }); }
function wpStep(dt) { WP.t += dt;
  /* five airbursts over the first 2.5 s, each seeding smoke and a shower of burning streaks */
  while (WP.bursts < 5 && WP.t > 0.4 + WP.bursts * 0.5) { const a = rand(0, 6.283), r = WP.R * Math.sqrt(Math.random()) * 0.8, x = WP.cx + Math.cos(a) * r, z = WP.cz + Math.sin(a) * r, y = TH(x, z); WP.bursts++;
    const sp = spatial(new V3(x, y + 30, z)); sfx.boom(sp.dist, sp.pan, 0.6); try { sparks.burst(x, y + 30, z, 60, 9, 1, 0.97, 0.85, 1.4, 1); spawnBoom(new V3(x, y + 30, z), 3); } catch (e) {}
    for (let k = 0; k < 2; k++) { const b = rand(0, 6.283), q = rand(2, 9); makeSmoke(new V3(x + Math.cos(b) * q, y, z + Math.sin(b) * q), { col: 0xf4f4f0, r: rand(7, 10), h: 6.5, t: WP.life - WP.t + rand(-1, 1), op: 0.9, n: 90, size: 7.5 }); } }
  /* the ground keeps burning: embers spit up out of the cloud */
  if (Math.random() < dt * 25) { const a = rand(0, 6.283), r = WP.R * Math.sqrt(Math.random()), x = WP.cx + Math.cos(a) * r, z = WP.cz + Math.sin(a) * r; try { sparks.emit(x, TH(x, z) + 0.2, z, rand(-0.5, 0.5), rand(2, 4), rand(-0.5, 0.5), 1, 0.9, 0.7, 0.6, 1); } catch (e) {} }
  WP.dmgT -= dt; if (WP.dmgT <= 0 && WP.t > 1.2) { WP.dmgT = 0.5;
    for (const e of enemies) { if (e.dead || isAlly(PLAYER_T, e) || !wpIn(e.pos)) continue; e.stunT = Math.max(e.stunT || 0, 0.7); e.protT = 0;
      game.ksKind = 'WHITE PHOSPHORUS'; game.ownSupport = true; try { e.damage(5, false, null, 'player'); } finally { game.ksKind = null; game.ownSupport = false; } } }
  wpMarks(); if (WP.t > WP.life) { showHint('WHITE PHOSPHORUS BURNED OUT', '#ffcf6b'); wpEnd(); return false; } return true; }
const wpIn = p => Math.hypot(p.x - WP.cx, p.z - WP.cz) < WP.R;
/* thermal boxes over every enemy inside the cloud */
function wpMarks() { let ov = $('wpmk'); if (!ov) { ov = document.createElement('div'); ov.id = 'wpmk'; $('hud').appendChild(ov); } let html = '';
  if (WP.on && player.alive) for (const e of enemies) { if (e.dead || isAlly(PLAYER_T, e) || !wpIn(e.pos)) continue; const v = new V3(e.pos.x, e.pos.y + 1, e.pos.z).project(camera); if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) continue;
    const d = e.pos.distanceTo(player.pos), w = clamp(900 / Math.max(4, d), 8, 60); html += `<i style="left:${((v.x * 0.5 + 0.5) * 100).toFixed(2)}%;top:${((-v.y * 0.5 + 0.5) * 100).toFixed(2)}%;width:${w.toFixed(0)}px;height:${(w * 2).toFixed(0)}px"></i>`; }
  if (ov._h !== html) { ov._h = html; ov.innerHTML = html; } }
function wpEnd() { WP.on = false; const ov = $('wpmk'); if (ov) { ov.innerHTML = ''; ov._h = ''; } }
function wpReset() { wpEnd(); }
const _wpPips = decoyPips; decoyPips = function (cb) { _wpPips(cb); if (WP.on) for (const e of enemies) if (!e.dead && !isAlly(PLAYER_T, e) && wpIn(e.pos)) cb(e.pos.x, e.pos.z); };
