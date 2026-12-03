// ---- #135 HUNTER KILLER DRONE (BO2, 3 kills): a small quadcopter pops up off your shoulder, climbs, locks the nearest enemy it can find
//      and dives onto them as a guided explosive. 15 s of battery; enemy bots can shoot it down. Enemy bots on 3-kill lives send their own.
KS_DEFS.hkd = { n: 3, name: 'HUNTER KILLER', desc: 'A small drone that seeks out the nearest enemy and dives onto them as a guided explosive' };
KS_ORDER.splice(0, 0, 'hkd');
KS_ICON.hkd = '<svg viewBox="0 0 24 24"><g fill="currentColor"><circle cx="12" cy="12" r="3.2"/><path d="M3 5h6v1.6H3zM15 5h6v1.6h-6zM3 17.4h6V19H3zM15 17.4h6V19h-6z"/><path d="M6 6.5 10 10M18 6.5 14 10M6 17.5l4-4M18 17.5l-4-4" stroke="currentColor" stroke-width="1.6"/></g></svg>';
KS_FEED.hkd = 'HUNTER KILLER';
const HK = { list: [] };
const _hkSup = supportStart; supportStart = function () { if (SURV.support[0] === 'hkd' && supOn() && player.alive && game.state === 'play') { if (SURV.open) closeBuy(); SURV.support.shift(); return hkLaunch('player'); } return _hkSup(); };
function hkLaunch(owner) { const mine = owner === 'player', o = mine ? player : owner, yaw = mine ? player.yaw : (o.yaw || 0);
  const p = new V3(o.pos.x + Math.cos(yaw) * 0.4, o.pos.y + 1.9, o.pos.z - Math.sin(yaw) * 0.4), g = droneMesh(); g.scale.setScalar(0.75); g.position.copy(p); scene.add(g);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 5), new THREE.MeshBasicMaterial({ color: mine ? 0x5dff9a : 0xff4a3a })); led.position.y = -0.08; g.add(led);
  HK.list.push({ g, led, pos: p, vel: new V3(0, 7, 0), owner, mine, t: 0, tgt: null, hp: 1, climb: 0.7 });
  if (mine) { showHint('HUNTER KILLER AWAY', '#5dff9a'); sfx.play('switch'); } else showHint('ENEMY HUNTER KILLER · ' + String(o.name || '').toUpperCase(), '#ff6b5a');
  return true; }
function hkFoes(D) { if (D.mine) return enemies.filter(e => !e.dead && !isAlly(PLAYER_T, e)); const out = []; if (player.alive && !isAlly(PLAYER_T, D.owner)) out.push(player); for (const e of enemies) if (!e.dead && e !== D.owner && !isAlly(D.owner, e)) out.push(e); return out; }
function hkBoom(D, i) { scene.remove(D.g); HK.list.splice(i, 1); const own = D.mine ? (MP.active ? MP.myId : 'player') : D.owner; game.ksKind = 'hkd'; game.ownSupport = D.mine; try { explosion(D.pos.clone(), 4.2, 210, own); } finally { game.ksKind = null; game.ownSupport = false; } }
function hkTick(dt) {
  for (let i = HK.list.length - 1; i >= 0; i--) { const D = HK.list[i]; D.t += dt;
    if (game.state !== 'play' || !world || D.hp <= 0 || (!D.mine && (D.owner.dead))) { if (D.hp <= 0) { try { spawnBoom(D.pos.clone(), 0.7); } catch (e) {} } scene.remove(D.g); HK.list.splice(i, 1); continue; }
    if (D.t > 15) { hkBoom(D, i); continue; }
    D.led.visible = (game.time * (D.tgt ? 8 : 3) | 0) % 2 === 0;
    if (D.climb > 0) { D.climb -= dt; D.vel.multiplyScalar(0.96); }
    else { if (!D.tgt || D.tgt.dead || (D.tgt === player && !player.alive)) { let best = null, bd = 1e9; for (const f of hkFoes(D)) { const c = new V3(f.pos.x, f.pos.y + 1, f.pos.z), d = c.distanceTo(D.pos) + (los(D.pos.x, D.pos.y, D.pos.z, c.x, c.y, c.z) ? 0 : 25); if (d < bd) { bd = d; best = f; } } D.tgt = best; if (best === player) sfx.play('beep'); }
      if (D.tgt) { const c = new V3(D.tgt.pos.x, D.tgt.pos.y + 1, D.tgt.pos.z), d = c.clone().sub(D.pos), L = d.length(), hd = Math.hypot(d.x, d.z);
        const want = hd > 6 ? new V3(d.x, Math.max(d.y, -hd * 0.25) + (D.pos.y - TH(D.pos.x, D.pos.z) < 3 ? 3 : 0), d.z).normalize() : d.normalize(); /* stay up until close, then dive */
        D.vel.lerp(want.multiplyScalar(hd > 6 ? 17 : 22), Math.min(1, dt * 3)); if (L < 1.5) { hkBoom(D, i); continue; } }
      else D.vel.multiplyScalar(0.95); }
    const step = D.vel.length() * dt; if (step > 0) { const dir = D.vel.clone().normalize(), h = raycast(D.pos, dir, step + 0.3, false); if (h.t < step + 0.25) { if (D.tgt && D.climb <= 0 && D.pos.distanceTo(new V3(D.tgt.pos.x, D.tgt.pos.y + 1, D.tgt.pos.z)) < 6) { hkBoom(D, i); continue; } D.stuck = (D.stuck || 0) + dt; if (D.stuck > 1.2) { hkBoom(D, i); continue; } /* wedged: it blows where it is */ D.vel.y = dir.y > 0.3 ? -Math.abs(D.vel.y) - 3 : Math.abs(D.vel.y) + 4; D.vel.x *= -0.3; D.vel.z *= -0.3; D.climb = 0; } else { D.pos.addScaledVector(D.vel, dt); D.stuck = Math.max(0, (D.stuck || 0) - dt * 0.5); } }
    D.g.position.copy(D.pos); D.g.rotation.y = Math.atan2(-D.vel.x, -D.vel.z); D.g.rotation.x = -clamp(D.vel.length() / 40, 0, 0.5); for (const q of D.g.userData.rot || []) q.rotation.y += dt * 70;
    if (D.mine && !MP.active) { D.aaT = (D.aaT || 0.6) - dt; if (D.aaT <= 0) { D.aaT = 0.5; for (const e of enemies) { if (e.dead || isAlly(PLAYER_T, e) || !e.W || e.W.melee || e.W.shield || e.pos.distanceTo(D.pos) > 30 || Math.random() > 0.3 || !los(e.pos.x, e.pos.y + 1.45, e.pos.z, D.pos.x, D.pos.y, D.pos.z)) continue;
          try { spawnTracer(new V3(e.pos.x, e.pos.y + 1.45, e.pos.z), D.pos.clone().add(new V3(rand(-0.5, 0.5), rand(-0.3, 0.3), rand(-0.5, 0.5))), 0xffd27a, 700, 0.014); sfx.gun(e.W.snd, spatial(e.pos)); } catch (er) {} if (Math.random() < 0.3) D.hp = 0; break; } } } }
}
KSFX.push(function hkLoop(dt) { try { hkTick(dt); } catch (e) {} return true; });
/* the player shoots enemy hunter killers out of the air */
{ const _cs = clayShot; clayShot = function (o, d, t) { const r = _cs.apply(this, arguments); for (const D of HK.list) { if (D.mine) continue; const v = D.pos.clone().sub(o), along = v.dot(d); if (along < 0 || along > t) continue; if (v.addScaledVector(d, -along).length() < 0.45) { D.hp = 0; hitMarker(true, false); showHint('HUNTER KILLER SHOT DOWN', '#5dff9a'); } } return r; }; }
{ const _bs = botStreak; botStreak = function (e) { if (e && !MP.active && game.mode === 'botdm' && (e.lifeK || 0) === 3 && !isAlly(PLAYER_T, e) && Math.random() < 0.3 && !['gun', 'inf', 'gf', 'oitc', 'sharp', 'aon', 'sns', 'hpot', 'jugg', 'prop'].includes(BD.mode)) { try { if (hkLaunch(e)) return; } catch (er) {} } return _bs.apply(this, arguments); }; }
function hkReset() { for (const D of HK.list) scene.remove(D.g); HK.list.length = 0; }
