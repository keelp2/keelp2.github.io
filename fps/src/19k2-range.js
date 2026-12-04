// ---- FIRING RANGE (CoD MW-style): a practice "mode" on any map. Five stationary dummies stand in a lane at 10/20/30/45/60 m;
//      they never die — a lethal hit plays the kill marker, logs the time-to-kill, shots and headshots, and resets them. You can't be
//      hurt, ammo never runs out and there is no clock, so you can try any gun (swap loadouts from the pause menu) as long as you like.
const rangeOn = () => !MP.active && game.mode === 'botdm' && BD.mode === 'range';
const RNG = { lanes: [], last: null, best: {}, labels: [] };
const RNG_DIST = [10, 20, 30, 45, 60];
const rngSolid = (x, y, z) => world.boxes.some(b => !b.dead && x > b.x0 - 0.4 && x < b.x1 + 0.4 && y > b.y0 && y < b.y1 && z > b.z0 - 0.4 && z < b.z1 + 0.4);
function rangeLanes(o, yaw) { const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw), out = [];
  for (let i = 0; i < RNG_DIST.length; i++) { const d = RNG_DIST[i]; let ok = null;
    for (const side of [(i % 2 ? 1 : -1) * 1.6, 0, (i % 2 ? -1 : 1) * 1.6]) { const x = o.x + fx * d + rx * side, z = o.z + fz * d + rz * side, y = TH(x, z);
      if (Math.abs(y - o.y) < 3 && !rngSolid(x, y + 1, z) && los(o.x, o.y + 1.6, o.z, x, y + 1.3, z) && los(o.x, o.y + 1.6, o.z, x, y + 0.6, z)) { ok = { d, x, y, z }; break; } }
    if (!ok) break; out.push(ok); } /* lanes must be clear in order: a gap means a wall in the way */
  return out; }
function rangeStart() { RNG.last = null; RNG.best = {}; for (const s of RNG.labels) fx.remove(s); RNG.labels = [];
  const [x0, z0, x1, z1] = world.L.bounds, cands = [player.pos.clone()];
  for (let k = 0; k < 90; k++) { const x = x0 + 4 + Math.random() * (x1 - x0 - 8), z = z0 + 4 + Math.random() * (z1 - z0 - 8), y = TH(x, z); if (!rngSolid(x, y + 1, z) && !rngSolid(x, y + 0.3, z)) cands.push(new V3(x, y, z)); }
  let best = [], bo = cands[0], by = player.yaw;
  for (const o of cands) { for (let k = 0; k < 12; k++) { const yaw = k * Math.PI / 6, L = rangeLanes(o, yaw); if (L.length > best.length) { best = L; bo = o; by = yaw; } } if (best.length === RNG_DIST.length) break; }
  player.pos.copy(bo); player.vel && player.vel.set(0, 0, 0); player.yaw = by; player.pitch = 0; RNG.lanes = best; RNG.origin = bo.clone();
  const bots = enemies.filter(e => !e.dead), o = bo;
  bots.forEach((e, i) => rangeDummy(e, best[i] || { d: 0, x: o.x, y: -60, z: o.z, park: true }));
}
function rangeDummy(e, L) { e.protT = 0; e.lane = L; e.pos.set(L.x, L.y, L.z); e.vel && e.vel.set(0, 0, 0); e.group.position.copy(e.pos);
  const face = Math.atan2(player.pos.x - L.x, player.pos.z - L.z); e.yaw = face; e.group.rotation.y = face; e.rngHits = 0;
  e.update = function (dt) { this.pos.set(this.lane.x, this.lane.y, this.lane.z); this.group.position.copy(this.pos); this.target = null; this.flashT = Math.max(0, (this.flashT || 0) - dt);
    this.yaw = this.group.rotation.y = Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z); try { animChar(this, dt, 0, 0); } catch (er) {} return true; };
  if (L.park) { e.group.visible = false; return; }
  const _d = e.damage; e.damage = function (d, head, imp, att) { if (att !== undefined && att !== 'player') return false;
    if (!this.rngT0) { this.rngT0 = game.time; this.rngS0 = game.shots; this.rngH = 0; } this.rngHits++; if (head) this.rngH++;
    if (this.hp - d > 0) return _d.call(this, d, head, null, att);
    const w = WEAPONS[wst.cur], ttk = game.time - this.rngT0, shots = Math.max(this.rngHits, game.shots - this.rngS0 + 1);
    RNG.last = { w: w.name, d: this.lane.d, ttk, hits: this.rngHits, heads: this.rngH, shots }; const k = w.id + '@' + this.lane.d; if (!RNG.best[k] || ttk < RNG.best[k]) RNG.best[k] = ttk;
    this.hp = this.maxHp || 100; this.rngT0 = 0; this.rngHits = 0; this.flashT = 0.12; setTimeout(() => { try { hitMarker(true, head); } catch (er) {} }, 0);
    return false; };
  const lab = labelSprite(L.d + ' m', 0xffcf6b); lab.position.set(L.x, L.y + 2.35, L.z); lab.scale.set(1.3, 0.33, 1); fx.add(lab); RNG.labels.push(lab);
}
function rangeTick(dt) { const el0 = $('rnghud'); if (!rangeOn()) { if (el0 && el0.style.display !== 'none') { el0.style.display = 'none'; const t = $('top'); if (t) t.classList.remove('rng'); } if (RNG.labels.length && game.state !== 'play') { for (const s of RNG.labels) fx.remove(s); RNG.labels = []; } return; }
  BD.matchT = 1e9; player.hp = player.maxHp; { const t = $('top'); if (t && !t.classList.contains('rng')) t.classList.add('rng'); } const i = wst.cur, W = WEAPONS[i]; if (inv[i] && !W.melee) inv[i].res = Math.max(inv[i].res, W.mag * 3); /* endless reserve */
  for (const e of enemies) if (!e.dead && e.rngT0 && game.time - e.rngT0 > 3) { e.rngT0 = 0; e.rngHits = 0; e.hp = e.maxHp || 100; } /* a string that stalls resets the dummy */
  let el = el0; if (!el) { el = document.createElement('div'); el.id = 'rnghud'; $('hud').appendChild(el); } el.style.display = '';
  const L = RNG.last, best = L ? RNG.best[WEAPONS[wst.cur].id + '@' + L.d] : 0;
  setHTML(el, `<b>FIRING RANGE</b><span>${W.name}</span>` + (L ? `<em>${L.d} m · ${L.w}</em><i>TTK <u>${L.ttk.toFixed(2)} s</u></i><i>${L.hits} HIT${L.hits > 1 ? 'S' : ''}${L.heads ? ' · ' + L.heads + ' HEAD' : ''} · ${L.shots} SHOT${L.shots > 1 ? 'S' : ''}</i>` + (best && best < L.ttk + 1e-6 && L.w === W.name ? `<i class="pb">BEST ${best.toFixed(2)} s</i>` : '') : `<em>Shoot a dummy · 10 to 60 m</em>`) + `<small>Infinite ammo · can't be hurt · change loadout from pause</small>`); }
