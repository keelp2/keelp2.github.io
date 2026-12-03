// ---- #137 DRAGON'S BREATH rounds (shotgun ammo attachment): incendiary pellets throw a jet of flame and orange tracers out of the
//      muzzle; anyone they hit but don't kill keeps burning for 2.5 s (6 damage every 0.5 s, credited to you). Range drops by 30%.
const DB = { burning: [] };
function dragonBurn(e) { if (!e || e.dead) return; const was = e.dbT > game.time; e.dbT = game.time + 2.5; if (!was) { e.dbTick = 0.5; DB.burning.push(e); } }
function dragonTick(dt) { for (let i = DB.burning.length - 1; i >= 0; i--) { const e = DB.burning[i];
    if (e.dead || !(e.dbT > game.time) || game.state !== 'play') { DB.burning.splice(i, 1); continue; }
    const h = e.h || 1.75; for (let q = 0; q < 2; q++) sparks.emit(e.pos.x + rand(-0.25, 0.25), e.pos.y + rand(0.3, h), e.pos.z + rand(-0.25, 0.25), rand(-0.3, 0.3), rand(1.2, 2.6), rand(-0.3, 0.3), 1, rand(0.35, 0.6), 0.1, rand(0.3, 0.6), -0.2);
    if (Math.random() < dt * 5) spawnPuff(new V3(e.pos.x, e.pos.y + h * 0.8, e.pos.z), new V3(rand(-0.2, 0.2), rand(0.6, 1.1), rand(-0.2, 0.2)), 0.3, 1.2, rand(1, 1.8), [0.12, 0.11, 0.1], 0.45, false, 0.6);
    e.dbTick -= dt; if (e.dbTick <= 0) { e.dbTick = 0.5; game.nadeDmg = true; try { const k = e.damage(6, false, null, 'player'); if (k) hitMarker(true, false, 'fire'); else hitMarker(false, false, 'fire'); } finally { game.nadeDmg = false; } } } }
KSFX.push(function dbLoop(dt) { try { dragonTick(dt); } catch (e) {} return true; });
{ const _f2 = fire; fire = function () { const w = WEAPONS[wst.cur], before = inv[wst.cur] ? inv[wst.cur].mag : 0, r = _f2.apply(this, arguments);
    if (w && w.dragon && inv[wst.cur] && inv[wst.cur].mag < before) { aimBasis(); const o = camera.position.clone().addScaledVector(_f, 0.7).addScaledVector(_r, lerp(0.14, 0, wst.ads)).addScaledVector(_u, lerp(-0.12, -0.05, wst.ads));
      for (let q = 0; q < 26; q++) { const s = rand(6, 16); sparks.emit(o.x, o.y, o.z, _f.x * s + rand(-1.2, 1.2), _f.y * s + rand(-0.8, 1.2), _f.z * s + rand(-1.2, 1.2), 1, rand(0.4, 0.75), 0.12, rand(0.18, 0.4), 0.4); }
      if (typeof muzzleLight !== 'undefined' && muzzleLight) { muzzleLight.color && muzzleLight.color.setHex(0xff7a2a); muzzleLight.intensity = 40; setTimeout(() => { try { muzzleLight.color.setHex(0xffb060); } catch (e) {} }, 90); } }
    return r; }; }
