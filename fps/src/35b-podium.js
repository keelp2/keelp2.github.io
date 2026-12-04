// ---- #147 TOP-3 PODIUM (MW2019/BO): after the match (and the Play of the Game), the three best players stand on a lit stage — 1st in the
//      middle and highest — holding the weapon they finished with, cheering, under spotlights, before the scoreboard. Space/click skips.
function podiumTop() { if (MP.active || game.mode !== 'botdm' || !BD.stats || BD.stats.length < 2) return [];
  const sc = s => jgOn() ? (s.jk || 0) : oitcOn() ? (s.lives || 0) * 100 + s.kills : s.kills;
  return BD.stats.slice().sort((a, b) => sc(b) - sc(a) || (a.deaths || 0) - (b.deaths || 0)).slice(0, 3); }
function podiumChar(st) { const id = POTG.names && (POTG.names[st.name] || (st.me ? POTG.names[cleanName(settings.name)] : null)), I = id && POTG.actors[id];
  let wpn = 'rifle'; if (st.me) wpn = (WEAPONS[wst.cur] || {}).id || 'rifle'; else { const e = enemies.find(o => o.stat === st); if (e && e.W) wpn = e.W.id; }
  if (WEAPONS.find(w => w.id === wpn && (w.melee || w.shield))) wpn = 'rifle';
  try { return makeCharacter(I ? I.kind || 'knight' : 'knight', I ? { weapon: wpn, faction: I.faction, seed: I.seed, byClass: I.human, troop: I.troop } : { weapon: wpn, seed: hashStr(st.name) }); } catch (e) { return null; } }
function startPodium(done) { const top = podiumTop(); if (top.length < 2 || !world) return done();
  const g = new THREE.Group(), base = new V3(player.pos.x, 320, player.pos.z); g.position.copy(base); world.group.add(g);
  const stone = new THREE.MeshStandardMaterial({ color: 0x24272b, roughness: 0.55, metalness: 0.35 }), trim = new THREE.MeshStandardMaterial({ color: 0xd8a83a, roughness: 0.35, metalness: 0.8, emissive: 0x3a2a08 });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(34, 0.3, 16), stone); floor.position.y = -0.15; g.add(floor);
  const wall = new THREE.Mesh(new THREE.BoxGeometry(34, 12, 0.3), new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.8 })); wall.position.set(0, 5.4, -3); /* #265 wide enough to fill a 21:9 screen */ g.add(wall);
  for (let i = -3; i <= 3; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.06, 6.6, 0.05), new THREE.MeshBasicMaterial({ color: i % 2 ? 0x2a6aa8 : 0xd8a83a })); s.position.set(i * 1.9, 3.2, -2.83); g.add(s); }
  const H = [0.9, 0.6, 0.35], X = [0, -2.1, 2.1], chars = [];
  top.forEach((st, i) => { const blk = new THREE.Mesh(new THREE.BoxGeometry(1.8, H[i], 1.6), stone); blk.position.set(X[i], H[i] / 2, 0); g.add(blk);
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.08, 1.62), trim); band.position.set(X[i], H[i] - 0.04, 0); g.add(band);
    const L = new THREE.SpotLight(i === 0 ? 0xffe2a0 : 0xdfe8ff, i === 0 ? 60 : 35, 14, 0.42, 0.5, 1.2); L.position.set(X[i], 7, 4); L.target.position.set(X[i], H[i], 0); g.add(L, L.target);
    const ch = podiumChar(st); if (ch) { ch.group.position.set(X[i], H[i], 0); ch.group.rotation.y = 0; ch.outroPose = 'win'; ch.outroSign = i === 1 ? -1 : 1; g.add(ch.group); chars.push({ ch, d: 0.4 + i * 0.25 }); } });
  const amb = new THREE.HemisphereLight(0xb8c8ff, 0x202020, 0.9); g.add(amb);
  const ov = $('podov') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'podov' }));
  ov.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:30;font-family:var(--hf);color:#fff;text-shadow:0 2px 8px #000';
  const rk = ['1ST', '2ND', '3RD'], pos = ['50%', '28%', '72%'], col = ['#ffd27a', '#dfe6ef', '#e0a070'];
  ov.innerHTML = `<div style="position:absolute;top:7%;left:50%;transform:translateX(-50%);font-size:30px;letter-spacing:.35em;font-weight:900">TOP PLAYERS</div>` + top.map((st, i) => `<div style="position:absolute;bottom:12%;left:${pos[i]};transform:translateX(-50%);text-align:center;min-width:170px;opacity:0;transition:opacity .5s ${0.5 + i * 0.3}s"><b style="display:block;font-size:${i ? 26 : 34}px;color:${col[i]};letter-spacing:.15em">${rk[i]}</b><span style="font-size:${i ? 15 : 18}px;letter-spacing:.12em;font-weight:800">${esc(st.me ? cleanName(settings.name).toUpperCase() : String(st.name).toUpperCase())}</span><small style="display:block;opacity:.75;letter-spacing:.1em">${st.kills} KILLS · ${st.deaths || 0} DEATHS</small></div>`).join('');
  requestAnimationFrame(() => ov.querySelectorAll('div[style*="opacity:0"]').forEach(d => (d.style.opacity = 1)));
  $('hud').classList.add('potgmode'); cutFade(0, true); sfx.play('levelup');
  { const o = $('outroov'); if (o) o.style.visibility = 'hidden'; } /* #265 the VICTORY banner sat over the podium and its TOP PLAYERS title */ game.podium = { t: 0, g, chars, base, done, skip: false }; game.state = 'podium'; $('hud').classList.add('cine'); try { const ch = document.getElementById('crosshair') || document.getElementById('cross'); if (ch) ch.style.visibility = 'hidden'; } catch (e) {}
  const sk = e => { if (game.podium && game.podium.t > 0.8 && (e.type !== 'keydown' || e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape')) game.podium.skip = true; }; addEventListener('keydown', sk); addEventListener('mousedown', sk); game.podium.unbind = () => { removeEventListener('keydown', sk); removeEventListener('mousedown', sk); }; }
function updatePodium(dt) { const P = game.podium; if (!P) return; P.t += dt;
  for (const c of P.chars) { c.ch.outroPose = P.t > c.d ? 'win' : null; try { animChar(c.ch, dt, 0, 0); } catch (e) {} }
  const k = smooth(0, 6.5, P.t); camera.position.set(P.base.x + Math.sin(k * 0.5 - 0.25) * 1.2, P.base.y + lerp(1.2, 1.7, k), P.base.z + lerp(7.4, 6.2, k)); camera.lookAt(P.base.x, P.base.y + 1.45, P.base.z); camera.fov = 45; camera.updateProjectionMatrix(); sky.position.copy(camera.position);
  if (P.t > 6.5 || P.skip) endPodium(); }
function endPodium() { const P = game.podium; if (!P) return; game.podium = null; { const o = $('outroov'); if (o) o.style.visibility = ''; } $('hud').classList.remove('cine'); try { const ch = document.getElementById('crosshair') || document.getElementById('cross'); if (ch) ch.style.visibility = ''; } catch (e) {} P.unbind && P.unbind(); if (P.g.parent) P.g.parent.remove(P.g); const ov = $('podov'); if (ov) ov.innerHTML = ''; $('hud').classList.remove('potgmode');
  game.state = 'play'; camera.fov = settings.fov; camera.updateProjectionMatrix(); P.done(); }
