// ---- #133 INFIL (MW2019): the squad shot at the start of a bot team match now shows how you got there. A helicopter that has just set
//      your fireteam down lifts off over their heads and noses away across the map, its rotor wash kicking up dust and swaying the camera.
//      Indoors (no open sky above the squad) it is skipped. The heli keeps flying off through the deploy swoop, then is removed.
const INF = { g: null, t: 0 };
function infilMake(c, yaw) { if (INF.g) { scene.remove(INF.g); INF.g = null; } const up = raycast(new V3(c.x, c.y + 1, c.z), new V3(0, 1, 0), 30, false); if (up.t < 25) return null;
  /* the squad shot looks back at the squad from ~5 m in front of them, so the heli goes behind them, in frame: over the street, or hovering
     above the rooftop if a building stands there, nudged sideways only if the camera can't see it */
  const f = new V3(-Math.sin(yaw), 0, -Math.cos(yaw)), cam = c.clone().addScaledVector(f, 5); let pick = null;
  for (const da of [0, 0.3, -0.3, 0.6, -0.6]) { const a = yaw + Math.PI + da, d = new V3(-Math.sin(a), 0, -Math.cos(a)), s0 = c.clone().addScaledVector(d, 11);
    const dn = raycast(new V3(s0.x, c.y + 45, s0.z), new V3(0, -1, 0), 60, false), floor = c.y + 45 - dn.t, hy = Math.max(c.y + 2.4, floor + 3.2); s0.y = hy;
    if (raycast(s0, new V3(0, 1, 0), 25, false).t >= 24 && los(cam.x, cam.y + 1.3, cam.z, s0.x, s0.y, s0.z)) { pick = { d, y0: hy - c.y }; break; } }
  if (!pick) return null; const h = pick.d.clone().negate(), hy = Math.atan2(-h.x, -h.z);
  const g = makeHeli(); g.scale.setScalar(1.25); g.rotation.y = hy + Math.PI; scene.add(g); INF.g = g; INF.t = 0; INF.c = c.clone(); INF.yaw = hy; INF.y0 = pick.y0; INF.dust = 0; return g; }
function infilStep(dt) { const g = INF.g; if (!g) return; INF.t += dt; const t = INF.t, f = new V3(-Math.sin(INF.yaw), 0, -Math.cos(INF.yaw)), r = new V3(Math.cos(INF.yaw), 0, -Math.sin(INF.yaw));
  const lift = smooth(0.2, 2.4, t), fwd = Math.max(0, t - 1.0); /* hover a beat, climb, then dip the nose and accelerate away */
  g.position.copy(INF.c).addScaledVector(f, -11 + fwd * fwd * 3.2).add(new V3(0, (INF.y0 || 2.4) + lift * 5 + fwd * 1.8, 0)); /* behind the squad in the shot's frame: skids just off the ground, then up and over them */
  g.rotation.set(-0.06 + Math.min(0.28, fwd * 0.18), INF.yaw + Math.PI, Math.sin(t * 1.3) * 0.04, 'YXZ');
  const U = g.userData; if (U.rotor) U.rotor.rotation.y += dt * 34; if (U.tr) U.tr.rotation.x += dt * 50;
  const h = g.position.y - TH(g.position.x, g.position.z); INF.dust -= dt; if (h < 22 && INF.dust <= 0) { INF.dust = 0.05; const a = Math.random() * 6.28, R = rand(1.5, 6), gx = g.position.x + Math.cos(a) * R, gz = g.position.z + Math.sin(a) * R;
    try { spawnPuff(new V3(gx, TH(gx, gz) + 0.3, gz), new V3(Math.cos(a) * rand(3, 6), rand(0.2, 0.8), Math.sin(a) * rand(3, 6)), 0.8, 2.8, rand(1.2, 2), [0.62, 0.57, 0.48], Math.max(0.1, 0.5 * (1 - h / 22)), false, 0.05); } catch (e) {} }
  if (t < 3.5 && Math.random() < dt * 6) { try { const sp = spatial(g.position); sfx.play('heli', { pan: sp.pan, pos: sp.pos, vol: Math.max(0.15, sp.vol) }); } catch (e) {} }
  if (t > 9) { scene.remove(g); INF.g = null; } }
{ const _sc = introSquadCam; introSquadCam = function (I, dt) { if (!I.infil) { I.infil = true; try { const P = player, c = new V3(P.pos.x, P.pos.y, P.pos.z); if (I.squad) { for (const e of I.squad) c.add(new V3(e.pos.x, e.pos.y, e.pos.z)); c.divideScalar(I.squad.length + 1); } infilMake(c, P.yaw); } catch (e) {} }
    try { infilStep(dt); } catch (e) {} const r = _sc.apply(this, arguments); if (INF.g && INF.t < 2.5) { camera.position.x += Math.sin(game.time * 23) * 0.012; camera.position.y += Math.sin(game.time * 31) * 0.01; } return r; }; } /* rotor wash shakes the camera */
{ const _ui = updateIntro; updateIntro = function (dt) { const r = _ui.apply(this, arguments); if (INF.g && game.intro && game.intro.sqT >= game.intro.sq) { try { infilStep(Math.min(dt, 1 / 20)); } catch (e) {} } if (INF.g && !game.intro) { scene.remove(INF.g); INF.g = null; } return r; }; }
function infilReset() { if (INF.g) scene.remove(INF.g); INF.g = null; }
KSFX.push(function infLoop(dt) { if (INF.g && !(game.introT > 0)) { try { infilStep(dt); } catch (e) {} } return true; });
