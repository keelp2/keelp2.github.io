// ---- VTOL JET (MW2019, 13 kills): a jump jet comes in fast, flares into a hover over the map and holds station for 40 s, turning to
//      face whoever it is shooting: cannon bursts at enemies it can see, plus a guided missile every ~6 s. Enemy bots shoot back; enough
//      hits and it spins down in flames. Uses the fighter model with its nozzles vectored down and a heat shimmer under it.
KS_DEFS.vtol = { n: 13, name: 'VTOL JET', desc: 'A jump jet hovers over the map for 40 s, strafing enemies with its cannon and firing missiles; it can be shot down' };
KS_ORDER.splice(KS_ORDER.indexOf('gunship'), 0, 'vtol');
KS_ICON.vtol = '<svg viewBox="0 0 24 24"><g fill="currentColor"><path d="M12 2l1.6 5 7.4 4v2l-7.4-1.5-.6 5 2.5 2v1.5L12 19l-3.5 1v-1.5l2.5-2-.6-5L3 13v-2l7.4-4z"/><path d="M8 21h1.5l.5 2H7.5zM14.5 21H16l.5 2H14z" opacity=".7"/></g></svg>';
KS_FEED.vtol = 'VTOL JET';
const VT = { on: false };
const _vtSup = supportStart; supportStart = function () { if (SURV.support[0] === 'vtol' && supOn() && player.alive && game.state === 'play') { if (SURV.open) closeBuy(); if (VT.on) { showHint('VTOL JET ALREADY UP', '#ffcf6b'); return; } SURV.support.shift(); return vtolStart(); } return _vtSup(); };
function vtolStart() { const [x0, z0, x1, z1] = world.L.bounds, c = new V3((x0 + x1) / 2, 0, (z0 + z1) / 2); const g = makeJet(false); g.scale.setScalar(0.85);
  const heat = new THREE.Group(); for (const sd of [-1, 1]) { const m = new THREE.Mesh(new THREE.ConeGeometry(0.55, 3.2, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffb070, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); m.position.set(sd * 1.1, -2, -0.6); heat.add(m); } g.add(heat); g.userData.heat = heat;
  scene.add(g); const r = Math.max(14, Math.min(x1 - x0, z1 - z0) * 0.22), ang = Math.atan2(player.pos.z - c.z, player.pos.x - c.x);
  Object.assign(VT, { on: true, g, c, r, ang, t: 40, life: 40, hp: 1600, tgt: null, look: 0, fire: 0, burst: 0, cd: 1.2, msl: 4, aa: new Map(), snd: 0, pos: new V3(), lost: 0, owner: MP.active ? MP.myId : 'player' });
  showHint('VTOL JET INBOUND · 40 s', '#ffcf6b'); sfx.play('wave'); KSFX.push(vtolTick); }
function vtolTick(dt) { const H = VT; if (!H.on) return false; if (game.state !== 'play' && game.state !== 'dying') { scene.remove(H.g); H.on = false; return false; }
  H.t -= dt; if (H.t <= 0) { showHint('VTOL JET LEAVING', '#ffcf6b'); const g = H.g; H.on = false; let t = 0; KSFX.push(d => { t += d; g.position.addScaledVector(new V3(Math.sin(g.rotation.y), 0.25, Math.cos(g.rotation.y)), d * (20 + t * 60)); if (t > 4) { scene.remove(g); return false; } return true; }); return false; }
  H.ang += dt * 0.07; const gx = H.c.x + Math.cos(H.ang) * H.r, gz = H.c.z + Math.sin(H.ang) * H.r, ground = Math.max(0, TH(gx, gz));
  H.pos.set(gx, ground + 26 + Math.sin(H.t * 0.8) * 0.8, gz); const inT = H.life - H.t; if (inT < 2.5) { const k = (2.5 - inT) / 2.5; H.pos.y += k * k * 50; H.pos.x -= Math.cos(H.ang) * k * 80; } /* screams in, then flares into the hover */
  vtolTakeFire(dt); H.g.position.copy(H.pos);
  const tg = H.tgt && !H.tgt.dead ? H.tgt : null, faceYaw = tg ? Math.atan2(tg.pos.x - H.pos.x, tg.pos.z - H.pos.z) : H.ang + Math.PI / 2;
  H.g.rotation.y += angDiff(H.g.rotation.y, faceYaw) * (1 - Math.exp(-dt * 1.8)); H.g.rotation.x = -0.08 + Math.sin(game.time * 1.3) * 0.02; H.g.rotation.z = Math.sin(game.time * 0.9) * 0.04;
  { const ht = H.g.userData.heat; if (ht) for (const m of ht.children) { m.material.opacity = 0.16 + Math.random() * 0.12; m.scale.y = 0.9 + Math.random() * 0.25; } }
  H.snd -= dt; if (H.snd <= 0) { H.snd = 0.13; const sp = spatial(H.pos); sfx.play('heli', { pan: sp.pan, pos: sp.pos, vol: Math.max(0.12, sp.vol * 0.8) }); }
  H.look -= dt; if (H.look <= 0) { H.look = 0.3; let best = null, bd = 1e9;
    for (const list of [enemies, remoteList]) for (const e of list) { if (e.dead || isAlly(PLAYER_T, e)) continue; const d = e.pos.distanceTo(H.pos); if (d > 85 || d > bd) continue; if (!los(H.pos.x, H.pos.y - 1.5, H.pos.z, e.pos.x, e.pos.y + 1.2, e.pos.z)) continue; best = e; bd = d; }
    const cur = tg; if (cur && cur.pos.distanceTo(H.pos) < 90 && los(H.pos.x, H.pos.y - 1.5, H.pos.z, cur.pos.x, cur.pos.y + 1.2, cur.pos.z)) H.lost = 0; else if (cur) H.lost += 0.3;
    if (!cur || H.lost > 0.6) { if (best !== H.tgt) { H.tgt = best; H.lost = 0; if (best) H.cd = Math.max(H.cd, 0.6); } } }
  if (!tg) return true;
  H.msl -= dt; if (H.msl <= 0 && inT > 3) { H.msl = rand(5.5, 7); vtolMissile(H.g.localToWorld(new V3(rand(-1.5, 1.5), -0.8, 1)), tg); }
  H.cd -= dt; if (H.cd > 0 || inT < 3) return true; H.burst += dt; if (H.burst > 1.0) { H.burst = 0; H.cd = rand(1.4, 2.2); return true; }
  H.fire -= dt; if (H.fire > 0) return true; H.fire = 0.09;
  const mz = H.g.localToWorld(new V3(0.6, -0.3, 4)), aim = new V3(tg.pos.x + rand(-1, 1), tg.pos.y + rand(0.3, 1.7), tg.pos.z + rand(-1, 1)), dv = aim.clone().sub(mz), L = dv.length(); dv.divideScalar(L);
  const h = raycast(mz, dv, L + 1, false), end = mz.clone().addScaledVector(dv, Math.min(h.t, L + 1)); spawnTracer(mz, end, 0xffc070, 650, 0.035);
  { const sp = spatial(mz); sfx.gun('lmg', { dist: sp.dist, pan: sp.pan, pos: sp.pos, vol: 0.75 }); }
  if (h.t >= L - 0.4 && Math.hypot(end.x - tg.pos.x, end.z - tg.pos.z) < 0.8) { game.ksKind = 'vtol'; game.ownSupport = true; try { bloodHit(end.clone(), dv.clone(), false); tg.damage(24, false, { x: dv.x * 2, z: dv.z * 2 }, 'player'); } finally { game.ksKind = null; game.ownSupport = false; } }
  else impactFx && impactFx(end, -dv.x, -dv.y, -dv.z, h.box, false);
  return true; }
function vtolMissile(from, tg) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.1, 8).rotateX(Math.PI / 2), ksMat(0xd8d8d0, 0.4, 0.5)); m.position.copy(from); scene.add(m); const p = from.clone(); let t = 0;
  sfx.play('whiz', Object.assign({ vol: 0.9 }, spatial(p)));
  KSFX.push(dt => { t += dt; const to = tg && !tg.dead ? new V3(tg.pos.x, tg.pos.y + 0.6, tg.pos.z) : null; if (!to || t > 4) { scene.remove(m); return false; } const d = to.clone().sub(p), L = d.length(), step = Math.min(L, (35 + t * 40) * dt); d.divideScalar(L || 1);
    p.addScaledVector(d, step); m.position.copy(p); m.lookAt(to); try { debris.emit && debris.emit(p.x, p.y, p.z, rand(-0.3, 0.3), rand(0.2, 0.6), rand(-0.3, 0.3), 0.7, 0.7, 0.7, 1.2, 0.04); } catch (er) {}
    if (L < 0.8 || (t > 0.15 && pointInBox(p.x, p.y, p.z, 0.1))) { scene.remove(m); game.ksKind = 'vtol'; game.ownSupport = true; try { explosion(p.clone(), 4.5, 150, VT.owner || 'player'); } finally { game.ksKind = null; game.ownSupport = false; } return false; } return true; }); }
function vtolTakeFire(dt) { const H = VT; if (MP.active) return;
  for (const e of enemies) { if (e.dead || isAlly(PLAYER_T, e) || !e.W || e.W.melee || (e.state === 'engage' && H.tgt !== e)) continue; const d = e.pos.distanceTo(H.pos); if (d > 75) continue;
    let a = H.aa.get(e) || 0; a -= dt; if (a > 0) { H.aa.set(e, a); continue; } H.aa.set(e, 0.45); if (Math.random() > 0.4 || !los(e.pos.x, e.pos.y + 1.5, e.pos.z, H.pos.x, H.pos.y, H.pos.z)) continue;
    const from = new V3(e.pos.x, e.pos.y + 1.45, e.pos.z); for (let k = 0; k < 3 && H.on; k++) { spawnTracer(from, H.pos.clone().add(new V3(rand(-2.5, 2.5), rand(-1, 1), rand(-2.5, 2.5))), 0xffd27a, 700, 0.014); if (Math.random() < 0.5) vtolDamage(14, e); } } }
function vtolDamage(d, by) { const H = VT; if (!H.on) return; H.hp -= d; sparks.burst(H.pos.x, H.pos.y, H.pos.z, 3, 4, 1, 0.8, 0.4, 0.25, 1); if (H.hp > 0) return;
  H.on = false; const g = H.g; showHint('YOUR VTOL JET WAS SHOT DOWN', '#ff6b5a'); feedLine(by && by.name ? by.name : 'Enemy fire', null, 'vtol', false, 'VTOL Jet', null, true);
  let vy = 0, t = 0; KSFX.push(dt => { t += dt; vy -= 9.81 * dt; g.position.y += vy * dt; g.rotation.y += dt * 4; g.rotation.z = Math.sin(t * 3) * 0.5; try { debris.emit && debris.emit(g.position.x, g.position.y, g.position.z, rand(-0.5, 0.5), rand(0.5, 1.5), rand(-0.5, 0.5), 0.2, 0.2, 0.2, 2, 0.05); } catch (er) {}
    if (g.position.y <= TH(g.position.x, g.position.z) + 1 || t > 6) { scene.remove(g); const q = g.position.clone(); q.y = TH(q.x, q.z) + 0.5; const sp = spatial(q); sfx.boom(sp.dist, sp.pan, 1, sp.pos); bigFireball(q, true); return false; } return true; }); }
function vtolReset() { if (VT.g) scene.remove(VT.g); VT.on = false; }
