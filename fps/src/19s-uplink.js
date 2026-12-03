// ---- UPLINK (BO3/MW2019): a satellite drone spawns mid-map. Grab it and carry it into the enemy's uplink (2 points) or throw it through
//      the hoop (1 point). Whoever carries it can't shoot; fire throws it (to a teammate, or at the uplink). A carrier who dies drops it;
//      left alone for 20 s it resets to the middle. Bots carry it to the enemy uplink, escort the carrier, and chase down enemy carriers.
const upOn = () => !MP.active && game.mode === 'botdm' && BD.mode === 'up';
const UP = { goals: [], ball: null, c: null };
const upMe = () => upOn() && UP.ball && UP.ball.car === 'me';
function upInit() { const L = world.L, ts = L.teamSpawns, cen = a => a.reduce((s, p) => [s[0] + p[0] / a.length, s[1] + p[1] / a.length], [0, 0]), [x0, z0, x1, z1] = L.bounds; let c = [(x0 + x1) / 2, (z0 + z1) / 2]; { const k = world.nav.nearestFree(c[0], c[1], 20); if (k >= 0) c = world.nav.center(k); } UP.c = c;
  UP.goals = [0, 1].map(t => { const s = cen(ts[t]); let x = s[0] + (c[0] - s[0]) * 0.3, z = s[1] + (c[1] - s[1]) * 0.3; const k = world.nav.nearestFree(x, z, 14); if (k >= 0) [x, z] = world.nav.center(k); const y = TH(x, z);
    const g = new THREE.Group(); g.position.set(x, y, z); const col = t === 0 ? 0x3fa7ff : 0xff5a5a, M = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.6, 1.9, 40), M); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; g.add(ring);
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.07, 10, 40), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.8 })); hoop.position.y = 3; g.add(hoop);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 3, 24, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false })); beam.position.y = 1.5; g.add(beam);
    for (const s of [-1, 1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3, 8), new THREE.MeshStandardMaterial({ color: 0x55585a, metalness: 0.6, roughness: 0.4 })); post.position.set(s * 1.25, 1.5, 0); g.add(post); }
    OBJ.group.add(g); return { t, x, y, z, g, hoop }; });
  upReset(); BD.teamKills = [0, 0]; }
function upBallMesh() { const g = new THREE.Group(), core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 1), new THREE.MeshStandardMaterial({ color: 0xd8dde0, metalness: 0.7, roughness: 0.3, flatShading: true })); g.add(core);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshStandardMaterial({ color: 0x80ffd0, emissive: 0x40ffb0, emissiveIntensity: 1.5 })); glow.position.z = 0.17; g.add(glow);
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.015, 0.16), new THREE.MeshStandardMaterial({ color: 0x23406a, metalness: 0.5, roughness: 0.4 })); p.position.x = s * 0.42; g.add(p); } return g; }
function upReset() { const B = UP.ball; if (B && B.g.parent) B.g.parent.remove(B.g); const g = upBallMesh(), pos = new V3(UP.c[0], TH(UP.c[0], UP.c[1]) + 1.1, UP.c[1]); g.position.copy(pos); OBJ.group.add(g); UP.ball = { g, pos, vel: new V3(), car: null, idle: 0, air: false, thrower: null, noPick: 0 }; }
function upTeamOf(c) { return c === 'me' ? 0 : c.team; }
function upScore(team, pts, how, who) { BD.teamKills[team] += pts; const mine = team === 0; showMsg(mine ? 'UPLINK!' : 'ENEMY UPLINK', `+${pts} · ${how}${who ? ' · ' + String(who).toUpperCase() : ''}`, 2); sfx.play(mine ? 'levelup' : 'wave'); if (mine && who === 'you') try { gainXP(pts * 50, 'UPLINK'); } catch (e) {} upReset(); checkBotEnd(); }
function upThrow() { const B = UP.ball; if (!B || B.car !== 'me') return; const d = new V3(-Math.sin(player.yaw) * Math.cos(player.pitch), Math.sin(player.pitch), -Math.cos(player.yaw) * Math.cos(player.pitch)); B.car = null; B.air = true; B.thrower = 'me'; B.noPick = 0.5; B.pos.copy(camera.position).addScaledVector(d, 0.8); if (pointInBox(B.pos.x, B.pos.y, B.pos.z, 0.2)) B.pos.copy(camera.position); B.throwT = game.time; B.vel.copy(d).multiplyScalar(17); B.vel.y += 3; sfx.play('throw'); wst.fireCD = Math.max(wst.fireCD, 0.45); }
function upDrop(c) { const B = UP.ball; if (!upOn() || !B || B.car !== c) return; B.car = null; B.air = true; B.vel.set(0, 2, 0); B.pos.y += 1.2; B.thrower = null; }
function upTick(dt) { if (!upOn()) return; const B = UP.ball; if (!B) return; for (const G of UP.goals) G.hoop.rotation.y += dt * 0.8;
  if (B.car) { if (B.car === 'me') { if (!player.alive) return upDrop('me'); const f = new V3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw)), r = new V3(Math.cos(player.yaw), 0, -Math.sin(player.yaw)); B.pos.copy(camera.position).addScaledVector(f, 0.65).addScaledVector(r, 0.12); B.pos.y -= 0.32; }
    else { const e = B.car; if (e.dead) return upDrop(e); B.pos.set(e.pos.x, e.pos.y + 1.2, e.pos.z).addScaledVector(new V3(Math.sin(e.yaw), 0, Math.cos(e.yaw)), 0.45); }
    B.g.position.copy(B.pos); B.g.rotation.y += dt * 2; const tm = upTeamOf(B.car), G = UP.goals[1 - tm], cp = B.car === 'me' ? player.pos : B.car.pos;
    if (Math.hypot(cp.x - G.x, cp.z - G.z) < 1.6 && Math.abs(cp.y - G.y) < 2) return upScore(tm, 2, 'CARRIED IN', B.car === 'me' ? 'you' : B.car.name); return; }
  if (B.air) { const prev = B.pos.clone(); B.vel.y -= 14 * dt; B.pos.addScaledVector(B.vel, dt); if (pointInBox(B.pos.x, B.pos.y, B.pos.z, 0.2)) { B.pos.copy(prev); B.vel.multiplyScalar(-0.3); if (Math.abs(B.vel.y) < 1) { B.air = false; B.vel.set(0, 0, 0); } }
    const gy = TH(B.pos.x, B.pos.z) + 0.3; if (B.pos.y < gy) { B.pos.y = gy; B.vel.set(B.vel.x * 0.3, 0, B.vel.z * 0.3); if (B.vel.lengthSq() < 0.5) B.air = false; }
    if (B.thrower) { const tm = upTeamOf(B.thrower), G = UP.goals[1 - tm]; const hp = new V3(G.x, G.y + 3, G.z), seg = B.pos.clone().sub(prev), L2 = seg.lengthSq(), tt = L2 > 1e-6 ? clamp(hp.clone().sub(prev).dot(seg) / L2, 0, 1) : 1; /* swept: at low frame rates a 17 m/s throw can skip past the hoop */ if (prev.clone().addScaledVector(seg, tt).distanceTo(hp) < 1.3) return upScore(tm, 1, 'THROWN IN', B.thrower === 'me' ? 'you' : B.thrower.name); } }
  else { B.idle += dt; B.pos.y = TH(B.pos.x, B.pos.z) + 1.1 + Math.sin(game.time * 2) * 0.12; if (B.idle > 20) { upReset(); showHint('THE DRONE HAS RESET', '#ffcf6b'); return; } }
  B.g.position.copy(B.pos); B.g.rotation.y += dt * 1.5; B.noPick -= dt; if (B.noPick > 0) return;
  const cand = [...(player.alive ? [{ c: 'me', pos: player.pos }] : []), ...enemies.filter(e => !e.dead && e.bot && e.team >= 0).map(e => ({ c: e, pos: e.pos }))];
  for (const w of cand) if (Math.hypot(w.pos.x - B.pos.x, w.pos.z - B.pos.z) < 1.3 && Math.abs(w.pos.y + 1 - B.pos.y) < 1.8) { if (w.c === B.thrower && (B.air || game.time - (B.throwT || -9) < 1.5)) continue; B.car = w.c; B.air = false; B.idle = 0; B.thrower = null; sfx.play('pickup'); if (w.c === 'me') showHint('YOU HAVE THE DRONE · CARRY IT IN OR ' + (gp.on ? 'RT' : 'CLICK') + ' TO THROW', '#80ffd0'); else showHint((w.c.team === 0 ? 'FRIENDLY' : 'ENEMY') + ' HAS THE DRONE', w.c.team === 0 ? '#7ac4ff' : '#ff7a7a'); break; }
  }
function upSteer() { if (!upOn() || !UP.ball) return; const B = UP.ball; for (const e of enemies) { if (e.dead || !e.bot || e.team < 0) continue; const busy = e.state === 'engage' || (e.visible && e.target);
    if (B.car === e) { const G = UP.goals[1 - e.team]; e.state = e.state === 'engage' ? 'hunt' : e.state; objGo(e, new V3(G.x, G.y, G.z), 0); continue; } if (busy) continue;
    if (!B.car) { objGo(e, new V3(B.pos.x, TH(B.pos.x, B.pos.z), B.pos.z), 0); continue; }
    const ct = upTeamOf(B.car), cp = B.car === 'me' ? player.pos : B.car.pos; if (ct === e.team) { if (Math.hypot(e.pos.x - cp.x, e.pos.z - cp.z) > 8 || !e.roam) objGo(e, objSpot(cp.x, cp.y, cp.z, 3, 7), rand(1, 3), true); } else { objGo(e, new V3(cp.x, cp.y, cp.z), 0); e.lastKnown && e.lastKnown.copy(cp); } } }
function upHud(h) { if (!upOn() || !UP.ball) return; const B = UP.ball, s = !B.car ? 'DRONE IS FREE' : B.car === 'me' ? 'YOU HAVE THE DRONE' : (B.car.team === 0 ? 'FRIENDLY CARRIER · ' : 'ENEMY CARRIER · ') + String(B.car.name).toUpperCase();
  const html = `<span class="of sd${B.car && B.car !== 'me' && B.car.team === 1 ? ' con' : ''}" style="width:auto;padding:0 10px;border-radius:8px">${s}</span>`; if (h._h !== html) { h._h = html; h.innerHTML = html; } }
function upWpts(add) { if (!upOn() || !UP.ball) return; const B = UP.ball; if (B.car !== 'me') add('upb', B.pos.x, B.pos.y + 0.7, B.pos.z, !B.car ? 'DRONE' : upTeamOf(B.car) === 0 ? 'ESCORT' : 'KILL', !B.car ? '#80ffd0' : upTeamOf(B.car) === 0 ? '#7ac4ff' : '#ff3a3a', 0);
  const G = UP.goals[1]; add('upg', G.x, G.y + 4, G.z, 'UPLINK', '#ff7a7a', 1.6); const D = UP.goals[0]; add('upd', D.x, D.y + 4, D.z, 'DEFEND', '#7ac4ff', 1.6); }
function upRadar(zone) { if (!upOn()) return; for (const G of UP.goals) zone(G.x, G.z, 1.9, G.t === 0 ? '#3fa7ff' : '#ff5a5a', G.t === 0 ? 'D' : 'U', 0, '#fff'); if (UP.ball) zone(UP.ball.pos.x, UP.ball.pos.z, 1.2, '#80ffd0', '', 0, '#fff'); }
{ const _f = fire; fire = function () { if (upMe()) { upThrow(); return; } return _f.apply(this, arguments); }; }
