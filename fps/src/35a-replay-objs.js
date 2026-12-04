// ---- #168 REPLAYS SHOW EVERYTHING: anything put into the world mid-match (VTOL, swarm drones, gunship ghosts, attack helicopters, UAVs,
//      care-package choppers and crates, dogs, sentries, shield turrets, Wheelson, bomb/HK drones, cruise missiles, vests, ammo boxes...)
//      is tracked from the moment it is added to the scene. Every recorded replay frame stores each one's transform, and kill cams /
//      final kill / play of the game draw a clone of the real model on that path, so replays look like the match did.
//      Airstrike jets and bombs are left to the replay's own 'ks' event (it re-flies them with their explosions).
const RO = { live: [], tpl: {}, nid: 0, mute: 0 };
function roTrackable(o) { if (!o || o.isLight || o.isSprite || o.isPoints || o.isLine || o.isCamera || (o.userData && o.userData.noRec)) return false;
  let mesh = false; o.traverse(q => { if (q.isMesh && !q.isSprite) mesh = true; }); return mesh; }
{ const _add = scene.add; scene.add = function (...objs) {
    if (!RO.mute && !game.potg && game.state === 'play' && !game.outro) for (const o of objs) { try { if (!o.userData._ro && roTrackable(o) && !enemies.some(e => e.group === o)) { o.userData._ro = 'o' + (RO.nid++); RO.live.push(o); } } catch (e) {} }
    return _add.apply(this, objs); }; }
{ const _f = flyover; flyover = function () { RO.mute++; try { return _f.apply(this, arguments); } finally { RO.mute--; } }; }
{ const _d = dropBomb; dropBomb = function () { RO.mute++; try { return _d.apply(this, arguments); } finally { RO.mute--; } }; }
/* #195 characters are never replay objects: every body (bots before they join the enemy list, remote players, your own third-person
   avatar, replay ghosts) is drawn by the replay's own animated actors. A rigid copy of one stood frozen while the real body fell, and your
   own copy's gun sat over the kill cam's view model */
{ const _mc = makeCharacter; makeCharacter = function () { const o = _mc.apply(this, arguments); try { if (o && o.group) o.group.userData.noRec = true; } catch (e) {} return o; }; }
function roClone(o) { try { let has = false; o.traverse(q => { if (q.isSkinnedMesh) has = true; }); const c = has && window.BP_SkeletonUtils ? window.BP_SkeletonUtils.clone(o) : o.clone(true); c.userData = { noRec: true }; return c; } catch (e) { return null; } }
const roJugg = () => { const j = []; if (player.jugg) j.push('me'); for (const e of enemies) if (e.jugg && e._pid) j.push(e._pid); for (const r of remoteList) if (r.jugg) j.push('r' + r.id); return j; };
const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
{ const _r = potgRecord; potgRecord = function (dt) { try { for (const g of grenades) if (g.mesh && !g.mesh.userData._ro && !g.mesh.userData.noRec && !game.potg) { g.mesh.userData._ro = 'o' + (RO.nid++); RO.live.push(g.mesh); } } catch (e) {} /* #187 the martyrdom frag, so its kill cam shows it; #300 and every grenade and throwing knife in flight (they live in fx, not scene) */ const n = POTG.frames.length; const res = _r.apply(this, arguments); if (POTG.frames.length === n) return res; { const j = roJugg(); if (j.length) POTG.frames[POTG.frames.length - 1].j = j; } if (!RO.live.length) return res;
    const f = POTG.frames[POTG.frames.length - 1], out = [];
    for (let i = RO.live.length - 1; i >= 0; i--) { const o = RO.live[i]; if (o.userData.noRec) { RO.live.splice(i, 1); continue; } if (o.parent !== scene && !(o.parent && o.parent === fx)) { if (!o.userData._roGone) o.userData._roGone = POTG.t; if (POTG.t - o.userData._roGone > 1) RO.live.splice(i, 1); continue; } o.userData._roGone = 0;
      const id = o.userData._ro; if (!RO.tpl[id]) { const c = roClone(o); if (!c) { RO.live.splice(i, 1); continue; } RO.tpl[id] = c; }
      const p = o.position, q = o.quaternion; out.push([id, r2(p.x), r2(p.y), r2(p.z), r3(q.x), r3(q.y), r3(q.z), r3(q.w), r3(o.scale.x), o.visible ? 1 : 0]); }
    if (out.length) f.o = out; return res; }; }
const _roQa = new THREE.Quaternion(), _roQb = new THREE.Quaternion();
function roPlay(G) { const fr = G.fr || POTG.frames, i = G.fi || 0, f0 = fr[i], f1 = fr[i + 1] || f0; if (!f0) return; const k = clamp((G.t - f0.t) / Math.max(1e-3, f1.t - f0.t), 0, 1);
  for (const id in G.ghosts || {}) { const ch = G.ghosts[id], jg = !!(f0.j && f0.j.includes(id)); if (jg && !ch.juggA && ch.group.visible) { ch.jugg = true; juggArmor(ch); } else if (!jg && ch.juggA) { ch.jugg = false; juggArmorOff(ch); } } /* #170 */
  G.ro = G.ro || {}; const seen = {};
  for (const a of f0.o || []) { const tp = RO.tpl[a[0]]; if (!tp) continue; let m = G.ro[a[0]]; if (!m) { m = G.ro[a[0]] = roClone(tp); if (!m) continue; scene.add(m); }
    const b = (f1.o || []).find(x => x[0] === a[0]) || a, jump = Math.abs(b[1] - a[1]) + Math.abs(b[3] - a[3]) > 40; seen[a[0]] = 1;
    m.position.set(lerp(a[1], jump ? a[1] : b[1], k), lerp(a[2], jump ? a[2] : b[2], k), lerp(a[3], jump ? a[3] : b[3], k)); _roQa.set(a[4], a[5], a[6], a[7]); _roQb.set(b[4], b[5], b[6], b[7]); m.quaternion.copy(_roQa).slerp(_roQb, jump ? 0 : k); m.scale.setScalar(a[8]); m.visible = !!a[9];
    m.traverse(q => { if (/rotor|blade|prop/i.test(q.name || '')) q.rotation.y += 0.9; }); }
  for (const id in G.ro) if (!seen[id]) G.ro[id].visible = false;
  /* the live streaks of the present aren't in the past: hide them while the replay plays */
  G.roHid = G.roHid || []; for (const o of RO.live) if (o.visible) { o.visible = false; G.roHid.push(o); } }
{ const _u = updatePotg; updatePotg = function (dt) { const r = _u.apply(this, arguments); const G = game.potg; if (G) { try { roPlay(G); } catch (e) {} } return r; }; }
{ const _e = endPotg; endPotg = function () { const G = game.potg; if (G) { try { for (const id in G.ro || {}) { const m = G.ro[id]; if (m.parent) m.parent.remove(m); } for (const o of G.roHid || []) o.visible = true; } catch (e) {} } return _e.apply(this, arguments); }; }
{ const _pr = potgReset; potgReset = function () { RO.live.length = 0; RO.tpl = {}; return _pr.apply(this, arguments); }; }
/* #172 POTG inputs: the result (winning side bias), objective plays (from the XP you get for them), and kills made on low health (clutch) */
{ const _so = startOutro; startOutro = function (res) { game.potgRes = res; return _so.apply(this, arguments); }; }
{ const _gx = gainXP; gainXP = function (n, why) { try { const w = String(why || ''); if (/PLANT|DEFUS|CAPTUR|RESCUE|SECURE|DELIVER|RETURN|HACK|UPLINK|POINT SCORED|EXTRACT/.test(w)) potgEvent('obj', { k: 'You', big: /PLANT|DEFUS|RESCUE/.test(w), why: w }); } catch (e) {} return _gx.apply(this, arguments); }; }
/* #184 K/D on every replay: the hero's kills / deaths / ratio under their name, and your own in the corner (CoD shows both while you watch) */
function kdStat(id, A) { try { if (id === 'me') return MP.active ? MP.players[MP.myId] : BD.stats[0];
    if (id[0] === 'r') return MP.players[id.slice(1)] || null;
    const e = enemies.find(q => q._pid === id); if (e) { if (e.netId && MP.players[e.netId]) return MP.players[e.netId]; if (e.stat) return e.stat; }
    const n = A && A.name ? String(A.name).replace(/#.*$/, '') : ''; return (BD.stats || []).find(s => s.name === n) || null; } catch (e) { return null; } }
const kdFmt = s => { const k = s.kills | 0, d = s.deaths | 0; return { k, d, r: (d ? k / d : k).toFixed(2) }; };
function potgKD(id, A) { const s = kdStat(id, A); if (!s) return ''; const v = kdFmt(s); return `<u class="pkd"><span>K</span>${v.k}<span>D</span>${v.d}<span>K/D</span>${v.r}</u>`; }
function potgMyKD(id) { if (id === 'me') return ''; const s = kdStat('me'); if (!s) return ''; const v = kdFmt(s); return `<div class="pmykd"><small>YOU</small>${v.k}<span>–</span>${v.d}<em>${v.r} K/D</em></div>`; }
{ const st = document.createElement('style'); st.textContent = '#potgov .ptitle .pkd{display:block;text-decoration:none;margin-top:8px;font-size:15px;font-weight:800;letter-spacing:.06em;color:#fff}#potgov .ptitle .pkd span{color:#ff8a2a;font-size:11px;letter-spacing:.22em;margin:0 6px 0 14px}#potgov .ptitle .pkd span:first-child{margin-left:0}#potgov .pmykd{position:absolute;right:4%;top:4%;padding:8px 14px;background:rgba(8,10,14,.72);border-right:4px solid #6ab0ff;font-weight:800;font-size:18px;letter-spacing:.04em;color:#fff;text-align:right}#potgov .pmykd small{display:block;font-size:10px;letter-spacing:.3em;color:#6ab0ff}#potgov .pmykd span{margin:0 4px;color:#9aa4ae}#potgov .pmykd em{display:block;font-style:normal;font-size:11px;letter-spacing:.18em;color:#cfd6dd}'; document.head.appendChild(st); }
/* #187 MARTYRDOM like CoD: kills by the dropped grenade are credited to MARTYRDOM in the feed (and the replay's kill list) */
KS_FEED.MARTYRDOM = 'MARTYRDOM';
KS_ICON.MARTYRDOM = '<svg viewBox="0 0 24 24"><g fill="currentColor"><path d="M10 3h4v2h-4z"/><path d="M14 3.5l4-1.5.7 1.4-3.9 2.1z"/><ellipse cx="12" cy="14" rx="6" ry="7"/><path d="M9 6h6v2.5H9z"/></g><path d="M7 12h10M7 16h10M12 7.5v13" stroke="#000" stroke-opacity=".45" stroke-width="1.1"/></svg>';
{ const _d = detonate; detonate = function (g) { if (!g || !g.martyr) return _d.apply(this, arguments); const was = game._martyr; game._martyr = true; try { return _d.apply(this, arguments); } finally { game._martyr = was; } }; }
{ const _k = killFeed; killFeed = function (killer, kc, weapon) { if (game._martyr) { const a = Array.from(arguments); a[2] = 'MARTYRDOM'; return _k.apply(this, a); } return _k.apply(this, arguments); }; }
/* the kill cam of a kill made after the killer died (martyrdom, a cooked grenade): their eyes stop with them, so the camera lifts into a slow
   third-person orbit around their body, framing the grenade at their feet and the blast */
{ const _u = updatePotg; updatePotg = function (dt) { const r = _u.apply(this, arguments); const G = game.potg; if (!G || !G.killcam) return r;
    try { const fr = G.fr || POTG.frames, f0 = fr[G.fi || 0]; const a = f0 && f0.a.find(x => x[0] === G.B.id); if (!a) return r;
      if (a[6]) { if (G.orb) { G.orb = null; if (G.vm) G.vm.visible = true; } return r; }
      if (!G.orb) G.orb = { ang: (a[4] || 0) + Math.PI * 0.75, t: 0, p: new V3(a[1], a[2], a[3]) }; const O = G.orb; O.t += dt; O.ang += dt * 0.35; if (G.vm) G.vm.visible = false;
      { const hg = G.ghosts && G.ghosts[G.B.id]; if (hg && hg._seen) hg.group.visible = true; } G.xh = 0; $('xh').style.opacity = 0; /* the dying killer's own body, falling beside the grenade they dropped */
      const R = 4.6 - Math.min(1.2, O.t * 0.4), h = 2.3; let cx = O.p.x + Math.sin(O.ang) * R, cz = O.p.z + Math.cos(O.ang) * R, cy = O.p.y + h;
      const from = new V3(O.p.x, O.p.y + 1, O.p.z), d = new V3(cx, cy, cz).sub(from), L = d.length(); d.normalize(); const hit = raycast(from, d, L, false); if (hit.t < L) { const t = Math.max(1.2, hit.t - 0.3); cx = from.x + d.x * t; cy = from.y + d.y * t; cz = from.z + d.z * t; }
      camera.position.set(cx, cy, cz); camera.lookAt(O.p.x, O.p.y + 0.25, O.p.z); camera.fov = 58; camera.updateProjectionMatrix(); sky.position.copy(camera.position); } catch (e) {}
    return r; }; }
/* #187: the death is processed a tick after the blast, outside detonate(): carry the martyrdom credit through to the feed and the killed-by card */
{ const _dp = damagePlayer; damagePlayer = function () { if (game._martyr) player.martyrT = game.time; return _dp.apply(this, arguments); }; }
{ const _b = botPlayerDie; botPlayerDie = function () { if (game._martyr || game.time - (player.martyrT == null ? -9 : player.martyrT) > 0.6) return _b.apply(this, arguments); player.martyrT = null; game._martyr = true; try { return _b.apply(this, arguments); } finally { game._martyr = false; } }; }
{ const _c = killedByCard; killedByCard = function (o) { if (game._martyr && o) o = Object.assign({}, o, { weapon: 'MARTYRDOM' }); return _c.call(this, o); }; }
