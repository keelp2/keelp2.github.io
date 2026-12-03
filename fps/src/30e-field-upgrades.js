// ---- FIELD UPGRADES (CoD MW-style): a fourth loadout pick that charges over time (faster with kills), used with T / D-pad left.
//      TROPHY SYSTEM shoots down incoming throwables and rockets; MUNITIONS BOX refills ammo and a lethal; DEPLOYABLE COVER is a
//      waist-high ballistic barricade.
const FIELD = {
  trophy: { name: 'TROPHY SYSTEM', short: 'TROPHY', desc: 'Plant it: zaps up to 3 enemy grenades, knives or rockets that come within 9 m. Lasts 40 s.', charge: 80 },
  ammo: { name: 'MUNITIONS BOX', short: 'MUNITIONS', desc: 'Drop a crate of ammo: walk up to it to refill your guns and one lethal. Lasts 60 s.', charge: 90 },
  tac: { name: 'TACTICAL INSERTION', short: 'TAC INSERT', desc: 'Plant a flare at your feet: your next respawn is right there. An enemy who walks over it stamps it out.', charge: 50 },
  cover: { name: 'DEPLOYABLE COVER', short: 'COVER', desc: 'Throw down a waist-high ballistic barricade that stops bullets. Lasts 60 s.', charge: 75 },
};
const FU = { c: 0.35, items: [] };
const fieldOf = (lo = getLO()) => FIELD[lo.field] ? lo.field : 'trophy';
const fieldOn = () => game.state === 'play' && player.alive && game.mode !== 'survival' && !(game.mode === 'botdm' && (BD.mode === 'gf' || BD.mode === 'oitc' || BD.mode === 'aon' || BD.mode === 'sns' || BD.mode === 'prop'));
function fieldReset() { FU.c = 0.35; for (const it of FU.items) fieldRemove(it); FU.items.length = 0; }
function fieldKill() { FU.c = Math.min(1, FU.c + 0.07); }
function fieldMesh(kind) { const g = new THREE.Group(), M = (c, m = 0.4, r = 0.6) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r }), add = (geo, mat, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  if (kind === 'trophy') { const od = M(0x4a5038, 0.2, 0.7), st = M(0x8a8e92, 0.8, 0.35); for (let k = 0; k < 3; k++) { const a = k / 3 * 6.283, l = add(new THREE.CylinderGeometry(0.015, 0.015, 0.42, 6), st, Math.cos(a) * 0.12, 0.18, Math.sin(a) * 0.12); l.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45); }
    add(new THREE.CylinderGeometry(0.11, 0.13, 0.16, 12), od, 0, 0.42, 0); const dome = add(new THREE.SphereGeometry(0.1, 14, 8, 0, 6.283, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x223040, metalness: 0.3, roughness: 0.15, emissive: 0x00ff66, emissiveIntensity: 0.25 }), 0, 0.5, 0); g.userData.dome = dome; }
  else if (kind === 'ammo') { const od = M(0x4f5a3a, 0.1, 0.8), st = M(0x2a2a2a, 0.6, 0.5); add(new THREE.BoxGeometry(0.9, 0.45, 0.5), od, 0, 0.225, 0); add(new THREE.BoxGeometry(0.92, 0.05, 0.52), st, 0, 0.47, 0); for (const x of [-0.3, 0.3]) add(new THREE.BoxGeometry(0.12, 0.03, 0.2), st, x, 0.5, 0);
    const lab = add(new THREE.PlaneGeometry(0.4, 0.16), new THREE.MeshBasicMaterial({ color: 0xffcf3a }), 0, 0.26, 0.252); lab.castShadow = false; }
  else if (kind === 'tac') { const bd = M(0x2b2d2a, 0.3, 0.7); add(new THREE.CylinderGeometry(0.05, 0.06, 0.28, 10), bd, 0, 0.14, 0); add(new THREE.BoxGeometry(0.14, 0.03, 0.04), bd, 0, 0.015, 0);
    const cap = add(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshStandardMaterial({ color: 0x501010, emissive: 0xff2a1a, emissiveIntensity: 1.6, roughness: 0.4 }), 0, 0.31, 0); cap.castShadow = false; g.userData.dome = cap;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xff3a22, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, map: _glowTex() })); halo.scale.setScalar(0.7); halo.position.y = 0.31; g.add(halo); g.userData.halo = halo; }
  else { const pl = M(0x5a5f50, 0.5, 0.55), dk = M(0x2c2e28, 0.6, 0.5); add(new THREE.BoxGeometry(1.8, 1.05, 0.12), pl, 0, 0.62, 0); for (const x of [-0.75, 0.75]) add(new THREE.BoxGeometry(0.1, 0.12, 0.6), dk, x, 0.06, 0.1); add(new THREE.BoxGeometry(1.8, 0.08, 0.14), dk, 0, 1.14, 0);
    add(new THREE.BoxGeometry(0.3, 0.12, 0.13), new THREE.MeshStandardMaterial({ color: 0x9ab0c0, metalness: 0.2, roughness: 0.1 }), -0.4, 0.98, 0); }
  return g; }
function fieldUse() { if (!fieldOn()) return; const k = fieldOf(); if (FU.c < 1) { showHint(FIELD[k].short + ' CHARGING · ' + Math.floor(FU.c * 100) + '%', '#ffcf6b'); return; }
  const fd = k === 'tac' ? 0.5 : 1.6, fx0 = -Math.sin(player.yaw), fz0 = -Math.cos(player.yaw), x = player.pos.x + fx0 * fd, z = player.pos.z + fz0 * fd, y = player.pos.y;
  if (k === 'tac') for (let i = FU.items.length - 1; i >= 0; i--) if (FU.items[i].kind === 'tac') { fieldRemove(FU.items[i]); FU.items.splice(i, 1); }
  if (k === 'tac' && ((game.mode === 'botdm' && (BD.mode === 'sd' || BD.mode === 'hq')) || (MP.active && (MP.mode === 'sd' || MP.mode === 'hq')))) { showHint('NO RESPAWNS IN THIS MODE', '#ff6b5a'); return; }
  if (pointInBox(x, y + 0.6, z, k === 'cover' ? 0.5 : 0.25)) { showHint('NO ROOM TO DEPLOY HERE', '#ff6b5a'); return; }
  FU.c = 0; fieldPlace(k, x, y, z, player.yaw, null); showHint(FIELD[k].name + ' DEPLOYED', '#5dff9a'); }
function fieldPlace(k, x, y, z, yaw, bot) { const g = fieldMesh(k); g.position.set(x, y, z); g.rotation.y = yaw; world.group.add(g); const it = { kind: k, g, x, y, z, t: k === 'trophy' ? 40 : k === 'tac' ? 1e9 : 60, charges: 3, used: !!bot, bot };
  if (k === 'cover') { const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw)), hx = 0.9 * c + 0.06 * s, hz = 0.9 * s + 0.06 * c; it.box = { x0: x - hx, y0: y, z0: z - hz, x1: x + hx, y1: y + 1.18, z1: z + hz, m: 'metal' }; world.boxes.push(it.box); }
  if (bot && !isAlly(PLAYER_T, bot) && k === 'trophy' && g.userData.dome) g.userData.dome.material.emissive.setHex(0xff3322); /* enemy kit glows red */
  FU.items.push(it); sfx.play('bounce', spatial(new V3(x, y, z))); if (!bot) sfx.play('switch'); return it; }
/* bots in team modes charge their own field upgrade and drop cover toward a far target, or a trophy when they're in a fight */
function fieldBots(dt) { if (game.mode !== 'botdm' || !BD.teams || BD.mode === 'gf' || BD.mode === 'inf') return;
  for (const e of enemies) { if (e.dead || !e.bot) continue; e.fuC = (e.fuC === undefined ? rand(0, 0.6) : e.fuC) + dt / 85; const T = e.target; if (e.fuC < 1 || !T || !T.pos || !e.visible) continue;
    if (FU.items.some(i => i.bot === e)) continue; const dx = T.pos.x - e.pos.x, dz = T.pos.z - e.pos.z, d = Math.hypot(dx, dz); if (d < 4) continue;
    const k = d > 9 && Math.random() < 0.6 ? 'cover' : 'trophy', fd = k === 'cover' ? 1.4 : 0.8, x = e.pos.x + dx / d * fd, z = e.pos.z + dz / d * fd, y = e.pos.y;
    if (pointInBox(x, y + 0.6, z, k === 'cover' ? 0.5 : 0.25) || Math.abs(TH(x, z) - y) > 0.6) { e.fuC = 0.85; continue; }
    e.fuC = 0; fieldPlace(k, x, y, z, Math.atan2(-dx, -dz), e); } }
const fieldFoeOf = (it, o) => { const b = it.bot; if (!b) return fieldFoe(o); if (o instanceof Enemy) return !isAlly(o, b); if (o === 'player' || (MP.active && o === MP.myId)) return !isAlly(PLAYER_T, b); return typeof o === 'string' && o !== 'world'; };
function fieldRemove(it) { if (it.g.parent) it.g.parent.remove(it.g); if (it.box) { it.box.dead = true; const i = world && world.boxes.indexOf(it.box); if (i >= 0) world.boxes.splice(i, 1); } }
const fieldFoe = o => o instanceof Enemy ? !isAlly(PLAYER_T, o) : (MP.active && typeof o === 'string' && o !== MP.myId && o !== 'player' && o !== 'world');
function fieldZap(it, p) { it.charges--; sfx.play('tick', Object.assign({ vol: 0.9 }, spatial(p))); try { sparks.burst(p.x, p.y, p.z, 14, 6, 0.6, 0.9, 1, 0.4, 0.4); } catch (e) {}
  const a = new V3(it.x, it.y + 0.5, it.z), d = p.clone().sub(a), n = Math.max(2, Math.ceil(d.length() / 0.4)); try { for (let i = 0; i <= n; i++) sparks.burst(a.x + d.x * i / n, a.y + d.y * i / n, a.z + d.z * i / n, 1, 0.3, 0.5, 0.9, 1, 0.12, 0.15); } catch (e) {} }
function fieldTick(dt) { if (game.state !== 'play' || !world) return; try { fieldBots(dt); } catch (e) {} if (fieldOn() && FU.c < 1) { FU.c = Math.min(1, FU.c + dt * (hasPerk('tune') ? 1.4 : 1) / FIELD[fieldOf()].charge); if (FU.c >= 1 && !FU.rdy) { FU.rdy = true; showHint(FIELD[fieldOf()].name + ' READY · ' + (gp.on ? 'D-PAD LEFT' : 'T'), '#5dff9a'); sfx.play('pickup'); } } if (FU.c < 1) FU.rdy = false;
  for (let i = FU.items.length - 1; i >= 0; i--) { const it = FU.items[i]; it.t -= dt; if (it.t <= 0 || (it.kind === 'trophy' && it.charges <= 0)) { fieldRemove(it); FU.items.splice(i, 1); continue; }
    if (it.kind === 'trophy') { if (it.g.userData.dome) it.g.userData.dome.material.emissiveIntensity = 0.2 + 0.3 * (Math.sin(game.time * 6) > 0.6 ? 1 : 0);
      for (let k = grenades.length - 1; k >= 0 && it.charges > 0; k--) { const g = grenades[k]; if (!fieldFoeOf(it, g.owner) || g.kind === 'claymore' || Math.hypot(g.pos.x - it.x, g.pos.y - it.y - 0.5, g.pos.z - it.z) > 9) continue; fieldZap(it, g.pos); fx.remove(g.mesh); grenades.splice(k, 1); }
      for (let k = rockets.length - 1; k >= 0 && it.charges > 0; k--) { const r = rockets[k]; if (!fieldFoeOf(it, r.owner) || r.pos.distanceTo(new V3(it.x, it.y + 0.5, it.z)) > 9) continue; fieldZap(it, r.pos); fx.remove(r.g); rockets.splice(k, 1); } }
    else if (it.kind === 'tac') { const h = it.g.userData.halo, on = Math.sin(game.time * 9) > -0.2; if (h) h.material.opacity = on ? 0.6 : 0.15; it.g.userData.dome.material.emissiveIntensity = on ? 1.8 : 0.4;
      for (const e of enemies) if (!e.dead && !isAlly(PLAYER_T, e) && Math.hypot(e.pos.x - it.x, e.pos.z - it.z) < 1.6 && Math.abs(e.pos.y - it.y) < 1.6) { it.t = 0; sfx.play('tick', spatial(new V3(it.x, it.y, it.z))); try { sparks.burst(it.x, it.y + 0.3, it.z, 10, 3, 1, 0.3, 0.2, 0.3, 0.3); } catch (e2) {} showHint('YOUR TACTICAL INSERTION WAS DESTROYED', '#ff6b5a'); break; } }
    else if (it.kind === 'ammo' && !it.used && player.alive && Math.hypot(player.pos.x - it.x, player.pos.z - it.z) < 1.4 && Math.abs(player.pos.y - it.y) < 1.5) { it.used = true;
      for (const i of carry) { const W = WEAPONS[i], s = inv[i]; if (W && !W.melee && s && isFinite(s.res)) s.res = Math.max(s.res, (W.res || 0) + W.mag); } player.grenades = Math.min(cls().nadeMax, player.grenades + 1); showHint('MUNITIONS · AMMO + LETHAL', '#ffcf6b'); sfx.play('pickup'); } }
  fieldHud(); }
function fieldHud() { let el = $('fuhud'); if (!el) { el = document.createElement('div'); el.id = 'fuhud'; $('hud').appendChild(el); }
  if (!fieldOn()) { if (el.style.display !== 'none') el.style.display = 'none'; return; } el.style.display = ''; const k = fieldOf(), pc = Math.floor(FU.c * 100), html = `<i style="--p:${pc}%"></i><div><small>FIELD UPGRADE</small><b>${FIELD[k].short}</b></div><em>${FU.c >= 1 ? (gp.on ? 'D-PAD ◀' : 'T') : pc + '%'}</em>`;
  el.classList.toggle('rdy', FU.c >= 1); if (el._h !== html) { el._h = html; el.innerHTML = html; } }
function fieldPanel(right, lo, rerender) { const cur = fieldOf(lo), row = document.createElement('div'); row.className = 'wcards'; const h = document.createElement('small'); h.className = 'perkh'; h.textContent = 'FIELD UPGRADE · T / D-PAD LEFT'; right.appendChild(h);
  for (const [id, F] of Object.entries(FIELD)) { const b = document.createElement('button'); b.className = 'wcard' + (cur === id ? ' on' : ''); b.innerHTML = `<b>${F.name}</b><span>${F.desc} Charges in ${F.charge} s, faster with kills.</span>`; b.onclick = () => { setLO('field', id); rerender(); }; row.appendChild(b); }
  right.appendChild(row); }
/* respawn on your planted flare (used once); null = normal spawn */
function fieldTacTake() { const i = FU.items.findIndex(it => it.kind === 'tac' && it.t > 0); if (i < 0 || game.state !== 'play') return null; const it = FU.items[i]; fieldRemove(it); FU.items.splice(i, 1);
  if (pointInBox(it.x, it.y + 0.9, it.z, 0.3)) return null; setTimeout(() => showHint('TACTICAL INSERTION', '#5dff9a'), 50); return [it.x, it.y + 0.05, it.z]; }
