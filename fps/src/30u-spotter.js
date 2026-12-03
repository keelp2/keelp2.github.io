// ---- SPOTTER (MW2019 perk, tier 3): enemy equipment within 40 m — claymores, proximity mines, C4, trophy systems, tactical
//      insertions — shows through walls as a red marker, and holding your aim on one for half a second pings it for your team.
PERKS[2].push({ id: 'spot', name: 'SPOTTER', desc: 'See enemy equipment through walls within 40 m; aim at it to ping it for your team' });
const SPOT = { pool: [], aimK: null, aimT: 0, pinged: new WeakSet() };
let _spotTex = null;
function spotTex() { if (_spotTex) return _spotTex; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.shadowColor = '#ff2a1a'; g.shadowBlur = 8; g.strokeStyle = 'rgba(255,80,60,.95)'; g.lineWidth = 5; g.beginPath(); g.moveTo(32, 8); g.lineTo(56, 32); g.lineTo(32, 56); g.lineTo(8, 32); g.closePath(); g.stroke();
  g.fillStyle = 'rgba(255,80,60,.9)'; g.beginPath(); g.arc(32, 32, 6, 0, 7); g.fill(); _spotTex = new THREE.CanvasTexture(c); return _spotTex; }
function spotFoeOwner(o) { if (!o) return false; if (o === 'player' || (MP.active && o === MP.myId)) return false; if (o instanceof Enemy) return !o.dead && !isAlly(PLAYER_T, o); if (typeof o === 'string') return !isAlly(PLAYER_T, o); return false; }
function spotItems() { const out = [];
  for (const g of grenades) if ((g.kind === 'claymore' || g.kind === 'prox' || g.kind === 'c4') && g.stuck && !g.trig && spotFoeOwner(g.owner)) out.push({ key: g, x: g.pos.x, y: g.pos.y + 0.15, z: g.pos.z, name: EQUIP[g.kind].short });
  try { for (const it of FU.items) if (it.bot && spotFoeOwner(it.bot)) out.push({ key: it, x: it.x, y: it.y + 0.45, z: it.z, name: FIELD[it.kind] ? FIELD[it.kind].short : 'GEAR' }); } catch (e) {}
  return out.filter(o => Math.hypot(o.x - player.pos.x, o.z - player.pos.z) < 40); }
function spotTick(dt) { let n = 0; const on = game.state === 'play' && player.alive && hasPerk('spot') && !PRED.on;
  if (on) { const items = spotItems(); aimBasis(); let aim = null, best = 0.9985;
    for (const o of items) { let sp = SPOT.pool[n]; if (!sp) { sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: spotTex(), depthTest: false, depthWrite: false, transparent: true })); sp.renderOrder = 998; scene.add(sp); SPOT.pool.push(sp); }
      const d = Math.hypot(o.x - camera.position.x, o.y - camera.position.y, o.z - camera.position.z); sp.visible = true; sp.position.set(o.x, o.y, o.z); sp.scale.setScalar(clamp(d * 0.06, 0.5, 2.2)); sp.material.opacity = 0.7 + 0.3 * Math.sin(game.time * 6); n++;
      const c = ((o.x - camera.position.x) * _f.x + (o.y - camera.position.y) * _f.y + (o.z - camera.position.z) * _f.z) / (d || 1); if (c > best && !SPOT.pinged.has(o.key)) { best = c; aim = o; } }
    if (aim && SPOT.aimK === aim.key) { SPOT.aimT += dt; if (SPOT.aimT > 0.5) { SPOT.pinged.add(aim.key); try { pingAt(aim.x, aim.y + 0.3, aim.z); } catch (e) {} showHint('SPOTTED · ENEMY ' + aim.name, '#ff6b5a'); } } else { SPOT.aimK = aim ? aim.key : null; SPOT.aimT = 0; } }
  for (let i = n; i < SPOT.pool.length; i++) SPOT.pool[i].visible = false; }
