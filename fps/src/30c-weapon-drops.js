// ============================================================ WEAPON DROPS (CoD): a soldier who dies drops their gun where they fell.
// Walk over it and hold F / X to swap the weapon in your hands for it (with a full mag and spare ammo); yours is left lying there in its place.
// Bot matches only (not Gun Game / Infected); up to 8 on the ground, each for 30 s.
const WDROPS = []; let wdTickOn = false;
const wdropOn = () => !MP.active && game.mode === 'botdm' && BD.mode !== 'gun' && BD.mode !== 'inf' && BD.mode !== 'oitc' && BD.mode !== 'sharp' && BD.mode !== 'aon' && BD.mode !== 'sns' && BD.mode !== 'jugg' && BD.mode !== 'prop';
function wdropMesh(id) { const gm = buildGun(id, {}, false), g = new THREE.Group(); gm.g.traverse(m => { if (m.isMesh) { m.castShadow = true; if (m.userData && m.userData.keep) m.visible = false; } }); if (gm.flash) gm.flash.visible = false;
  gm.g.rotation.set(0, 0, Math.PI / 2); g.add(gm.g); /* lying on its side */ return g; }
function wdropSpawn(x, y, z, id, ammo) { if (!wdropOn() || widx(id) < 0 || WEAPONS[widx(id)].melee) return;
  while (WDROPS.length >= 8) wdropRemove(WDROPS[0]); let g; try { g = wdropMesh(id); } catch (e) { return; }
  const gy = (typeof TH === 'function' ? Math.max(TH(x, z), y) : y) + 0.06; g.position.set(x + rand(-0.3, 0.3), gy, z + rand(-0.3, 0.3)); g.rotation.y = Math.random() * 6.28; fx.add(g);
  WDROPS.push({ g, id, t: 30, ammo: ammo || null, hold: 0 }); if (!wdTickOn) { wdTickOn = true; KSFX.push(wdropTick); } }
function wdropRemove(D) { const i = WDROPS.indexOf(D); if (i >= 0) WDROPS.splice(i, 1); if (D.g.parent) D.g.parent.remove(D.g); }
let wdNear = null;
function wdropTick(dt) { wdNear = null; if (game.state === 'menu' || !wdropOn()) { while (WDROPS.length) wdropRemove(WDROPS[0]); wdTickOn = false; return false; }
  let best = 1.5; for (const D of [...WDROPS]) { D.t -= dt; if (D.t <= 0) { wdropRemove(D); continue; } D.g.visible = D.t > 3 || Math.floor(D.t * 6) % 2 === 0; /* blinks before it goes */
    if (!player.alive || ng.on) continue; const d = Math.hypot(D.g.position.x - player.pos.x, D.g.position.z - player.pos.z); if (d < best && Math.abs(D.g.position.y - player.pos.y) < 1.4 && D.id !== WEAPONS[wst.cur].id && !WEAPONS[wst.cur].melee) { best = d; wdNear = D; } }
  for (const D of WDROPS) if (D !== wdNear) D.hold = 0;
  if (wdNear) { const D = wdNear, held = keys.KeyF || (gp.held && gp.held[2]); D.hold = held ? D.hold + dt : Math.max(0, D.hold - dt * 3); if (D.hold >= 0.45) wdropTake(D); }
  return true; }
function wdropTake(D) { const ni = widx(D.id), ci = wst.cur, k = carry.indexOf(ci); if (ni < 0 || k < 0) return; const old = WEAPONS[ci].id, oldAmmo = inv[ci] ? { mag: inv[ci].mag, res: inv[ci].res } : null;
  const W = WEAPONS[ni]; carry[k] = ni; inv[ni] = D.ammo || { mag: W.mag, res: W.res }; wdropRemove(D); try { rebuildViewmodels(); } catch (e) {} wst.cur = ni; wst.switchT = W.swap * 0.8; wst.reloading = false; wst.ads = 0;
  vmModels.forEach((m, i) => { if (m) m.g.visible = i === ni; }); try { renderSlots(); } catch (e) {} sfx.play('switch'); sfx.play('rack', { vol: 0.6 }); showHint('PICKED UP ' + W.name, '#ffcf6b');
  wdropSpawn(player.pos.x - Math.sin(player.yaw) * 0.6, player.pos.y, player.pos.z - Math.cos(player.yaw) * 0.6, old, oldAmmo); }
const wdNearNow = () => !!wdNear;
function wdropPrompt(pr) { if (!pr || !wdNear) return false; const D = wdNear, W = WEAPONS[widx(D.id)]; pr.style.opacity = 1;
  const h = `HOLD <kbd>${gp.on ? 'X' : 'F'}</kbd> SWAP FOR <b style="color:#ffcf6b">${esc(W.name)}</b> <i class="cpbar"><b style="width:${Math.round(Math.min(1, D.hold / 0.45) * 100)}%"></b></i>`; if (pr._h !== h) { pr._h = h; pr.innerHTML = h; } return true; }
