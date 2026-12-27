// ============================================================ PLAYER COMBAT
/* riot shield: held, it stops shots/knives coming from the front 110°; stowed (carried, not out) it covers your back */
function shieldBlocks(from) { if (!from || typeof from !== 'object' || from.x === undefined || game.nadeDmg) return false; const si = carry.findIndex(i => WEAPONS[i] && WEAPONS[i].shield); if (si < 0) return false;
  const held = carry[si] === wst.cur && wst.switchT <= 0, dx = from.x - player.pos.x, dz = from.z - player.pos.z, d = Math.hypot(dx, dz); if (d < 0.3) return false;
  const c = (-Math.sin(player.yaw) * dx - Math.cos(player.yaw) * dz) / d; if (!(held ? c > 0.57 : c < -0.6)) return false;
  const p = player.pos.clone().add(new V3(dx / d * 0.5, 1.1, dz / d * 0.5)); try { sparks.burst(p.x, p.y, p.z, 7, 3.5, 1, 0.85, 0.5, 0.25, 0.5); } catch (e) {} sfx.play('clang', { vol: held ? 0.55 : 0.4 }); if (held) { vm.kick = Math.max(vm.kick || 0, 0.12); camPunch.v += 0.6; } return true; }
function damagePlayer(d, from, attacker, head) {
  if (!player.alive || game.time < player.protT) return;
  if (shieldBlocks(from)) return;
  potgHit(attacker instanceof Enemy ? attacker._pid : typeof attacker === 'string' && attacker !== 'world' && attacker !== 'player' && typeof remotes !== 'undefined' && remotes.has(attacker) ? 'r' + attacker : null, 'me', head); /* #291 */
  if (oitcOn() && !game.nadeDmg && attacker !== 'world' && from !== 'fire') d = Math.max(d, player.hp + 50); /* One in the Chamber */
  if (hasPerk('flak') && (game.nadeDmg || game.ksKind || from === 'fire' || from === 'blast' || attacker === 'world')) d *= 0.5; /* Flak Jacket */ if (hasPerk('eod') && game.nadeDmg && !game.ksKind) d *= 0.5; /* E.O.D. */
  if (attacker instanceof Enemy) { BD.lastAttacker = attacker; BD.lastHead = !!head; }
  if (MP.active && attacker && attacker.netId) attacker = attacker.netId; // an online bot
  if (MP.active && attacker) { MP.lastAttacker = attacker; MP.lastAttackT = game.time; MP.lastHead = !!head; if (game.nadeDmg) MP.lastWeapon = game.ksKind || 'nade'; if (!MP.viaHit && typeof attacker === 'string' && attacker !== MP.myId && d > 0.5) { const t = performance.now(); if (t - (MP.hmT || 0) > 120) { MP.hmT = t; netSend({ t: 'hm', to: attacker }); } } }
  if (player.shield > 0) { const a = Math.min(player.shield, d); player.shield -= a; d -= a; if (d <= 0) { sfx.play('hit'); hud.vig = Math.min(1, hud.vig + 0.05); return; } }
  if (!player.vT || game.time - player.vT > 0.4) { player.vT = game.time; sfx.voice(d > 35 ? 'hurt' : 'pain', { self: true, pitch: settings.vpitch || (settings.vpitch = rand(100, 140)), vol: 0.8 }); }
  rumble(0.6, 0.8, 160); player.hp -= d; player.lastDmgT = 0; if (settings.blood !== false) hud.blood = Math.min(1, (hud.blood || 0) + d / 60); player.regenCap = Math.max(25, Math.ceil(player.hp / 25) * 25);
  hud.vig = Math.min(1, hud.vig + d / 35); game.shake = Math.min(1, game.shake + d / 120);
  { const fk = Math.min(1, d / 30) * (wst.ads > 0.5 ? 0.6 : 1); player.pitch = clamp(player.pitch + 0.011 * fk, -1.5, 1.5); player.yaw += rand(-0.009, 0.009) * fk; camPunch.v += rand(-1.6, 1.6) * fk; } /* flinch: getting shot knocks your aim, less when aiming down sights */
  sfx.play('hurt', { vol: 0.7 });
  if (from) { const a = Math.atan2(from.x - player.pos.x, from.z - player.pos.z); addDmgDir(a); }
  if (player.hp <= 0 && MP.active && MP.mode === 'surv') { if (!player.downed) goDown(); else { player.bleedT -= d * 0.15; } player.hp = 1; return; }
  if (player.hp <= 0 && !player.downed && lsCan() && !oitcOn()) { lsDown(); return; }
  if (player.hp <= 0) { player.hp = 0; if (attacker instanceof Enemy) try { crankBot(attacker); } catch (e) {} die(); }
}
const recoil = { p: 0, y: 0 };
const spring = { x: [0, 0, 0, 0], v: [0, 0, 0, 0] }, camPunch = { x: 0, v: 0 };
function meleeSwing() { const w = WEAPONS[wst.cur]; if (!w.melee || propMe()) return; const quick = wst.quick === 2; wst.swingDur = quick ? 0.3 : w.swing; wst.hitAtT = quick ? 0.08 : w.hitAt; // quick melee is always a fast lunge, whatever the blade
  wst.swingT = wst.swingDur; wst.swingHit = false; wst.hitStop = 0; wst.side = -(wst.side || -1);
  wst.stab = quick; // quick melee off a gun = forward thrust; repeated knife attacks = alternating slashes
  sfx.play(w.id === 'knife' ? 'kslash' : 'swing', { vol: 0.85 }); camPunch.v += wst.side * (wst.stab ? 0.3 : 0.9);
  if (!player.alive) return; aimBasis(); const eye = camera.position; let best = null, bd = (w.reach || 2) + 1.7; // CoD-style lunge onto a close target in front of you
  for (const list of [enemies, remoteList]) for (const e of list) { if (e.dead || isAlly(PLAYER_T, e)) continue; const dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z, d = Math.hypot(dx, dz); if (d > bd || Math.abs(e.pos.y - player.pos.y) > 1.6) continue;
    if (d > 0.6 && (dx * _f.x + dz * _f.z) / (d * Math.hypot(_f.x, _f.z) || 1) < 0.7) continue; if (!los(eye.x, eye.y, eye.z, e.pos.x, e.pos.y + e.h * 0.6, e.pos.z)) continue; bd = d; best = e; }
  wst.lock = best; // CoD-style melee lock: the lunge and your aim pull onto the target for the whole swing (see meleeLock)
}
function meleeLock(dt) { // runs every frame of a swing that locked a target
  const e = wst.lock; if (!e || e.dead || wst.swingT <= 0 || !player.alive) { wst.lock = null; return; }
  const dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z, d = Math.hypot(dx, dz) || 1, eh = (e.pos.y + (e.h || 1.8) * 0.62) - (player.pos.y + player.h - 0.12);
  const sp = d > 0.95 ? clamp((d - 0.85) * 9, 3, 13) : 0; player.vel.x = dx / d * sp; player.vel.z = dz / d * sp; // close the gap fast
  const k = 1 - Math.exp(-28 * dt); player.yaw += angDiff(player.yaw, Math.atan2(-dx, -dz)) * k; player.pitch += (Math.atan2(eh, d) - player.pitch) * k;
}
function quickMelee() { if (!player.alive || wst.quick || wst.swingT > 0) return; const w = WEAPONS[wst.cur]; if (w.melee) return meleeSwing(); wst.quickFrom = wst.cur; switchTo(carry[2]); wst.switchT = 0.04; wst.quick = 1; }
function meleeHit(w) {
  aimBasis(); const eye = camera.position, cands = [];
  const mh = raycast(eye, _f, (w.reach || 1.6) + 0.3, false, null, true); if (mh.box && mh.box.board) hitPane(mh.box.board, 60, true);
  for (const list of [enemies, remoteList]) for (const e of list) {
    if (e.dead) continue; const cx = e.pos.x, cy = e.pos.y + e.h * 0.6, cz = e.pos.z, dx = cx - eye.x, dy = cy - eye.y, dz = cz - eye.z, d = Math.hypot(dx, dy, dz);
    if (isAlly(PLAYER_T, e)) continue; if (e === wst.lock && d < w.reach + 1.1) { cands.push([0, e]); continue; } // locked target always connects
    if (d > w.reach + 0.5) continue; if ((dx * _f.x + dy * _f.y + dz * _f.z) / d < 0.6) continue; if (!los(eye.x, eye.y, eye.z, cx, cy, cz)) continue; cands.push([d, e]);
  }
  cands.sort((a, b) => a[0] - b[0]); let hits = 0;
  for (const [, e] of cands.slice(0, w.cleave || 1)) {
    const fy = e.isRemote ? e.yaw + Math.PI : e.yaw, tx = player.pos.x - e.pos.x, tz = player.pos.z - e.pos.z, tl = Math.hypot(tx, tz) || 1;
    const behind = (Math.sin(fy) * tx + Math.cos(fy) * tz) / tl < -0.4, dmg = w.shield ? (behind ? w.backstab : w.dmg) : Math.max(behind ? w.backstab : w.dmg, e.maxHp ? e.maxHp + 1 : 250), kb = w.knock || 4;
    if (finOk(e, w, behind)) { finStart(e); hits++; game.hits++; continue; } /* takedown from behind */ /* CoD rule: melee is a one-hit kill, every melee weapon, from any side */
    const hp = new V3(e.pos.x, e.pos.y + e.h * 0.6, e.pos.z);
    game.lastBackstab = behind; let killed; try { killed = e.damage(dmg, false, { x: _f.x * kb, z: _f.z * kb }, 'player'); } finally { game.lastBackstab = false; } hits++; game.hits++;
    dmgNumber(hp, dmg, behind); if (!killed) hitMarker(false, behind); debris.burst(hp.x, hp.y, hp.z, 18, 3.5, 0.62, 0.04, 0.03, 0.55, 1, _f.x * 0.8, 0.2, _f.z * 0.8); bloodHit(hp.clone(), _f.clone(), false);
    if (behind) showHint('BACKSTAB!', '#ff6b5a');
  }
  game.shots++;
  if (hits) { sfx.play(w.snd); game.shake = Math.min(1, game.shake + 0.22); spring.v[1] -= 7; wst.hitStop = 0.06; rumble(0.7, 0.4, 120); }
  else if (mh.box && !mh.box.terrain && mh.t < (w.reach || 1.6) + 0.2) { const p = camera.position.clone().addScaledVector(_f, mh.t); sfx.play(w.id === 'pan' ? 'clang' : 'kwall', { vol: 0.9 }); sparks.burst(p.x, p.y, p.z, 8, 4, 1, 0.85, 0.5, 0.2, 1, mh.nx, mh.ny, mh.nz); addDecal(p, mh.nx, mh.ny, mh.nz, mh.box); spring.v[1] -= 4; wst.hitStop = 0.04; }
  else { const h = raycast(eye, _f, w.reach, false); if (h.box && h.t < w.reach) { sfx.play(w.id === 'pan' ? 'clang' : 'impact'); sparks.burst(eye.x + _f.x * h.t, eye.y + _f.y * h.t, eye.z + _f.z * h.t, 6, 3, 1, 0.8, 0.5, 0.25, 1); spring.v[1] -= 5; } }
}
function switchTo(i) {
  if (player.downed && i !== carry[1]) return; // downed: sidearm only
  if (ng.on && ng.throwT <= 0) { if (ng.cook >= 0) { ng.cook = -1; showHint('THROW CANCELLED', '#ffcf6b'); } nadeExit(); if (i === wst.cur) { sfx.play('switch'); return; } } else if (ng.on) return; // switching cancels a held throw
  if (i === wst.cur || !carry.includes(i) || !player.alive) return;
  wst.last = wst.cur; wst.cur = i; wst.switchT = WEAPONS[i].swap * (hasPerk('amped') ? 0.55 : 1) * (hasPerk('fhands') ? 0.6 : 1) * crankFast(); wst.reloading = false; wst.reloadT = 0; wst.consec = 0;
  vmModels.forEach((m, k) => { m.g.visible = k === i; m.flash.visible = false; if (m.twin) m.twin.flash.visible = false; });
  sfx.play('switch');
}
function startReload() {
  const w = WEAPONS[wst.cur], s = inv[wst.cur]; if (w.melee) return;
  if (!wst.reloading && s.mag >= w.mag && wst.switchT <= 0) { startInspect(); return; } /* reloading a full mag looks the gun over instead, like CoD */
  if (wst.reloading || s.mag >= w.mag || s.res <= 0 || wst.switchT > 0) return;
  wst.reloading = true; wst.reloadT = (w.shell ? w.reload + 0.15 : w.reload * (s.mag > 0 ? 0.85 : 1)) * crankFast() * sohK(); wst.reloadTotal = wst.reloadT; wst.rlEmpty = s.mag === 0 && !w.shell; wst.rlEv = 0;
  sfx.play(w.shell ? 'shell' : 'magout');
}
function updateReload(dt) {
  if (!wst.reloading) return;
  const w = WEAPONS[wst.cur], s = inv[wst.cur];
  wst.reloadT -= dt;
  if (!w.shell) { const p = 1 - wst.reloadT / wst.reloadTotal; // choreographed beats, synced to the viewmodel
    if (wst.rlEv < 1 && p > 0.2) { wst.rlEv = 1; spring.v[1] -= 3; }
    if (wst.rlEv < 2 && p > 0.62) { wst.rlEv = 2; sfx.play('magin'); spring.v[1] += 7; spring.v[0] += 1.5; rumble(0.15, 0.3, 60); }
    if (wst.rlEv < 3 && p > 0.7) { wst.rlEv = 3; sfx.play('mtap', { vol: 0.6 }); }
    if (wst.rlEmpty && wst.rlEv < 4 && p > 0.8) { wst.rlEv = 4; sfx.play(w.cat === 'PISTOL' ? 'magout' : 'rack', { vol: 0.9 }); spring.v[0] -= 3; spring.v[3] -= 4; } }
  if (wst.reloadT <= 0) {
    if (w.shell) {
      s.mag++; if (isFinite(s.res)) s.res--; sfx.play('shell');
      if (s.mag < w.mag && s.res > 0) { wst.reloadT = w.reload * sohK(); wst.reloadTotal = wst.reloadT; }
      else { wst.reloading = false; sfx.play('pump'); wst.pumpT = 0.3; }
    } else {
      const need = w.mag - s.mag, take = isFinite(s.res) ? Math.min(need, s.res) : need;
      s.mag += take; if (isFinite(s.res)) s.res -= take; wst.reloading = false; if (!(wst.rlEv >= 2)) sfx.play('magin');
    }
  }
}
const _f = new V3(), _r = new V3(), _u = new V3(), _o = new V3(), _d = new V3(), _hp = new V3();
function aimBasis() {
  camera.updateMatrixWorld(); const e = camera.matrixWorld.elements;
  _r.set(e[0], e[1], e[2]); _u.set(e[4], e[5], e[6]); _f.set(-e[8], -e[9], -e[10]);
}
function currentSpread(w) {
  const sp = Math.hypot(player.vel.x, player.vel.z);
  const firstShot = !w.pellets && wst.sinceShot > 0.32 && !(w.scope && wst.ads < 0.5) ? 0.35 : 1; // tap-firing is rewarded
  const ea = w.scope ? smooth(0.5, 0.78, wst.ads) : wst.ads; /* CoD quick-scope: a scoped rifle is dead-on once the scope is (nearly) up, not only at 100% */
  let s = (w.spread * firstShot + wst.bloom * lerp(1, 0.2, ea)) * lerp(1, w.ads, ea) * shAim(); /* CoD: aimed rounds go where the sights point — sustained fire climbs (view recoil), it doesn't spray a random cone */
  s += w.move * clamp(sp / 6, 0, 1.4) * lerp(1, w.scope ? 0.08 : 0.12, ea); /* moving while scoped costs sway, not a cone of misses */
  if (!player.onGround) s += w.air;
  if (player.crouch > 0.5 && player.onGround && !player.sliding) s *= 0.75;
  return s * gasAim(); /* coughing in gas */
}
const KSLOCK = { on: false, was: false };
function fire() {
  if (SURV.tgt || PRED.on || game.nukeEnd || game.fin) return; /* holding the tablet / flying the missile */
  if (KSLOCK.on) { if (mouseL) return; KSLOCK.on = false; } /* #169 leaving a piloted streak: the trigger you were holding for it doesn't fire your gun — let go first */
  if (player.sprintOutT > 0) return; /* still bringing the gun up from a sprint */
  if (HB.on || HB.up > 0.3 || STIM.t > 0) return; /* the heartbeat sensor / stim is in your off hand */
  if (propOn() && (PH.me !== null || (PH.phase === 'hide' && PH.hide === 1))) { if (propMe() && game.time - (PH.lastC || -9) > 0.5) { PH.lastC = game.time; propClick(); } return; } /* prop hunt: props can't shoot; the click changes your prop */
  const w = WEAPONS[wst.cur], s = inv[wst.cur]; if (w.launcher) return fireRocket(w, s); rumble(w.vkick > 1.5 ? 0.5 : 0.25, w.vkick > 1.5 ? 0.9 : 0.35, w.vkick > 1.5 ? 140 : 70);
  s.mag--; wst.consec++; wst.sinceShot = 0; game.shots++; if (player.protT > game.time) player.protT = 0; wstat(w.id).shots++; // firing ends spawn protection
  aimBasis();
  const spread = currentSpread(w), n = w.pellets || 1;
  _o.copy(camera.position);
  // muzzle world pos (approx) for tracers
  const mz = lerp(0.55, 0.5, wst.ads);
  const muzzleW = new V3().copy(_o).addScaledVector(_f, mz).addScaledVector(_r, lerp(0.14, 0, wst.ads)).addScaledVector(_u, lerp(-0.12, -0.05, wst.ads));
  let anyHit = false, killed = 0; const dmgAcc = new Map(); let firstEnd = null;
  const rot = Math.random() * Math.PI * 2;
  for (let i = 0; i < n; i++) {
    let a, rr;
    if (n > 1) { // fixed, learnable shotgun pattern: 1 centre, inner ring of 4, outer ring of 4
      const ring = i === 0 ? 0 : i <= 4 ? 0.5 : 1; a = rot + (i <= 4 ? i : i + 0.5) * Math.PI / 2 + rand(-0.15, 0.15);
      rr = (ring + rand(-0.06, 0.06)) * Math.tan(spread);
    } else { a = Math.random() * Math.PI * 2; rr = Math.sqrt(Math.random()) * Math.tan(spread); }
    _d.copy(_f).addScaledVector(_r, Math.cos(a) * rr).addScaledVector(_u, Math.sin(a) * rr).normalize();
    let origin = _o.clone(), ignore = null, pierce = w.pierce ? 2 : 1, dmgMul = 1, travelled = 0, walls = 0;
    while (pierce-- > 0) {
      const hit = raycast(origin, _d, 300, true, ignore, true); clayShot(origin, _d, hit.t); dogShot(origin, _d, hit.t, w.dmg * (w.pellets ? 1 : 1));
      _hp.copy(origin).addScaledVector(_d, hit.t);
      const dist = travelled + hit.t; if (!firstEnd) firstEnd = _hp.clone();
      if ((i < 3 || n === 1) && (w.pellets || wst.consec % (w.auto ? 3 : 1) === 1 || !w.auto)) spawnTracer(i === 0 ? muzzleW : origin, _hp, w.dragon ? 0xff6a1a : 0xffd890, w.dragon ? 520 : 850, w.dragon ? 0.02 : 0.011);
      { const hh = MP.active && heliGhostHit(origin, _d, hit.t); if (hh) { netSend({ t: 'heli', hit: Math.round(w.dmg * (w.pellets ? 0.6 : 1)), to: hh.id }); hitMarker(false, false); const sp = origin.clone().addScaledVector(_d, hh.t); sparks.burst(sp.x, sp.y, sp.z, 4, 4, 1, 0.8, 0.4, 0.25, 1); break; } } /* enemy attack helicopter */
      if (hit.enemy && isAlly(PLAYER_T, hit.enemy)) { ignore = hit.enemy; origin = _hp.clone().addScaledVector(_d, 0.05); travelled = dist; pierce++; continue; } // teammate: no friendly fire, and (as in CoD) the round carries on through them
      if (hit.enemy) {
        const [r0, r1, rmin] = w.range; const fall = dist <= r0 ? 1 : dist >= r1 ? rmin : lerp(1, rmin, (dist - r0) / (r1 - r0));
        const dmg = w.dmg * fall * (hit.head ? w.head * cls().headMul : 1) * dmgMul * shDmg();
        const k = hit.enemy.damage(dmg, hit.head, { x: _d.x * (n > 1 ? 1.2 : 2), z: _d.z * (n > 1 ? 1.2 : 2) });
        const acc = dmgAcc.get(hit.enemy) || { d: 0, head: false, p: _hp.clone() }; acc.d += dmg; acc.head = acc.head || hit.head; dmgAcc.set(hit.enemy, acc);
        if (k) killed++;
        anyHit = true;
        bloodHit(_hp.clone(), _d, hit.head); if (w.dragon && !k) dragonBurn(hit.enemy);
        if (!k) hitMarker(false, hit.head);
        if (w.pierce) { ignore = hit.enemy; origin = _hp.clone().addScaledVector(_d, 0.05); travelled = dist; dmgMul = 0.7; continue; }
      } else if (hit.box) {
        if (hit.box.door) { if (i < 4) impactFx(_hp, hit.nx, hit.ny, hit.nz, hit.box, i === 0); if (walls < 2) { walls++; travelled = dist; origin = _hp.clone().addScaledVector(_d, 0.1); dmgMul *= 0.72 * (w.pellets ? 0.7 : 1); ignore = null; pierce++; continue; } break; } /* doors: the round punches through the planks, weakened (CoD) */
        if (hit.box.barrel) hit.box.barrel.hit(w.dmg);
        else if (hit.box.board) { hitPane(hit.box.board, w.dmg * (w.pellets ? 1.5 : 1), true); impactFx(_hp, hit.nx, hit.ny, hit.nz, hit.box, i === 0); }
        else if (hit.t < 300) { addDecal(_hp, hit.nx, hit.ny, hit.nz, hit.box); if (i < 4) impactFx(_hp, hit.nx, hit.ny, hit.nz, hit.box, i === 0); if (i < 3 && Math.random() < 0.6) debris.burst(_hp.x, _hp.y, _hp.z, 2, 2, 0.35, 0.33, 0.3, 0.6, 1, hit.nx, hit.ny, hit.nz);
          const pen = (walls < (w.pierce ? 2 : 1) || FABRIC_M.has(hit.box.m)) && penetrate(hit.box, origin, _d, hit.t, wPower(w)); /* thin wood / sheet metal (and thin concrete for heavy calibres): the round punches through, weakened */
          if (pen) { if (pen.kind !== 'fabric') walls++; const ex = origin.clone().addScaledVector(_d, pen.exitT); if (i < 3) impactFx(ex, _d.x, _d.y, _d.z, hit.box, false); travelled += pen.exitT; origin = ex; dmgMul *= pen.mul * (w.pellets ? 0.7 : 1); ignore = null; pierce++; continue; } }
      }
      break;
    }
  }
  if (anyHit) { game.hits++; wstat(w.id).hits++; }

  for (const v of dmgAcc.values()) dmgNumber(v.p, v.d, v.head);
  if (s.mag > 0 && s.mag <= Math.ceil(w.mag * 0.25)) sfx.play('low');
  if (MP.active && firstEnd) netSend({ t: 'shot', a: v3a(muzzleW), b: v3a(firstEnd), w: w.id, s: w.supp ? 1 : 0 });
  // recoil
  const climb = 1 + Math.min(wst.consec, 10) * 0.05;
  const mk = (player.mounted ? 0.45 : 1) * (player.prone > 0.5 ? 0.6 : 1); /* mounted on a ledge: the gun barely climbs */
  const kk = w.kick * climb * lerp(1, 0.75, wst.ads) * (player.crouch > 0.5 ? 0.8 : 1) * mk;
  recoil.p += kk * 0.7; player.pitch = clamp(player.pitch + kk * 0.3, -1.5, 1.5);
  const vk = (w.vkick || 1) * (1 - wst.ads * 0.35) * (player.crouch > 0.5 ? 0.85 : 1) * mk; // spring-driven weapon kick: back, up, random roll
  spring.v[0] += 1.5 * vk; spring.v[1] += 10 * vk; spring.v[2] += rand(-2.5, 2.5) * vk; spring.v[3] += rand(-6, 6) * vk; camPunch.v += rand(-0.6, 0.6) * vk;
  if (w.bolt) wst.boltT = 60 / w.rpm;
  recoil.y += (w.pattern ? w.pattern[(wst.consec - 1) % w.pattern.length] + rand(-0.2, 0.2) : rand(-1, 1)) * w.kickYaw * mk; vm.kick = Math.min(vm.kick + (w.cat === 'SHOTGUN' ? 1.4 : w.id === 'dmr' ? 1 : 0.55), w.cat === 'SHOTGUN' ? 1.9 : 1.4);
  wst.bloom = Math.min(w.maxBloom, wst.bloom + w.bloom);
  wst.fireCD += 60 / (w.burst ? w.burstRpm : w.rpm);
  if (w.id === 'shotgun' || w.id === 'slug') { wst.pumpT = 0.45; setTimeout(() => sfx.play('pump', { vol: 0.9 }), 210); } /* #185 rack after every shot */ if (w.cat === 'SHOTGUN') game.shake = Math.max(game.shake || 0, 0.55);
  const m0 = vmModels[wst.cur], m = m0.twin && (wst.akAlt = !wst.akAlt) ? m0.twin : m0; m.flash.visible = true; m.flash.material.rotation = Math.random() * 6; const fs = w.id === 'shotgun' || w.id === 'revolver' ? 0.32 : w.id === 'pistol' || w.id === 'smg' ? 0.18 : 0.24; m.flash.scale.set(fs, fs, fs);
  vm.flashT = 0.045; muzzleLight.position.copy(muzzleW); muzzleLight.intensity = w.supp ? 6 : 25;
  if (m.flame) { m.flame.visible = !w.supp; const L = (w.id === 'shotgun' ? 0.3 : w.cat === 'PISTOL' || w.cat === 'SMG' ? 0.15 : w.cat === 'SNIPER' || w.cat === 'LMG' ? 0.26 : 0.2) * rand(0.7, 1.3) * (w.comp ? 0.7 : 1); m.flame.scale.set(L * rand(0.8, 1.2), L, 1); m.flame.children[0].scale.set(L, 1, 1); m.flame.rotation.z = Math.random() * Math.PI; }
  if (w.supp) m.flash.scale.multiplyScalar(0.35);
  muzzleSmoke(muzzleW, _f, w.id, w.supp);
  m.slideT = 1; if (m.cyl) m.cylTarget = (m.cylTarget || 0) + Math.PI / 3;
  if (w.id === 'shotgun') setTimeout(() => { if (vmModels[wst.cur] === m) ejectCasing(m); }, 300); else ejectCasing(m);
  if (w.id !== 'smg') debris.burst(muzzleW.x, muzzleW.y, muzzleW.z, w.id === 'shotgun' || w.id === 'dmr' ? 5 : 2, 0.6, 0.5, 0.5, 0.5, 0.8, -0.15, _f.x * 0.5, 0.3, _f.z * 0.5);
  sfx.gun(w.snd, { supp: w.supp, comp: w.comp });
  // gunfire alerts nearby enemies
  noise(player.pos, w.supp ? 14 : 45, PLAYER_T);
}
function updateWeapon(dt) {
  const w = WEAPONS[wst.cur], s = inv[wst.cur];
  if (game.outro) { wst.ads = damp(wst.ads, 0, 8, dt); return; }
  if (ng.on) { if (wst.switchT > 0) wst.switchT -= dt; wst.ads = damp(wst.ads, 0, 14, dt); updateNade(dt); return; }
  wst.sinceShot += dt;
  if (wst.switchT > 0) wst.switchT -= dt;
  wst.fireCD = Math.max(wst.fireCD - dt, w.auto ? -dt : -1);
  if (wst.fireCD < 0 && !mouseL) wst.fireCD = 0;
  if (wst.sinceShot > 0.08) wst.bloom = Math.max(0, wst.bloom - w.maxBloom * 3 * dt);
  if (!mouseL) wst.consec = 0;
  updateReload(dt);
  if (wst.swingT > 0) { meleeLock(dt); if (wst.hitStop > 0) wst.hitStop -= dt; else wst.swingT -= dt; if (!wst.swingHit && (wst.swingDur || w.swing) - wst.swingT >= (wst.hitAtT || w.hitAt)) { wst.swingHit = true; meleeHit(w); } } // brief hit-stop on contact sells the impact
  if (wst.quick && wst.switchT <= 0) { if (wst.quick === 1 && w.melee) { wst.quick = 2; meleeSwing(); } else if (wst.quick === 2 && wst.swingT <= 0) { wst.quick = false; switchTo(wst.quickFrom); wst.switchT = Math.min(wst.switchT, 0.16); } }
  if (wst.boltT > 0) { const b0 = wst.boltT; wst.boltT -= dt; const m = vmModels[wst.cur]; if (b0 > 0.75 && wst.boltT <= 0.75) sfx.play('bolt'); if (b0 > 0.55 && wst.boltT <= 0.55 && m) ejectCasing(m); }
  { const P = player; P.mountT = (P.mountT || 0) - dt; if (P.mountT <= 0) { P.mountT = 0.1; const was = P.mounted; P.mounted = false; /* weapon mount: aiming over a ledge, sill or crate edge while standing still */
      if (wst.ads > 0.75 && P.onGround && !P.sliding && Math.hypot(P.vel.x, P.vel.z) < 0.6 && !w.melee && !w.launcher) { const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), f = new V3(fx, 0, fz), e = camera.position, lo = new V3(e.x, e.y - 0.32, e.z), hi = new V3(e.x, e.y + 0.04, e.z);
        const h1 = raycast(lo, f, 0.9, false), h2 = raycast(hi, f, 1.3, false); P.mounted = h1.t < 0.9 && h2.t >= 1.3; }
      if (P.mounted && !was) { sfx.play('mtap', { vol: 0.5 }); showHint('MOUNTED', '#cfd8e0'); } } }
  const adsWanted = !w.melee && wst.boltT <= 0.2 && (settings.adsToggle ? wst.adsOn : mouseR) && !player.sprinting && wst.switchT <= 0 && !(wst.reloading && !w.shell) && player.alive && !HB.on;
  wst.ads = damp(wst.ads, adsWanted && !w.akimbo ? 1 : 0, w.adsSpeed * 1.4, dt);
  if (wst.ads < 0.01 && !adsWanted) wst.ads = 0;
  if (w.melee) { if (mouseL && player.alive && wst.switchT <= 0 && wst.swingT <= 0 && !wst.quick) meleeSwing(); if (!mouseL) wst.held = false; return; }
  if (w.burst && wst.burstLeft > 0) { // the rest of a 3-round burst fires on its own
    if (s.mag <= 0 || wst.reloading || !player.alive || wst.switchT > 0) wst.burstLeft = 0;
    else if (wst.fireCD <= 0) { fire(); if (--wst.burstLeft <= 0 || s.mag <= 0) { wst.burstLeft = 0; wst.fireCD += 60 / w.rpm; } }
    if (!mouseL) wst.held = false; return; }
  if (mouseL && player.alive && wst.switchT <= 0 && player.sprintLock <= 0 && wst.boltT <= 0 && !((player.crawlK || 0) > 0.5)) { /* #199 no firing mid-crawl, like CoD */
    if (!w.auto && !w.burst && wst.held) return;
    if (wst.reloading && w.shell && s.mag > 0) { wst.reloading = false; }
    if (wst.reloading) return;
    if (wst.fireCD <= 0) {
      if (s.mag <= 0) { if (!wst.held) sfx.play('empty'); wst.held = true; wst.fireCD = 0.25; startReload(); return; }
      let guard = 0;
      while (wst.fireCD <= 0 && s.mag > 0 && guard++ < 3) { fire(); if (!w.auto) break; }
      if (w.burst) { wst.burstLeft = w.burst - 1; if (wst.burstLeft <= 0 || s.mag <= 0) { wst.burstLeft = 0; wst.fireCD += 60 / w.rpm; } }
      wst.held = true;
      if (s.mag <= 0 && s.res > 0) setTimeout(() => { if (inv[wst.cur] === s && s.mag <= 0) startReload(); }, 250);
    }
  }
  if (!mouseL) wst.held = false;
}
// ---- rockets (launcher): fast projectile with a smoke trail, explodes on contact
const rockets = [];
function spawnRocket(pos, vel, owner) {
  const g = new THREE.Group(), body = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.5, 10), MAT({ color: 0x4a5038, roughness: 0.6 })); body.rotation.x = Math.PI / 2; g.add(body);
  const fl = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffb040 })); fl.position.z = 0.3; g.add(fl);
  g.position.copy(pos); g.lookAt(pos.clone().add(vel)); fx.add(g); rockets.push({ pos: pos.clone(), vel: vel.clone(), g, t: 5, owner, trail: 0 });
}
function fireRocket(w, s) {
  s.mag--; game.shots++; wstat(w.id).shots++; aimBasis(); wst.fireCD += 60 / w.rpm; wst.sinceShot = 0;
  const pos = camera.position.clone().addScaledVector(_f, 0.8).addScaledVector(_r, lerp(0.12, 0, wst.ads)).addScaledVector(_u, -0.05), vel = _f.clone().multiplyScalar(48);
  spawnRocket(pos, vel, MP.active ? MP.myId : 'player'); if (MP.active) netSend({ t: 'rocket', p: v3a(pos), v: v3a(vel) });
  sfx.boom(4, 0, 0.35); sfx.play('slide', { vol: 0.8 }); rumble(0.8, 1, 260); noise(player.pos, 45, PLAYER_T);
  spring.v[0] += 4; spring.v[1] += 16; camPunch.v += rand(-1, 1); recoil.p += w.kick; vm.kick = 1.2;
  for (let i = 0; i < 18; i++) sparks.emit(pos.x - _f.x * 1.4, pos.y - _f.y * 1.4, pos.z - _f.z * 1.4, -_f.x * rand(3, 8) + rand(-1, 1), rand(0, 1.5), -_f.z * rand(3, 8) + rand(-1, 1), 0.7, 0.7, 0.7, 0.6, 0);
  const m = vmModels[wst.cur]; if (m && m.warhead) m.warhead.visible = false;
}
function updateRockets(dt) {
  for (let i = rockets.length - 1; i >= 0; i--) {
    const r = rockets[i]; r.t -= dt; r.vel.y -= 2.5 * dt; const step = r.vel.length() * dt, dir = r.vel.clone().normalize();
    const hit = raycast(r.pos, dir, step + 0.1, false); let hitT = hit.t < step + 0.099 ? hit.t : Infinity;
    for (const list of [enemies, remoteList]) for (const e of list) { if (e.dead || e === r.owner || (e.id !== undefined && e.id === r.owner)) continue; const c = new V3(e.pos.x, e.pos.y + e.h * 0.55, e.pos.z), d = c.clone().sub(r.pos), along = d.dot(dir); if (along < 0 || along > step + 0.5) continue; if (d.clone().addScaledVector(dir, -along).length() < 0.6) hitT = Math.min(hitT, along); }
    if (r.owner !== 'player' && r.owner !== MP.myId && player.alive) { const c = new V3(player.pos.x, player.pos.y + 1, player.pos.z), d = c.clone().sub(r.pos), along = d.dot(dir); if (along > 0 && along < step + 0.5 && d.clone().addScaledVector(dir, -along).length() < 0.6) hitT = Math.min(hitT, along); }
    if ((r.owner === 'player' || r.owner === MP.myId) && MP.active) { const hh = heliGhostHit(r.pos, dir, step + 0.5); if (hh) { netSend({ t: 'heli', hit: 1000, to: hh.id }); hitMarker(true, false); hitT = Math.min(hitT, hh.t); } } /* a rocket into a gunship: two take it down */
    if (hitT <= step + 0.1 || r.t <= 0 || r.pos.y < -5) {
      const at = r.pos.clone().addScaledVector(dir, Math.max(0, Math.min(hitT, step) - 0.15)); fx.remove(r.g); rockets.splice(i, 1);
      explosion(at, r.rad || 7, r.dmg || 220, r.owner === 'player' ? 'player' : r.owner); game.shake = Math.min(1.4, game.shake + 0.5); continue;
    }
    r.pos.addScaledVector(r.vel, dt); r.g.position.copy(r.pos); r.g.lookAt(r.pos.clone().add(r.vel));
    r.trail -= dt; if (r.trail <= 0) { r.trail = 0.012; debris.emit(r.pos.x - dir.x * 0.4, r.pos.y - dir.y * 0.4, r.pos.z - dir.z * 0.4, rand(-0.3, 0.3), rand(0.2, 0.8), rand(-0.3, 0.3), 0.55, 0.55, 0.55, 1.4, 0); sparks.emit(r.pos.x, r.pos.y, r.pos.z, -dir.x * 4, -dir.y * 4, -dir.z * 4, 1, 0.7, 0.3, 0.12, 0); }
  }
}
// ---- CoD-style frag grenades: [4] equips (LMB throw / RMB underhand), [G] / RB = hold to cook, release to throw
const NADE_FUSE = 3.5;
const ng = { on: false, cook: -1, under: false, quick: false, throwT: 0, from: -1, prevL: false, prevR: false, raise: 0, kind: 'frag', slot: 'lethal' };
function nadeVel(under) { aimBasis(); const d = _f.clone(); d.y += under ? 0.15 : 0.13; d.normalize(); return under ? d.multiplyScalar(11.5).add(new V3(0, 2.4, 0)).addScaledVector(player.vel, 0.5) : d.multiplyScalar(21.5).add(new V3(0, 2.4, 0)).addScaledVector(player.vel, 0.6); } // ~25 m max at full loft, 15-20 m on a normal throw (CoD/BF-like, scaled to these maps)
const NG = { body: new THREE.SphereGeometry(0.075, 12, 9), cyl: new THREE.CylinderGeometry(0.045, 0.045, 0.15, 12), box: new THREE.BoxGeometry(0.11, 0.06, 0.11), neck: new THREE.CylinderGeometry(0.018, 0.035, 0.1, 10) };
/* the throwables, modelled after the real things (slightly larger than life so they read at a distance, like CoD) */
const NADEM = {}; let _flameTexN = null;
function nadeFlameTex() { if (_flameTexN) return _flameTexN; const c = document.createElement('canvas'); c.width = 32; c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(16, 46, 1, 16, 40, 30);
  gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(0.35, 'rgba(255,170,60,0.9)'); gr.addColorStop(1, 'rgba(255,80,10,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(16, 2); g.quadraticCurveTo(30, 34, 24, 58); g.quadraticCurveTo(16, 64, 8, 58); g.quadraticCurveTo(2, 34, 16, 2); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return _flameTexN = t; }
function nadeMesh(kind) {
  const g = new THREE.Group(), add = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; };
  const M = NADEM.m || (NADEM.m = { od: GM(0x4a5236, 0.05, 0.62), steel: GM(0x8a8e92, 0.9, 0.35), dark: GM(0x2a2d30, 0.7, 0.45), green: GM(0x3e5a32, 0.05, 0.7), yellow: GM(0xc8a83a, 0.05, 0.6), putty: GM(0xb8ac8a, 0.0, 0.92), tape: GM(0x5a5a52, 0.0, 0.6),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x5a7a4a, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.45, transmission: 0.0, clearcoat: 1 }), fuel: GM(0x8a5a1a, 0.0, 0.2), rag: GM(0xb0a080, 0.0, 0.95) });
  const lathe = (pts, seg = 20) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  const lever = (h, r) => { add(new THREE.BoxGeometry(0.012, h, 0.004), M.steel, r + 0.004, 0, 0, 0, 0, -0.08); add(new THREE.TorusGeometry(0.011, 0.0018, 6, 16), M.steel, -0.012, h / 2 + 0.012, 0, 0, Math.PI / 2, 0).name = 'ring'; };
  let em = null, flame = null;
  if (kind === 'tknife') { const bl = new THREE.BufferGeometry(), v = new Float32Array([0, 0, 0.17, 0.016, 0, 0.0, -0.016, 0, 0.0, 0, 0.0035, 0.06, 0, -0.0035, 0.06]); bl.setAttribute('position', new THREE.BufferAttribute(v, 3));
    bl.setIndex([0, 3, 1, 0, 2, 3, 0, 1, 4, 0, 4, 2, 1, 3, 2, 1, 2, 4]); bl.computeVertexNormals(); add(bl, M.steel); add(new THREE.BoxGeometry(0.044, 0.008, 0.008), M.dark, 0, 0, -0.002);
    add(new THREE.CylinderGeometry(0.009, 0.01, 0.09, 8), M.dark, 0, 0, -0.05, Math.PI / 2, 0, 0); add(new THREE.TorusGeometry(0.009, 0.003, 6, 12), M.steel, 0, 0, -0.103); g.scale.setScalar(1 / 1.35 * 1.15); } /* skeleton-style throwing knife, blade along +z */
  else if (kind === 'c4') { add(new THREE.BoxGeometry(0.13, 0.04, 0.075), M.od); add(new THREE.BoxGeometry(0.132, 0.01, 0.077), M.tape, 0, 0.004, 0); for (const x of [-0.04, 0.04]) add(new THREE.BoxGeometry(0.012, 0.042, 0.077), M.tape, x, 0, 0); /* M112 block taped up */
    add(new THREE.BoxGeometry(0.045, 0.02, 0.035), M.dark, 0, 0.03, 0); add(new THREE.CylinderGeometry(0.0015, 0.0015, 0.09, 4), M.dark, 0.02, 0.05, 0.0, 0, 0, 1.1); /* detonator box + antenna */
    em = new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0x000000, roughness: 0.3 }); add(new THREE.SphereGeometry(0.005, 8, 6), em, -0.012, 0.042, 0.01); }
  else if (kind === 'semtex') { add(new THREE.BoxGeometry(0.1, 0.045, 0.065), M.putty); add(new THREE.BoxGeometry(0.102, 0.012, 0.067), M.tape, 0, 0, 0.0); add(new THREE.BoxGeometry(0.012, 0.047, 0.067), M.tape, 0.03, 0, 0);
    add(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 10), M.dark, -0.025, 0.03, 0, 0, 0, Math.PI / 2); em = new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0x000000, roughness: 0.3 }); add(new THREE.SphereGeometry(0.005, 8, 6), em, -0.05, 0.03, 0); } /* putty brick, tape, detonator, LED */
  else if (kind === 'prad') { add(new THREE.BoxGeometry(0.09, 0.04, 0.07), M.od); add(new THREE.CylinderGeometry(0.006, 0.006, 0.07, 6), M.steel, 0, 0.055, 0); const dish = new THREE.Group(); dish.name = 'dish'; dish.position.y = 0.09; g.add(dish); const d = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 8, 0, 6.3, 0, 1.0), M.steel); d.rotation.x = Math.PI / 2 + 0.4; d.scale.set(1, 1, 0.5); d.material = M.steel; dish.add(d); em = new THREE.MeshStandardMaterial({ color: 0x003000, emissive: 0x00ff40, emissiveIntensity: 0.6 }); add(new THREE.SphereGeometry(0.006, 8, 6), em, 0.035, 0.025, 0.03); g.scale.setScalar(2.4); } /* a small unfolding radar dish (built at 1/2.4 scale) */
  else if (kind === 'shock') { add(new THREE.CylinderGeometry(0.018, 0.018, 0.16, 10), M.od); for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.024, 0.024, 0.025, 10), M.steel, 0, s * 0.085, 0); em = new THREE.MeshStandardMaterial({ color: 0x103050, emissive: 0x58a8ff, emissiveIntensity: 1.2 }); add(new THREE.SphereGeometry(0.01, 8, 6), em, 0, 0.1, 0); add(new THREE.SphereGeometry(0.01, 8, 6), em, 0, -0.1, 0); } /* an electrode rod with glowing tips */
  else if (kind === 'drill') { add(new THREE.CylinderGeometry(0.035, 0.035, 0.09, 14), M.od); add(new THREE.CylinderGeometry(0.012, 0.002, 0.07, 10), M.steel, 0, -0.08, 0); add(new THREE.BoxGeometry(0.05, 0.03, 0.03), M.dark, 0, 0.05, 0); em = new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0x000000, roughness: 0.3 }); add(new THREE.SphereGeometry(0.005, 8, 6), em, 0.02, 0.06, 0.012); } /* charge body with a drill bit */
  else if (kind === 'thermite') { add(new THREE.CylinderGeometry(0.03, 0.03, 0.11, 16), M.dark); for (const y of [-0.035, 0.035]) add(new THREE.CylinderGeometry(0.0305, 0.0305, 0.012, 16), GM(0xc8641a, 0.05, 0.6), 0, y, 0); add(new THREE.CylinderGeometry(0.018, 0.022, 0.02, 12), M.steel, 0, 0.064, 0); lever(0.07, 0.03); } /* black canister with orange incendiary bands */
  else if (kind === 'snap') { add(new THREE.CylinderGeometry(0.03, 0.03, 0.085, 16), M.dark); add(new THREE.CylinderGeometry(0.031, 0.031, 0.012, 16), M.steel, 0, 0.03, 0); add(new THREE.SphereGeometry(0.024, 14, 10, 0, 6.3, 0, 1.6), new THREE.MeshStandardMaterial({ color: 0x9fd8ff, emissive: 0x2a6a9a, roughness: 0.15 }), 0, 0.042, 0); lever(0.07, 0.03); } /* a squat canister with a glass lens dome */
  else if (kind === 'decoy') { add(new THREE.CylinderGeometry(0.028, 0.028, 0.11, 18), M.dark); for (const y of [-0.03, 0.0, 0.03]) add(new THREE.CylinderGeometry(0.0285, 0.0285, 0.008, 18), M.green, 0, y, 0); add(new THREE.CylinderGeometry(0.0285, 0.0285, 0.016, 18), M.yellow, 0, -0.048, 0);
    add(new THREE.CylinderGeometry(0.013, 0.015, 0.02, 12), M.steel, 0, 0.064, 0); lever(0.1, 0.026); } /* decoy: dark can, vented bands */
  else if (kind === 'smoke') { add(new THREE.CylinderGeometry(0.032, 0.032, 0.115, 18), M.green); add(new THREE.CylinderGeometry(0.0325, 0.0325, 0.018, 18), M.yellow, 0, 0.025, 0); add(new THREE.CylinderGeometry(0.014, 0.016, 0.022, 12), M.steel, 0, 0.068, 0); lever(0.1, 0.032); } /* M18-style can, band, fuze */
  else if (kind === 'gas' || kind === 'tgas') { add(new THREE.CylinderGeometry(0.045, 0.045, 0.16, 18), M.dark); add(new THREE.CylinderGeometry(0.0455, 0.0455, 0.03, 18), M.yellow, 0, 0.03, 0); add(new THREE.CylinderGeometry(0.02, 0.026, 0.03, 12), M.steel, 0, 0.095, 0); add(new THREE.CylinderGeometry(0.006, 0.006, 0.04, 8), M.steel, 0.02, 0.1, 0, 0, 0, Math.PI / 2); } /* gas canister: dark can, hazard band, valve */
  else if (kind === 'stun') { add(new THREE.CylinderGeometry(0.027, 0.027, 0.1, 18), M.dark); add(new THREE.CylinderGeometry(0.0275, 0.0275, 0.02, 18), M.yellow, 0, 0.02, 0); add(new THREE.CylinderGeometry(0.0275, 0.0275, 0.006, 18), M.yellow, 0, -0.03, 0);
    add(new THREE.CylinderGeometry(0.013, 0.015, 0.02, 12), M.steel, 0, 0.06, 0); lever(0.095, 0.027); } /* concussion can: dark body, yellow bands */
  else if (kind === 'flash') { add(new THREE.CylinderGeometry(0.024, 0.024, 0.11, 18), M.dark); for (let r = 0; r < 3; r++) for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283 + r * 0.4; add(new THREE.BoxGeometry(0.008, 0.016, 0.004), M.steel, Math.sin(a) * 0.0242, -0.03 + r * 0.03, Math.cos(a) * 0.0242, 0, a, 0); }
    add(new THREE.CylinderGeometry(0.026, 0.026, 0.008, 18), M.steel, 0, -0.056, 0); add(new THREE.CylinderGeometry(0.013, 0.015, 0.02, 12), M.steel, 0, 0.064, 0); lever(0.1, 0.024); } /* M84-style perforated body */
  else if (kind === 'molotov') { add(lathe([[0, 0], [0.034, 0.002], [0.036, 0.01], [0.036, 0.12], [0.03, 0.15], [0.013, 0.175], [0.012, 0.21], [0.014, 0.215], [0, 0.215]]), M.glass, 0, -0.1, 0);
    add(lathe([[0, 0.004], [0.032, 0.006], [0.032, 0.085], [0, 0.085]]), M.fuel, 0, -0.1, 0); add(new THREE.CylinderGeometry(0.016, 0.012, 0.05, 8), M.rag, 0, 0.13, 0, 0.2, 0, 0.15); /* bottle, fuel, rag */
    flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: nadeFlameTex(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); flame.scale.set(0.07, 0.13, 1); flame.position.set(0.005, 0.2, 0); g.add(flame); }
  else if (kind === 'prox') { add(new THREE.CylinderGeometry(0.065, 0.07, 0.035, 20), M.od); add(new THREE.CylinderGeometry(0.05, 0.055, 0.012, 20), M.dark, 0, 0.022, 0); for (let i = 0; i < 3; i++) { const a = i * 2.094; add(new THREE.CylinderGeometry(0.003, 0.002, 0.03, 5), M.steel, Math.cos(a) * 0.025, 0.04, Math.sin(a) * 0.025); } /* bounding mine: drum, pressure plate, three prongs */
    em = new THREE.MeshStandardMaterial({ color: 0x300000, emissive: 0x000000, roughness: 0.3 }); add(new THREE.SphereGeometry(0.006, 8, 6), em, 0.045, 0.02, 0.0); }
  else if (kind === 'claymore') { const shell = new THREE.BoxGeometry(0.22, 0.085, 0.035, 10, 1, 1), sp = shell.attributes.position; for (let i = 0; i < sp.count; i++) sp.setZ(i, sp.getZ(i) - sp.getX(i) ** 2 * 2.4); shell.computeVertexNormals(); add(shell, M.od, 0, 0.055, 0); /* curved, convex face forward (+z) */
    for (const sx of [-0.07, 0.07]) for (const sz of [-0.006]) { add(new THREE.CylinderGeometry(0.003, 0.003, 0.06, 5), M.dark, sx, 0.0, sz, 0.35, 0, sx > 0 ? -0.3 : 0.3); add(new THREE.CylinderGeometry(0.003, 0.003, 0.06, 5), M.dark, sx, 0.0, sz, -0.35, 0, sx > 0 ? -0.3 : 0.3); } /* scissor legs */
    add(new THREE.CylinderGeometry(0.007, 0.007, 0.02, 8), M.dark, -0.04, 0.105, -0.01); add(new THREE.CylinderGeometry(0.007, 0.007, 0.02, 8), M.dark, 0.04, 0.105, -0.01); /* det wells */
    em = new THREE.MeshStandardMaterial({ color: 0x300000, emissive: 0x000000, roughness: 0.3 }); add(new THREE.SphereGeometry(0.006, 8, 6), em, 0, 0.1, 0.02);
    const lz = new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending }), lg = new THREE.Group(); lg.name = 'lasers'; g.add(lg); /* tripwire lasers, shown once planted */
    for (const a of [-0.45, 0.45]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 2, 4, 1, true), lz); l.rotation.set(Math.PI / 2 + 0.03, 0, 0); l.position.set(0, 0.07, 1.0); const pv = new THREE.Group(); pv.rotation.y = a; pv.add(l); lg.add(pv); } }
  else { add(lathe([[0, -0.042], [0.022, -0.038], [0.034, -0.02], [0.036, 0.0], [0.033, 0.02], [0.022, 0.035], [0.012, 0.04], [0, 0.04]]), M.od); add(new THREE.CylinderGeometry(0.011, 0.013, 0.028, 12), M.steel, 0, 0.052, 0); /* M67-style body + fuze */
    add(new THREE.BoxGeometry(0.008, 0.07, 0.004), M.steel, 0.03, 0.022, 0, 0, 0, -0.25); add(new THREE.TorusGeometry(0.011, 0.0018, 6, 16), M.steel, -0.016, 0.062, 0, 0, Math.PI / 2, 0).name = 'ring'; }
  g.scale.multiplyScalar(1.35); g.traverse(o => { if (o.isMesh) o.castShadow = true; }); g.userData.flame = flame; return { g, em, flame };
}
function throwGrenade(fuse = 2.0, under = false, kind = 'frag', slot = 'lethal') {
  if (!player.alive || (slot === 'tactical' ? player.tacticals : player.grenades) <= 0) return;
  if (slot === 'tactical') player.tacticals--; else player.grenades--; player.gcd = 0.5; aimBasis();
  const pos = camera.position.clone().addScaledVector(_f, 0.5).addScaledVector(_r, 0.15).add(new V3(0, under ? -0.4 : 0, 0));
  let vel = nadeVel(under); if (EQUIP[kind] && EQUIP[kind].knife) { vel = _f.clone().multiplyScalar(34).add(new V3(0, 0.6, 0)).addScaledVector(player.vel, 0.3); pos.copy(camera.position).addScaledVector(_f, 0.35).addScaledVector(_r, 0.12).add(new V3(0, -0.05, 0)); }
  if (EQUIP[kind] && EQUIP[kind].plant) { /* a claymore is set down just in front, facing where you look */ vel = new V3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw)).multiplyScalar(2.6).add(new V3(0, 1.2, 0)); pos.y -= 0.5; }
  const nm = nadeMesh(kind); nm.g.position.copy(pos); fx.add(nm.g); grenades.push({ pos, vel, mesh: nm.g, em: nm.em, t: fuse, owner: MP.active ? MP.myId : 'player', kind, spin: new V3(rand(4, 9), rand(-3, 3), rand(-2, 2)), yaw: player.yaw + Math.PI });
  if (kind === 'claymore') clayCap(MP.active ? MP.myId : 'player');
  if (MP.active) netSend({ t: 'nade', p: v3a(pos), v: v3a(vel), f: Math.round(fuse * 100) / 100, k: kind, y: Math.round((player.yaw + Math.PI) * 100) / 100 });
  try { potgEvent('throw', { a: 'me', k: kind, u: under ? 1 : 0 }); } catch (e) {} /* #300 the replay plays the same throw in first person */
  sfx.play('throw'); sfx.voice('effort', { self: true, pitch: settings.vpitch || 120, vol: 0.7 }); vm.kick = 0.6; noise(player.pos, 6, PLAYER_T);
}
function nadeEquip(quick, slot = 'lethal') {
  const have = slot === 'tactical' ? player.tacticals : player.grenades, kind = eqKind(slot);
  if (kind === 'c4' && c4Det()) return false; /* lethal again with a charge out: the clacker */
  if (EQUIP[kind] && EQUIP[kind].use) { eqUse(kind); return false; } /* a use-item (heartbeat sensor), not a throwable */
  if (!player.alive || have <= 0 || ng.throwT > 0 || ng.cook >= 0) { if (have <= 0 && player.alive) showHint('NO ' + EQUIP[kind].short + ' LEFT', '#ff6b5a'); return false; }
  if (!ng.on || ng.slot !== slot) { ng.on = true; ng.from = wst.cur; ng.raise = 0; wst.reloading = false; wst.ads = 0; sfx.play('switch'); }
  ng.slot = slot; ng.kind = kind; nadeVMKind(kind); ng.quick = !!quick; return true;
}
function nadeExit() { if (!ng.on) return; ng.on = false; ng.cook = -1; ng.quick = false; arcShow(false); wst.switchT = WEAPONS[wst.cur].swap * (hasPerk('fhands') ? 0.3 : 0.6); }
// dotted throw arc while a grenade is held, ending at the first thing it would hit
const arcPts = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(60 * 3), 3)), new THREE.PointsMaterial({ color: 0xffffff, size: 0.07, transparent: true, opacity: 0.75, depthWrite: false }));
arcPts.frustumCulled = false; arcPts.visible = false; scene.add(arcPts);
const arcEnd = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.32, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffcf6b, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide })); arcEnd.visible = false; scene.add(arcEnd);
function arcShow(on) {
  arcPts.visible = arcEnd.visible = !!on && settings.nadeArc !== false; if (!arcPts.visible) return;
  aimBasis(); const p = camera.position.clone().addScaledVector(_f, 0.5).addScaledVector(_r, 0.15).add(new V3(0, ng.under ? -0.4 : 0, 0)), v = nadeVel(ng.under), a = arcPts.geometry.attributes.position; let n = 0, hit = false;
  for (let i = 0; i < 90 && n < 60; i++) { const dt = 0.025; v.y -= G * dt; const q = p.clone().addScaledVector(v, dt); if (pointInBox(q.x, q.y, q.z, 0.08)) { hit = true; break; } p.copy(q); if (i % 2 === 0) a.setXYZ(n++, p.x, p.y, p.z); }
  for (let k = n; k < 60; k++) a.setXYZ(k, p.x, p.y, p.z); a.needsUpdate = true; arcEnd.position.copy(p); arcEnd.visible = hit;
}
function nadePull(under) { if (!ng.on || ng.cook >= 0 || ng.throwT > 0 || (ng.slot === 'tactical' ? player.tacticals : player.grenades) <= 0) return; ng.cook = 0; ng.under = !!under; sfx.play('pin'); }
function nadeRelease() {
  if (!ng.on || ng.cook < 0) return; const E = EQUIP[ng.kind], fuse = E.cook ? Math.max(0.05, E.fuse - ng.cook - 0.14) : E.fuse; ng.cook = -1;
  ng.pending = { fuse, under: ng.under, kind: ng.kind, slot: ng.slot }; ng.throwT = NADE_THROW; arcShow(false); sfx.play('swing', { vol: 0.35 }); // the grenade leaves the hand at the top of the swing
}
const NADE_THROW = 0.52, NADE_REL = 0.14;
function nadeQuickStart(slot = 'lethal') { if (slot === 'tactical' && infPlayerThrow()) return; if (nadeEquip(true, slot)) nadePull(false); }
function updateNade(dt) {
  ng.raise = Math.min(1, ng.raise + dt * (hasPerk('fhands') ? 9 : 5)); /* Fast Hands: equipment comes up almost at once */
  if (ng.throwT > 0) { if (ng.pending && NADE_THROW - ng.throwT >= NADE_REL) { const q = ng.pending; ng.pending = null; throwGrenade(q.fuse, q.under, q.kind, q.slot); } ng.throwT -= dt; if (ng.throwT <= 0) { if (ng.quick || player.grenades <= 0) nadeExit(); } return; }
  if (!player.alive) { nadeExit(); return; }
  const L = mouseL, R = mouseR;
  if (!ng.quick && ng.raise > 0.6) { if (L && !ng.prevL) nadePull(false); else if (R && !ng.prevR) nadePull(true); if (ng.cook >= 0 && ((!ng.under && !L) || (ng.under && !R))) nadeRelease(); }
  ng.prevL = L; ng.prevR = R;
  if (ng.cook >= 0) {
    ng.cook += dt; const E = EQUIP[ng.kind], left = E.fuse - ng.cook; arcShow(true);
    if (E.cook) { $('hint').textContent = 'COOKING · ' + Math.max(0, left).toFixed(1) + 's'; $('hint').style.color = left < 1.2 ? '#ff5a4a' : '#ffcf6b'; hud.hintT = 0.15;
      if (Math.floor(ng.cook * 2) !== Math.floor((ng.cook - dt) * 2)) sfx.play('tick'); }
    if (E.cook && left <= 0) { arcShow(false); ng.cook = -1; player.grenades--; explosion(player.pos.clone().add(new V3(0, 1, 0)), 6.5, 160, MP.active ? MP.myId : 'player'); damagePlayer(500, null, null); nadeExit(); }
  }
}
// first-person grenade in hand
const nadeVM = new THREE.Group(); { const body = new THREE.Mesh(new THREE.SphereGeometry(0.034, 14, 10), MAT({ color: 0x3e4a30, roughness: 0.6 })); body.scale.y = 1.15; nadeVM.add(body);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.022, 10), PHONG({ color: 0x6a6a60, specular: 0x666666, shininess: 50 })); top.position.y = 0.042; nadeVM.add(top);
  const spoon = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.06, 0.014), PHONG({ color: 0x8a8a80, specular: 0x777777, shininess: 60 })); spoon.position.set(0.026, 0.02, 0); spoon.rotation.z = -0.25; nadeVM.add(spoon);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0022, 6, 14), PHONG({ color: 0xb0b0a8, specular: 0xffffff, shininess: 80 })); ring.position.set(-0.016, 0.05, 0); ring.rotation.y = Math.PI / 2; nadeVM.add(ring); nadeVM.userData.ring = ring;
  /* throwing hand: real fingers wrapped round the body, palm behind-right, thumb over the spoon */
  for (const m of handMesh(new V3(0.004, -0.004, 0.004), new V3(0, -1, 0.25), new V3(0.55, -0.15, 0.85), 0.03, 1, { thumbAl: -0.03 })) nadeVM.add(m);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.42, 14, 8, true), sleeveMat); arm.position.set(0.05, -0.11, 0.2); arm.rotation.x = 1.15; nadeVM.add(arm);
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.035, 16), cuffMat); cuff.position.set(0.03, -0.035, 0.065); cuff.rotation.x = 1.15; nadeVM.add(cuff); /* #300 a solid cuff: the old torus read as a floating ring whenever the forearm pointed at the lens */
  /* the support hand that pulls the pin (lives beside the throwing hand, swings in while you cook) */
  const LH = new THREE.Group(); for (const m of handMesh(new V3(0, 0, 0), new V3(0, 0, -1), new V3(-0.3, -1, 0.2), 0.008, 1, { thumbCurl: 1.2 })) LH.add(m);
  const la = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.42, 14, 8, true), sleeveMat); la.position.set(-0.08, -0.12, 0.17); la.rotation.set(1.05, 0, 0.45); LH.add(la);
  const pin = new THREE.Group(), pr = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0022, 6, 14), PHONG({ color: 0xb0b0a8, specular: 0xffffff, shininess: 80 })), pw = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0015, 0.03, 6), pr.material);
  pr.rotation.y = Math.PI / 2; pw.rotation.z = Math.PI / 2; pw.position.x = 0.018; pin.add(pr, pw); pin.visible = false; LH.add(pin); LH.visible = false; nadeVM.add(LH); nadeVM.userData.lh = LH; nadeVM.userData.pin = pin;
  nadeVM.visible = false; vmScene.add(nadeVM); }
function nadeVMKind(kind) { /* the in-hand grenade is the same detailed model as the thrown one */
  const U = nadeVM.userData; if (U.model) { nadeVM.remove(U.model); U.model = null; } for (let k = 0; k < 4; k++) if (nadeVM.children[k]) nadeVM.children[k].visible = false;
  const nm = nadeMesh(kind); U.model = nm.g; nm.g.scale.multiplyScalar(0.72); if (kind === 'molotov') nm.g.position.y = 0.03; if (kind === 'tknife') { nm.g.rotation.x = -1.35; nm.g.position.y = 0.05; } nadeVM.add(nm.g); U.mring = nm.g.getObjectByName('ring') || null; U.kind = kind; }
const trailMesh = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.4, 24, 1, 0, 1.6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
trailMesh.position.set(0.02, -0.12, -0.5); trailMesh.renderOrder = 3; vmScene.add(trailMesh);
function knifeTrail(side, k) { trailMesh.material.opacity = k * 0.34; trailMesh.visible = k > 0.01; trailMesh.rotation.set(-0.25, 0, side > 0 ? 2.1 : -0.55); trailMesh.scale.set(side, 1, 1); }
const SPOONS = [];
/* #300 the hand's pose for a held / thrown item (live view model and the kill cam / play of the game replay share it) */
function nadePose(t, under, cook, kind, low, bob) {
  const rel = NADE_REL / NADE_THROW;
  if (kind === 'tknife') { /* CoD throwing knife: held by the grip at the shoulder, blade up; cock back past the ear, snap the wrist, flat follow-through */
    let x = 0.2, y = -0.2 - low * 0.25 + bob, z = -0.47, rx = -0.25, ry = 0.15, rz = -0.15;
    if (t > 0) { const e = (a, b) => smooth(a, b, t), cock = e(0, rel * 0.8) * (1 - e(rel * 0.8, rel * 1.15)), snap = e(rel * 0.7, rel * 1.2), fol = e(rel * 1.05, rel * 1.9);
      x += 0.03 * cock - 0.15 * snap - 0.05 * fol; y += 0.1 * cock + 0.06 * snap * (1 - fol) - 0.7 * fol; z += 0.1 * cock - 0.16 * snap * (1 - fol * 0.5);
      rx += -0.9 * cock + 1.2 * snap * (1 - fol * 0.5); ry += 0.2 * cock - 0.3 * snap; rz += -0.25 * cock + 0.35 * snap + 0.3 * fol; }
    return [x, y, z, rx, ry, rz]; }
  let x = 0.16, y = -0.15 - low * 0.25 + bob, z = -0.36, rx = 0, rz = 0;
  if (cook) { if (under) { y -= 0.08; z += 0.05; rx = 0.4; } else { y += 0.06; z += 0.12; x += 0.03; rx = -0.6; } }
  let ry = 0.3;
  if (t > 0) { const e = (a, b) => smooth(a, b, t);
    if (!under) { const wind = e(0, rel * 0.8) * (1 - e(rel * 0.8, rel * 1.5)), whip = e(rel * 0.55, rel * 1.7), fol = e(rel * 1.4, 1); // overarm: cock back -> whip -> follow through across the body
      x += 0.06 * wind - 0.12 * fol; y += 0.13 * wind + 0.14 * whip * (1 - fol) - 0.42 * fol; z += 0.12 * wind - 0.38 * whip * (1 - fol * 0.5); rx += -0.9 * wind + 1.5 * whip * (1 - fol * 0.3) + 0.4 * fol; rz += -0.35 * wind + 0.5 * fol; ry += 0.3 * wind - 0.5 * fol; }
    else { const back = e(0, rel) * (1 - e(rel, rel * 1.8)), swing = e(rel * 0.6, rel * 1.8), fol = e(rel * 1.6, 1); // underhand: dip back, lob up and forward
      y += -0.1 * back + 0.08 * swing * (1 - fol) - 0.3 * fol; z += 0.08 * back - 0.25 * swing; rx += 0.7 * back - 0.9 * swing; } }
  return [x, y, z, rx, ry, rz]; }
function updateNadeVM(dt) {
  if (!(WEAPONS[wst.cur].id === 'knife' && wst.swingT > 0)) trailMesh.visible = false;
  for (let i = SPOONS.length - 1; i >= 0; i--) { const o = SPOONS[i], U = o.userData; U.t += dt; U.v.y -= 6 * dt; o.position.addScaledVector(U.v, dt); o.rotation.z += 22 * dt; o.rotation.x += 9 * dt; if (U.t > 0.7) { o.parent && o.parent.remove(o); SPOONS.splice(i, 1); } } /* flying spoons finish their arc even after the throw ends (they used to freeze in view: this update sat behind the early return) */
  nadeVM.visible = ng.on && player.alive; vmRoot.visible = !ng.on; if (!ng.on) return;
  const P = player, bob = Math.sin(P.bob || 0) * 0.01, t = ng.throwT > 0 ? 1 - ng.throwT / NADE_THROW : 0, cook = ng.cook >= 0 ? 1 : 0, low = 1 - ng.raise;
  const rel = NADE_REL / NADE_THROW, [x, y, z, rx, ry, rz] = nadePose(t, ng.under, cook, ng.kind, low, bob);
  nadeVM.position.set(x, y, z); nadeVM.rotation.set(rx, ry, rz);
  { const U = nadeVM.userData, LH = U.lh; if (cook && !ng._ck) ng.pinT = 0.5; ng._ck = cook; ng.pinT = Math.max(0, (ng.pinT || 0) - dt); /* pin pull: reach in, hook the ring, yank it out and away */
    const pp = ng.pinT > 0 ? 1 - ng.pinT / 0.5 : 1, reach = smooth(0, 0.35, pp), yank = smooth(0.4, 0.7, pp), away = smooth(0.7, 1, pp), inPull = ng.pinT > 0;
    LH.visible = inPull && t <= 0; if (LH.visible) { const rx0 = -0.016, ry0 = 0.05; LH.position.set(lerp(-0.22, rx0 - 0.004, reach) - 0.09 * yank - 0.1 * away, lerp(-0.2, ry0, reach) + 0.02 * yank - 0.25 * away, lerp(0.1, 0.0, reach) + 0.05 * yank); LH.rotation.set(0, 0, -0.4 * yank); U.pin.visible = yank > 0.05; U.pin.position.set(0.008, 0.004, 0); }
    U.ring.visible = false; if (U.mring) U.mring.visible = !cook && t <= 0 || (inPull && yank < 0.05); }
  const held = !(t > rel); if (nadeVM.userData.model) { nadeVM.userData.model.visible = held; const f = nadeVM.userData.model.userData.flame; if (f) f.scale.set(0.07 * rand(0.85, 1.15), 0.13 * rand(0.8, 1.2), 1); } else { nadeVM.children[0].visible = held; nadeVM.children[1].visible = nadeVM.children[2].visible = held; }
  if (!held && ng._held) { const sp = nadeVM.children[2].clone(); sp.visible = true; nadeVM.parent.add(sp); nadeVM.children[2].getWorldPosition(sp.position); sp.userData.v = new V3(0.5, 1.2, -0.6); sp.userData.t = 0; SPOONS.push(sp); } ng._held = held; /* the spoon flips off as it leaves the hand */

}
function pointInBox(x, y, z, r) { for (const b of world.boxes) if (!b.dead && x + r > b.x0 && x - r < b.x1 && y + r > b.y0 && y - r < b.y1 && z + r > b.z0 && z - r < b.z1) return true; return !!TERR && y - r < TH(x, z); }
const smokes = [];
function updateGrenades(dt) {
  for (let i = grenades.length - 1; i >= 0; i--) {
    const g = grenades[i], K = EQUIP[g.kind] || EQUIP.frag; g.t -= dt;
    if (g.att) { if (g.att.dead) g.att = null; else g.pos.set(g.att.pos.x + g.off.x, g.att.pos.y + g.off.y, g.att.pos.z + g.off.z); }
    else if (K.knife && !g.stuck) { if (knifeFly(g, dt)) { grenades.splice(i, 1); continue; } }
    else if (!g.stuck) {
      g.vel.y -= G * dt; let hitAny = false;
      for (const a of ['x', 'y', 'z']) {
        g.pos[a] += g.vel[a] * dt;
        if (pointInBox(g.pos.x, g.pos.y, g.pos.z, 0.08)) {
          g.pos[a] -= g.vel[a] * dt; hitAny = true;
          if (Math.abs(g.vel[a]) > 2.2) sfx.play('bounce', spatial(g.pos));
          if (K.plant && a === 'y' && g.vel.y < 0) { g.stuck = true; g.vel.set(0, 0, 0); g.armT = 1.2; sfx.play('bounce', spatial(g.pos)); break; }
          if (K.stick) { if (K.drill) { g.dir = new V3(0, 0, 0); g.dir[a] = Math.sign(g.vel[a]) || 1; for (let k = 0; k < 60; k++) { g.pos[a] += g.dir[a] * 0.02; if (pointInBox(g.pos.x, g.pos.y, g.pos.z, 0.08)) { g.pos[a] -= g.dir[a] * 0.02; break; } } } /* sit flush on the face */ g.stuck = true; g.vel.set(0, 0, 0); g.t = Math.min(g.t, K.fuse); sfx.play('bounce', spatial(g.pos)); break; }
          g.vel[a] *= a === 'y' ? -0.3 : -0.42; for (const o of ['x', 'y', 'z']) if (o !== a) g.vel[o] *= a === 'y' ? 0.72 : 0.8; // bounce, lose speed
          if (a === 'y' && Math.abs(g.vel.y) < 1.2) { g.vel.y = 0; g.vel.x *= Math.max(0, 1 - 3.5 * dt); g.vel.z *= Math.max(0, 1 - 3.5 * dt); } // rolls to a stop
        }
      }
      if (K.impact && hitAny && !g.burst) { g.burst = true; g.t = 0; }
      if (K.stick && !g.stuck) for (const list of [enemies, remoteList]) for (const e of list) { if (e.dead) continue; const c = new V3(e.pos.x, e.pos.y + e.h * 0.55, e.pos.z); if (c.distanceTo(g.pos) < 0.55) { g.stuck = true; g.att = e; g.off = g.pos.clone().sub(e.pos); g.vel.set(0, 0, 0); if (g.owner === 'player' || g.owner === MP.myId) showHint('STUCK!', '#ff6b5a'); } }
      const sp = g.vel.length(); if (g.spin) { g.mesh.rotation.x += g.spin.x * dt * Math.min(1, sp / 6); g.mesh.rotation.z += g.spin.z * dt * Math.min(1, sp / 6); }
    }
    if (K.knife && g.stuck && knifePickup(g)) { grenades.splice(i, 1); continue; }
    g.mesh.position.copy(g.pos); if (K.plant) { clayTick(g, dt); if (g.t > 0 && g.spin) { g.mesh.rotation.set(0, g.yaw || 0, 0); } }
    if (K.drill) drillTick(g, dt); if (g.kind === 'prad') pradTick(g, dt);
    if (g.em && K.c4) { const on = (game.time * 1.6) % 1 < 0.12; g.em.emissive.setRGB(on ? 1.8 : 0.02, 0, 0); if (g.stuck && g.owner && g.owner.bot) c4Bot(g, dt); }
    if (g.em && K === EQUIP.semtex) { const on = Math.floor(g.t * (g.t < 0.8 ? 12 : 4)) % 2 === 1; g.em.emissive.setRGB(on ? 1.6 : 0.02, 0, 0); if (on && !g._beep && g.stuck) sfx.play('tick', Object.assign({ vol: 0.5 }, spatial(g.pos))); g._beep = on; } /* the semtex LED blinks faster as it's about to go, with a beep */
    if (g.mesh.userData && g.mesh.userData.flame) { const f = g.mesh.userData.flame; f.scale.set(0.07 * rand(0.85, 1.15), 0.13 * rand(0.8, 1.2), 1); }
    if (g.t <= 0) { fx.remove(g.mesh); if (g.mesh.isMesh) { g.mesh.geometry.dispose(); g.mesh.material.dispose(); } grenades.splice(i, 1); detonate(g); }
  }
  updateSmokes(dt); updateNadeIndicator();
}
function detonate(g) {
  const p = g.pos.clone(), k = g.kind || 'frag'; if (k === 'tknife') return; /* a knife left lying around just goes away */
  if (g.brew) { clouds.push({ x: p.x, y: p.y - 0.1, z: p.z, r: 4, t: 5, tick: 0, owner: g.owner }); sfx.play('slide', Object.assign({ vol: 1 }, spatial(p))); makeSmoke(new V3(p.x, p.y - 0.25, p.z), { col: 0xb8c25a, r: 3.6, h: 1.3, t: 5.5, op: 0.32, n: 70, size: 3, gas: true }); return; } /* a low yellow-green gas cloud the size of the damage area */ /* the canister vents with a hiss */
  if (k === 'molotov') { const sp = spatial(p); sfx.boom(sp.dist + 8, sp.pan, 0.35); sfx.play('glass', Object.assign({ vol: 0.8 }, sp)); sfx.play('slide', { vol: 0.6 }); debris.burst(p.x, p.y + 0.1, p.z, 18, 4, 0.55, 0.75, 0.55, 0.5, 1.4, 0, 1, 0); try { explosionScorch(p, 2.2); } catch (e) {} /* glass shards, a scorch */ clouds.push({ x: p.x, y: p.y - 0.1, z: p.z, r: 3.6, t: 6.5, tick: 0, owner: g.owner, fire: true }); noise(p, 25, null); return; }
  if (k === 'smoke') { const sp = spatial(p); sfx.play('slide', Object.assign({ vol: 0.9 }, sp)); makeSmoke(p); for (let i = 0; i < 10; i++) setTimeout(() => spawnPuff(new V3(p.x, p.y + 0.15, p.z), new V3(rand(-1.6, 1.6), rand(0.4, 1.4), rand(-1.6, 1.6)), 0.5, 4, rand(4, 6), [0.8, 0.8, 0.8], 0.6, false, 0.15), i * 250); return; } /* billowing out of the can while the screen forms */
  if (k === 'flash') { flashBang(p, g.owner); return; }
  if (k === 'stun') { stunBang(p, g.owner); return; }
  if (k === 'snap') { snapBang(p, g.owner); return; }
  if (k === 'tgas') { gasBang(p, g.owner); return; }
  if (k === 'thermite') { thermBang(g); return; }
  if (g.fried) { sparks.burst(p.x, p.y + 0.1, p.z, 16, 3, 0.6, 0.8, 1, 0.3, 0.6); sfx.play('tick', Object.assign({ vol: 0.8 }, spatial(p))); return; } /* fried by a shock stick: dead, no bang */
  if (k === 'shock') { shockBang(g); return; }
  if (k === 'drill') { drillBang(g); return; }
  if (k === 'prad') { if (g.dud) { sparks.burst(p.x, p.y + 0.1, p.z, 16, 3, 1, 0.8, 0.4, 0.3, 0.7); sfx.play('metal', Object.assign({ vol: 0.8 }, spatial(p))); } return; } /* shot down (or the battery ran out) */
  if (k === 'prox') { if (!g.trig) return; explosion(p, 4.4, 200, g.shotBy || g.owner); return; }
  if (k === 'claymore') { const y = g.yaw || 0; if (!g.trig && g.t > -1 && !g.blown) { /* timed out unfired: it just goes away */ } if (!g.trig) return; p.x += Math.sin(y) * 0.9; p.z += Math.cos(y) * 0.9; p.y += 0.4; explosion(p, 4.2, 190, g.shotBy || g.owner); return; }
  if (k === 'c4') { if (g.dud) { sparks.burst(p.x, p.y, p.z, 14, 3, 1, 0.8, 0.4, 0.25, 0.6); sfx.play('tick', Object.assign({ vol: 0.8 }, spatial(p))); return; } explosion(p, 6.2, 210, g.shotBy || g.owner); return; } /* shot: it breaks apart without going off */
  explosion(p, 6.5 * (g.owner === MP.myId && settings.cls === 'witch' ? 1.2 : 1), 160, g.owner);
}
/* throwing knife: flies fast and nearly flat, spinning end over end; the first body its path crosses dies (the thrower's client decides, like
   bullets); a wall or the floor catches it point-first, and the thrower can walk over it to take it back */
const _kA = new V3(), _kB = new V3();
function knifeMine(g) { return g.owner === 'player' || (MP.active && g.owner === MP.myId); }
function knifeFly(g, dt) {
  g.vel.y -= G * 0.35 * dt; _kA.copy(g.pos); _kB.copy(g.pos).addScaledVector(g.vel, dt); const len = _kA.distanceTo(_kB) || 1e-6;
  const capHit = (cx, y0, y1, cz, r) => { const n = Math.max(2, Math.ceil(len / 0.08)); for (let k = 0; k <= n; k++) { const t = k / n, x = _kA.x + (_kB.x - _kA.x) * t, y = _kA.y + (_kB.y - _kA.y) * t, z = _kA.z + (_kB.z - _kA.z) * t;
    if (y > y0 - r * 0.5 && y < y1 + 0.05 && Math.hypot(x - cx, z - cz) < (y > y1 - 0.35 ? r * 0.75 : r)) return { x, y, z }; } return null; }; /* a standing capsule, narrower at the head */
  const atk = g.owner instanceof Enemy ? g.owner : knifeMine(g) ? 'player' : null;
  if (atk) for (const list of [enemies, MP.active ? remoteList : []]) for (const e of list) { if (e.dead || e === g.owner || (list === enemies && isAlly(atk === 'player' ? PLAYER_T : atk, e))) continue;
    const s = e.s || 1, hh = e.h || 1.75, hit = capHit(e.pos.x, e.pos.y + 0.1, e.pos.y + hh, e.pos.z, 0.4 * s), head = hit && hit.y > e.pos.y + hh * 0.8, body = !!hit;
    if (!body) continue; const dir = { x: g.vel.x / g.vel.length() * 4, z: g.vel.z / g.vel.length() * 4 };
    e.knifedT = game.time; game.nadeDmg = game.lastNadeKill = game.knifeKill = true; try { e.damage(400, head, dir, atk); } finally { game.nadeDmg = game.lastNadeKill = game.knifeKill = false; }
    if (atk === 'player') hitMarker(true, head, 'knife'); sfx.play('stab', spatial(e.pos)); try { bloodHit(new V3(e.pos.x, e.pos.y + hh * (head ? 0.9 : 0.55), e.pos.z), g.vel.clone().normalize(), head); } catch (err) {}
    fx.remove(g.mesh); return true; }
  if (g.owner instanceof Enemy && player.alive && capHit(player.pos.x, player.pos.y + 0.1, player.pos.y + (player.h || 1.75), player.pos.z, 0.38) && !isAlly(g.owner, PLAYER_T)) { player.knifedT = game.time; damagePlayer(400, g.pos, g.owner); fx.remove(g.mesh); return true; }
  const n = Math.ceil(len / 0.12); for (let k = 1; k <= n; k++) { const q = _kA.clone().lerp(_kB, k / n); if (pointInBox(q.x, q.y, q.z, 0.03)) { g.pos.copy(_kA.clone().lerp(_kB, (k - 1) / n)); g.stuck = true; g.t = EQUIP.tknife.fuse; g.mesh.position.copy(g.pos); sfx.play('bounce', spatial(g.pos)); try { sparks.burst(g.pos.x, g.pos.y, g.pos.z, 6, 3, 1, 0.8, 0.5, 0.3, 0.3); } catch (e) {} return false; } }
  g.pos.copy(_kB); g.mesh.position.copy(g.pos); g.mesh.lookAt(_kB.clone().add(g.vel)); g.roll = (g.roll || 0) + dt * 26; g.mesh.rotateX(g.roll); /* end over end */
  if (g.pos.y < -20) { fx.remove(g.mesh); return true; } return false; }
function knifePickup(g) { if (!knifeMine(g) || !player.alive || eqKind('lethal') !== 'tknife') return false;
  if (Math.hypot(g.pos.x - player.pos.x, g.pos.z - player.pos.z) > 1.4 || Math.abs(g.pos.y - player.pos.y - 0.6) > 1.8 || player.grenades >= cls().nadeMax) return false;
  player.grenades++; fx.remove(g.mesh); sfx.play('pickup'); showHint('+1 THROWING KNIFE', '#5dff9a'); return true; }
/* claymores: arm 1.2 s after landing, then an enemy inside the 2.6 m, ~50° tripwire fan with a clear line sets it off after a 0.25 s click */
function clayOwnerEnt(o) { return o === 'player' || (MP.active && o === MP.myId) ? PLAYER_T : o instanceof Enemy ? o : typeof o === 'string' ? (remoteList.find(r => r.netId === o || r.id === o) || { netId: o }) : null; }
function clayCap(owner) { const mine = grenades.filter(g => g.kind === 'claymore' && g.owner === owner && !g.trig); while (mine.length > 2) { const g = mine.shift(); g.t = 0; } }
function clayShot(o, d, maxT) { /* a round that passes within 0.2 m of a planted claymore (before it hits anything else) sets it off */
  for (const g of grenades) { if ((g.kind !== 'claymore' && g.kind !== 'c4' && g.kind !== 'prox' && !(g.kind === 'prad' && g.up)) || !(g.stuck || g.up) || g.trig || g.t <= 0) continue; const cx = g.pos.x - o.x, cy = g.pos.y + 0.08 - o.y, cz = g.pos.z - o.z, t = cx * d.x + cy * d.y + cz * d.z; if (t < 0 || t > maxT) continue;
    const px = cx - d.x * t, py = cy - d.y * t, pz = cz - d.z * t; if (px * px + py * py + pz * pz < (g.kind === 'prad' ? 0.06 : 0.04)) { if (g.kind === 'c4' || g.kind === 'prad') { g.dud = true; g.t = 0; if (g.owner !== 'player' && g.owner !== MP.myId) hitMarker(false, false); continue; } g.trig = true; g.t = 0.05; g.shotBy = MP.active ? MP.myId : 'player'; if (g.owner !== 'player' && g.owner !== MP.myId) hitMarker(false, false); } } }
function c4Det() { const me = MP.active ? MP.myId : 'player', mine = grenades.filter(g => g.kind === 'c4' && g.owner === me && g.t > 0.3); if (!mine.length || !player.alive) return false;
  for (const g of mine) g.t = 0.18; sfx.play('pin'); sfx.play('tick', { vol: 0.6 }); vm.kick = 0.25; showHint('C4 DETONATED', '#ffcf6b'); if (MP.active) netSend({ t: 'c4det' }); return true; }
function c4Bot(g, dt) { /* a bot's C4 goes off when a foe walks near it, or after a while */ g.ct = (g.ct || 0) + dt; if (g.t < 1) return; const o = g.owner;
  const foes = [player.alive && !isAlly(PLAYER_T, o) ? player.pos : null, ...enemies.filter(e => !e.dead && e !== o && !isAlly(o, e)).map(e => e.pos)].filter(Boolean);
  if ((g.ct > 0.7 && foes.some(p => Math.hypot(p.x - g.pos.x, p.z - g.pos.z) < 3.6 && Math.abs(p.y - g.pos.y) < 2.5)) || g.ct > 9 || o.dead) g.t = 0.2; }
function botPlantClaymore(e) { /* bots (offline) set one claymore behind them while holding an angle */
  const mk = e.mineKind || (e.mineKind = Math.random() < 0.4 ? 'prox' : 'claymore'); /* each bot carries one kind */
  if (MP.active || grenades.some(g => (g.kind === 'claymore' || g.kind === 'prox') && g.owner === e)) return false; const y = e.yaw + Math.PI, x = e.pos.x - Math.sin(e.yaw) * 0.6, z = e.pos.z - Math.cos(e.yaw) * 0.6;
  if (pointInBox(x, e.pos.y + 0.15, z, 0.1)) return false; const nm = nadeMesh(mk); const pos = new V3(x, e.pos.y + (mk === 'prox' ? 0.02 : 0.08), z); nm.g.position.copy(pos); nm.g.rotation.y = y; fx.add(nm.g);
  grenades.push({ pos, vel: new V3(), mesh: nm.g, em: nm.em, t: 90, owner: e, kind: mk, stuck: true, armT: 1.5, yaw: y, spin: new V3() }); return true; }
function clayTick(g, dt) {
  const lg = g.mesh.getObjectByName('lasers'); if (lg) lg.children.forEach(pv => pv.children[0].material.opacity = g.stuck && !(g.armT > 0) ? 0.55 + 0.25 * Math.sin(game.time * 9) : 0);
  if (g.em) g.em.emissive.setRGB(g.stuck && !(g.armT > 0) && (g.trig || Math.floor(game.time * 1.5) % 2) ? 1.5 : 0.02, 0, 0);
  if (!g.stuck) return; if (g.armT > 0) { g.armT -= dt; return; }
  if (g.trig && g.kind === 'prox') { if (g.by === undefined) g.by = g.pos.y; g.jt = (g.jt || 0) + dt; g.pos.y = g.by + 0.95 * Math.sin(Math.min(1, g.jt / 0.4) * Math.PI / 2); g.mesh.position.copy(g.pos); g.mesh.rotation.x += dt * 14; return; } /* bounding: it springs up to waist height */
  if (g.trig) return; const y = g.yaw || 0, fx = Math.sin(y), fz = Math.cos(y), own = clayOwnerEnt(g.owner), prox = g.kind === 'prox';
  const tryHit = (x, py, z, ent) => { const dx = x - g.pos.x, dz = z - g.pos.z, d = Math.hypot(dx, dz); if (d > (prox ? 2.5 : 2.6) || d < 0.05 || Math.abs(py - g.pos.y) > 2.2) return false; if (!prox && (dx * fx + dz * fz) / d < 0.62) return false;
    if (own && ent && isAlly(own, ent)) return false; return los(g.pos.x, g.pos.y + 0.15, g.pos.z, x, py + 0.5, z); };
  let hit = false; const mineP = g.owner === 'player' || (MP.active && g.owner === MP.myId);
  if (!mineP && player.alive && game.state === 'play' && tryHit(player.pos.x, player.pos.y, player.pos.z, PLAYER_T)) hit = true;
  if (!hit) for (const list of [enemies, remoteList]) { for (const e of list) { if (e.dead || e === own || (e.netId && e.netId === g.owner)) continue; if (tryHit(e.pos.x, e.pos.y, e.pos.z, e)) { hit = true; break; } } if (hit) break; }
  if (hit) { g.trig = true; g.t = prox ? 0.42 : 0.25; if (prox) sfx.play('beep', Object.assign({ vol: 1 }, spatial(g.pos))); sfx.play('tick', Object.assign({ vol: 1 }, spatial(g.pos))); sfx.play('pin', Object.assign({ vol: 0.8 }, spatial(g.pos))); }
}
function makeSmoke(p, o = {}) {
  const n = o.n || 110, pos = new Float32Array(n * 3), seed = [];
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()), h = Math.random(); seed.push([Math.cos(a) * r, h, Math.sin(a) * r, rand(0.6, 1.2)]); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: o.size || 5.5, map: getTex('puff'), color: o.col || 0xc4c6c8, transparent: true, opacity: 0.0, depthWrite: false })); pts.frustumCulled = false; fx.add(pts);
  smokes.push({ x: p.x, y: p.y, z: p.z, r: 0.5, t: o.t || 15, age: 0, pts, seed, maxR: o.r || 6.2, hMax: o.h || 4.2, opMax: o.op || 0.95, gas: !!o.gas });
}
function updateSmokes(dt) {
  for (let i = smokes.length - 1; i >= 0; i--) {
    const s = smokes[i]; s.t -= dt; s.age += dt; s.r = Math.min(s.maxR || 6.2, 0.5 + s.age * 3.2); const a = s.pts.geometry.attributes.position, drift = s.age * 0.15;
    s.seed.forEach((q, k) => a.setXYZ(k, s.x + q[0] * s.r + Math.sin(s.age * 0.3 + k) * 0.3 + drift, s.y + 0.3 + q[1] * Math.min(s.hMax || 4.2, s.r * 0.75) * q[3], s.z + q[2] * s.r)); a.needsUpdate = true;
    s.pts.material.opacity = Math.min(s.opMax || 0.95, s.age * 1.2) * Math.min(1, s.t / (s.gas ? 1.5 : 2.5));
    if (s.t <= 0) { fx.remove(s.pts); s.pts.geometry.dispose(); s.pts.material.dispose(); smokes.splice(i, 1); }
  }
  try { vaporSync(dt); } catch (e) { console.warn(e); } /* #324 ray-marched volumes */
}
function smokeBlocked(ax, ay, az, bx, by, bz) { // does a sight line pass through dense smoke?
  for (const s of smokes) { if (s.gas || s.age < 0.6 || s.t < 1.5) continue; const cx = s.x, cy = s.y + 1.6, cz = s.z, dx = bx - ax, dy = by - ay, dz = bz - az, L2 = dx * dx + dy * dy + dz * dz || 1;
    const t = clamp(((cx - ax) * dx + (cy - ay) * dy + (cz - az) * dz) / L2, 0, 1), px = ax + dx * t - cx, py = ay + dy * t - cy, pz = az + dz * t - cz; if (px * px + py * py * 2.2 + pz * pz < (s.r * 0.82) ** 2) return true; }
  return false;
}
function flashBang(p, owner) {
  try { boomLight.position.copy(p); boomLight.position.y += 0.5; boomLight.intensity = 420; spawnPuff(p.clone(), new V3(0, 0.3, 0), 0.4, 6, 0.25, [1, 1, 1], 1, true, 0); } catch (e) {} /* the bang: a white-hot burst that lights the room */
  const sp = spatial(p); sfx.boom(sp.dist * 0.6, sp.pan, 0.55); sfx.play('hit', { vol: 1.6 }); noise(p, 40, null);
  sparks.burst ? sparks.burst(p.x, p.y, p.z, 40, 14, 1, 1, 1, 0.4, 0.3) : 0;
  if (player.alive) { aimBasis(); const d = camera.position.distanceTo(p), dir = p.clone().sub(camera.position).normalize(), facing = Math.max(0, dir.dot(_f));
    if (d < 26 && los(camera.position.x, camera.position.y, camera.position.z, p.x, p.y + 0.15, p.z) && !smokeBlocked(camera.position.x, camera.position.y, camera.position.z, p.x, p.y, p.z)) {
      const k = (1 - d / 26) * (0.25 + 0.75 * facing); if (k > 0.04) { hud.flashT = Math.max(hud.flashT || 0, (0.4 + 3.6 * k) * bhK()); sfx.ring((0.4 + 3.6 * k) * bhK()); rumble(0.6, 0.6, 300); if (MP.active && typeof owner === 'string' && owner !== MP.myId) netSend({ t: 'hm', to: owner, k: 'stun' }); } } }
  for (const e of enemies) { if (e.dead) continue; const ey = e.pos.y + e.h * 0.9, d = Math.hypot(e.pos.x - p.x, ey - p.y, e.pos.z - p.z); if (d > 22) continue; if (!los(e.pos.x, ey, e.pos.z, p.x, p.y + 0.15, p.z)) continue;
    const ang = Math.abs(angDiff(e.yaw, Math.atan2(p.x - e.pos.x, p.z - e.pos.z))), k = (1 - d / 22) * (ang < 1.4 ? 1 : 0.35); if (k > 0.08) { e.blindT = Math.max(e.blindT || 0, 0.8 + 3.2 * k); e.visible = false; if (owner === 'player' || owner === MP.myId || (!MP.active && !(owner instanceof Enemy))) hitMarker(false, false, 'stun'); } }
}
/* stun (concussion): within 11 m and in the open, you (and bots) move, turn and aim slowly for 1–4 s; allies of the thrower are spared */
function stunBang(p, owner) {
  try { boomLight.position.copy(p); boomLight.position.y += 0.5; boomLight.intensity = 140; spawnPuff(p.clone(), new V3(0, 0.6, 0), 0.6, 4, 0.8, [0.75, 0.75, 0.72], 0.7, false, 0.1); } catch (e) {}
  const sp = spatial(p); sfx.boom(sp.dist * 0.8, sp.pan, 0.7); noise(p, 35, null); const own = clayOwnerEnt(owner), mine = owner === 'player' || (MP.active && owner === MP.myId);
  if (player.alive && (mine || !own || !isAlly(own, PLAYER_T))) { const d = camera.position.distanceTo(p); if (d < 11 && los(camera.position.x, camera.position.y, camera.position.z, p.x, p.y + 0.2, p.z)) { const k = 1 - d / 11; player.stunT = Math.max(player.stunT || 0, (1 + 3 * k) * bhK()); sfx.ring(0.5 + 1.5 * k); rumble(0.8, 0.5, 400); if (MP.active && typeof owner === 'string' && owner !== MP.myId) netSend({ t: 'hm', to: owner, k: 'stun' }); } }
  for (const e of enemies) { if (e.dead) continue; if (own && own !== e && isAlly(own, e)) continue; const ey = e.pos.y + e.h * 0.7, d = Math.hypot(e.pos.x - p.x, ey - p.y, e.pos.z - p.z); if (d > 11 || !los(e.pos.x, ey, e.pos.z, p.x, p.y + 0.2, p.z)) continue;
    e.stunT = Math.max(e.stunT || 0, 1 + 3 * (1 - d / 11)); e.aimT = Math.max(e.aimT || 0, 0); if (mine || (!MP.active && owner === 'player')) hitMarker(false, false, 'stun'); }
}
const stunK = () => Math.min(1, (player.stunT || 0) / 1.5); /* 1 while fully stunned, easing out over the last 1.5 s */
// CoD-style danger indicator for live grenades near you
const nadeInd = [...Array(3)].map(() => { const d = document.createElement('div'); d.className = 'nind'; d.innerHTML = '<b>●</b><small>GRENADE</small>'; document.getElementById('hud').appendChild(d); return d; });
function updateNadeIndicator() {
  let k = 0; if (player.alive && game.state === 'play') for (const g of grenades) { if (k >= 3) break; const K = EQUIP[g.kind] || EQUIP.frag; if ((K.slot === 'tactical' && g.kind !== 'flash' && g.kind !== 'stun') || (K.plant && !g.trig) || K.knife) continue; const d = Math.hypot(g.pos.x - player.pos.x, g.pos.z - player.pos.z); if (d > 9 || g.kind === 'molotov') continue;
    const a = Math.atan2(g.pos.x - player.pos.x, g.pos.z - player.pos.z) - Math.atan2(-Math.sin(player.yaw), -Math.cos(player.yaw)), el = nadeInd[k++], r = 110;
    el.style.display = 'block'; el.style.transform = `translate(${Math.sin(-a) * r}px, ${-Math.cos(a) * r}px)`; el.style.opacity = String(0.5 + 0.5 * (1 - d / 9)); }
  for (; k < 3; k++) nadeInd[k].style.display = 'none';
}
function explosion(p, radius, dmg, owner) { game.nadeDmg = game.lastNadeKill = true; try { explosion0(p, radius, dmg, owner); } finally { game.nadeDmg = game.lastNadeKill = false; } }
// how much of a body a blast can reach: rays to feet, chest and head. Solid walls stop it almost entirely; partial cover helps
function blastExposure(p, x, y, z, h) { let n = 0; for (const t of [0.25, 0.55, 0.9]) if (los(p.x, p.y + 0.25, p.z, x, y + h * t, z)) n++; return n === 0 ? 0.08 : 0.4 + 0.6 * n / 3; }
function explosion0(p, radius, dmg, owner) {
  try { doorsBlast(p, radius); } catch (e) {}
  potgEvent('boom', { p: [p.x, p.y, p.z] });
  spawnBoom(p, radius * 0.75);
  sparks.burst(p.x, p.y, p.z, 50, 12, 1, 0.6, 0.2, 0.7, 0.6);
  debris.burst(p.x, p.y, p.z, 24, 6, 0.15, 0.13, 0.12, 1.4, 0.2, 0, 0.5, 0);
  const s = spatial(p); sfx.boom(s.dist, s.pan, 1.2, s.pos); noise(p, 60, null); { const dd = p.distanceTo(player.pos); if (dd < 25) rumble(1 - dd / 25, 1 - dd / 25, 300); }
  const dp = Math.hypot(p.x - player.pos.x, p.y - player.pos.y - 1, p.z - player.pos.z);
  game.shake = Math.min(1.2, game.shake + clamp(1 - dp / 30, 0, 1) * 0.8);
  for (const e of enemies) {
    if (e.dead) continue;
    const cx = e.pos.x, cy = e.pos.y + e.h * 0.5, cz = e.pos.z, d = Math.hypot(cx - p.x, cy - p.y, cz - p.z);
    if (d < radius) {
      let f = (1 - d / radius) * blastExposure(p, e.pos.x, e.pos.y, e.pos.z, e.h);
      const dir = { x: (cx - p.x) / (d || 1) * 9 * f, z: (cz - p.z) / (d || 1) * 9 * f };
      if (typeof owner === 'string' && owner !== 'player' && MP.active) { if (owner === MP.myId) { /* mine, as sent back */ } else { if (MP.isHost && e.netId) { e.mpAttacker = owner; e.damage(dmg * f, false, dir, null); } continue; } } /* another player's blast: credit them, not the host */
      const atk = owner instanceof Enemy ? owner : 'player'; if (isAlly(atk === 'player' ? PLAYER_T : atk, e)) continue; if (!e.damage(dmg * f, false, dir, atk) && f > 0 && atk === 'player') hitMarker(false, false, 'nade'); if (f > 0 && atk === 'player' && !e.dead && hasPerk('shrap')) e.stunT = Math.max(e.stunT || 0, 2); /* Shrapnel: wounded and slowed */
    }
  }
  if (player.alive && dp < radius) {
    let f = (1 - dp / radius) * blastExposure(p, player.pos.x, player.pos.y, player.pos.z, player.h || 1.75);
    if (!isAlly(owner, PLAYER_T) && !game.ownSupport) damagePlayer(dmg * f * (owner instanceof Enemy ? (dp < 2.2 || game._martyr ? 1 : 0.6) : MP.active && owner !== MP.myId ? 1 : 0.45) * (settings.cls === 'heavy' ? 0.6 : 1), p, owner);
    const dx = player.pos.x - p.x, dy = player.pos.y + 0.9 - p.y, dz = player.pos.z - p.z, l = Math.hypot(dx, dy, dz) || 1;
    player.vel.x += dx / l * 11 * f; player.vel.y += Math.max(3, dy / l * 11) * f; player.vel.z += dz / l * 11 * f; player.onGround = false;
  }
  for (const b of barrels) if (!b.box.dead && b.fuse <= 0 && Math.hypot(b.x - p.x, 0.6 - p.y, b.z - p.z) < radius * 0.9) b.fuse = 0.18 + Math.random() * 0.1;
  for (const pn of panes) if (!pn.box.dead && Math.hypot(pn.cx - p.x, pn.cy - p.y, pn.cz - p.z) < radius * (pn.kind === 'board' ? 0.6 : 1.3)) breakPane(pn, false, true);
}

