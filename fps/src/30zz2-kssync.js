// ---- #182 PILOTED / AI KILLSTREAKS ONLINE: other players see your streak in the sky or on the ground (gunship, chopper gunner, cruise
//      missile, bomb drone, recon drone, Wheelson, VTOL, swarm), and its explosions reach them — damage, deaths and the kill feed naming the
//      streak — instead of the streak existing only on your screen. Airstrikes, predator, attack helicopter, cluster/WP and the nuke already
//      had their own messages and are left alone.
const KSY = { send: 0, last: '', ghosts: {}, rx: 0 };
const KSY_BOOM = new Set(['GUNSHIP', 'CHOPPER GUNNER', 'bdrone', 'cruise', 'vtol', 'swarm', 'wheel', 'hkd', 'napalm', 'MORTAR STRIKE']);
{ const _x = explosion; explosion = function (p, radius, dmg, owner) {
    try { if (MP.active && !KSY.rx && game.ksKind && KSY_BOOM.has(game.ksKind) && (owner === 'player' || owner === MP.myId || owner === undefined))
      netSend({ t: 'kboom', p: v3a(p), r: Math.round(radius * 10) / 10, d: Math.round(dmg), k: game.ksKind }); } catch (e) {}
    return _x.apply(this, arguments); }; }
const r2y = v => Math.round(v * 100) / 100;
function ksyState() { const out = [];
  if (typeof GS !== 'undefined' && GS.on && GS.pos && GS.t > 0) out.push([GS.chop ? 'ch' : 'gs', v3a(GS.pos), r2y(GS.ang || 0)]);
  if (PRED.on && PRED.cruise && PRED.pos) out.push(['cm', v3a(PRED.pos), r2y(PRED.yaw || 0), r2y(PRED.pitch || 0)]);
  if (typeof DR !== 'undefined' && DR.on && DR.pos) out.push([typeof WH !== 'undefined' && WH.on ? 'wh' : 'dr', v3a(DR.pos), r2y(DR.yaw || 0)]);
  if (typeof VT !== 'undefined' && VT.on && VT.pos && VT.owner === MP.myId) out.push(['vt', v3a(VT.pos), r2y(VT.g ? VT.g.rotation.y : 0)]);
  if (typeof SW !== 'undefined') for (const run of SW.runs) if (!(run.owner instanceof Enemy) && (run.owner === MP.myId || run.owner === 'player' || !run.owner)) { let i = 0; for (const D of run.d) if (!D.dead && D.g) out.push(['sw' + (i++), v3a(D.g.position), r2y(D.g.rotation.y)]); }
  return out; }
KSFX.push(function ksSyncTick(dt) { if (!MP.active) { for (const id in KSY.ghosts) ksyDrop(id); return; }
  KSY.send -= dt; if (KSY.send <= 0) { KSY.send = 0.12; const s = ksyState(), j = JSON.stringify(s); if (s.length || KSY.last !== '[]') { netSend({ t: 'kso', o: s }); KSY.last = j; } }
  for (const id in KSY.ghosts) { const G = KSY.ghosts[id]; G.age += dt; if (G.age > 1.5) { ksyDrop(id); continue; } G.g.position.lerp(G.p, Math.min(1, dt * 10)); G.g.rotation.y = G.yaw;
    const U = G.g.userData; if (U.rotor) U.rotor.rotation.y += dt * 34; if (U.tr) U.tr.rotation.x += dt * 50; } });
function ksyMesh(k) { if (k === 'gs') { const g = makeJet(true); g.scale.setScalar(1.3); return g; } if (k === 'ch') return makeHeli(); if (k === 'vt') return makeJet(false); if (k === 'wh') return wheelsonMesh();
  if (k === 'cm') { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 2.6, 10), new THREE.MeshStandardMaterial({ color: 0xd8dcd6, roughness: 0.5 })); m.rotation.x = Math.PI / 2; g.add(m); const f = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffb040 })); f.position.z = 1.5; g.add(f); return g; }
  return droneMesh(); }
function ksyDrop(id) { const G = KSY.ghosts[id]; if (G) { if (G.g.parent) G.g.parent.remove(G.g); delete KSY.ghosts[id]; } }
function ksyRecv(d) { const pid = d.id;
  if (d.t === 'kboom') { const p = arrV3(d.p); if (!p) return; KSY.rx++; const pk = game.ksKind; game.ksKind = String(d.k || '').slice(0, 24) || null;
    try { explosion(p, clamp(num(d.r, 4), 0.5, 12), clamp(num(d.d, 100), 0, 500), pid); } catch (e) {} finally { game.ksKind = pk; KSY.rx--; } return; }
  if (d.t === 'kso') { const seen = {}; for (const a of Array.isArray(d.o) ? d.o.slice(0, 20) : []) { const k = String(a[0] || ''), p = arrV3(a[1]); if (!p || !/^(gs|ch|cm|dr|wh|vt|sw\d{1,2})$/.test(k)) continue;
      const id = pid + ':' + k; seen[id] = 1; let G = KSY.ghosts[id]; if (!G) { const g = ksyMesh(k.startsWith('sw') ? 'dr' : k); g.userData.noRec = false; g.position.copy(p); scene.add(g); G = KSY.ghosts[id] = { g, p: p.clone(), yaw: 0, age: 0 };
        const R = remotes.get(pid), foe = !(R && isAlly(PLAYER_T, R)); if (k === 'gs' || k === 'ch' || k === 'vt') showHint((foe ? 'ENEMY ' : 'FRIENDLY ') + { gs: 'GUNSHIP', ch: 'CHOPPER GUNNER', vt: 'VTOL JET' }[k] + ' OVERHEAD', foe ? '#ff6b5a' : '#7ac4ff'); }
      G.p.copy(p); G.yaw = num(a[2], 0) + (k === 'gs' ? Math.PI / 2 : 0); G.age = 0; }
    for (const id in KSY.ghosts) if (id.startsWith(pid + ':') && !seen[id]) ksyDrop(id); } }
{ const _h = handleGame; handleGame = function (d) { if (d && (d.t === 'kso' || d.t === 'kboom') && MP.active && typeof d.id === 'string' && d.id !== MP.myId) { try { ksyRecv(d); } catch (e) {} return; } return _h.apply(this, arguments); }; }
