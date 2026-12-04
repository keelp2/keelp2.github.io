// ---- #136 NAPALM STRIKE (BO/Vanguard, 9 kills): mark a spot on the tablet; a fighter screams in along your line of sight and lays a
//      30 m carpet of napalm across it. The canisters burst in rolling fireballs and the ground burns for ~10 s, denying the area.
KS_DEFS.napalm = { n: 9, name: 'NAPALM STRIKE', desc: 'Mark a spot: a jet lays a 30 m line of napalm along your line of sight; the fire burns for 10 s' };
KS_ORDER.splice(KS_ORDER.indexOf('air3') >= 0 ? KS_ORDER.indexOf('air3') + 1 : KS_ORDER.length - 1, 0, 'napalm');
KS_ICON.napalm = '<svg viewBox="0 0 24 24"><g fill="currentColor"><path d="M2 6l8 1.2 3-3 1.4.6-1.6 3 7.2 1.2v1.5L13 11l1.6 3-1.4.6-3-3L2 12.8z" opacity=".85"/><path d="M4 21c0-3 2.5-3.5 2.5-6 1.5 1.5 2 3 2 4 1-1 1-2.5 1-3.5 2 1.5 3 3.5 3 5.5zM13 21c0-2 1.6-2.6 1.6-4.4 1.2 1 1.4 2 1.4 2.8.7-.7.8-1.7.8-2.4 1.4 1 2.2 2.4 2.2 4z"/></g></svg>';
KS_FEED.napalm = 'NAPALM STRIKE';
const _npConfirm = tabletConfirm; tabletConfirm = function () { const T = SURV.tgt; if (T && T.id === 'napalm' && T.t >= 0.25) { SURV.support.shift(); supportCancel(); napalmStrike(new V3(T.x, 0, T.z)); sfx.play('pickup'); return; } return _npConfirm(); };
function napalmStrike(at) { let dir = new V3(at.x - player.pos.x, 0, at.z - player.pos.z); if (dir.lengthSq() < 4) dir.set(-Math.sin(player.yaw), 0, -Math.cos(player.yaw)); dir.normalize();
  const pts = []; for (let s = -15; s <= 15; s += 3.4) { const x = at.x + dir.x * s, z = at.z + dir.z * s; pts.push({ x, z, s, done: false }); }
  const speed = 62, y = TH(at.x, at.z) + 26, g = makeJet(false); g.scale.setScalar(0.9); const start = at.clone().addScaledVector(dir, -150); start.y = y; g.position.copy(start); g.rotation.y = Math.atan2(dir.x, dir.z); scene.add(g);
  showHint('NAPALM STRIKE INBOUND', '#ffb030'); sfx.play('wave'); let t = 0, snd = 0;
  KSFX.push(function npTick(dt) { t += dt; g.position.addScaledVector(dir, dt * speed); const along = (t * speed) - 150; /* the jet's distance past the marked spot */
    snd -= dt; if (snd <= 0) { snd = 0.18; const sp = spatial(g.position); sfx.play('heli', { pan: sp.pan, pos: sp.pos, vol: Math.max(0.12, sp.vol * 0.8) }); }
    for (const q of pts) { if (q.done || along < q.s + 6) continue; q.done = true; const gy = TH(q.x, q.z), p = new V3(q.x, gy + 0.3, q.z); /* canisters released ~6 m early: they arc down onto the line */
      setTimeout(() => { if (game.state !== 'play' && game.state !== 'dying') return; game.ksKind = 'napalm'; game.ownSupport = true; try { explosion(p, 4.2, 140, MP.active ? MP.myId : 'player'); bigFireball(p, false); /* #167 lethal along the line like CoD */ } catch (e) {} finally { game.ksKind = null; game.ownSupport = false; }
        clouds.push({ x: q.x, y: gy, z: q.z, r: 3.1, t: 10 + rand(-1, 1), tick: 0, owner: MP.active ? MP.myId : 'player', fire: true }); }, 380); }
    if (t > 320 / speed || game.state === 'menu') { scene.remove(g); return false; } return true; }); }
