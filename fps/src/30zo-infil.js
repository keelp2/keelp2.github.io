// ---- #133 INFIL (MW2019): the squad shot at the start of a bot team match now shows how you got there. A helicopter that has just set
//      your fireteam down lifts off over their heads and noses away across the map, its rotor wash kicking up dust and swaying the camera.
//      Indoors (no open sky above the squad) it is skipped. The heli keeps flying off through the deploy swoop, then is removed.
const INF = { g: null, t: 0 };
function infilMake(c, yaw) { INF.blk = ''; if (INF.g) { scene.remove(INF.g); INF.g = null; } INF.why = '';
  /* the squad shot looks back at the squad from ~5 m in front of them, so the heli goes behind them, in frame: over the street, or hovering
     above the rooftop if a building stands there, nudged sideways only if the camera can't see it */
  const f = new V3(-Math.sin(yaw), 0, -Math.cos(yaw)), c135 = new V3(c.x, c.y + 1.35, c.z), camT = raycast(c135, f, 6, false).t, cam = c.clone().addScaledVector(f, Math.max(1.2, Math.min(5, camT - 0.3))); if (typeof TERR !== 'undefined' && TERR) { const gy = TH(cam.x, cam.z); if (cam.y + 1.3 < gy + 1.2) cam.y = gy - 0.1; } let pick = null;
  let bestS = 1e9; for (const dist of [11, 15, 20, 26, 8]) for (const da of [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9]) { const a = yaw + Math.PI + da, d = new V3(-Math.sin(a), 0, -Math.cos(a)), s0 = c.clone().addScaledVector(d, dist);
    const dn = raycast(new V3(s0.x, c.y + 45, s0.z), new V3(0, -1, 0), 60, false), floor = c.y + 45 - dn.t; for (const lift of [0, 5]) { const hy = Math.max(c.y + 2.4, floor + 3.2) + lift; s0.y = hy;
    const sky = raycast(s0, new V3(0, 1, 0), 25, false).t >= 24, see = sky && los(cam.x, cam.y + 1.3, cam.z, s0.x, s0.y, s0.z); if (see) { /* framing: how far off the shot's centre (the camera looks back along -f at chest height) and how high it sits */
        const vx = s0.x - cam.x, vz = s0.z - cam.z, hd = Math.hypot(vx, vz) || 1, ha = Math.acos(clamp(-(vx * f.x + vz * f.z) / hd, -1, 1)), va = Math.atan2(s0.y + 1.2 - (cam.y + 1.3), hd);
        const sc = ha * 1.4 + Math.max(0, va - 0.1) * 3 + Math.abs(dist - 12) * 0.02; if (ha > 0.5 || va > 0.42) INF.why += 'F'; else if (sc + lift * 0.05 < bestS) { bestS = sc + lift * 0.05; pick = { d, y0: hy - c.y, dist, va }; } } else { INF.why += (sky ? 'L' : 'S'); if (sky && !INF.blk) { const cp = new V3(cam.x, cam.y + 1.3, cam.z), dv = s0.clone().sub(cp), dl = dv.length(), r = raycast(cp, dv.normalize(), dl, false), B = r.box; INF.blk = 't ' + r.t.toFixed(1) + '/' + dl.toFixed(1) + ' cam ' + [cp.x, cp.y, cp.z].map(v => v.toFixed(1)) + ' s0 ' + [s0.x, s0.y, s0.z].map(v => v.toFixed(1)) + ' ' + (B ? B.m + ' ' + [B.x0, B.y0, B.z0, B.x1, B.y1, B.z1].map(v => v.toFixed(1)) + (B.noRender ? ' nR' : '') : 'none'); } } } }
  INF.score = bestS;
  if (!pick) return null; INF.dist = pick.dist; const h = pick.d.clone().negate(), hy = Math.atan2(-h.x, -h.z);
  const g = makeHeli(); g.scale.setScalar(1.25); g.rotation.y = hy + Math.PI; scene.add(g); INF.g = g; INF.t = 0; INF.c = c.clone(); INF.yaw = hy; INF.y0 = pick.y0; INF.tilt = clamp((pick.va || 0) - 0.16, 0, 0.24); INF.dust = 0; return g; } /* a heli sitting high in the shot: the camera tips up a little to keep it in frame */
function infilStep(dt) { const g = INF.g; if (!g) return; INF.t += dt; const t = INF.t, f = new V3(-Math.sin(INF.yaw), 0, -Math.cos(INF.yaw)), r = new V3(Math.cos(INF.yaw), 0, -Math.sin(INF.yaw));
  const lift = smooth(0.2, 2.4, t), fwd = Math.max(0, t - 1.0); /* hover a beat, climb, then dip the nose and accelerate away */
  g.position.copy(INF.c).addScaledVector(f, -(INF.dist || 11) + fwd * fwd * 3.2).add(new V3(0, (INF.y0 || 2.4) + lift * 5 + fwd * 1.8, 0)); /* behind the squad in the shot's frame: skids just off the ground, then up and over them */
  g.rotation.set(-0.06 + Math.min(0.28, fwd * 0.18), INF.yaw + Math.PI, Math.sin(t * 1.3) * 0.04, 'YXZ');
  const U = g.userData; if (U.rotor) U.rotor.rotation.y += dt * 34; if (U.tr) U.tr.rotation.x += dt * 50;
  const h = g.position.y - TH(g.position.x, g.position.z); INF.dust -= dt; if (h < 22 && INF.dust <= 0) { INF.dust = 0.05; const a = Math.random() * 6.28, R = rand(1.5, 6), gx = g.position.x + Math.cos(a) * R, gz = g.position.z + Math.sin(a) * R;
    try { spawnPuff(new V3(gx, TH(gx, gz) + 0.3, gz), new V3(Math.cos(a) * rand(3, 6), rand(0.2, 0.8), Math.sin(a) * rand(3, 6)), 0.8, 2.8, rand(1.2, 2), [0.62, 0.57, 0.48], Math.max(0.1, 0.5 * (1 - h / 22)), false, 0.05); } catch (e) {} }
  if (t < 3.5 && Math.random() < dt * 6) { try { const sp = spatial(g.position); sfx.play('heli', { pan: sp.pan, pos: sp.pos, vol: Math.max(0.15, sp.vol) }); } catch (e) {} }
  if (t > 9) { scene.remove(g); INF.g = null; } }
{ const _sc = introSquadCam; introSquadCam = function (I, dt) { if (!I.infil) { I.infil = true; try { const P = player, c = new V3(P.pos.x, P.pos.y, P.pos.z); if (I.squad) { for (const e of I.squad) c.add(new V3(e.pos.x, e.pos.y, e.pos.z)); c.divideScalar(I.squad.length + 1); } infilMake(c, P.yaw); } catch (e) {} }
    try { infilStep(dt); } catch (e) {} const r = _sc.apply(this, arguments); if (INF.g && INF.tilt > 0) camera.rotateX(INF.tilt * smooth(0, 0.8, INF.t)); if (INF.g && INF.t < 2.5) { camera.position.x += Math.sin(game.time * 23) * 0.012; camera.position.y += Math.sin(game.time * 31) * 0.01; } return r; }; } /* rotor wash shakes the camera */
{ const _ui = updateIntro; updateIntro = function (dt) { const r = _ui.apply(this, arguments); if (INF.g && game.intro && game.intro.sqT >= game.intro.sq) { try { infilStep(Math.min(dt, 1 / 20)); } catch (e) {} } if (INF.g && !game.intro) { scene.remove(INF.g); INF.g = null; } return r; }; }
function infilReset() { if (INF.g) scene.remove(INF.g); INF.g = null; }
KSFX.push(function infLoop(dt) { if (INF.g && !(game.introT > 0)) { try { infilStep(dt); } catch (e) {} } return true; });
