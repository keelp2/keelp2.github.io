// ---- THERMITE (MW2019 lethal): a sticky incendiary. It clings to whatever it hits (people included) and burns white-hot for 3.5 s:
//      a fountain of sparks, molten drips, a harsh hiss and a flickering glare; everything within ~1.5 m burns.
EQUIP.thermite = { slot: 'lethal', name: 'THERMITE', short: 'THERMITE', desc: 'Sticks to anything and burns white-hot for 3.5 s, showering sparks. Burns whoever it is stuck to.', fuse: 0.35, stick: true };
UNLOCK.thermite = 9;
const THERM = [];
function thermBang(g) { const p = g.pos, c = { x: p.x, y: p.y - 0.1, z: p.z, r: 1.5, t: 3.5, tick: 0, owner: g.owner, fire: true }; clouds.push(c);
  const L = new THREE.PointLight(0xffd9a0, 30, 9, 2); L.position.copy(p); fx.add(L); THERM.push({ c, att: g.att || null, off: g.off ? g.off.clone() : null, L, t: 3.5, hiss: 0 });
  sfx.play('slide', Object.assign({ vol: 1.2 }, spatial(p))); try { sparks.burst(p.x, p.y, p.z, 30, 5, 1, 0.9, 0.6, 0.4, 1); } catch (e) {} }
function thermTick(dt) { for (let i = THERM.length - 1; i >= 0; i--) { const T = THERM[i]; T.t -= dt;
    if (T.t <= 0 || game.state === 'menu') { fx.remove(T.L); THERM.splice(i, 1); continue; }
    if (T.att && !T.att.dead && T.att.pos) { T.c.x = T.att.pos.x + (T.off ? T.off.x : 0); T.c.z = T.att.pos.z + (T.off ? T.off.z : 0); T.c.y = T.att.pos.y + 0.2; }
    const x = T.c.x, y = T.c.y + (T.att ? 0.9 : 0.15), z = T.c.z; T.L.position.set(x, y + 0.3, z); T.L.intensity = 22 + Math.random() * 20;
    for (let q = 0; q < 6; q++) sparks.emit(x, y, z, rand(-2.5, 2.5), rand(2, 6), rand(-2.5, 2.5), 1, rand(0.85, 1), rand(0.5, 0.8), rand(0.5, 1.1), 1); /* the white-hot fountain */
    if (Math.random() < dt * 14) debris.emit(x + rand(-0.15, 0.15), y, z + rand(-0.15, 0.15), 0, -1, 0, 1, 0.55, 0.12, 0.6, 1); /* molten drips */
    if ((T.hiss -= dt) <= 0) { T.hiss = 0.45; sfx.play('slide', Object.assign({ vol: 0.5 }, spatial(new V3(x, y, z)))); } } }
