// ---- EMERGENCY AIRDROP (MW2019, 8 kills): mark a spot; a heavy cargo plane makes a low pass and kicks out three care packages in a
//      line across it, each under its own chute. Same crates as the care package (random killstreak each), and the enemy can steal them.
KS_DEFS.edrop = { n: 8, name: 'EMERGENCY AIRDROP', desc: 'Mark a spot: a cargo plane drops three care packages across it' };
KS_ORDER.splice(KS_ORDER.indexOf('care') + 1, 0, 'edrop');
KS_ICON.edrop = '<svg viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 15h6v6H2zM9 13h6v6H9zM16 15h6v6h-6z"/><path d="M5 15 7 9M12 13V7M19 15l-2-6" opacity=".6"/><path d="M4 4h16l-3 2H7z" fill="currentColor"/></g></svg>';
KS_FEED.edrop = 'EMERGENCY AIRDROP';
const _edConfirm = tabletConfirm; tabletConfirm = function () { const T = SURV.tgt; if (T && T.id === 'edrop' && T.t >= 0.25) { SURV.support.shift(); supportCancel(); emergencyAirdrop(new V3(T.x, 0, T.z), false); sfx.play('pickup'); return; } return _edConfirm(); };
function emergencyAirdrop(at, foe) { const dir = new V3(Math.cos(rand(0, 6.28)), 0, Math.sin(rand(0, 6.28))).normalize(), speed = 30, pts = [];
  for (const off of [-9, 0, 9]) { let p = at.clone().addScaledVector(dir, off); const k = world.nav.nearestFree(p.x, p.z, 8); if (k >= 0) { const [x, z] = world.nav.center(k); p = new V3(x, 0, z); } pts.push({ p, lead: 80 + off }); }
  for (const q of pts) careDrop(q.p, foe, { ghost: true, dir, speed, lead: q.lead, quiet: true });
  const g = makeJet(true), y = TH(at.x, at.z) + 34, start = at.clone().addScaledVector(dir, -80); start.y = y; g.position.copy(start); g.rotation.y = Math.atan2(dir.x, dir.z); g.scale.setScalar(0.8); scene.add(g); let t = 0, snd = 0;
  showHint(foe ? 'ENEMY EMERGENCY AIRDROP INBOUND' : 'EMERGENCY AIRDROP INBOUND', foe ? '#ff6b5a' : '#ffcf6b'); sfx.play('wave');
  KSFX.push(dt => { t += dt; g.position.addScaledVector(dir, dt * speed); snd -= dt; if (snd <= 0) { snd = 0.2; const sp = spatial(g.position); sfx.play('heli', { pan: sp.pan, pos: sp.pos, vol: Math.max(0.1, sp.vol * 0.6) }); } if (t > 160 / speed || game.state === 'menu') { scene.remove(g); return false; } return true; }); }
function botAirdrop(e) { if (MP.active || !(e instanceof Enemy)) return false; const foe = !isAlly(PLAYER_T, e); const k = world.nav.nearestFree(e.pos.x, e.pos.z, 10); if (k < 0) return false; const [x, z] = world.nav.center(k); emergencyAirdrop(new V3(x, 0, z), foe); return true; }
