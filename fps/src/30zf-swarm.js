// ---- SWARM (BO4/MW2023, 15 kills): a cloud of a dozen kamikaze quad-rotors circles over the map for 25 s. Every second or so one picks
//      an enemy it can see from the sky and dives on them, blowing up on contact. Enemy bots shoot them down one at a time.
//      Enemy bots on a 15-kill life can send one at you.
KS_DEFS.swarm = { n: 15, name: 'SWARM', desc: 'A dozen kamikaze drones circle the map for 25 s, diving onto enemies out in the open' };
KS_ORDER.splice(KS_ORDER.indexOf('nuke'), 0, 'swarm');
KS_ICON.swarm = '<svg viewBox="0 0 24 24"><g fill="currentColor"><rect x="3" y="4" width="5" height="2" rx="1"/><rect x="10" y="2" width="5" height="2" rx="1"/><rect x="16" y="6" width="5" height="2" rx="1"/><rect x="6" y="10" width="5" height="2" rx="1"/><rect x="14" y="12" width="5" height="2" rx="1"/><path d="M11 15l2 0 1 5-4 0z" opacity=".8"/><circle cx="12" cy="21.5" r="1.5" fill="#ff5a4a"/></g></svg>';
KS_FEED.swarm = 'SWARM';
const SW = { runs: [] };
const _swSup = supportStart; supportStart = function () { if (SURV.support[0] === 'swarm' && supOn() && player.alive && game.state === 'play') { if (SURV.open) closeBuy(); SURV.support.shift(); return swarmStart(MP.active ? MP.myId : 'player'); } return _swSup(); };
function swarmStart(owner) { const [x0, z0, x1, z1] = world.L.bounds, c = new V3((x0 + x1) / 2, 0, (z0 + z1) / 2), R = Math.max(10, Math.min(x1 - x0, z1 - z0) * 0.25), foe = owner instanceof Enemy && !isAlly(PLAYER_T, owner);
  const run = { owner, foe, c, R, t: 25, pick: 2.5, d: [], aa: new Map(), snd: 0 };
  for (let i = 0; i < 12; i++) { const g = droneMesh(); g.scale.setScalar(1.6); scene.add(g); run.d.push({ g, a: i / 12 * 6.283, r: R * rand(0.6, 1.1), h: rand(24, 32), ph: rand(0, 6.28), pos: new V3(), dive: null, hp: 1 }); }
  SW.runs.push(run); showHint(foe ? 'ENEMY SWARM INBOUND · TAKE COVER' : 'SWARM INBOUND', foe ? '#ff6b5a' : '#ffcf6b'); sfx.play('wave'); if (SW.runs.length === 1) KSFX.push(swarmTick); }
function swarmFoes(run) { const out = []; const mine = !(run.owner instanceof Enemy); if (mine) { for (const list of [enemies, remoteList]) for (const e of list) if (!e.dead && !isAlly(PLAYER_T, e)) out.push(e); }
  else { if (player.alive && !isAlly(run.owner, PLAYER_T)) out.push(PLAYER_T); for (const e of enemies) if (!e.dead && e !== run.owner && !isAlly(run.owner, e)) out.push(e); } return out; }
const swPos = t => t === PLAYER_T ? player.pos : t.pos;
function swarmBoom(run, D) { scene.remove(D.g); D.dead = true; game.ksKind = 'swarm'; game.ownSupport = !(run.owner instanceof Enemy); try { explosion(D.pos.clone(), 4, 230, run.owner); } finally { game.ksKind = null; game.ownSupport = false; } }
function swarmTick(dt) { for (let k = SW.runs.length - 1; k >= 0; k--) { const run = SW.runs[k]; run.t -= dt; const live = run.d.filter(D => !D.dead);
    if (run.t <= 0 || !live.length || game.state === 'menu') { for (const D of live) scene.remove(D.g); SW.runs.splice(k, 1); if (run.t <= 0 && live.length) showHint('SWARM LEAVING', '#ffcf6b'); continue; }
    run.snd -= dt; if (run.snd <= 0) { run.snd = 0.25; const D = live[Math.floor(Math.random() * live.length)], sp = spatial(D.pos); sfx.play('tick', { pan: sp.pan, pos: sp.pos, vol: Math.max(0.08, sp.vol * 0.5) }); }
    run.pick -= dt; if (run.pick <= 0) { run.pick = rand(0.8, 1.4); const idle = live.filter(D => !D.dive); const foes = swarmFoes(run).filter(t => { const p = swPos(t); return los(p.x, p.y + 1.2, p.z, p.x, p.y + 22, p.z); }); /* out in the open: clear sky above */
      if (idle.length && foes.length) { const tg = foes[Math.floor(Math.random() * foes.length)], D = idle.sort((a, b) => a.pos.distanceTo(swPos(tg)) - b.pos.distanceTo(swPos(tg)))[0]; D.dive = tg; D.diveT = 0; } }
    for (const D of live) { for (const q of D.g.userData.rot) q.rotation.y += dt * 70;
      if (!D.dive) { D.a += dt * 0.35; D.ph += dt * 2; D.pos.set(run.c.x + Math.cos(D.a) * D.r, TH(run.c.x, run.c.z) + D.h + Math.sin(D.ph) * 0.8, run.c.z + Math.sin(D.a) * D.r); if (run.t > 23) D.pos.y += (run.t - 23) * 25; D.g.position.copy(D.pos); D.g.rotation.y = -D.a; continue; }
      const tg = D.dive; if ((tg !== PLAYER_T && tg.dead) || (tg === PLAYER_T && !player.alive)) { D.dive = null; continue; } D.diveT += dt; const to = swPos(tg).clone(); to.y += 1; const d = to.clone().sub(D.pos), L = d.length();
      if (L < 0.9 || D.diveT > 6) { swarmBoom(run, D); continue; } d.divideScalar(L); const step = Math.min(L, (12 + D.diveT * 10) * dt), h = raycast(D.pos, d, step + 0.2, false); if (h.t < step + 0.1 && D.diveT > 0.3 && L < 6) { swarmBoom(run, D); continue; } if (h.t < step + 0.1) { D.pos.y += 3 * dt * 10; D.g.position.copy(D.pos); continue; } /* clipped a roof edge on the way down: hop over it */
      D.pos.addScaledVector(d, step); D.g.position.copy(D.pos); D.g.rotation.set(-0.6, Math.atan2(d.x, d.z) + Math.PI, 0); if (Math.random() < dt * 20) try { sparks.emit(D.pos.x, D.pos.y, D.pos.z, 0, 0.5, 0, 1, 0.4, 0.2, 0.3, 1); } catch (e) {} }
    if (!MP.active) for (const e of enemies) { if (e.dead || !e.W || e.W.melee || (run.owner instanceof Enemy ? isAlly(run.owner, e) : isAlly(PLAYER_T, e))) continue; let a = run.aa.get(e) || 0; a -= dt; run.aa.set(e, a); if (a > 0) continue; run.aa.set(e, rand(0.8, 1.4)); /* bots shoot drones down */
      const D = live.filter(o => !o.dead).sort((p, q) => p.pos.distanceTo(e.pos) - q.pos.distanceTo(e.pos))[0]; if (!D || D.pos.distanceTo(e.pos) > 45 || !los(e.pos.x, e.pos.y + 1.5, e.pos.z, D.pos.x, D.pos.y, D.pos.z)) continue;
      spawnTracer(new V3(e.pos.x, e.pos.y + 1.45, e.pos.z), D.pos.clone(), 0xffd27a, 700, 0.014); if (Math.random() < 0.35) { D.dead = true; scene.remove(D.g); try { spawnBoom(D.pos.clone(), 0.7); } catch (er) {} } } }
  return SW.runs.length > 0; }
{ const _cs = clayShot; clayShot = function (o, d, maxT) { for (const run of SW.runs) { if (!(run.owner instanceof Enemy) || !run.foe) continue; for (const D of run.d) { if (D.dead) continue; const v = D.pos.clone().sub(o), t = v.dot(d); if (t > 0 && t < maxT && v.addScaledVector(d, -t).lengthSq() < 0.3) { D.dead = true; scene.remove(D.g); try { spawnBoom(D.pos.clone(), 0.7); hitMarker(false, false); } catch (er) {} } } } return _cs.apply(this, arguments); }; }
function swarmReset() { for (const run of SW.runs) for (const D of run.d) scene.remove(D.g); SW.runs.length = 0; }
