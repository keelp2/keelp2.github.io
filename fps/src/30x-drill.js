// ---- DRILL CHARGE (MW2023 lethal): sticks to a wall or floor and bores through it. While it grinds it throws sparks and dust;
//      2 s later the charge punches out of the far side (up to 1.6 m of material) and explodes there — behind the cover, on the campers.
EQUIP.drill = { slot: 'lethal', name: 'DRILL CHARGE', short: 'DRILL', desc: 'Sticks to a wall or floor and drills through: 2 s later it explodes on the far side, behind the cover.', fuse: 2.2, stick: true, drill: true };
UNLOCK.drill = 10;
function drillOut(g) { const d = g.dir; if (!d) return g.pos.clone(); let inside = false; for (let s = 0.02; s <= 2.2; s += 0.04) { const q = g.pos.clone().addScaledVector(d, s), hit = pointInBox(q.x, q.y, q.z, 0.02); if (hit) inside = true; else if (inside || s > 0.4) { if (!inside) break; return q.addScaledVector(d, 0.35); } } return g.pos.clone().addScaledVector(d, -0.2); /* too thick (or nothing to bore): it pops on this side */ }
function drillBang(g) { const out = drillOut(g); try { debris.burst(g.pos.x, g.pos.y, g.pos.z, 12, 2.5, 0.6, 0.55, 0.5, 0.6, 1); } catch (e) {} const sp = spatial(out); sfx.play('board', Object.assign({ vol: 1.2 }, sp));
  try { debris.burst(out.x, out.y, out.z, 26, 6, 0.6, 0.55, 0.5, 0.8, 1, g.dir ? g.dir.x * 3 : 0, 0.5, g.dir ? g.dir.z * 3 : 0); } catch (e) {} explosion(out, 3.8, 175, g.owner); }
function drillTick(g, dt) { if (!g.stuck || g.att) return; g.mesh.rotation.z += dt * 40; if (Math.random() < 0.6) sparks.emit(g.pos.x, g.pos.y, g.pos.z, rand(-1.5, 1.5) - (g.dir ? g.dir.x * 2 : 0), rand(0.5, 2.5), rand(-1.5, 1.5) - (g.dir ? g.dir.z * 2 : 0), 1, rand(0.7, 0.9), 0.4, rand(0.2, 0.4), 1);
  if ((g.drT = (g.drT || 0) - dt) <= 0) { g.drT = 0.3; sfx.play('metal', Object.assign({ vol: 0.5 }, spatial(g.pos))); } }
