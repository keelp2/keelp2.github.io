// ---- CAPTURE THE FLAG (CoD): each side's flag stands at its base. Run over the enemy flag to take it and carry it to your own flag to
//      score — your flag has to be home. A carrier who dies drops it; it returns after 30 s or the moment a defender touches it.
//      First to 3 captures. Bots split into attackers, escorts and defenders, and the carrier runs it home.
const CTF_RET = 30;
const ctfOn = () => !MP.active && game.mode === 'botdm' && BD.mode === 'ctf';
function ctfMakeFlag(team) { const col = objColor(team), g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 2.6, 8), new THREE.MeshStandardMaterial({ color: 0x8a8a8a, metalness: 0.8, roughness: 0.4 })); pole.position.y = 1.3; g.add(pole);
  const clothM = new THREE.MeshStandardMaterial({ color: col, side: THREE.DoubleSide, roughness: 0.9, emissive: col, emissiveIntensity: 0.25 }), cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.72, 10, 3), clothM); cloth.position.x = 0.6; const piv = new THREE.Group(); piv.position.y = 2.22; piv.add(cloth); g.add(piv);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), pole.material); tip.position.y = 2.64; g.add(tip); g.userData.cloth = piv; g.userData.mesh = cloth; return g; }
function ctfInit() { const L = world.L, nav = world.nav, ts = L.teamSpawns || [[[L.bounds[0] + 8, 0]], [[L.bounds[2] - 8, 0]]], cen = a => a.reduce((s, p) => [s[0] + p[0] / a.length, s[1] + p[1] / a.length], [0, 0]), s = [cen(ts[0]), cen(ts[1])];
  const flags = [0, 1].map(t => { const o = s[1 - t], f = 0.12; let x = lerp(s[t][0], o[0], f), z = lerp(s[t][1], o[1], f); const k = nav.nearestFree(x, z, 10); if (k >= 0) [x, z] = nav.center(k); const y = TH(x, z) + 0.02, home = new V3(x, y, z);
    const base = new THREE.Group(); base.position.copy(home); const ringM = new THREE.MeshBasicMaterial({ color: objColor(t), transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }), ring = new THREE.Mesh(new THREE.RingGeometry(1.7, 2.0, 40), ringM); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; base.add(ring);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.12, 16), new THREE.MeshStandardMaterial({ color: 0x3a3a3a, roughness: 0.8 })); pad.position.y = 0.06; base.add(pad);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 14, 16, 1, true), new THREE.MeshBasicMaterial({ color: objColor(t), transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); beam.position.y = 7; base.add(beam); OBJ.group.add(base);
    const g = ctfMakeFlag(t); g.position.copy(home); OBJ.group.add(g); return { team: t, home, base, g, pos: home.clone(), carrier: null, dropT: 0, home0: true }; });
  OBJ.ctf = { flags, msgT: 0 }; }
const ctfHome = F => !F.carrier && F.pos.distanceTo(F.home) < 0.5;
const ctfTeam = c => (c === 'me' ? 0 : c.team);
const ctfName = c => (c === 'me' ? 'YOU' : String(c.name || 'BOT').toUpperCase());
function ctfReset(F) { F.carrier = null; F.dropT = 0; F.pos.copy(F.home); }
function ctfTick(dt) { const C = OBJ.ctf; if (!C) return;
  for (const F of C.flags) { const mine = F.team === 0;
    if (F.carrier) { const c = F.carrier, alive = c === 'me' ? player.alive : !c.dead;
      if (!alive) { const p = c === 'me' ? player.pos : c.pos; F.pos.set(p.x, TH(p.x, p.z) + 0.02, p.z); F.carrier = null; F.dropT = CTF_RET; showMsg(mine ? 'YOUR FLAG WAS DROPPED' : 'ENEMY FLAG DROPPED', '', 1.2); sfx.play(mine ? 'levelup' : 'wave'); }
      else { const p = c === 'me' ? player.pos : c.pos; F.pos.set(p.x, p.y + (c === 'me' ? 0.2 : 0.9), p.z);
        const own = C.flags[ctfTeam(c)]; if (ctfHome(own) && Math.hypot(p.x - own.home.x, p.z - own.home.z) < 2 && Math.abs(p.y - own.home.y) < 3) { /* captured */
          const t = ctfTeam(c); BD.teamKills[t]++; ctfReset(F); showMsg(t === 0 ? 'FLAG CAPTURED' : 'ENEMY CAPTURED YOUR FLAG', `${ctfName(c)} · ${BD.teamKills[0]} – ${BD.teamKills[1]}`, 2); sfx.play(t === 0 ? 'levelup' : 'wave');
          if (c === 'me') { try { gainXP(50, 'CAPTURE'); } catch (e) {} } checkBotEnd(); } } }
    else { let toucher = null; if (player.alive && Math.hypot(player.pos.x - F.pos.x, player.pos.z - F.pos.z) < 1.6 && Math.abs(player.pos.y - F.pos.y) < 2.5) toucher = 'me';
      if (!toucher) for (const e of enemies) if (!e.dead && e.bot && e.team >= 0 && Math.hypot(e.pos.x - F.pos.x, e.pos.z - F.pos.z) < 1.6 && Math.abs(e.pos.y - F.pos.y) < 2.5) { toucher = e; break; }
      if (toucher) { const t = ctfTeam(toucher);
        if (t !== F.team) { F.carrier = toucher; F.dropT = 0; showMsg(toucher === 'me' ? 'YOU HAVE THE ENEMY FLAG' : mine ? 'ENEMY HAS YOUR FLAG' : 'FRIENDLY HAS THE ENEMY FLAG', toucher === 'me' ? 'Bring it to your flag' : ctfName(toucher), 1.6); sfx.play(mine ? 'wave' : 'levelup'); if (toucher === 'me') { try { gainXP(10); } catch (e) {} } }
        else if (!ctfHome(F)) { ctfReset(F); showMsg(mine ? 'FLAG RETURNED' : 'ENEMY FLAG RETURNED', ctfName(toucher), 1.2); sfx.play('switch'); if (toucher === 'me') { try { gainXP(10); } catch (e) {} } } }
      if (F.dropT > 0 && !F.carrier) { F.dropT -= dt; if (F.dropT <= 0) { ctfReset(F); showMsg(mine ? 'YOUR FLAG RETURNED' : 'ENEMY FLAG RETURNED', '', 1); } } }
    F.g.position.copy(F.pos); F.g.visible = !(F.carrier === 'me' && !thirdP()); const sc = F.carrier ? 0.6 : 1; F.g.scale.setScalar(sc); const cl = F.g.userData.cloth; cl.rotation.y = Math.atan2(camera.position.x - F.pos.x, camera.position.z - F.pos.z) + Math.sin(game.time * 1.7 + F.team) * 0.45; const pa = F.g.userData.mesh.geometry.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i) + 0.575; pa.setZ(i, Math.sin(x * 5 - game.time * 7) * 0.09 * x); } pa.needsUpdate = true; }
  C.steerT = (C.steerT || 0) - dt; if (C.steerT <= 0) { C.steerT = 0.6; for (const F of C.flags) if (F.carrier && F.carrier !== 'me') { const e = F.carrier, h = C.flags[e.team].home; e.investigate = null; objGo(e, objSpot(h.x, h.y, h.z, 0, 1), 0); } } }
function thirdP() { return settings.view === 'third'; }
/* bot brains: carrier runs home (above); attackers go for the enemy flag (or escort a friendly carrier); defenders hold home;
   everyone near hunts an enemy carrier or returns a dropped flag */
function ctfSteer(e) { const C = OBJ.ctf; if (!C) return; const own = C.flags[e.team], foe = C.flags[1 - e.team]; if (foe.carrier === e) return;
  if (!e.ctfRole) { const mates = enemies.filter(o => o.bot && o.team === e.team && o.ctfRole), nd = mates.filter(o => o.ctfRole === 'def').length; e.ctfRole = nd < Math.max(1, Math.round((mates.length + 1) * 0.3)) ? 'def' : Math.random() < 0.7 ? 'att' : 'esc'; }
  const d = p => Math.hypot(p.x - e.pos.x, p.z - e.pos.z);
  if (own.carrier) { const c = own.carrier, p = c === 'me' ? player.pos : c.pos; if (e.ctfRole !== 'def' || d(p) < 30) { e.investigate = p.clone(); e.repathT = 0; return; } }
  if (!own.carrier && !ctfHome(own) && d(own.pos) < 40) { objGo(e, objSpot(own.pos.x, own.pos.y, own.pos.z, 0, 0.8), 0); return; }
  if (e.ctfRole === 'def') { const onIt = e.roam && Math.hypot(e.roam.x - own.home.x, e.roam.z - own.home.z) < 10; if (!onIt || (!(e.holdT > 0) && Math.random() < 0.3)) objGo(e, objSpot(own.home.x, own.home.y, own.home.z, 3, 9), rand(6, 12), true); return; }
  if (foe.carrier && foe.carrier !== 'me' && foe.carrier.team === e.team) { const p = foe.carrier.pos; objGo(e, objSpot(p.x, p.y, p.z, 2, 5), 0); return; } /* escort */
  if (foe.carrier === 'me') { const p = player.pos; if (d(p) > 8) objGo(e, objSpot(p.x, p.y, p.z, 2, 6), 0); return; }
  const p = foe.pos; if (!e.roam || Math.hypot(e.roam.x - p.x, e.roam.z - p.z) > 2.5) objGo(e, e.ctfRole === 'esc' ? objSpot(p.x, p.y, p.z, 4, 10) : objSpot(p.x, p.y, p.z, 0, 0.8), 0); }
function ctfHud(h) { const C = OBJ.ctf; if (!C) return; const st = F => F.carrier ? (F.carrier === 'me' ? 'YOU HAVE IT' : 'TAKEN · ' + ctfName(F.carrier)) : ctfHome(F) ? 'HOME' : 'DROPPED · ' + Math.ceil(F.dropT);
  const html = `<span class="of sd" style="width:auto;padding:0 10px;border-radius:8px;border-color:#3fa7ff;color:#3fa7ff">YOUR FLAG · ${st(C.flags[0])}</span> <span class="of sd" style="width:auto;padding:0 10px;border-radius:8px;border-color:#ff5a5a;color:#ff5a5a">ENEMY FLAG · ${st(C.flags[1])}</span>`; if (h._h !== html) { h._h = html; h.innerHTML = html; } }
function ctfWpts(add) { const C = OBJ.ctf; if (!C || !ctfOn()) return; const [own, foe] = C.flags;
  if (foe.carrier === 'me') add('ctfcap', own.home.x, own.home.y + 2.4, own.home.z, ctfHome(own) ? 'CAPTURE' : 'FLAG AWAY', '#3fa7ff', 2);
  else add('ctff1', foe.pos.x, foe.pos.y + (foe.carrier ? 1.6 : 2.9), foe.pos.z, foe.carrier ? 'ESCORT' : 'TAKE', '#ff5a5a', 0);
  if (!ctfHome(own)) add('ctff0', own.pos.x, own.pos.y + (own.carrier ? 1.6 : 2.9), own.pos.z, own.carrier ? 'KILL' : 'RETURN', '#3fa7ff', 0); else if (foe.carrier !== 'me') add('ctff0', own.home.x, own.home.y + 2.9, own.home.z, 'DEFEND', '#3fa7ff', 2); }
function ctfRadar(zone) { const C = OBJ.ctf; if (!C || !ctfOn()) return; for (const F of C.flags) zone(F.pos.x, F.pos.z, F.carrier ? 1.2 : 2, F.team === 0 ? '#3fa7ff' : '#ff5a5a', F.team === 0 ? 'F' : 'E', 0, '#fff'); }
if (window.__bpDebug) window.__bpDbgBots = () => { const C = OBJ.ctf; return { flags: C ? C.flags.map(F => [+F.pos.x.toFixed(1), +F.pos.z.toFixed(1)]) : null, bots: enemies.filter(e => e.bot).map(e => ({ t: e.team, r: e.ctfRole, st: e.state, dead: e.dead, p: [+e.pos.x.toFixed(1), +e.pos.z.toFixed(1)], roam: e.roam ? [+e.roam.x.toFixed(1), +e.roam.z.toFixed(1)] : null, inv: !!e.investigate, tgt: !!e.target, vis: !!e.visible })) }; };
