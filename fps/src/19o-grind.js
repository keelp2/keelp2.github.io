// ---- GRIND (MW2019 mode): Kill Confirmed with a bank. Every death drops the victim's dog tags (+ any they were carrying) in a pile;
//      anyone can grab them, enemy or friendly. Tags you carry don't count until you bank them at A or B in the middle of the map.
//      Die carrying and your pile drops for whoever gets there first. First side to the limit banked wins.
const grindOn = () => !MP.active && game.mode === 'botdm' && BD.mode === 'grind';
const GR = { banks: [], piles: [], me: 0 };
function grindInit() { for (const b of GR.banks) OBJ.group.remove(b.g); for (const p of GR.piles) OBJ.group.remove(p.g); GR.banks = []; GR.piles = []; GR.me = 0;
  const L = world.L, ts = L.teamSpawns, cen = a => a.reduce((s, p) => [s[0] + p[0] / a.length, s[1] + p[1] / a.length], [0, 0]), s0 = cen(ts[0]), s1 = cen(ts[1]), mx = (s0[0] + s1[0]) / 2, mz = (s0[1] + s1[1]) / 2, dx = s1[0] - s0[0], dz = s1[1] - s0[1], l = Math.hypot(dx, dz) || 1, px = -dz / l, pz = dx / l, w = Math.min(20, Math.min(L.bounds[2] - L.bounds[0], L.bounds[3] - L.bounds[1]) * 0.32);
  ['A', 'B'].forEach((name, i) => { const n = world.nav.nearestSafe(mx + px * w * (i ? -1 : 1), 0, mz + pz * w * (i ? -1 : 1), 8); const [x, y, z] = n >= 0 ? world.nav.nodePos(n) : [mx, 0, mz];
    const g = new THREE.Group(), M = (c, e = 0) => new THREE.MeshStandardMaterial({ color: c, emissive: e, roughness: 0.5, metalness: 0.4 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.16, 24), M(0x2a2d30)); base.position.y = 0.08; g.add(base);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.05, 0.5), M(0x4a5236)); box.position.y = 0.68; g.add(box); /* a field lockbox */
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.06), M(0x111111)); slot.position.set(0, 1.0, 0.26); g.add(slot);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.05, 6, 48), new THREE.MeshBasicMaterial({ color: 0xffcf6b, transparent: true, opacity: 0.6 })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.06; g.add(ring);
    const tag = makeNameTag('BANK ' + name, '#ffcf6b'); tag.position.y = 2.1; g.add(tag);
    g.position.set(x, y, z); OBJ.group.add(g); GR.banks.push({ name, x, y, z, g, ring }); });
  BD.teamKills = [0, 0]; }
function grindPile(pos, n) { if (n <= 0) return; const near = GR.piles.find(p => Math.hypot(p.x - pos.x, p.z - pos.z) < 1.2); if (near) { near.n += n; near.t = 45; grindPileLook(near); return; }
  const g = new THREE.Group(), y = TH(pos.x, pos.z); g.position.set(pos.x, Math.max(y, pos.y) + 0.5, pos.z); OBJ.group.add(g); const P = { x: pos.x, y: g.position.y, z: pos.z, n, g, t: 45 }; GR.piles.push(P); grindPileLook(P); }
function grindPileLook(P) { while (P.g.children.length) P.g.remove(P.g.children[0]); const m = new THREE.MeshStandardMaterial({ color: 0xd8d8d0, metalness: 0.9, roughness: 0.25, emissive: 0x3a3020 });
  for (let i = 0; i < Math.min(6, P.n); i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.25, 0.012), m); t.position.set(Math.cos(i * 1.7) * 0.08, i * 0.03, Math.sin(i * 1.7) * 0.08); t.rotation.set(0.3 * i, i * 1.1, 0.2); P.g.add(t); }
  const lab = makeNameTag('×' + P.n, '#ffcf6b'); lab.position.y = 0.55; lab.scale.multiplyScalar(0.55); P.g.add(lab); }
function grindDied(who, pos) { if (!grindOn()) return; const carried = who === 'me' ? GR.me : (who.grT || 0); if (who === 'me') GR.me = 0; else who.grT = 0; grindPile(pos, carried + 1); }
function grindTick(dt) { if (!grindOn()) return; const who = [...(player.alive ? [{ c: 'me', pos: player.pos, team: 0 }] : []), ...enemies.filter(e => !e.dead).map(e => ({ c: e, pos: e.pos, team: e.team }))];
  for (let i = GR.piles.length - 1; i >= 0; i--) { const P = GR.piles[i]; P.t -= dt; P.g.rotation.y += dt * 2; P.g.position.y = P.y + Math.sin(game.time * 3) * 0.05;
    let taken = null; for (const w of who) if (Math.hypot(w.pos.x - P.x, w.pos.z - P.z) < 1.3 && Math.abs(w.pos.y + 0.9 - P.y) < 1.8) { taken = w; break; }
    if (!taken && P.t > 0) continue; OBJ.group.remove(P.g); GR.piles.splice(i, 1); if (!taken) continue;
    if (taken.c === 'me') { GR.me += P.n; showHint('+' + P.n + ' TAGS · CARRYING ' + GR.me, '#ffcf6b'); sfx.play('pickup'); } else taken.c.grT = (taken.c.grT || 0) + P.n; }
  for (const B of GR.banks) { B.ring.material.opacity = 0.45 + 0.25 * Math.sin(game.time * 3); for (const w of who) { const n = w.c === 'me' ? GR.me : (w.c.grT || 0); if (n <= 0 || Math.hypot(w.pos.x - B.x, w.pos.z - B.z) > 2.1 || Math.abs(w.pos.y - B.y) > 2) continue;
      BD.teamKills[w.team] += n; if (w.c === 'me') { GR.me = 0; showMsg('TAGS BANKED', '+' + n + ' at ' + B.name, 1.4); sfx.play('levelup'); try { gainXP && gainXP(10 * n); } catch (e) {} } else { w.c.grT = 0; if (w.team === 1 && n >= 3) showHint('ENEMY BANKED ' + n + ' TAGS', '#ff6b5a'); } checkBotEnd(); } } }
function grindSteer(e) { const n = e.grT || 0; let goal = null, best = 1e9;
  if (n >= 3 || (n > 0 && !GR.piles.some(P => Math.hypot(P.x - e.pos.x, P.z - e.pos.z) < 18))) { for (const B of GR.banks) { const d = Math.hypot(B.x - e.pos.x, B.z - e.pos.z); if (d < best) { best = d; goal = B; } } }
  else for (const P of GR.piles) { const d = Math.hypot(P.x - e.pos.x, P.z - e.pos.z) - P.n * 2; if (d < best && d < 35) { best = d; goal = P; } }
  if (goal) { e.investigate = new V3(goal.x, goal.y - (goal.n ? 0.5 : 0), goal.z); e.repathT = 0; } }
function grindHud(h) { const html = `<span class="of sd" style="width:auto;padding:0 10px;border-radius:8px;border-color:#ffcf6b;color:#ffcf6b">CARRYING ${GR.me} TAG${GR.me === 1 ? '' : 'S'}${GR.me ? ' · BANK AT A OR B' : ''}</span>`; if (h._h !== html) { h._h = html; h.innerHTML = html; } }
function grindWpts(add) { if (!grindOn()) return; for (const B of GR.banks) add('gb' + B.name, B.x, B.y + 2.6, B.z, GR.me ? 'BANK ' + B.name : B.name, '#ffcf6b', GR.me ? 0 : 2); }
function grindRadar(zone) { if (!grindOn()) return; for (const B of GR.banks) zone(B.x, B.z, 2.1, '#ffcf6b', B.name, 0, '#000'); }
