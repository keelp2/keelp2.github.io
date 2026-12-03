// ---- #151 ZIPLINES (MW2019/Warzone): every map gets a couple of steel cables strung from a rooftop down to the street, placed where the line
//      and the rider hanging under it are clear of walls. Hold F / X at either pole (or under the cable) to clip on; you slide down fast or
//      winch up slower, you can shoot while riding, jump lets go. At the end you drop off onto the roof or the street.
const ZIP = { world: null, lines: [], hold: 0, near: null };
function zipGen(W) { let sd = 0; for (const ch of String((W.def && W.def.name) || 'map')) sd = (sd * 31 + ch.charCodeAt(0)) >>> 0; const rnd = () => { sd = (sd + 0x6D2B79F5) >>> 0; let t = sd; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; /* seeded by the map, so every player online gets the same lines */
  const nav = W.nav, out = []; if (!nav || !nav.n) return out; const [x0, z0, x1, z1] = W.L.bounds, big = Math.min(x1 - x0, z1 - z0) > 110, want = big ? 3 : 2;
  const roofs = []; for (let n = 0; n < nav.n; n += 2) { const [x, z] = nav.center(nav.nodeCell[n]), y = nav.nodeH[n], g = TH(x, z); if (y - g > 3.4 && y - g < 12 && (!nav.safeMask || nav.safeMask[n])) roofs.push(n); }
  for (let i = roofs.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [roofs[i], roofs[j]] = [roofs[j], roofs[i]]; }
  const inB = (x, z) => x > x0 + 4 && x < x1 - 4 && z > z0 + 4 && z < z1 - 4;
  for (let q = 0; q < Math.min(roofs.length, 500) && out.length < want; q++) { const n = roofs[q], [ax, az] = nav.center(nav.nodeCell[n]), ay = nav.nodeH[n]; if (!inB(ax, az)) continue;
    if (out.some(Z => Math.hypot(Z.a.x - ax, Z.a.z - az) < 30)) continue; let found = null;
    for (let k = 0; k < 16 && !found; k++) { const h = (k + rnd()) / 16 * Math.PI * 2, dx = Math.cos(h), dz = Math.sin(h);
      for (const d of [22, 28, 34]) { const bx = ax + dx * d, bz = az + dz * d; if (!inB(bx, bz)) continue; const m = nav.nodeAt(bx, TH(bx, bz), bz, 1.5); if (m < 0 || (nav.safeMask && !nav.safeMask[m])) continue;
        const [cx, cz] = nav.center(nav.nodeCell[m]), by = nav.nodeH[m]; if (Math.abs(by - TH(cx, cz)) > 0.7 || ay - by < 3.2) continue;
        const A = new V3(ax, ay + 2.8, az), B = new V3(cx, by + 2.6, cz), L = A.distanceTo(B); if ((ay - by) / L > 0.55) continue; /* too steep */
        if (out.some(Z => Math.hypot(Z.b.x - cx, Z.b.z - cz) < 25)) continue;
        const px = -dz * 0.45, pz = dx * 0.45, ok = los(A.x, A.y + 0.2, A.z, B.x, B.y + 0.2, B.z) && [0.6, 1.3, 2.05].every(o => los(A.x, A.y - o, A.z, B.x, B.y - o, B.z)) && los(A.x + px, A.y - 1.2, A.z + pz, B.x + px, B.y - 1.2, B.z + pz) && los(A.x - px, A.y - 1.2, A.z - pz, B.x - px, B.y - 1.2, B.z - pz);
        if (ok) { found = { a: A, b: B, ay, by, L }; break; } } }
    if (found) out.push(found); }
  for (const Z of out) zipBuild(W, Z); return out; }
function zipBuild(W, Z) { const g = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ color: 0x5c6066, metalness: 0.8, roughness: 0.45 }), dark = new THREE.MeshStandardMaterial({ color: 0x2a2c30, metalness: 0.6, roughness: 0.5 }), yel = new THREE.MeshStandardMaterial({ color: 0xc8a02a, metalness: 0.1, roughness: 0.6 });
  for (const [P, fy] of [[Z.a, Z.ay], [Z.b, Z.by]]) { const h = P.y - fy + 0.35, pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, h, 10), steel); pole.position.set(P.x, fy + h / 2, P.z); g.add(pole);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.5), dark); base.position.set(P.x, fy + 0.03, P.z); g.add(base);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.5, 10), yel); band.position.set(P.x, fy + 1.2, P.z); g.add(band); /* hazard band at grab height */
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.22), dark); cap.position.set(P.x, P.y + 0.05, P.z); g.add(cap); }
  const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16, p = Z.a.clone().lerp(Z.b, t); p.y -= zipSag(Z, t); pts.push(p); }
  const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.04, 6, false), new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: 0.85, roughness: 0.35 })); g.add(tube);
  const tr = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.1), yel); tr.position.copy(Z.b).add(new V3(0, -0.14, 0)); g.add(tr); Z.trolley = tr; /* the trolley waits at the bottom */
  Z.g = g; W.group.add(g); }
const zipSag = (Z, t) => Z.L * 0.018 * 4 * t * (1 - t);
const zipAt = (Z, t) => { const p = Z.a.clone().lerp(Z.b, t); p.y -= zipSag(Z, t); return p; };
function zipEnsure() { if (!world || ZIP.world === world) return; ZIP.world = world; ZIP.lines = []; try { ZIP.lines = zipGen(world); } catch (e) { console.warn('zipline', e); } }
/* where on a cable the player could clip on from here: the poles, or anywhere under the cable within reach */
function zipCand(P) { let best = null, bd = 1e9; const head = new V3(P.pos.x, P.pos.y + 1.9, P.pos.z);
  for (const Z of ZIP.lines) { for (const [t, fy] of [[0, Z.ay], [1, Z.by]]) { const e = t ? Z.b : Z.a, d = Math.hypot(P.pos.x - e.x, P.pos.z - e.z); if (d < 1.5 && Math.abs(P.pos.y - fy) < 1.2 && d < bd) { bd = d; best = { Z, t: t ? 0.985 : 0.015, dir: t ? -1 : 1 }; } }
    const ab = Z.b.clone().sub(Z.a), t = clamp(head.clone().sub(Z.a).dot(ab) / ab.lengthSq(), 0.04, 0.96), d = zipAt(Z, t).distanceTo(head); if (d < 1.1 && d + 1 < bd) { bd = d + 1; const f = new V3(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)); best = { Z, t, dir: f.dot(ab) >= 0 ? 1 : -1 }; } }
  return best; }
function zipTick(P, dt) { zipEnsure(); if (!ZIP.lines.length || !P.alive) { P.onZip = null; ZIP.near = null; return false; }
  const held = keys.KeyF || (gp.held && gp.held[2]); let R = P.onZip;
  if (!R) { if (P.onLadder || P.mantle) { ZIP.near = null; return false; } const c = zipCand(P); ZIP.near = c; if (!c) { ZIP.hold = 0; return false; }
    ZIP.hold = held ? ZIP.hold + dt : 0; if (ZIP.hold < 0.2) return false; ZIP.hold = 0; ZIP.near = null;
    R = P.onZip = { Z: c.Z, t: c.t, dir: c.dir, v: 2, snd: 0 }; try { sfx.play('slide', { vol: 0.7 }); sfx.step('metal', { near: true, vol: 0.7, gait: 'run' }); } catch (e) {} P.sprinting = false; P.sliding = false; }
  const Z = R.Z, down = (R.dir > 0) === (Z.a.y > Z.b.y), vmax = down ? 12 : 7;
  if (keys.Space) { P.onZip = null; const d = Z.b.clone().sub(Z.a).normalize().multiplyScalar(R.dir * R.v); P.vel.set(d.x, Math.max(d.y, 0) + 3, d.z); P.onGround = false; return false; } /* let go */
  R.v = Math.min(vmax, R.v + (down ? 9 : 5) * dt); R.t += R.dir * R.v * dt / Z.L;
  R.snd -= dt; if (R.snd <= 0) { R.snd = 0.22; try { sfx.play('tick', { vol: 0.12 + R.v * 0.01 }); } catch (e) {} }
  const end = R.t >= 1 || R.t <= 0; R.t = clamp(R.t, 0, 1); const c = zipAt(Z, R.t); P.pos.set(c.x, c.y - 2.0, c.z); P.vel.set(0, 0, 0); P.onGround = false; P.sprinting = false; P.sliding = false;
  if (Z.trolley) Z.trolley.position.set(c.x, c.y - 0.12, c.z);
  if (end) { P.onZip = null; const toB = R.t >= 1, e = toB ? Z.b : Z.a, fy = toB ? Z.by : Z.ay, o = Z.b.clone().sub(Z.a).setY(0).normalize().multiplyScalar(toB ? 1.1 : -1.1);
    P.mantle = { a: P.pos.clone(), b: new V3(e.x + o.x, fy + 0.02, e.z + o.z), t: 0, dur: 0.35, peak: Math.max(P.pos.y, fy) + 0.25 }; try { sfx.step('metal', { near: true, vol: 0.6, gait: 'run' }); } catch (e2) {} }
  return true; }
{ const _wp = wdropPrompt; wdropPrompt = function (pr) { if (pr && ZIP.near && !player.onZip && game.state === 'play') { const h = `HOLD <kbd>${gp.on ? 'X' : 'F'}</kbd> RIDE ZIPLINE`; pr.style.opacity = 1; if (pr._h !== h) { pr._h = h; pr.innerHTML = h; } return true; } return _wp.apply(this, arguments); }; }
/* bots ride them too: a bot standing at a pole whose destination lies past the far end (or now and then just because) clips on and slides
   across; it can't shoot while hanging, and if it dies on the line it drops. */
{ const _u = Enemy.prototype.update; Enemy.prototype.update = function (dt) { const R = this.zip; if (R) { if (this.dead || game.state !== 'play') { this.zip = null; if (this.dead) { this.pos.y = Math.max(TH(this.pos.x, this.pos.z), R.Z.by); this.group.position.copy(this.pos); } return _u.call(this, dt); }
      const Z = R.Z, down = (R.dir > 0) === (Z.a.y > Z.b.y); R.v = Math.min(down ? 11 : 6.5, R.v + (down ? 8 : 4) * dt); R.t = clamp(R.t + R.dir * R.v * dt / Z.L, 0, 1); const c = zipAt(Z, R.t);
      this.pos.set(c.x, c.y - 2.05, c.z); this.group.position.copy(this.pos); const d = Z.b.clone().sub(Z.a).multiplyScalar(R.dir); this.yaw = Math.atan2(d.x, d.z); this.group.rotation.y = this.yaw; this._vx = this._vz = 0;
      if (R.t >= 1 || R.t <= 0) { const toB = R.t >= 1, e = toB ? Z.b : Z.a, fy = toB ? Z.by : Z.ay, o = Z.b.clone().sub(Z.a).setY(0).normalize().multiplyScalar(toB ? 1.2 : -1.2); this.pos.set(e.x + o.x, fy, e.z + o.z); this.group.position.copy(this.pos); this.zip = null; this.repathT = 0; this.path = null; }
      return true; } /* stay in the enemies list (the main loop keeps bots whose update returns true) */
    return _u.call(this, dt); }; }
function zipBotTry(e) { if (e.dead || !e.bot || e.zip) return 'skip'; if (e.state === 'engage' || (e.visible && e.target)) return 'fighting';
  for (const Z of ZIP.lines) for (const [end, fy, other] of [[Z.a, Z.ay, Z.b], [Z.b, Z.by, Z.a]]) { if (Math.hypot(e.pos.x - end.x, e.pos.z - end.z) > 3 || Math.abs(e.pos.y - fy) > 1.2) continue;
    const goal = e.roam, want = goal ? Math.hypot(goal.x - other.x, goal.z - other.z) + 8 < Math.hypot(goal.x - e.pos.x, goal.z - e.pos.z) : Math.random() < 0.15;
    if (!want) return 'unwanted'; if (e.zipCd > game.time) return 'cooldown';
    e.zip = { Z, t: end === Z.a ? 0.015 : 0.985, dir: end === Z.a ? 1 : -1, v: 2 }; e.zipCd = game.time + 12; try { const sp = spatial(e.pos); sfx.play('slide', { pan: sp.pan, pos: sp.pos, vol: Math.max(0.1, sp.vol * 0.6) }); } catch (er) {} return 'ride'; }
  return 'far'; }
KSFX.push(function zipBots(dt) { if (game.mode !== 'botdm' || game.state !== 'play' || !ZIP.lines.length) return; ZIP.botT = (ZIP.botT || 0) - dt; if (ZIP.botT > 0) return; ZIP.botT = 0.4;
  for (const e of enemies) ZIP.last = zipBotTry(e); });
