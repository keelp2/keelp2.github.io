// ---- BLITZ (MW3 2011): each side has a portal in front of its base. Run into the ENEMY portal to score a point; you're beamed straight back
//      to your own spawn and that portal shuts for 10 s. Respawns on. First to 15. Bots split into runners and portal guards.
const blOn = () => !MP.active && game.mode === 'botdm' && BD.mode === 'blitz';
const BL = { portals: [] };
function blInit() { const L = world.L, ts = L.teamSpawns, cen = a => a.reduce((s, p) => [s[0] + p[0] / a.length, s[1] + p[1] / a.length], [0, 0]), [x0, z0, x1, z1] = L.bounds, c = [(x0 + x1) / 2, (z0 + z1) / 2];
  BL.portals = [0, 1].map(t => { const s = ts && ts[t] ? cen(ts[t]) : t ? [x1 - 10, z1 - 10] : [x0 + 10, z0 + 10]; let x = s[0] + (c[0] - s[0]) * 0.22, z = s[1] + (c[1] - s[1]) * 0.22; const k = world.nav.nearestFree(x, z, 14); if (k >= 0) [x, z] = world.nav.center(k); const y = TH(x, z);
    const col = t === 0 ? 0x3fa7ff : 0xff5a5a, g = new THREE.Group(); g.position.set(x, y, z);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.5, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.35, depthWrite: false })); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.04; g.add(disc);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.45, 1.7, 48), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; g.add(ring);
    const col1 = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 5, 32, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); col1.position.y = 2.5; g.add(col1);
    const swirl = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.05, 8, 48), new THREE.MeshBasicMaterial({ color: col })); swirl.rotation.x = Math.PI / 2; swirl.position.y = 0.6; g.add(swirl);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.9, 0.12, 40), new THREE.MeshStandardMaterial({ color: 0x3a3e44, metalness: 0.6, roughness: 0.5 })); base.position.y = -0.03; g.add(base);
    OBJ.group.add(g); return { t, x, y, z, g, col1, swirl, disc, ring, shut: 0 }; });
  BD.teamKills = [0, 0]; }
function blScore(team, who, isMe) { BD.teamKills[team]++; const P = BL.portals[1 - team]; P.shut = 10; const mine = team === 0;
  showMsg(mine ? 'POINT SCORED' : 'ENEMY SCORED', `${String(who).toUpperCase()} · ${BD.teamKills[0]}–${BD.teamKills[1]} · PORTAL CLOSED 10 s`, 2); sfx.play(mine ? 'levelup' : 'wave');
  if (isMe) { try { gainXP(250, 'BLITZ POINT'); medal('POINT SCORED', 'gold', 'cross'); } catch (e) {} } try { checkBotEnd(); } catch (e) {} }
function blTick(dt) { if (!blOn() || !BL.portals.length) return;
  for (const P of BL.portals) { const open = P.shut <= 0; P.shut = Math.max(0, P.shut - dt); P.swirl.position.y = 0.4 + (game.time * 1.6 % 1) * 4; P.swirl.material.opacity = 1; P.swirl.visible = open; P.col1.visible = open; P.disc.material.opacity = open ? 0.35 + Math.sin(game.time * 4) * 0.08 : 0.08; P.ring.material.opacity = open ? 0.9 : 0.3;
    if (!open) continue; const foe = 1 - P.t; /* who scores here */
    if (player.alive && foe === 0 && Math.hypot(player.pos.x - P.x, player.pos.z - P.z) < 1.5 && Math.abs(player.pos.y - P.y) < 2) { blScore(0, 'you', true); const [x, y, z] = teamSpawn(0); player.pos.set(x, y + 0.05, z); player.vel.set(0, 0, 0); player.protT = game.time + 2; continue; }
    for (const e of enemies) { if (e.dead || !e.bot || e.team !== foe) continue; if (Math.hypot(e.pos.x - P.x, e.pos.z - P.z) < 1.5 && Math.abs(e.pos.y - P.y) < 2) { blScore(foe, e.name, false); const [x, y, z] = teamSpawn(foe), k = world.nav.nearestFree(x, z, 6), [cx, cz] = k >= 0 ? world.nav.center(k) : [x, z]; e.pos.set(cx, TH(cx, cz), cz); e.roam = null; e.protT = game.time + 2; if (e.path) e.path = null; break; } } }
  BL.steerT = (BL.steerT || 0) - dt; if (BL.steerT <= 0) { BL.steerT = 0.6; blSteer(); } }
function blSteer() { for (const e of enemies) { if (e.dead || !e.bot || e.team < 0) continue; const busy = e.state === 'engage' || (e.visible && e.target); const role = (hashStr(String(e.name)) % 3) === 0 ? 'guard' : 'run';
    if (role === 'guard') { const H = BL.portals[e.team]; if (!busy && (Math.hypot(e.pos.x - H.x, e.pos.z - H.z) > 9 || !e.roam)) objGo(e, objSpot(H.x, H.y, H.z, 3, 8), rand(2, 5), true); continue; }
    const P = BL.portals[1 - e.team]; e.pushTo = P.shut > 0 ? null : new V3(P.x, P.y, P.z); e.pushT = game.time + 1.2; if (busy && (P.shut > 0 || Math.hypot(e.pos.x - P.x, e.pos.z - P.z) > 10)) continue; if (P.shut > 0) { if (!e.roam || Math.hypot(e.roam.x - P.x, e.roam.z - P.z) < 2) objGo(e, objSpot(P.x, P.y, P.z, 7, 14), rand(1, 3), true); } else objGo(e, new V3(P.x, P.y, P.z), 0); } }
function blHud(h) { if (!blOn() || !BL.portals.length) return; const P = BL.portals[1], D = BL.portals[0];
  const html = `<span class="of sd" style="width:auto;padding:0 10px;border-radius:8px;white-space:nowrap">${P.shut > 0 ? 'ENEMY PORTAL CLOSED · ' + Math.ceil(P.shut) : 'ENEMY PORTAL OPEN'}</span> <span class="of sd${D.shut > 0 ? '' : ' con'}" style="width:auto;padding:0 10px;border-radius:8px;white-space:nowrap">${D.shut > 0 ? 'OUR PORTAL CLOSED · ' + Math.ceil(D.shut) : 'DEFEND OUR PORTAL'}</span>`; if (h._h !== html) { h._h = html; h.innerHTML = html; } }
function blWpts(add) { if (!blOn() || !BL.portals.length) return; const P = BL.portals[1], D = BL.portals[0]; add('blp', P.x, P.y + 3, P.z, P.shut > 0 ? 'CLOSED ' + Math.ceil(P.shut) : 'SCORE', P.shut > 0 ? '#9aa4ae' : '#ff7a7a', 1.6); add('bld', D.x, D.y + 3, D.z, 'DEFEND', '#7ac4ff', 1.6); }
function blRadar(zone) { if (!blOn()) return; for (const P of BL.portals) zone(P.x, P.z, 1.8, P.t === 0 ? '#3fa7ff' : '#ff5a5a', P.t === 0 ? 'D' : 'S', 0, '#fff'); }
