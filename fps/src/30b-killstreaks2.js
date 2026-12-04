// ============================================================ MORE KILLSTREAKS: Care Package · Counter-UAV · Sentry Gun · Attack Dogs
Object.assign(KS_DEFS, {
  care: { n: 4, name: 'CARE PACKAGE', desc: 'Mark a spot on your tablet: a helicopter drops a crate with a random killstreak' },
  cuav: { n: 4, name: 'COUNTER-UAV', desc: 'Jams enemy radar for 30 s and cuts their call-outs' },
  sentry: { n: 5, name: 'SENTRY GUN', desc: 'Drops an automated turret where you look: 90 s, 40 m, never sleeps' },
  dogs: { n: 9, name: 'ATTACK DOGS', desc: 'Two attack dogs hunt the nearest enemies for 30 s. They can be shot.' } });
KS_ORDER.splice(1, 0, 'care', 'cuav'); KS_ORDER.splice(KS_ORDER.indexOf('air'), 0, 'sentry'); KS_ORDER.splice(KS_ORDER.indexOf('heli'), 0, 'dogs');
Object.assign(KS_ICON, {
  care: '<svg viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 10h16v10H4z"/><path d="M4 14h16M12 10v10"/><path d="M7 10 12 3l5 7" opacity=".7"/></g></svg>',
  cuav: '<svg viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="9"/><path d="M5 5l14 14"/></g></svg>',
  sentry: '<svg viewBox="0 0 24 24"><g fill="currentColor"><rect x="7" y="7" width="9" height="5" rx="1"/><rect x="16" y="8.5" width="6" height="2"/><path d="M11 12h2l3 9h-2l-2-6-2 6H8z"/></g></svg>',
  dogs: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 12l3-2 2-4 2 3h5l3 2 2 4-2 1-1 5h-2l-1-4H9l-1 4H6l-.5-5L4 14z"/></svg>' });
Object.assign(KS_FEED, { sentry: 'SENTRY GUN', dogs: 'ATTACK DOGS' });
const ksTargets = () => [...enemies.filter(e => !e.dead && !isAlly(PLAYER_T, e)), ...remoteList.filter(r => !r.dead && !isAlly(PLAYER_T, r) && r.damage)];
function ksHit(tg, dmg, kind, dir) { game.ksKind = kind; game.ownSupport = true; try { if (dir) bloodHit(tg.pos.clone().add(new V3(0, 1.2, 0)), dir.clone(), false); tg.damage(dmg, false, dir ? { x: dir.x * 2, z: dir.z * 2 } : null, 'player'); } finally { game.ksKind = null; game.ownSupport = false; } }
/* ---- activation (hooked in front of the stock handler) ---- */
const _supStart = supportStart; supportStart = function () { const id = SURV.support[0]; if (!supOn() || !player.alive || game.state !== 'play') return _supStart();
  if (id === 'cuav') { SURV.support.shift(); game.cuavT = 30; showHint('COUNTER-UAV ONLINE · ENEMY RADAR JAMMED', '#7ac4ff'); sfx.play('wave'); if (MP.active) netSend({ t: 'jam', team: mpTeamOf(PLAYER_T), by: MP.myId }); return; }
  if (id === 'sentry') { aimBasis(); const at = camera.position.clone().addScaledVector(new V3(_f.x, 0, _f.z).normalize(), 2.2); const k = world.nav.nearestFree(at.x, at.z, 3); const [x, z] = k >= 0 ? world.nav.center(k) : [at.x, at.z]; SURV.support.shift(); sentryPlace(x, TH(x, z), z); return; }
  if (id === 'dogs') { SURV.support.shift(); dogsRelease(); return; }
  return _supStart(); };
const _tabConfirm = tabletConfirm; tabletConfirm = function () { const T = SURV.tgt; if (T && T.id === 'care' && T.t >= 0.25) { SURV.support.shift(); supportCancel(); careDrop(new V3(T.x, 0, T.z)); sfx.play('pickup'); return; } return _tabConfirm(); };
/* ---- Counter-UAV: your radar goes to static when the enemy jams it; offline it cuts the bots' call-outs ---- */
const _drawRadar = drawRadar; drawRadar = function () { _drawRadar(); if (!(game.jamT > 0)) return; const g = radarCtx, S = 170, im = g.createImageData(S, S); for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 160 | 0; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 200; }
  g.save(); g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 1, 0, 7); g.clip(); g.putImageData(im, 0, 0); g.restore(); };
KSFX.push(function jamTick(dt) { game.jamT = Math.max(0, (game.jamT || 0) - dt); game.cuavT = Math.max(0, (game.cuavT || 0) - dt); });
/* ---- Care Package ---- */
/* care package: "Military crate (game ready with open system)" by Killian_Delias (CC BY 4.0, models/killstreaks/CREDITS.md) under a gored
   cargo parachute on rigging lines; a red smoke marker pops where it will land; the lid swings open when you take it */
const CRATEM = { g: null, req: false };
function crateModelLoad() { if (CRATEM.req || !window.BP_GLTF) return; CRATEM.req = true; window.BP_GLTF.load('models/killstreaks/crate.glb?v=1', g => { CRATEM.g = g; }, undefined, e => console.warn('crate model failed', e)); }
if (window.BP_GLTF) crateModelLoad(); else window.addEventListener('bp-gltf', crateModelLoad);
function makeCrate() { const crate = new THREE.Group(); let lid = null;
  if (CRATEM.g) { const m = CRATEM.g.scene.clone(true); m.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(m), sz = bb.getSize(new V3()), k = 1.25 / Math.max(sz.x, sz.z);
    m.scale.setScalar(k); m.position.set(-(bb.min.x + bb.max.x) / 2 * k, -bb.min.y * k, -(bb.min.z + bb.max.z) / 2 * k); m.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } if (!lid && /couvercle/i.test(o.name) && !o.isMesh) lid = o; }); crate.add(m);
    crate.userData.h = sz.y * k; }
  else { const box = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.8, 1.1), new THREE.MeshStandardMaterial({ color: 0x4f5a3a, roughness: 0.85 })); box.position.y = 0.4; box.castShadow = true; crate.add(box); crate.userData.h = 0.8; }
  crate.userData.lid = lid; return crate; }
let _chuteTex = null;
function chuteTex() { if (_chuteTex) return _chuteTex; const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'); for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#6f7356' : '#c9c2a4'; g.fillRect(i * 16, 0, 16, 64); } g.fillStyle = 'rgba(0,0,0,0.18)'; for (let i = 0; i < 16; i++) g.fillRect(i * 16, 0, 1, 64); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 58, 256, 6);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return _chuteTex = t; }
function makeChute(h) { const g = new THREE.Group(), R = 2.4, top = h + 4.2;
  const pts = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * 1.25; pts.push(new THREE.Vector2(Math.sin(a) * R, Math.cos(a) * R * 0.62)); }
  const can = new THREE.Mesh(new THREE.LatheGeometry(pts, 16), new THREE.MeshStandardMaterial({ map: chuteTex(), side: THREE.DoubleSide, roughness: 0.95 })); can.position.y = top - R * 0.62; can.castShadow = true; g.add(can);
  const rimY = can.position.y + Math.cos(1.25) * R * 0.62, rimR = Math.sin(1.25) * R, lp = [];
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, cx = (i % 4 < 2 ? 0.5 : -0.5), cz = (((i + 1) % 4) < 2 ? 0.5 : -0.5); lp.push(Math.cos(a) * rimR, rimY, Math.sin(a) * rimR, cx * 0.6, h + 0.05, cz * 0.6); }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x2a2a22, transparent: true, opacity: 0.8 })));
  g.userData.can = can; return g; }
function careDrop(at, foe, opt = {}) { crateModelLoad(); const y0 = TH(at.x, at.z), h = opt.ghost ? new THREE.Group() : makeHeli(), dir = opt.dir || new V3(1, 0, 0.2).normalize(), start = at.clone().addScaledVector(dir, -(opt.lead || 70)); start.y = y0 + 28; h.position.copy(start); if (opt.ghost) h.userData.ghost = true; else scene.add(h); /* opt.ghost: no helicopter — something else (the airdrop plane) carries it */
  if (!opt.quiet) showHint(foe ? 'ENEMY CARE PACKAGE INBOUND' : 'CARE PACKAGE INBOUND', foe ? '#ff6b5a' : '#ffcf6b'); let smokeT = 0, chuteFall = -1, openT = -1, t = 0, dropped = false, crate = null, chute = null, vy = 0, landed = false, hold = 0;
  const W0 = world; KSFX.push(function careTick(dt) { if (world !== W0 || game.state === 'menu' || game.state === 'mpover') { game.ksMarks = (game.ksMarks || []).filter(m => !crate || m !== crate._mk); if (crate) scene.remove(crate); if (h.parent) scene.remove(h); return false; } /* a new match / map clears it */ t += dt; if (!(openT >= 0) && (smokeT += dt) > 0.05 && t < 40) { smokeT = 0; spawnPuff(new V3(at.x + 1.3 + rand(-0.05, 0.05), TH(at.x + 1.3, at.z + 0.9) + 0.12, at.z + 0.9 + rand(-0.05, 0.05)), new V3(rand(-0.2, 0.2) + 0.25, rand(1.6, 2.6), rand(-0.2, 0.2)), 0.18, 7, rand(3.5, 5), [0.8, 0.2, 0.15], 0.32, false, 0.9); } /* red smoke marks the drop */ if (h.parent || h.userData.ghost) { h.position.addScaledVector(dir, dt * (opt.speed || 22)); h.rotation.y = Math.atan2(dir.x, dir.z); if (h.userData.rotor) h.userData.rotor.rotation.y += dt * 30; if (h.userData.tr) h.userData.tr.rotation.x += dt * 40; if (h.position.distanceTo(start) > 140) { scene.remove(h); h.userData.ghost = false; } }
    if (!dropped && h.position.distanceTo(new V3(at.x, h.position.y, at.z)) < 1.5) { dropped = true; crate = makeCrate(); chute = makeChute(crate.userData.h); crate.add(chute); sfx.play('slide', { vol: 0.5 });
      crate.position.set(at.x, h.position.y - 2, at.z); scene.add(crate); }
    if (crate && !crate._mk) { crate._mk = { x: at.x, z: at.z, col: foe ? '#ff6b5a' : '#ffcf6b', t: foe ? 'ENEMY CARE' : 'CARE' }; (game.ksMarks || (game.ksMarks = [])).push(crate._mk); }
    if (crate && !landed) { vy = Math.max(-5.5, vy - 9.8 * dt); crate.position.y += vy * dt; if (crate.position.y <= y0) { crate.position.y = y0; landed = true; chuteFall = 0; sfx.play('land', { vol: 0.8 }); debris.burst(at.x, y0 + 0.1, at.z, 14, 3, 0.62, 0.55, 0.45, 0.6, 1.2, 0, 1, 0); showHint((foe ? 'ENEMY CARE PACKAGE LANDED · STEAL IT: ' : 'CARE PACKAGE LANDED · ') + (gp.on ? 'HOLD X' : 'HOLD ' + kbKey('use')) + ' BESIDE IT TO OPEN', foe ? '#ff6b5a' : '#ffcf6b'); } }
    if (chute && chuteFall >= 0) { chuteFall += dt; const k = Math.min(1, chuteFall / 1.6); chute.position.set(k * 1.6, -k * (crate.userData.h + 2.2), k * 0.6); chute.rotation.z = -k * 1.1; chute.scale.set(1 + k * 0.3, 1 - k * 0.8, 1 + k * 0.3); if (chuteFall > 4) { crate.remove(chute); chute = null; } } /* the canopy sags and drapes off to the side */
    if (openT >= 0) { openT += dt; const L = crate.userData.lid; if (L) { L.rotation.x = -Math.min(1, openT / 0.45) * 1.9; } if (openT > 1.4) { scene.remove(crate); return false; } return; }
    if (landed) { const near = player.alive && Math.hypot(player.pos.x - at.x, player.pos.z - at.z) < 2.2; if (near) { game.crateNear = hold / 1.2; game.crateNearT = game.time; game.crateVerb = crate.rigged === 'me' ? 'RIGGED' : foe && !crate.rigged && hasPerk('eng') ? 'BOOBY-TRAP' : crate.rigged && hasPerk('eng') ? 'DEFUSE + OPEN' : 'OPEN'; } if (near && crate.rigged !== 'me' && (keys.KeyF || (gp.held && gp.held[2]))) { hold += dt; if (hold >= 1.2) { if (foe && !crate.rigged && hasPerk('eng')) { crate.rigged = 'me'; hold = 0; crate._mk.t = 'ENEMY CARE · TRAPPED'; showHint('BOOBY TRAP SET · WAIT FOR THEM TO OPEN IT', '#5dff9a'); sfx.play('beep'); return; } /* #141 Engineer: rig the enemy's crate */
          if (crate.rigged && !hasPerk('eng')) { game.ksMarks = (game.ksMarks || []).filter(m => m !== crate._mk); boobyBoom(crate, crate.rigged, player); return false; }
          const pool = ['uav', 'uav', 'cuav', 'pred', 'pred', 'sentry', 'air', 'dogs', 'heli'], got = Math.random() < 0.1 && !(game.empT > 0) ? 'jugg' : pool[Math.floor(Math.random() * pool.length)];
          game.ksMarks = (game.ksMarks || []).filter(m => m !== crate._mk); if (got === 'jugg') { juggSuit(); } else { SURV.support.unshift(got); showMsg('CARE PACKAGE', KS_DEFS[got].name, 2); } sfx.play('levelup'); sfx.play('switch'); openT = 0; return; } } else hold = Math.max(0, hold - dt * 2); /* CoD: the other side can steal it — an enemy bot that stands on it long enough cracks it open (a juggernaut crate suits them up) */
        if (!MP.active) { let thief = null; for (const e of enemies) if (!e.dead && !isAlly(PLAYER_T, e) && Math.hypot(e.pos.x - at.x, e.pos.z - at.z) < 2.2) { thief = e; break; }
          if (crate.rigged && crate.rigged !== 'me') thief = null; /* they left it as bait */ crate.stealT = thief ? (crate.stealT || 0) + dt : 0; if (thief && crate.stealT > 1.6) { if (crate.rigged === 'me') { game.ksMarks = (game.ksMarks || []).filter(m => m !== crate._mk); boobyBoom(crate, 'me', thief); return false; }
            if (!foe && !crate.rigTried) { crate.rigTried = true; if (Math.random() < 0.35) { crate.rigged = thief; crate.stealT = 0; return; } } /* an enemy may booby-trap your crate instead of stealing it */ game.ksMarks = (game.ksMarks || []).filter(m => m !== crate._mk); openT = 0; sfx.play('switch', spatial(crate.position));
            if (Math.random() < 0.25) botJugg(thief); else { showHint((foe ? 'ENEMY CARE PACKAGE OPENED · ' : 'CARE PACKAGE STOLEN · ') + String(thief.name || 'ENEMY').toUpperCase(), '#ff6b5a'); const k0 = thief.lifeK; thief.lifeK = [4, 4, 6, 10][Math.floor(Math.random() * 4)]; try { botStreak(thief); } catch (e) {} thief.lifeK = k0; } return; } } if (t > 90) { game.ksMarks = (game.ksMarks || []).filter(m => m !== crate._mk); scene.remove(crate); return false; } }
    if (t > 120) { if (crate) scene.remove(crate); if (h.parent) scene.remove(h); return false; } }); }
/* ---- Sentry Gun ---- */
/* sentry gun: "Basic Machine Gun Turret - Viper" by Bardo Computing (CC BY 4.0, models/killstreaks/CREDITS.md); its firing arm turns on the column */
const SENTRYM = { g: null, req: false };
function sentryModelLoad() { if (SENTRYM.req || !window.BP_GLTF) return; SENTRYM.req = true; window.BP_GLTF.load('models/killstreaks/sentry.glb?v=1', g => { SENTRYM.g = g; }, undefined, e => console.warn('sentry model failed', e)); }
if (window.BP_GLTF) sentryModelLoad(); else window.addEventListener('bp-gltf', sentryModelLoad);
function sentryReal(g, head, fl) { const SM = SENTRYM.g; if (!SM) return; const HEAD = /^(Barrel|Damper|Fillet|Plate|Platform|Sensor|Spring|HingeJoint)/;
  for (const c of g.children) if (c !== head) c.visible = false; for (const c of head.children) if (c !== fl) c.visible = false;
  const m = SM.scene.clone(true); m.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(m), sz = bb.getSize(new V3()), k = 1.25 / sz.y;
  m.scale.setScalar(k); m.position.set(-(bb.min.x + bb.max.x) / 2 * k, -bb.min.y * k, -(bb.min.z + bb.max.z) / 2 * k); g.add(m); g.updateMatrixWorld(true);
  const parts = []; m.traverse(o => { if (HEAD.test(o.name) && !(o.parent && HEAD.test(o.parent.name))) parts.push(o); }); for (const o of parts) head.attach(o);
  const br = parts.find(o => /^Barrel/.test(o.name)); if (br) { const b2 = new THREE.Box3().setFromObject(br), tip = new V3((b2.min.x + b2.max.x) / 2, (b2.min.y + b2.max.y) / 2, b2.max.z); head.worldToLocal(tip); fl.position.copy(tip); fl.scale.setScalar(0.8); }
  m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); }
function sentryPlace(x, y, z) { sentryModelLoad(); const g = new THREE.Group(), dark = new THREE.MeshStandardMaterial({ color: 0x3a3f36, roughness: 0.6, metalness: 0.5 }), steel = new THREE.MeshStandardMaterial({ color: 0x23262a, roughness: 0.4, metalness: 0.8 });
  for (let i = 0; i < 3; i++) { const a = i * 2.094, leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.95, 6), steel); leg.position.set(Math.sin(a) * 0.28, 0.42, Math.cos(a) * 0.28); leg.rotation.set(Math.cos(a) * 0.55, 0, -Math.sin(a) * 0.55); g.add(leg); }
  const head = new THREE.Group(); head.position.y = 0.95; g.add(head); const body = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.28, 0.5), dark); head.add(body); const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.6, 8), steel); bar.rotation.x = Math.PI / 2; bar.position.set(0, 0.03, 0.5); head.add(bar);
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.22), dark); box.position.set(0.24, -0.04, 0); head.add(box); const fl = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffc060 })); fl.position.set(0, 0.03, 0.85); fl.visible = false; head.add(fl);
  sentryReal(g, head, fl);
  g.position.set(x, y, z); g.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(g); showHint('SENTRY GUN DEPLOYED', '#7ac4ff'); sfx.play('pickup');
  let t = 90, cd = 0, tgt = null, scanT = 0, yaw = 0; const eye = new V3(), mk = { x, z, col: '#7ac4ff', t: 'SENTRY' }; (game.ksMarks || (game.ksMarks = [])).push(mk);
  KSFX.push(function sentryTick(dt) { t -= dt; if (t <= 0 || game.state === 'menu') { game.ksMarks = (game.ksMarks || []).filter(m => m !== mk); scene.remove(g); return false; } cd -= dt; scanT -= dt; eye.set(x, y + 1.0, z);
    if (scanT <= 0) { scanT = 0.25; tgt = null; let best = 40; for (const e of ksTargets()) { const d = e.pos.distanceTo(eye); if (d < best && los(eye.x, eye.y, eye.z, e.pos.x, e.pos.y + 1.2, e.pos.z)) { best = d; tgt = e; } } }
    const want = tgt ? Math.atan2(tgt.pos.x - x, tgt.pos.z - z) : yaw + Math.sin(game.time * 0.6) * 0.02; yaw += clamp(angDiff(yaw, want), -dt * 4, dt * 4); head.rotation.y = yaw; fl.visible = false;
    if (tgt && Math.abs(angDiff(yaw, want)) < 0.1 && cd <= 0) { cd = 0.11; fl.visible = true; const to = new V3(tgt.pos.x + rand(-0.2, 0.2), tgt.pos.y + rand(0.9, 1.5), tgt.pos.z + rand(-0.2, 0.2)), from = head.localToWorld(new V3(0, 0.03, 0.85)); spawnTracer(from, to, 0xffd27a, 900, 0.014);
      sfx.gun('lmg', { dist: from.distanceTo(camera.position), pos: { x: from.x, y: from.y, z: from.z }, vol: 0.7 }); if (Math.random() < 0.55) ksHit(tgt, 16, 'sentry', to.clone().sub(from).normalize()); if (tgt.dead) tgt = null; } }); }
/* ---- Attack Dogs ---- a real animated pit bull ("PitBull" by Joseph.AD, CC BY 4.0, models/dogs/CREDITS.md). Balance (CoD-like, they used to be
   three invulnerable 9 m/s one-bite killers for 45 s): two dogs for 30 s at a hard run (7.4 m/s, a sprinting player is ~7.8), 70 HP each so a
   few rounds drop them, a lunge with a bark you can hear coming, then a 100-damage bite at most every 1.2 s; bots they go for shoot back. */
const DOGM = { g: null, req: false, list: [] };
function dogModelLoad() { if (DOGM.req || !window.BP_GLTF) return; DOGM.req = true; window.BP_GLTF.load('models/dogs/pitbull.glb?v=1', g => { DOGM.g = g; }, undefined, e => console.warn('dog model failed', e)); }
if (window.BP_GLTF) dogModelLoad(); else window.addEventListener('bp-gltf', dogModelLoad);
function makeDogReal() { const SU = window.BP_SkeletonUtils; if (!DOGM.g || !SU) return null;
  const root = SU.clone(DOGM.g.scene), g = new THREE.Group(); g.add(root); root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  const mixer = new THREE.AnimationMixer(root), act = {}; for (const c of DOGM.g.animations) act[c.name] = mixer.clipAction(c);
  if (act.idle) act.idle.play(); mixer.update(0); root.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(root), sz = bb.getSize(new V3());
  const k = 0.62 / Math.max(0.01, sz.y); root.scale.setScalar(k); root.position.y = -bb.min.y * k; /* ~0.62 m tall at the head */
  if (sz.x > sz.z) root.rotation.y = -Math.PI / 2; /* the body runs along +z (forward) */
  g.userData.mixer = mixer; g.userData.act = act; g.userData.cur = 'idle'; return g; }
function dogPlay(g, name, once) { const U = g.userData, A = U.act; if (!A || !A[name] || U.cur === name) return; const a = A[name], b = A[U.cur]; a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat); a.clampWhenFinished = !!once; a.play(); if (b) a.crossFadeFrom(b, 0.15, false); U.cur = name; }
function dogShot(o, d, maxT, dmg) { /* your rounds hit dogs (a 0.35 m sphere round the chest) */
  for (const D of DOGM.list) { if (D.dead) continue; const P = D.g.position, cx = P.x - o.x, cy = P.y + 0.4 - o.y, cz = P.z - o.z, t = cx * d.x + cy * d.y + cz * d.z; if (t < 0 || t > maxT) continue;
    const px = cx - d.x * t, py = cy - d.y * t, pz = cz - d.z * t; if (px * px + py * py + pz * pz < 0.12) { if (D.mine) return; D.hp -= dmg; hitMarker(D.hp <= 0, false); if (D.hp <= 0) dogDie(D); return; } } }
function dogDie(D) { if (D.dead) return; D.dead = true; D.deadT = 0; if (D.g.userData.act) dogPlay(D.g, 'die', true); const sp = spatial(D.g.position); sfx.voice && sfx.voice('pain', { pos: sp.pos, vol: sp.vol * 1.2, pitch: 210 }); }
function makeDog() { return makeDogReal() || makeDogBox(); }
function makeDogBox() { const g = new THREE.Group(), fur = new THREE.MeshStandardMaterial({ color: 0x3b2e22, roughness: 0.9 }), tan = new THREE.MeshStandardMaterial({ color: 0x8a6a44, roughness: 0.9 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry ? new THREE.CapsuleGeometry(0.17, 0.55, 4, 8) : new THREE.CylinderGeometry(0.17, 0.17, 0.85, 8), fur); body.rotation.x = Math.PI / 2; body.position.y = 0.55; g.add(body);
  const head = new THREE.Group(); head.position.set(0, 0.72, 0.5); g.add(head); const sk = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.24), fur); head.add(sk); const sn = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.18), tan); sn.position.set(0, -0.04, 0.18); head.add(sn);
  for (const sd of [-1, 1]) { const ear = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 4), fur); ear.position.set(sd * 0.07, 0.15, -0.03); head.add(ear); }
  const legs = []; for (const [lx, lz] of [[-0.11, 0.3], [0.11, 0.3], [-0.11, -0.3], [0.11, -0.3]]) { const L = new THREE.Group(); L.position.set(lx, 0.5, lz); const m = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.5, 0.08), lz > 0 ? tan : fur); m.position.y = -0.25; L.add(m); g.add(L); legs.push(L); }
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.035, 0.32, 5), fur); tail.position.set(0, 0.68, -0.52); tail.rotation.x = -0.8; g.add(tail); g.userData.legs = legs; g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g; }
function dogsRelease() { showHint('ATTACK DOGS RELEASED', '#ffcf6b'); sfx.play('wave'); dogModelLoad(); for (let i = 0; i < 2; i++) { const g = makeDog(), a = i * 2.6, k = world.nav.nearestFree(player.pos.x + Math.cos(a) * 1.5, player.pos.z + Math.sin(a) * 1.5, 3), [x, z] = k >= 0 ? world.nav.center(k) : [player.pos.x, player.pos.z];
    g.position.set(x, TH(x, z), z); scene.add(g); const D = { g, hp: 70, dead: false, mine: true }; DOGM.list.push(D); let t = 30, tgt = null, path = null, pi = 0, rp = 0, gait = Math.random() * 6, bite = 0, lunge = 0, barkT = rand(1, 3);
    KSFX.push(function dogTick(dt) { const U = g.userData; if (U.mixer) U.mixer.update(dt);
      if (D.dead) { D.deadT += dt; if (D.deadT > 3 || game.state === 'menu') { scene.remove(g); DOGM.list.splice(DOGM.list.indexOf(D), 1); return false; } return; }
      t -= dt; if (t <= 0 || game.state === 'menu') { scene.remove(g); DOGM.list.splice(DOGM.list.indexOf(D), 1); return false; } rp -= dt; bite -= dt; barkT -= dt; const P = g.position;
      if (!tgt || tgt.dead || rp <= 0) { if (!tgt || tgt.dead) { tgt = null; let best = 1e9; for (const e of ksTargets()) { const d = e.pos.distanceTo(P); if (d < best) { best = d; tgt = e; } } } rp = 0.6; path = tgt ? world.nav.pathTo(P.x, P.y, P.z, tgt.pos.x, tgt.pos.y, tgt.pos.z) : null; pi = 0; }
      if (!tgt) { if (U.act) dogPlay(g, 'idle'); return; } const d = Math.hypot(tgt.pos.x - P.x, tgt.pos.z - P.z); let gx = tgt.pos.x, gz = tgt.pos.z;
      if (tgt instanceof Enemy && !tgt.dead && d < 9 && los(tgt.pos.x, tgt.pos.y + 1.4, tgt.pos.z, P.x, P.y + 0.4, P.z)) { D.hp -= 22 * dt; if (D.hp <= 0) { dogDie(D); return; } } /* the bot it's after shoots back */
      if (barkT <= 0) { barkT = rand(1.5, 3.5); const sp = spatial(P); sfx.voice && sfx.voice('hurt', { pos: sp.pos, vol: sp.vol * 0.9, pitch: 230 }); }
      if (d > 2 && path && path.length) { while (pi < path.length - 1) { const q = path[pi], qx = q.x ?? q[0], qz = q.z ?? q[2]; if (Math.hypot(qx - P.x, qz - P.z) < 0.8) pi++; else break; } const q = path[Math.min(pi, path.length - 1)]; gx = q.x ?? q[0]; gz = q.z ?? q[2]; }
      const dx = gx - P.x, dz = gz - P.z, l = Math.hypot(dx, dz) || 1, sp = lunge > 0 ? 9 : d < 1.2 ? 0 : 7.4; P.x += dx / l * sp * dt; P.z += dz / l * sp * dt; P.y = damp(P.y, TH(P.x, P.z), 12, dt); g.rotation.y = Math.atan2(dx, dz);
      if (U.act) dogPlay(g, lunge > 0 ? 'bark' : sp ? 'run' : 'idle'); else { gait += dt * (sp ? 16 : 3); U.legs.forEach((L, i) => { L.rotation.x = Math.sin(gait + (i % 2 ? Math.PI : 0) + (i > 1 ? 0.6 : 0)) * (sp ? 0.8 : 0.1); }); }
      if (lunge > 0) { lunge -= dt; if (lunge <= 0 && d < 1.7) { bite = 1.2; ksHit(tgt, 100, 'dogs', new V3(dx / l, 0, dz / l)); } }
      else if (d < 2.4 && bite <= 0) { lunge = 0.35; const s2 = spatial(P); sfx.voice && sfx.voice('pain', { pos: s2.pos, vol: s2.vol * 0.8, pitch: 190 }); } }); } }
/* ---- bots call killstreaks too (bot matches): a bot on a 4-kill life streak calls a UAV, at 6 an airstrike. An enemy UAV flies over and sends its
   side after you; an enemy airstrike is aimed where you are; a teammate's UAV lights up your minimap like your own. ---- */
const EUAVS = []; /* enemy UAVs in the sky: the player can shoot them down */
function botStreak(e) { if (MP.active || game.mode !== 'botdm' || !e || e.dead || BD.mode === 'gun' || BD.mode === 'inf' || BD.mode === 'gf' || BD.mode === 'oitc' || BD.mode === 'sharp' || BD.mode === 'aon' || BD.mode === 'sns' || BD.mode === 'hpot' || BD.mode === 'jugg' || BD.mode === 'prop') return; const n = e.lifeK || 0, foe = !isAlly(PLAYER_T, e);
  if (n === 4) { if (!foe) { game.uavT = Math.max(game.uavT || 0, 30); showHint('FRIENDLY UAV ONLINE · ' + String(e.name || '').toUpperCase(), '#7ac4ff'); return; }
    showHint('ENEMY UAV SPOTTED', '#ff6b5a'); let t = 30, a = Math.random() * 6.28, sweep = 0; const g = makeUAV(); g.scale.setScalar(1.6); scene.add(g); const uo = { g, hp: 450, dead: false }; EUAVS.push(uo);
    KSFX.push(function eUavTick(dt) { t -= dt; if (uo.dead) { try { spawnBoom(g.position.clone(), 1.6); } catch (er) {} scene.remove(g); EUAVS.splice(EUAVS.indexOf(uo), 1); return false; } if (t <= 0 || game.state === 'menu' || !world || game.empFoeT > 0) { EUAVS.splice(EUAVS.indexOf(uo), 1); if (game.empFoeT > 0 && t > 0) showHint('ENEMY UAV DOWN', '#7ac4ff'); scene.remove(g); return false; } const [x0, z0, x1, z1] = world.L.bounds, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, R = Math.max(40, Math.min(x1 - x0, z1 - z0) * 0.45); a -= dt * 14 / R;
      g.position.set(cx + Math.cos(a) * R, 92, cz + Math.sin(a) * R); g.rotation.set(0, Math.atan2(Math.sin(a), -Math.cos(a)), 0); g.rotateZ(-0.22); g.userData.prop.rotation.z += dt * 60; g.userData.lt.visible = (game.time % 1.2) < 0.12;
      if ((sweep -= dt) <= 0) { sweep = 3; if (player.alive && !hasPerk('ghost')) for (const b of enemies) if (!b.dead && !isAlly(PLAYER_T, b) && !(b.visible && b.target) && Math.random() < 0.6) b.investigate = player.pos.clone(); } }); /* every sweep their side learns where you are */
    return; }
  if (foe && game.empFoeT > 0) return; /* your EMP has their side offline */
  if (n === 5 && Math.random() < 0.4) { try { if (botBombDrone(e)) return; } catch (er) {} } /* some 5-kill lives send a bomb drone */
  if (n === 6 && Math.random() < 0.5) { try { if (botMortar(e)) return; } catch (er) {} } /* some 6-kill lives bring a mortar strike */
  if (n === 7) { try { botCluster(e); } catch (er) {} return; }
  if (n === 15 && Math.random() < 0.4) { try { swarmStart(e); return; } catch (er) {} } /* some 15-kill lives send a swarm */
  if (n === 8 && Math.random() < 0.35) { try { if (botAirdrop(e)) return; } catch (er) {} } /* some 8-kill lives call an emergency airdrop */
  if (n === 12) { if (!foe || Math.random() < 0.5) { try { if (botWP(e)) return; } catch (er) {} } if (foe) empHit(e.name); return; }
  if (n === 10) { try { botJugg(e); } catch (er) {} return; }
  if (n === 6 && foe && player.alive) { const at = player.pos.clone().add(new V3(rand(-4, 4), 0, rand(-4, 4))); callAirstrike(at, 'air', e, null, new V3(Math.sin(rand(0, 6.28)), 0, Math.cos(rand(0, 6.28)))); } }
