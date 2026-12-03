// ---- #139 CRUISE MISSILE (MW2019, 7 kills): like the Predator, but launched from much higher and much faster, seen through a
//      white-hot thermal camera, with a far bigger warhead. Boosting nearly doubles its speed but locks the steering down.
KS_DEFS.cruise = { n: 7, name: 'CRUISE MISSILE', desc: 'Steer a fast missile down from high altitude onto your target: a huge blast; boosting cuts steering' };
KS_ORDER.splice(KS_ORDER.indexOf('air') + 1, 0, 'cruise');
KS_ICON.cruise = '<svg viewBox="0 0 24 24"><g fill="currentColor"><path d="M12 1.5c1.6 1.4 2.4 3.4 2.4 5.6V16h-4.8V7.1c0-2.2.8-4.2 2.4-5.6z"/><path d="M9.6 11 6 15v2.2l3.6-1.4zM14.4 11 18 15v2.2l-3.6-1.4zM10.4 16.6h3.2l-.6 2h-2z"/><path d="M11 19.2h2l-1 3.3z" opacity=".7"/></g></svg>';
KS_FEED.cruise = 'CRUISE MISSILE';
const _crSup = supportStart; supportStart = function () {
  const ov0 = $('predov'); if (ov0 && SURV.support[0] === 'pred') ov0.querySelector('.ptop b').textContent = 'PREDATOR MISSILE';
  if (SURV.support[0] !== 'cruise' || !supOn() || !player.alive || game.state !== 'play') return _crSup();
  if (SURV.open) closeBuy(); predStart(); const P = PRED; P.cruise = true; P.life = 14;
  const d = new V3(Math.sin(P.yaw) * Math.cos(P.pitch), Math.sin(P.pitch), Math.cos(P.yaw) * Math.cos(P.pitch)), tgt = P.pos.clone().addScaledVector(d, (P.pos.y - TH(P.pos.x, P.pos.z)) / -d.y);
  P.pos.copy(tgt).add(new V3(-d.x, 0, -d.z).normalize().multiplyScalar(80)); P.pos.y = 210; const nd = tgt.clone().sub(P.pos).normalize(); P.yaw = Math.atan2(nd.x, nd.z); P.pitch = Math.asin(nd.y); /* steeper and higher */
  const ov = $('predov'); if (ov) ov.querySelector('.ptop b').textContent = 'CRUISE MISSILE'; renderer.domElement.style.filter = 'grayscale(1) invert(1) contrast(1.45) brightness(0.95)'; /* white hot */
  showHint('CRUISE MISSILE AWAY', '#ff6b5a'); return true; };
function cruiseBoom(p) { const own = MP.active ? MP.myId : 'player'; game.ksKind = 'cruise'; game.ownSupport = true;
  try { explosion(p, 9.5, 340, own); const gy = TH(p.x, p.z) + 0.3; if (p.y - gy > 2.5) explosion(new V3(p.x, gy, p.z), 7, 260, own); /* punch through to the street */ } finally { game.ksKind = null; game.ownSupport = false; }
  bigFireball(p, true); game.shake = Math.min(1.6, game.shake + clamp(1 - p.distanceTo(player.pos) / 80, 0, 1) * 1.1); }
