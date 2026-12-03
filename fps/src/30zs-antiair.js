// ---- #149 ANTI-AIR (MW2019/MW3 launchers): the SKYLANCE AA launcher locks onto air killstreaks. Aim down sights near one: a slow
//      tick while the seeker acquires, a solid tone once it's locked. A locked missile flies itself in and takes the target down in one hit.
//      Bullets and dumb-fired rockets can bring air down too: an enemy UAV takes ~15-20 rounds, swarm and Hunter Killer drones one.
const AA = { tgt: null, lk: 0, snd: 0, el: null, LOCK: 1.1 };
function airDown(pos, label) { try { showHint(label, '#5dff9a'); hitMarker(true, true); gainXP(100, label); } catch (e) {} }
/* every foe in the sky right now, as { key, pos, r, hit(dmg) } */
function airTargets() { const out = [];
  for (const o of EUAVS) if (!o.dead) out.push({ key: o, pos: o.g.position, r: 3.4, hit: d => { if (o.dead) return; o.hp -= d; hitMarker(true, false); if (o.hp <= 0) { o.dead = true; airDown(o.g.position, 'ENEMY UAV SHOT DOWN'); } } });
  for (const run of SW.runs) if (run.foe) for (const D of run.d) if (!D.dead) out.push({ key: D, pos: D.pos, r: 1, hit: () => { if (D.dead) return; D.dead = true; scene.remove(D.g); try { spawnBoom(D.pos.clone(), 0.7); } catch (e) {} airDown(D.pos, 'SWARM DRONE SHOT DOWN'); } });
  for (const D of HK.list) if (!D.mine && D.hp > 0) out.push({ key: D, hk: true, pos: D.pos, r: 0.8, hit: () => { if (D.hp <= 0) return; D.hp = 0; airDown(D.pos, 'HUNTER KILLER SHOT DOWN'); } });
  return out; }
/* player rounds: a ray that passes an air target before it hits the world damages it */
{ const _cs = clayShot; clayShot = function (o, d, t) { const r = _cs.apply(this, arguments); try { const w = WEAPONS[wst.cur]; if (!w || w.melee) return r;
    for (const T of airTargets()) { if (T.hk) continue; /* Hunter Killers: their own hook */ const v = T.pos.clone().sub(o), along = v.dot(d); if (along < 0 || along > t) continue; if (v.addScaledVector(d, -along).length() < T.r) T.hit(w.dmg || 25); } } catch (e) {} return r; }; }
{ const _fr = fireRocket; fireRocket = function (w, s) { const n = rockets.length; const r0 = _fr.apply(this, arguments); if (w.lockAir && rockets.length > n) { const r = rockets[rockets.length - 1]; r.rad = 3.2; r.dmg = w.dmg; r.aa = true;
      if (AA.tgt && AA.lk >= AA.LOCK) { r.home = AA.tgt.key; r.t = Math.max(r.t || 0, 7); showHint('MISSILE AWAY', '#ffcf6b'); } } return r0; }; }
{ const _ur = updateRockets; updateRockets = function (dt) { const at = airTargets();
    for (let i = rockets.length - 1; i >= 0; i--) { const r = rockets[i];
      if (r.home) { const T = at.find(q => q.key === r.home); if (!T) r.home = null; else { const sp = Math.min(95, r.vel.length() + 70 * dt), want = T.pos.clone().sub(r.pos).normalize().multiplyScalar(sp); r.vel.lerp(want, Math.min(1, dt * 5)); r.vel.y += 2.5 * dt; } }
      for (const T of at) if (r.pos.distanceTo(T.pos) < T.r + 1.6) { T.hit(5000); try { spawnBoom(r.pos.clone(), 1.4); sfx.boom(3, 0, 0.3); } catch (e) {} fx.remove(r.g); rockets.splice(i, 1); break; } }
    return _ur(dt); }; }
function aaHud() { if (AA.el) return AA.el; const d = document.createElement('div'); d.id = 'aahud'; d.style.cssText = 'position:fixed;left:0;top:0;width:64px;height:64px;margin:-32px 0 0 -32px;pointer-events:none;z-index:30;display:none;border:2px solid #fff;box-shadow:0 0 6px rgba(0,0,0,.6);transition:border-color .1s';
  const l = document.createElement('div'); l.style.cssText = 'position:absolute;top:70px;left:50%;transform:translateX(-50%);font:700 12px/1 Rajdhani,Arial,sans-serif;letter-spacing:2px;color:#fff;white-space:nowrap;text-shadow:0 1px 3px #000'; d.appendChild(l); d.lbl = l;
  document.body.appendChild(d); return AA.el = d; }
KSFX.push(function aaTick(dt) { const w = WEAPONS[wst.cur], el = aaHud();
  if (!w || !w.lockAir || !player.alive || game.state !== 'play' || wst.ads < 0.8 || (inv[wst.cur] && inv[wst.cur].mag <= 0)) { AA.tgt = null; AA.lk = 0; el.style.display = 'none'; return; }
  const f = camera.getWorldDirection(new V3()), o = camera.position; let best = null, bd = 0.13;
  for (const T of airTargets()) { const v = T.pos.clone().sub(o), L = v.length(); if (L > 320) continue; const a = Math.acos(Math.min(1, v.dot(f) / L)); if (a < bd && los(o.x, o.y, o.z, T.pos.x, T.pos.y, T.pos.z)) { bd = a; best = T; } }
  if (!best) { AA.tgt = null; AA.lk = 0; el.style.display = 'none'; return; }
  if (!AA.tgt || AA.tgt.key !== best.key) AA.lk = 0; AA.tgt = best; AA.lk += dt; const locked = AA.lk >= AA.LOCK;
  AA.snd -= dt; if (AA.snd <= 0) { AA.snd = locked ? 0.16 : 0.32; try { sfx.play(locked ? 'beep' : 'tick', { vol: locked ? 0.25 : 0.4 }); } catch (e) {} }
  const v = best.pos.clone().project(camera), sz = locked ? 44 : 64 - 20 * Math.min(1, AA.lk / AA.LOCK);
  el.style.display = 'block'; el.style.left = ((v.x + 1) / 2 * innerWidth) + 'px'; el.style.top = ((1 - v.y) / 2 * innerHeight) + 'px'; el.style.width = el.style.height = sz + 'px'; el.style.margin = (-sz / 2) + 'px 0 0 ' + (-sz / 2) + 'px';
  el.style.borderColor = locked ? '#ff3b30' : '#fff'; el.lbl.style.top = (sz + 6) + 'px'; el.lbl.textContent = locked ? 'LOCKED · FIRE' : 'LOCKING'; el.lbl.style.color = locked ? '#ff6b5a' : '#fff'; });
