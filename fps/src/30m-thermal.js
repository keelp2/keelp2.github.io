// ---- THERMAL SCOPE: scoped in, the world drops to dark grey and every body glows white-hot (bots, teammates, online players)
const TH_S = { on: false, mats: new Map(), t: 0 };
function thermalBodies(cb) { for (const list of [enemies, remoteList]) for (const e of list) if (!e.dead && e.group) cb(e.group); }
function thermalGlow(on) { if (on) thermalBodies(g => g.traverse(o => { if (!o.isMesh || !o.material) return; for (const m of Array.isArray(o.material) ? o.material : [o.material]) { if (!m.emissive || TH_S.mats.has(m)) continue; TH_S.mats.set(m, [m.emissive.getHex(), m.emissiveIntensity, m.emissiveMap]); m.emissive.setHex(0xffffff); m.emissiveIntensity = 6; if (m.color) { TH_S.mats.get(m).push(m.color.getHex()); m.color.setHex(0xffffff); } m.emissiveMap = null; m.needsUpdate = true; } }));
  else { for (const [m, [hx, it, map, col]] of TH_S.mats) { if (col !== undefined) m.color.setHex(col); m.emissive.setHex(hx); m.emissiveIntensity = it; m.emissiveMap = map; m.needsUpdate = true; } TH_S.mats.clear(); } }
function thermalTick(dt) { const w = WEAPONS[wst.cur], want = !!w && w.scopeStyle === 'thermal' && wst.ads > 0.92 && player.alive && game.state === 'play' && !PRED.on;
  if (want !== TH_S.on) { TH_S.on = want; renderer.domElement.style.filter = want ? 'grayscale(1) brightness(0.85) contrast(1.35)' : ''; thermalGlow(want); $('scope').classList.toggle('thermal', want); }
  else if (want) { TH_S.t -= dt; if (TH_S.t <= 0) { TH_S.t = 0.5; thermalGlow(true); } } /* pick up anyone who spawned since */ }
function thermalReset() { if (TH_S.on) { TH_S.on = false; renderer.domElement.style.filter = ''; thermalGlow(false); } }
