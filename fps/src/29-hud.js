// ============================================================ HUD
const hud = { vig: 0, hitT: 0, msgT: 0, streakT: 0, hintT: 0, flashT: 0 };
let hudCache = {};
const setText = (id, v) => { if (hudCache[id] !== v) { hudCache[id] = v; $(id).innerHTML = v; } };
function showMsg(h, p, t) { $('msgh').textContent = h; $('msgp').textContent = p || ''; hud.msgT = t; }
function showStreak(t) { $('streak').textContent = t; hud.streakT = 1.6; }
function showHint(t, c) { const el = $('hint'); el.textContent = t; el.style.color = c || '#ffcf6b'; hud.hintT = 1.4; }
function hitMarker(kill, head, kind) { // kind: undefined (bullet) | 'nade' | 'fire' | 'stun' | 'knife'
  if (game.knifeKill) kind = 'knife'; /* #301 a throwing-knife hit gets its own heavy marker, like CoD */
  if (kind === 'knife') { const h = $('hit'); h.className = 'knife'; hud.hitCls = 'kill'; hud.hitT = hud.hitDur = 0.75; hud.hitPop = 8; const now = performance.now(); if (now - (hud.hmKn || 0) > 120) { hud.hmKn = hud.hmSnd = now; sfx.play('hmknife'); } return; }
  const h = $('hit'), cls = kill ? 'kill' : kind === 'stun' ? 'stun' : head ? 'head' : '';
  if (!(hud.hitT > 0 && hud.hitCls === 'kill' && !kill)) { h.className = cls; hud.hitCls = cls; } // a kill marker isn't overwritten by trailing pellets
  hud.hitT = kill ? 0.55 : 0.3; hud.hitDur = hud.hitT; hud.hitPop = kill ? 6 : head ? 4.5 : 3.5;
  const now = performance.now();
  if (kill) { sfx.play('hmkill'); hud.hmSnd = now; }
  else if (now - (hud.hmSnd || 0) > 45) { hud.hmSnd = now; sfx.play(kind === 'stun' ? 'hmstun' : head ? 'hmhead' : 'hm'); }
}
function addFeed(html, hs, mine) {
  const f = $('feed'), d = document.createElement('div'); d.innerHTML = html; d.className = (hs ? 'hs' : '') + (mine ? ' me' : ''); f.prepend(d);
  while (f.children.length > 5) f.lastChild.remove();
  setTimeout(() => { d.style.opacity = 0; setTimeout(() => d.remove(), 450); }, 6000);
}
// killer [WEAPON] (◎ = headshot) victim
const KS_FEED = { air: 'AIRSTRIKE', air3: 'CARPET BOMBING', pred: 'PREDATOR MISSILE', heli: 'ATTACK HELICOPTER', nuke: 'TACTICAL NUKE' };
const killLabel = () => game.ksKind ? game.ksKind : game.knifeKill ? 'THROWING KNIFE' : game.lastNadeKill ? 'GRENADE' : WEAPONS[wst.cur].short; /* what the local player's kill is credited to, for the feed */
const wShort = id => { if (KS_FEED[id]) return id; const w = WEAPONS.find(x => x.id === id); return w ? w.short : id === 'nade' ? 'GRENADE' : ''; };
function hitCap(w, head) { const W = typeof w === 'string' && WEAPONS.find(x => x.id === w); if (!W || W.melee || W.launcher) return 250; return Math.ceil(W.dmg * (W.pellets || 1) * (head ? (W.head || 2) * 1.2 : 1) * 1.1) + 1; }
function killFeed(killer, kc, weapon, head, victim, vc, mine) {
  potgEvent('kill', { lowHp: mine && player.alive && player.hp < player.maxHp * 0.35 ? 1 : 0, k: killer, v: String(victim || '').replace(/\s+\+\d+$/, ''), h: !!head, w: weapon, kc, vc, vn: victim });
  feedLine(killer, kc, weapon, head, victim, vc, mine);
}
function feedLine(killer, kc, weapon, head, victim, vc, mine) {
  const nm = (n, c) => `<span class="fn"${c ? ` style="color:${c}"` : ''}>${clanByName(n)}${esc(n)}</span>`;
  const mid = (KS_FEED[weapon] ? `<span class="fw fks">${KS_ICON[weapon]}${KS_FEED[weapon]}</span>` : `<span class="fw">${esc(weapon || '✕')}</span>`) + (head ? '<span class="fh">◎</span>' : '');
  addFeed(killer ? `${nm(killer, kc)} ${mid} ${nm(victim, vc)}` : `${mid} ${nm(victim, vc)}`, head, mine);
}
const dmgDirs = [...document.querySelectorAll('#dirs div')].map(el => ({ el, t: 0, a: 0 })); let dmgI = 0;
function addDmgDir(a) { const d = dmgDirs[dmgI]; dmgI = (dmgI + 1) % dmgDirs.length; d.a = a; d.t = 1.2; }
const radarCtx = $('radar').getContext('2d');
/* #178 CoD: unsuppressed fire puts a red dot where the shot came from (not where the shooter runs to) that fades over 2 s */
function fireBlip(g, e, R, r, col, blip) { const a = e.fireAt || e.pos, age = game.time - e.lastFired; g.save(); g.globalAlpha = clamp(1.15 - age / 2, 0.15, 1); g.fillStyle = col; blip((a.x - player.pos.x) * R, (a.z - player.pos.z) * R, r); g.restore(); }
function hudScale() { const s = clamp(innerHeight / 820, 1, 1.75) * (+settings.hudSize || 1); document.documentElement.style.setProperty('--hs', s.toFixed(3)); } /* #282 CoD-style HUD scale: grows with screen height, times the HUD size option */
function drawRadar() {
  const RY = settings.mmNorth ? 0 : player.yaw, SQ = settings.mmShape === 'square', nrm = (x, y) => SQ ? Math.max(Math.abs(x), Math.abs(y)) : Math.hypot(x, y); /* #260 minimap shape + north-up */
  const g = radarCtx, S = 170, R = hasPerk('beye') ? 1.5 : 2.2, BE = hasPerk('beye') && game.uavT > 0; /* #145 Birds-Eye: wider minimap, UAV shows facing */ g.clearRect(0, 0, S, S);
  g.save(); g.beginPath(); if (SQ) g.rect(1, 1, S - 2, S - 2); else g.arc(S / 2, S / 2, S / 2 - 1, 0, 7); g.clip();
  g.translate(S / 2, S / 2); g.rotate(RY); g.scale(R / radarImg.RS, R / radarImg.RS);
  g.translate(-(player.pos.x - radarImg.x0) * radarImg.RS, -(player.pos.z - radarImg.z0) * radarImg.RS);
  g.globalAlpha = 0.85; g.drawImage(radarImg.c, 0, 0); g.globalAlpha = 1;
  g.restore();
  g.save(); g.translate(S / 2, S / 2); g.rotate(RY);
  for (const p of pickups) { if (!p.active) continue; g.fillStyle = p.type === 'health' ? '#5dff9a' : '#ffc933'; g.fillRect((p.pos.x - player.pos.x) * R - 2, (p.pos.z - player.pos.z) * R - 2, 4, 4); }
  const blip = (x, y, r) => { const L = nrm(x, y), M = S / 2 - 9; if (L <= M) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); return; } /* off the radar: pinned to the rim, pointing their way */
    const H = Math.hypot(x, y) || 1, ux = x / H, uy = y / H, px = x / L * M, py = y / L * M; g.beginPath(); g.arc(px, py, 4.2, 0, 7); g.fill(); g.beginPath(); g.moveTo(px + ux * 9, py + uy * 9); g.lineTo(px - uy * 4.5 + ux * 3, py + ux * 4.5 + uy * 3); g.lineTo(px + uy * 4.5 + ux * 3, py - ux * 4.5 + uy * 3); g.closePath(); g.fill();
    g.save(); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1.2; g.beginPath(); g.arc(px, py, 4.2, 0, 7); g.stroke(); g.restore(); };
  { /* objectives, always shown (pinned to the rim when off the radar), labels kept upright */
    const M = S / 2 - 10, hex = c => '#' + new THREE.Color(c).getHexString();
    const pin = (wx, wz) => { let x = (wx - player.pos.x) * R, y = (wz - player.pos.z) * R; const L = nrm(x, y); if (L > M) { x = x / L * M; y = y / L * M; } return [x, y, L > M]; };
    const label = (x, y, t, col) => { g.save(); g.translate(x, y); g.rotate(-RY); g.font = 'bold 9px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.75)'; g.strokeText(t, 0, 0.5); g.fillStyle = col; g.fillText(t, 0, 0.5); g.restore(); };
    const zone = (wx, wz, rad, col, t, prog, progCol) => { const [x, y, out] = pin(wx, wz), r = out ? 7 : Math.max(7, rad * R); g.save(); g.globalAlpha = 0.22; g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.globalAlpha = 1;
      if (prog > 0) { g.strokeStyle = progCol; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r, -Math.PI / 2 - RY, -Math.PI / 2 - RY + prog * 6.283); g.stroke(); }
      g.strokeStyle = col; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.restore(); label(x, y, t, col); };
    if (OBJ.flags && OBJ.flags.length && (MP.active ? MP.obj === 'dom' : BD.mode === 'dom')) for (const F of OBJ.flags) zone(F.x, F.z, 4, F.contested ? '#ffd040' : hex(objColor(F.owner)), F.name, F.prog || 0, hex(objColor(F.cap)));
    if (OBJ.hp && (MP.active ? MP.obj === 'hp' || MP.obj === 'hq' : BD.mode === 'hp' || BD.mode === 'hq' || BD.mode === 'dz') && !(OBJ.hp.gap > 0)) { const H = OBJ.hp, Z = H.zones[H.i]; zone(Z.x, Z.z, 5, H.contested ? '#ffd040' : hex(objColor(H.owner)), H.hq ? 'HQ' : H.dz ? 'DZ' : 'HP', 0, '#fff'); }
    try { ctfRadar(zone); } catch (e) {} try { tdefRadar(zone); } catch (e) {} try { demoRadar(zone); } catch (e) {} try { grindRadar(zone); } catch (e) {} try { ctlRadar(zone); } catch (e) {} try { prRadar(zone); } catch (e) {} try { cyRadar(zone); } catch (e) {} try { reRadar(zone); } catch (e) {} try { koRadar(zone); } catch (e) {} try { upRadar(zone); } catch (e) {} try { blRadar(zone); } catch (e) {} try { bountyRadar(zone); } catch (e) {}
    if (OBJ.sd && OBJ.sd.sites) { const D = OBJ.sd; for (const st of D.sites) { const live = D.bomb && D.bomb.site === st.name; zone(st.x, st.z, 2.5, live ? '#ff3030' : '#ffb030', st.name, 0, '#fff'); }
      if (D.bomb && Math.sin(game.time * 10) > -0.2) { const [x, y] = pin(D.bomb.x, D.bomb.z); g.fillStyle = '#ff2020'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); } }
    if (OBJ.tags && OBJ.tags.length) for (const T of OBJ.tags) { const p = T.g.position, d = Math.hypot(p.x - player.pos.x, p.z - player.pos.z); if (d * R > M) continue; g.fillStyle = hex(objColor(T.victimTeam)); g.save(); g.translate((p.x - player.pos.x) * R, (p.z - player.pos.z) * R); g.rotate(Math.PI / 4); g.fillRect(-2.5, -2.5, 5, 5); g.restore(); }
    if (game.deathMarks && game.deathMarks.length) { game.deathMarks = game.deathMarks.filter(d => game.time - d.t < 6); for (const d of game.deathMarks) { const x = (d.x - player.pos.x) * R, y = (d.z - player.pos.z) * R; if (nrm(x, y) > M) continue; g.save(); g.translate(x, y); g.globalAlpha = Math.min(1, (6 - (game.time - d.t)) / 2); g.strokeStyle = '#ff4a3a'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(-4, -4); g.lineTo(4, 4); g.moveTo(4, -4); g.lineTo(-4, 4); g.stroke(); g.restore(); } }
    for (const c of game.ksMarks || []) { const [x, y] = pin(c.x, c.z); g.fillStyle = c.col; g.fillRect(x - 3.5, y - 3.5, 7, 7); g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 1; g.strokeRect(x - 3.5, y - 3.5, 7, 7); label(x, y - 9, c.t, c.col); } }
  for (const r of remoteList) {
    if (r.dead) continue; const dx = r.pos.x - player.pos.x, dz = r.pos.z - player.pos.z;
    if (isAlly(PLAYER_T, r)) { g.fillStyle = '#4fb4ff'; g.beginPath(); g.arc(dx * R, dz * R, 3.2, 0, 7); g.fill(); continue; } /* online teammates are always on your radar, like CoD */
    if (game.auavT > 0 || BE) { auavArrow(g, dx * R, dz * R, r.yaw || 0); continue; }
    if ((settings.cls === 'wolf' && Math.hypot(dx, dz) < 20) || player.pulseT > 0 || game.uavT > 0) { g.fillStyle = '#ff5a4a'; blip(dx * R, dz * R, 3.5); } else if (game.time - r.lastFired < 2) fireBlip(g, r, R, 3.5, "#ff5a4a", blip);
  }
  for (const e of enemies) {
    if (e.dead) continue; const dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z, d = Math.hypot(dx, dz);
    if (e.prop !== undefined && !isAlly(PLAYER_T, e)) { if (game.time - PH.lastW < 2) { g.fillStyle = '#ffcf6b'; blip(dx * R, dz * R, 3.5); } continue; } /* prop hunt: a prop only shows when it whistles */
    if (isAlly(PLAYER_T, e)) { g.fillStyle = '#4fb4ff'; g.beginPath(); g.arc(dx * R, dz * R, 3.2, 0, 7); g.fill(); continue; }
    if (game.auavT > 0 || BE) { auavArrow(g, dx * R, dz * R, e.yaw || 0); continue; } /* advanced UAV: everyone, with where they face */
    if (game.time - e.lastFired < 2 && !((settings.cls === 'wolf' && d < 20) || player.pulseT > 0 || game.uavT > 0 || e.radarT > game.time)) fireBlip(g, e, R, e.T.scale > 1.1 ? 4.5 : 3.2, e.T.sniper ? "#ff3030" : "#ff5a4a", blip); else if ((settings.cls === 'wolf' && d < 20) || player.pulseT > 0 || game.uavT > 0 || e.radarT > game.time) /* CoD rules: unsuppressed fire, heartbeat, or UAV (no free proximity / 'he is aiming at you' pings) */ { g.fillStyle = e.T.sniper ? '#ff3030' : '#ff5a4a'; blip(dx * R, dz * R, e.T.scale > 1.1 ? 4.5 : 3.2); }
  }
  if (typeof decoyPips === 'function') decoyPips((x, z) => { g.fillStyle = '#ff5a4a'; blip((x - player.pos.x) * R, (z - player.pos.z) * R, 3.5); }); /* an enemy decoy's fake contacts */
  g.restore();
  if (game.auavT > 0) { g.save(); g.translate(S / 2, S / 2); g.strokeStyle = `rgba(255,90,74,${0.35 + 0.25 * Math.sin(game.time * 4)})`; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, S / 2 - 2, 0, 7); g.stroke(); g.restore(); }
  if (game.uavT > 0) { const a = game.time * 3.2; g.save(); g.translate(S / 2, S / 2); const gr = g.createConicGradient ? g.createConicGradient(a, 0, 0) : null; if (gr) { gr.addColorStop(0, 'rgba(122,196,255,0.45)'); gr.addColorStop(0.12, 'rgba(122,196,255,0)'); gr.addColorStop(1, 'rgba(122,196,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, S / 2, 0, 7); g.fill(); } g.strokeStyle = 'rgba(122,196,255,0.6)'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, S / 2 - 2, 0, 7); g.stroke(); g.restore(); }
  for (const p of (typeof PINGS !== 'undefined' ? PINGS : [])) { g.save(); g.translate(S / 2, S / 2); g.rotate(RY); g.translate((p.x - player.pos.x) * R, (p.z - player.pos.z) * R); g.rotate(-RY); g.fillStyle = p.e ? '#ff5a4a' : '#ffcf6b'; g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, -6); g.lineTo(5, 0); g.lineTo(0, 6); g.lineTo(-5, 0); g.closePath(); g.fill(); g.stroke(); g.restore(); } /* pings */
  if (player.pulseT > 0) { g.save(); g.translate(S / 2, S / 2); for (let k = 0; k < 2; k++) { const ph = Math.max(0, ((7 - player.pulseT) / 1.4 + k * 0.5) % 1); g.strokeStyle = `rgba(255,207,107,${(0.75 * (1 - ph)).toFixed(2)})`; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, ph * S / 2, 0, 7); g.stroke(); } g.restore(); } /* UAV scan: sonar rings sweep out from you */
  g.save(); g.translate(S / 2, S / 2); g.rotate(RY - player.yaw); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -7); g.lineTo(5, 5); g.lineTo(0, 2); g.lineTo(-5, 5); g.closePath(); g.fill(); g.restore();
  g.strokeStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(S / 2, S / 2, 12 * R, 0, 7); g.stroke();
}
let fpsAcc = 0, fpsN = 0;

// CoD-style "KILLED BY" card while you're down: who, with what, from how far, headshot, how much health they had left, nemesis
function killedByCard(o) {
  let el = $('kbcard'); if (!el) { el = document.createElement('div'); el.id = 'kbcard'; $('hud').appendChild(el); }
  if (!o) { el.classList.remove('on'); return; }
  const hp = o.hp !== undefined && o.maxHp ? clamp(o.hp / o.maxHp, 0, 1) : null;
  el.innerHTML = `<small>KILLED BY${o.nemesis ? ' <em>NEMESIS</em>' : ''}</small>` + (o.card ? cardHTML(o.card, String(o.name || 'UNKNOWN').toUpperCase(), o.title || '', o.lvl || 0, 'kb') : `<b${o.color ? ` style="color:${o.color}"` : ''}>${esc(String(o.name || 'UNKNOWN').toUpperCase())}</b>`)
    + `<div class="kbw"><span>${esc(o.weapon || '')}</span>${o.head ? '<i>HEADSHOT</i>' : ''}${o.dist !== undefined ? `<u>${Math.round(o.dist)} m</u>` : ''}</div>`
    + (hp !== null ? `<div class="kbhp"><span>HEALTH LEFT</span><div><p style="width:${(hp * 100).toFixed(0)}%"></p></div></div>` : '');
  el.classList.add('on'); hud.kbT = 0;
}
function killedByTick() { const el = $('kbcard'); if (el && el.classList.contains('on') && player.alive) el.classList.remove('on'); }

/* advanced-UAV blip: a red arrowhead pointing the way the enemy faces (yaw 0 faces +z) */
function auavArrow(g, x, y, yaw) { g.save(); g.translate(x, y); g.rotate(Math.atan2(Math.cos(yaw), Math.sin(yaw))); g.fillStyle = '#ff4a3a'; g.strokeStyle = 'rgba(0,0,0,.75)'; g.lineWidth = 1; g.beginPath(); g.moveTo(6, 0); g.lineTo(-4, -4); g.lineTo(-2, 0); g.lineTo(-4, 4); g.closePath(); g.fill(); g.stroke(); g.restore(); }
