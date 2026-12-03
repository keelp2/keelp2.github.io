// ---- DEMOLITION (CoD4/MW2): TDM with respawns. The attacking side plants at A and B (5 s), the defenders defuse (7 s). A planted bomb
//      stops the clock; each site destroyed adds 2:30. Attackers win by destroying both sites; defenders win when the clock runs out.
const demoOn = () => !MP.active && game.mode === 'botdm' && BD.mode === 'demo';
const DM = { sites: [], att: 0, bombs: [], plantP: 0, defuseP: 0, win: -1, steerT: 0 };
const DEMO_FUSE = 45, DEMO_PLANT = 5, DEMO_DEFUSE = 7, DEMO_ADD = 150;
function demoInit() { DM.sites = sdSites().map(s => Object.assign(s, { down: false })); DM.att = Math.random() < 0.5 ? 0 : 1; DM.bombs = []; DM.plantP = DM.defuseP = 0; DM.win = -1; DM.steerT = 0; BD.matchT = DEMO_ADD; BD.teamKills = [0, 0];
  /* the defenders own the sites: put them on the defending side's half */ if (DM.att === 0) { const L = world.L, ts = L.teamSpawns, cen = a => a.reduce((s, p) => [s[0] + p[0] / a.length, s[1] + p[1] / a.length], [0, 0]), s0 = cen(ts[0]), s1 = cen(ts[1]); for (const st of DM.sites) { let x = s0[0] + s1[0] - st.x, z = s0[1] + s1[1] - st.z; const k = world.nav.nearestFree(x, z, 14); if (k >= 0) [x, z] = world.nav.center(k); st.x = x; st.z = z; st.y = TH(x, z); } }
  for (const st of DM.sites) { const g = new THREE.Group(); g.position.set(st.x, st.y + 0.02, st.z); const ringM = new THREE.MeshBasicMaterial({ color: 0xffb030, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }), ring = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.5, 40), ringM); ring.rotation.x = -Math.PI / 2; g.add(ring);
    const crate = new THREE.Group(), body = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.8, 0.9), new THREE.MeshStandardMaterial({ color: 0x4a5040, roughness: 0.8 })); body.position.y = 0.4; crate.add(body);
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.12, 0.92), new THREE.MeshStandardMaterial({ color: 0xc8a020, roughness: 0.6 })); band.position.y = 0.55; crate.add(band);
    const lbl = makeNameTag(st.name, '#ffb030'); lbl.position.y = 1.6; lbl.scale.multiplyScalar(1.4); crate.add(lbl); g.add(crate); OBJ.group.add(g); Object.assign(st, { g, ringM, crate }); } }
const demoMine = () => DM.att === 0;
const demoLive = () => DM.sites.filter(s => !s.down);
function demoPlant(st, team) { const g = new THREE.Group(); g.position.set(st.x + 0.75, st.y + 0.82, st.z); const b = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, 0.25), new THREE.MeshStandardMaterial({ color: 0x2a2c26, roughness: 0.6 })); g.add(b);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2020 })); led.position.set(0.1, 0.07, 0); g.add(led); OBJ.group.add(g);
  DM.bombs.push({ st, g, led, x: st.x + 0.75, z: st.z, t: DEMO_FUSE, beep: 0, defP: 0 }); showMsg('BOMB PLANTED · SITE ' + st.name, team === 0 ? (demoMine() ? 'Defend it' : '') : demoMine() ? '' : 'Defuse it', 2.2); sfx.play('cd'); }
function demoClear(B) { OBJ.group.remove(B.g); DM.bombs = DM.bombs.filter(o => o !== B); }
function demoBoom(B) { const st = B.st; demoClear(B); st.down = true; try { explosion(new V3(B.x, st.y + 0.8, B.z), 9, 400, 'world'); } catch (e) {} game.nadeDmg = false; try { explosionScorch(new V3(st.x, st.y, st.z), 3); } catch (e) {}
  st.crate.visible = false; st.ringM.color.setHex(0x555555); st.ringM.opacity = 0.35; BD.teamKills[DM.att]++; BD.matchT += DEMO_ADD;
  const left = demoLive().length; showMsg('SITE ' + st.name + ' DESTROYED', left ? `+2:30 · ${left} site left` : '', 2.2); sfx.play(demoMine() ? 'levelup' : 'wave');
  if (!left) { DM.win = DM.att; setTimeout(() => endBotMatch(DM.att === 0 ? 'Both sites destroyed' : 'The enemy destroyed both sites'), 600); } }
function demoNear() { if (!demoOn() || !player.alive) return null; if (demoMine()) { for (const st of demoLive()) if (!DM.bombs.some(b => b.st === st) && Math.hypot(player.pos.x - st.x, player.pos.z - st.z) < 2.6) return { plant: st }; }
  else for (const B of DM.bombs) if (Math.hypot(player.pos.x - B.x, player.pos.z - B.z) < 2.2) return { defuse: B }; return null; }
const _sdNearD = sdNear; sdNear = function () { return _sdNearD() || demoNear(); };
function demoTick(dt) { if (!demoOn() || DM.win >= 0) return; if (DM.bombs.length) BD.matchT += dt; /* a live bomb stops the clock (overtime) */
  const hold = !!(keys.KeyF || (gp.held && gp.held[2])), near = demoNear();
  if (near && near.plant && hold) { DM.plantP += dt / DEMO_PLANT; if (DM.plantP >= 1) { DM.plantP = 0; demoPlant(near.plant, 0); try { gainXP(50, 'PLANT'); } catch (e) {} } } else DM.plantP = Math.max(0, DM.plantP - dt);
  if (near && near.defuse && hold) { DM.defuseP += dt / DEMO_DEFUSE; if (DM.defuseP >= 1) { DM.defuseP = 0; demoClear(near.defuse); showMsg('BOMB DEFUSED', 'SITE ' + near.defuse.st.name, 1.8); sfx.play('levelup'); try { gainXP(75, 'DEFUSE'); } catch (e) {} } } else DM.defuseP = Math.max(0, DM.defuseP - dt * 2);
  for (const B of DM.bombs.slice()) { B.t -= dt; B.beep -= dt; if (B.beep <= 0) { B.beep = Math.max(0.12, B.t / 40); B.led.visible = true; sfx.play('cd', spatial(new V3(B.x, B.st.y + 1, B.z))); setTimeout(() => { if (B.led) B.led.visible = false; }, 80); } if (B.t <= 0) demoBoom(B); }
  /* bots: attackers pick a live site and plant when they're on it and clear; escorts hold angles around it; defenders split over the
     sites and rush any bomb to defuse it */
  const att = DM.att, def = 1 - att, live = demoLive();
  for (const e of enemies) { if (e.dead || !e.bot || e.team < 0) continue; const busy = e.state === 'engage' || (e.visible && e.target);
    if (e.team === att) { const B0 = DM.bombs[0]; if (B0 && !busy) { const onIt = e.roam && Math.hypot(e.roam.x - B0.x, e.roam.z - B0.z) <= 13; if (!onIt || (!(e.holdT > 0) && Math.random() < dt * 0.2)) objGo(e, objSpot(B0.x, B0.st.y, B0.z, 5, 12), rand(5, 10), true); continue; }
      if (!e.dmSite || e.dmSite.down || DM.bombs.some(b => b.st === e.dmSite)) e.dmSite = live.filter(s => !DM.bombs.some(b => b.st === s))[Math.floor(Math.random() * 2)] || live[0]; const st = e.dmSite; if (!st) continue;
      const d = Math.hypot(e.pos.x - st.x, e.pos.z - st.z);
      if (d < 2.4 && !busy) { e.holdT = 1; e.wantCrouch = 1; e.plantT = (e.plantT || 0) + dt; if (e.plantT >= DEMO_PLANT) { e.plantT = 0; demoPlant(st, att); } continue; } else e.plantT = 0;
      if (!busy && (!e.roam || Math.hypot(e.roam.x - st.x, e.roam.z - st.z) > 2.5)) objGo(e, objSpot(st.x, st.y, st.z, 0.4, 1.6), 0); }
    else { const B = DM.bombs.slice().sort((a, b) => Math.hypot(e.pos.x - a.x, e.pos.z - a.z) - Math.hypot(e.pos.x - b.x, e.pos.z - b.z))[0];
      if (B) { const d = Math.hypot(e.pos.x - B.x, e.pos.z - B.z); if (d < 2 && !busy) { e.holdT = 2; e.wantCrouch = 1; B.defP += dt / DEMO_DEFUSE; if (B.defP >= 1) { demoClear(B); showMsg('BOMB DEFUSED', 'SITE ' + B.st.name + ' · ' + String(e.name || '').toUpperCase(), 1.6); sfx.play(e.team === 0 ? 'levelup' : 'wave'); } } else if (!busy) objGo(e, new V3(B.x, B.st.y, B.z), 0); continue; }
      if (busy || !live.length) continue; if (!e.dmHold || e.dmHold.down) { const D = enemies.filter(o => !o.dead && o.bot && o.team === def); e.dmHold = live[Math.max(0, D.indexOf(e)) % live.length]; e.roam = null; }
      const st = e.dmHold, onIt = e.roam && Math.hypot(e.roam.x - st.x, e.roam.z - st.z) <= 11; if (!onIt || (!(e.holdT > 0) && Math.random() < dt * 0.25)) objGo(e, objSpot(st.x, st.y, st.z, 4, 10), rand(8, 16), true); } } }
function demoHud(h) { if (!demoOn()) return; const mine = demoMine(), pill = s => { const B = DM.bombs.find(b => b.st === s); return `<span class="of sd${B ? ' con' : ''}" style="${s.down ? 'opacity:.35;text-decoration:line-through' : ''}">${s.name}${B ? ' ' + Math.ceil(B.t) : ''}</span>`; };
  const pr = DM.plantP > 0 ? `<em class="sdp">PLANTING <i style="width:${Math.round(DM.plantP * 100)}%"></i></em>` : DM.defuseP > 0 ? `<em class="sdp">DEFUSING <i style="width:${Math.round(DM.defuseP * 100)}%"></i></em>` : '';
  const html = `<span class="of sd" style="width:auto;padding:0 10px;border-radius:8px">${mine ? 'ATTACK' : 'DEFEND'}</span> ${DM.sites.map(pill).join(' ')}${DM.bombs.length ? ' <span class="of sd con" style="width:auto;padding:0 8px;border-radius:8px">OVERTIME</span>' : ''}${pr}`; if (h._h !== html) { h._h = html; h.innerHTML = html; } }
function demoWpts(add) { if (!demoOn()) return; for (const st of DM.sites) { if (st.down) continue; const B = DM.bombs.find(b => b.st === st); add('dm' + st.name, st.x, st.y + 1.9, st.z, B ? (demoMine() ? 'DEFEND ' : 'DEFUSE ') + st.name : (demoMine() ? 'PLANT ' : 'DEFEND ') + st.name, B ? '#ff3030' : '#ffb030', 2.5); } }
function demoRadar(zone, pin, g) { if (!demoOn()) return; for (const st of DM.sites) zone(st.x, st.z, 2.5, st.down ? '#666666' : DM.bombs.some(b => b.st === st) ? '#ff3030' : '#ffb030', st.name, 0, '#fff'); }
function demoScore() { const mine = demoMine(); setText('leftl', 'COALITION · ' + (mine ? 'ATTACK' : 'DEFEND')); setText('left', `<span style="color:#7ac4ff">${BD.teamKills[DM.att]}</span> / 2 SITES`); setText('scorel', 'SITES STANDING'); setText('score', `<span style="color:#ffb030">${demoLive().length}</span>`); }
