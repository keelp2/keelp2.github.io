// ---- #142 HOT POTATO (party mode): bot FFA where one random player carries a ticking bomb. Shoot, stab or blast anyone to hand it on.
//      When it blows, the holder dies and loses 3 points and everyone else still alive gets 1. Kill the holder and the bomb is yours. First to 25.
const hpOn = () => !MP.active && game.mode === 'botdm' && BD.mode === 'hpot';
const HPOT = { holder: null, fuse: 0, wait: 0, passT: -9, beepT: 0, g: null, blowing: false };
function hpotStart() { Object.assign(HPOT, { holder: null, fuse: 0, wait: 6, passT: -9, beepT: 0, blowing: false }); }
function hpotEnt(st) { if (!st) return null; if (st.me) return player.alive ? player : null; return enemies.find(o => o.stat === st && !o.dead) || null; }
function hpotMesh() { if (HPOT.g) return HPOT.g; const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.4, metalness: 0.3 });
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), m); g.add(b); const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.08, 10), new THREE.MeshStandardMaterial({ color: 0x8a7a50, metalness: 0.7, roughness: 0.4 })); cap.position.y = 0.2; g.add(cap);
  const fz = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 5), new THREE.MeshStandardMaterial({ color: 0xd8c8a0 })); fz.position.set(0.02, 0.29, 0); fz.rotation.z = -0.4; g.add(fz);
  const sp = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffd060 })); sp.position.set(0.045, 0.35, 0); g.add(sp); g.userData.sp = sp;
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), new THREE.MeshBasicMaterial({ color: 0xff2a2a })); led.position.set(0, 0.02, 0.19); g.add(led); g.userData.led = led;
  return (HPOT.g = g); }
function hpotGive(st, from) { if (!st) return; const first = !HPOT.holder && !from; HPOT.holder = st; HPOT.passT = game.time; HPOT.fuse = first ? 20 : Math.max(HPOT.fuse, 3); /* a pass never resets the clock, but the new holder always gets a moment */
  if (st.me) { showMsg('YOU HAVE THE BOMB', 'Shoot or stab someone to pass it on', 1.4); sfx.play('alarm'); }
  else if (from && from.me) { showHint('BOMB PASSED TO ' + String(st.name).toUpperCase(), '#5dff9a'); sfx.play('levelup'); }
  else showHint((first ? 'THE BOMB GOES TO ' : 'BOMB → ') + String(st.name).toUpperCase(), '#ffb347'); }
function hpotBlow() { const st = HPOT.holder, ent = hpotEnt(st); HPOT.holder = null; HPOT.wait = 4;
  if (ent) { const p = new V3(ent.pos.x, ent.pos.y + 1, ent.pos.z); try { spawnBoom(p, 2.6); bigFireball(p, false); } catch (e) {} sfx.play('boom', spatial ? spatial(p) : undefined); HPOT.blowing = true;
    try { if (st.me) { player.protT = 0; damagePlayer(9999, null, null); } else { ent.protT = 0; ent.damage(9999, false, { x: 0, z: 0 }, null); } } finally { HPOT.blowing = false; } }
  st.kills = Math.max(0, (st.kills || 0) - 3); let n = 0; for (const o of BD.stats) if (o !== st && hpotEnt(o)) { o.kills++; n++; }
  showMsg('BOOM', (st.me ? 'You were holding it' : st.name + ' was holding it') + ' · −3 · ' + n + ' survivors +1', 1.6); try { checkBotEnd(); } catch (e) {} }
{ const _ak = aonKill; aonKill = function (k, v) { _ak(k, v); if (!hpOn() || HPOT.blowing || !v || v !== HPOT.holder) return; if (k && k !== v) hpotGive(k, v); else { HPOT.holder = null; HPOT.wait = 1.5; } }; }
{ const _dm = Enemy.prototype.damage; Enemy.prototype.damage = function (d, head, imp, atk) { const h0 = this.hp, r = _dm.call(this, d, head, imp, atk);
  if (this.hp < h0 && hpOn() && HPOT.holder && !this.dead && this.stat && !HPOT.blowing && game.time - HPOT.passT > 0.4) { const h = HPOT.holder;
    if (h.me ? (atk === undefined || atk === 'player') && player.alive : atk && atk.stat === h) hpotGive(this.stat, h); }
  return r; }; }
{ const _dp = damagePlayer; damagePlayer = function (d, from, attacker, head) { const a0 = player.alive; _dp(d, from, attacker, head);
  if (a0 && player.alive && hpOn() && HPOT.holder && !HPOT.blowing && attacker && attacker.stat === HPOT.holder && game.time - HPOT.passT > 0.4) hpotGive(BD.stats[0], HPOT.holder); }; }
function hpotTick(dt) { let el = $('hpothud');
  if (!hpOn() || game.state !== 'play') { if (HPOT.g && HPOT.g.parent) scene.remove(HPOT.g); if (el && el.style.display !== 'none') el.style.display = 'none'; return; }
  if (!el) { el = document.createElement('div'); el.id = 'hpothud'; el.style.cssText = 'position:absolute;left:50%;top:78px;transform:translateX(-50%);display:flex;gap:14px;white-space:nowrap;align-items:center;font-family:var(--hf);color:#fff;letter-spacing:.12em;font-size:12px;text-shadow:0 1px 2px #000;pointer-events:none'; $('hud').appendChild(el); } el.style.display = 'flex';
  if (!HPOT.holder) { HPOT.wait -= dt; if (HPOT.wait <= 0) { const live = BD.stats.filter(o => hpotEnt(o)); if (live.length > 1) hpotGive(live[Math.floor(Math.random() * live.length)]); else HPOT.wait = 1; }
    if (HPOT.g && HPOT.g.parent) scene.remove(HPOT.g); setHTML(el, `<b style="color:#ffb347">HOT POTATO</b><i style="font-style:normal;opacity:.7">NEW BOMB IN ${Math.max(0, HPOT.wait).toFixed(0)}</i>`); return; }
  const ent = hpotEnt(HPOT.holder); if (!ent) { HPOT.holder = null; HPOT.wait = 1.5; return; }
  HPOT.fuse -= dt; HPOT.beepT -= dt; const iv = HPOT.fuse > 10 ? 1 : HPOT.fuse > 5 ? 0.5 : HPOT.fuse > 2 ? 0.25 : 0.12;
  if (HPOT.beepT <= 0) { HPOT.beepT = iv; sfx.play('beep', ent === player ? undefined : spatial(ent.pos)); }
  const g = hpotMesh(); if (ent === player) { if (g.parent) scene.remove(g); } else { if (!g.parent) scene.add(g); g.position.set(ent.pos.x, ent.pos.y + 2.25 + Math.sin(game.time * 5) * 0.04, ent.pos.z); g.rotation.y += dt * 2; g.userData.led.visible = HPOT.beepT > iv * 0.5; g.userData.sp.scale.setScalar(0.7 + Math.random() * 0.8); }
  const me = HPOT.holder.me, t = Math.max(0, HPOT.fuse).toFixed(1);
  setHTML(el, me ? `<b style="color:#ff4a3a;font-size:16px">YOU HAVE THE BOMB · ${t}</b><i style="font-style:normal;opacity:.8">HIT SOMEONE TO PASS IT</i>` : `<b style="color:#ffb347">BOMB · ${String(HPOT.holder.name).toUpperCase()}</b><i style="font-style:normal;opacity:.8">${t}</i>`);
  if (HPOT.fuse <= 0) hpotBlow(); }
