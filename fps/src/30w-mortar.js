// ---- MORTAR STRIKE (MW2023, 6 kills): on the tablet, mark three spots; a mortar team walks a volley of four rounds across each in
//      turn — incoming whistles, then impacts 0.5 s apart. Enemy bots on a 6-kill life call it on you.
KS_DEFS.mortar = { n: 6, name: 'MORTAR STRIKE', desc: 'Mark three spots on your tablet: a volley of four mortar rounds walks across each one in turn' };
KS_ORDER.splice(KS_ORDER.indexOf('cluster'), 0, 'mortar');
KS_ICON.mortar = '<svg viewBox="0 0 24 24"><g fill="currentColor"><path d="M14.5 3l2 1-6.5 12-2-1z"/><path d="M5 20l3-5 2 1-1.4 4z"/><rect x="3" y="20" width="12" height="2" rx="1"/><circle cx="18" cy="6" r="1.4"/><circle cx="20.5" cy="10" r="1"/></g></svg>';
KS_FEED.mortar = 'MORTAR STRIKE';
const MORT = { marks: [], fx: [] };
const _moConfirm = tabletConfirm; tabletConfirm = function () { const T = SURV.tgt; if (!(T && T.id === 'mortar' && T.t >= 0.25)) return _moConfirm();
  MORT.marks.push(new V3(T.x, 0, T.z)); T.t = 0; sfx.play('pickup'); { const y = TH(T.x, T.z), m = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.0, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff5a4a, transparent: true, opacity: 0.8, depthWrite: false })); m.position.set(T.x, y + 0.08, T.z); scene.add(m); MORT.fx.push(m); }
  if (MORT.marks.length < 3) { showHint('MORTAR · TARGET ' + MORT.marks.length + ' / 3 MARKED', '#ffcf6b'); return; }
  SURV.support.shift(); supportCancel(); const ms = MORT.marks; MORT.marks = []; for (const m of MORT.fx) scene.remove(m); MORT.fx = []; mortarStrike(ms, MP.active ? MP.myId : 'player'); };
function mortarStrike(marks, owner) { const foe = owner instanceof Enemy && !isAlly(PLAYER_T, owner); showHint(foe ? 'ENEMY MORTAR STRIKE INBOUND · ' + String(owner.name || '').toUpperCase() : 'MORTAR STRIKE INBOUND', foe ? '#ff6b5a' : '#ffcf6b'); sfx.play('wave');
  const shells = []; marks.forEach((m, i) => { const a = Math.random() * 6.28, dx = Math.cos(a), dz = Math.sin(a); for (let k = 0; k < 4; k++) shells.push({ x: m.x + dx * (k - 1.5) * 2.6 + rand(-0.6, 0.6), z: m.z + dz * (k - 1.5) * 2.6 + rand(-0.6, 0.6), t: 2.2 + i * 2.4 + k * 0.5 }); }); /* each volley walks across its mark */
  let t = 0; const W0 = world; KSFX.push(function mortarTick(dt) { if (world !== W0 || game.state === 'menu' || game.state === 'mpover') return false; t += dt; let left = 0;
    for (const s of shells) { if (s.done) continue; left++; const y = TH(s.x, s.z);
      if (!s.wh && t > s.t - 1.1) { s.wh = true; sfx.play('whiz', Object.assign({ vol: 1.2 }, spatial(new V3(s.x, y + 2, s.z)))); }
      if (t >= s.t) { s.done = true; game.ksKind = 'MORTAR STRIKE'; game.ownSupport = owner === 'player' || owner === MP.myId; try { explosion(new V3(s.x, y + 0.3, s.z), 5.2, 140, owner); } catch (e) {} finally { game.ksKind = null; game.ownSupport = false; } } }
    return left > 0; }); }
function botMortar(e) { const foe = !isAlly(PLAYER_T, e), tg = foe ? [player.alive ? player : null, ...enemies.filter(o => !o.dead && isAlly(PLAYER_T, o))].filter(Boolean) : enemies.filter(o => !o.dead && !isAlly(PLAYER_T, o)); if (!tg.length) return false;
  const marks = []; for (let i = 0; i < 3; i++) { const o = tg[i === 0 ? 0 : Math.floor(Math.random() * tg.length)]; marks.push(new V3(o.pos.x + rand(-3, 3), 0, o.pos.z + rand(-3, 3))); } mortarStrike(marks, e); return true; }
