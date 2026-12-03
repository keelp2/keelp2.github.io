// ---- #160 BOUNTY / MOST WANTED (CoD): in a bot match the enemy on the best kill streak (3+) becomes the bounty — a gold skull floats over
//      their head, the minimap pings where they were every few seconds, and killing them pays bonus XP with a BOUNTY CLAIMED medal.
//      Anyone else ending their run just clears it. When YOU run hot (5+), the enemy puts a price on your head.
const BN = { e: null, t: 0, ping: null, pingT: 0, me: false, spr: null };
const bnOn = () => game.mode === 'botdm' && !MP.active && game.state === 'play' && !['gun', 'inf', 'gf', 'oitc', 'sharp', 'aon', 'sns', 'hpot', 'jugg', 'prop'].includes(BD.mode);
function bnSprite() { if (BN.spr) return BN.spr.clone(); const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.translate(64, 60); g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(0, 2, 44, 0, 7); g.fill();
  const gr = g.createLinearGradient(0, -40, 0, 40); gr.addColorStop(0, '#ffe58a'); gr.addColorStop(1, '#d19a1c'); g.fillStyle = gr; g.strokeStyle = '#3a2500'; g.lineWidth = 3;
  g.beginPath(); g.arc(0, -6, 30, Math.PI * 0.95, Math.PI * 2.05); g.lineTo(22, 20); g.lineTo(12, 34); g.lineTo(-12, 34); g.lineTo(-22, 20); g.closePath(); g.fill(); g.stroke(); /* skull */
  g.fillStyle = '#2a1a00'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 12, -2, 8, 10, 0, 0, 7); g.fill(); } g.beginPath(); g.moveTo(0, 8); g.lineTo(-5, 17); g.lineTo(5, 17); g.closePath(); g.fill();
  g.fillRect(-10, 24, 3, 10); g.fillRect(-2, 24, 3, 10); g.fillRect(6, 24, 3, 10);
  g.font = 'bold 30px system-ui,sans-serif'; g.textAlign = 'center'; g.fillStyle = '#ffd75a'; g.strokeStyle = '#000'; g.lineWidth = 5; g.strokeText('$', 34, -26); g.fillText('$', 34, -26);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; BN.spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthWrite: false, transparent: true })); BN.spr.scale.set(0.62, 0.62, 1); return BN.spr.clone(); }
function bnSet(e) { if (BN.e && BN.e.bnSpr) { BN.e.bnSpr.parent && BN.e.bnSpr.parent.remove(BN.e.bnSpr); BN.e.bnSpr = null; } BN.e = e; BN.ping = null; BN.pingT = 0;
  if (!e) return; const s = bnSprite(); s.position.set(0, (e.h || 1.8) + 0.62, 0); s.renderOrder = 3; e.group.add(s); e.bnSpr = s; e.bnK = e.lifeK || 0;
  showHint('BOUNTY · ' + String(e.name || 'ENEMY').toUpperCase() + ' · ' + (e.lifeK || 0) + ' KILL STREAK', '#ffcc33'); try { sfx.play('wave'); } catch (er) {} }
KSFX.push(function bountyTick(dt) { if (!bnOn()) { if (BN.e) bnSet(null); BN.me = false; return; } BN.t -= dt;
  if (BN.e && BN.e.dead) { const n = BN.e.name; bnSet(null); showHint('BOUNTY ON ' + String(n || '').toUpperCase() + ' LOST', '#9aa4ae'); }
  if (BN.t <= 0) { BN.t = 1; let best = null; for (const e of enemies) if (!e.dead && e.bot && !isAlly(PLAYER_T, e) && (e.lifeK || 0) >= 3 && (!best || e.lifeK > best.lifeK)) best = e;
    if (best && best !== BN.e && (!BN.e || best.lifeK > BN.e.lifeK + 1)) bnSet(best); else if (BN.e && BN.e.lifeK !== BN.e.bnK) { BN.e.bnK = BN.e.lifeK; showHint('BOUNTY RAISED · ' + String(BN.e.name).toUpperCase() + ' · ' + BN.e.lifeK + ' KILLS', '#ffcc33'); } }
  if (BN.e) { BN.pingT -= dt; if (BN.pingT <= 0) { BN.pingT = 3; BN.ping = { x: BN.e.pos.x, z: BN.e.pos.z, t: game.time }; } if (BN.e.bnSpr) BN.e.bnSpr.material.opacity = 0.75 + 0.25 * Math.sin(game.time * 5); }
  const hot = (game.lifeK || 0) >= 5 && player.alive; if (hot && !BN.me) { BN.me = true; showHint('YOU ARE MOST WANTED · A BOUNTY IS ON YOUR HEAD', '#ff6b5a'); } else if (!hot) BN.me = false; });
function bountyRadar(zone) { if (!bnOn() || !BN.e || !BN.ping) return; const age = game.time - BN.ping.t; if (age > 2.6) return; zone(BN.ping.x, BN.ping.z, 2.2 + age * 2, '#ffcc33', '$'); }
{ const _km = killMedals; killMedals = function (o) { const r = _km.apply(this, arguments);
    try { if (BN.e && o && o.victimKey === BN.e) { const k = BN.e.bnK || BN.e.lifeK || 3, xp = 250 + 50 * k; medal('BOUNTY CLAIMED', 'gold', 'skull'); gainXP(xp, 'BOUNTY'); showHint('BOUNTY CLAIMED · +' + xp + ' XP', '#ffcc33'); BN.claimed = (BN.claimed || 0) + 1; bnSet(null); } } catch (e) {}
    return r; }; }
