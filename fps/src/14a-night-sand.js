// ============================================================ NIGHT & SANDSTORM variants (Settings → Weather). Night: moonlight, stars, your weapon light
// (L) and night vision (N); enemy weapon lights give them away. Sandstorm: a thick orange haze that gusts, blowing grit, loud wind.
const _wTheme = weatherTheme; weatherTheme = function (th) { const w = settings.weather || 'clear';
  if (w === 'night') { const sd = th.shadowSun || th.sunDir; return Object.assign({}, th, { skyTop: 0x03060c, skyBottom: 0x121a28, sunColor: 0x8ea8d8, fog: 0x080c14, fogNear: 6, fogFar: 105, hemiSky: 0x40506e, hemiGround: 0x0a0a0e, hemi: th.hemi * 0.16, sunLight: 0x9ab4e8, sun: th.sun * 0.14,
      stars: true, clouds: 0, cloudColor: 0x303846, farGround: 0x141618, sunDir: [-sd[0], 0.75, -sd[2]], shadowSun: [-sd[0], 1, -sd[2]], night: true }); }
  if (w === 'sand') return Object.assign({}, th, { skyTop: 0xa87a4c, skyBottom: 0xd6ae7c, sunColor: 0xffd8a0, fog: 0xbe9466, fogNear: 2, fogFar: 62, hemiSky: 0xe2c49a, hemiGround: 0x7a5a3a, hemi: th.hemi * 0.95, sunLight: 0xffd2a0, sun: th.sun * 0.33, clouds: 0, farGround: 0xb08a5c, sand: true });
  return _wTheme(th); };
const NIGHT = { on: false, lamp: null, lampOn: true, nvg: false, pool: [], glows: [] };
const _wStart = weatherStart, _wStop = weatherStop, _wTick = weatherTick;
weatherStop = function () { _wStop(); nightStop(); sandStop(); };
weatherStart = function () { _wStart(); const w = settings.weather || 'clear'; if (!world) return; if (w === 'night' || (world.th && world.th.night)) nightStart(); else if (w === 'sand') sandStart(); };
weatherTick = function (dt) { _wTick(dt); if (NIGHT.on) nightTick(dt); if (SAND.on) sandTick(dt); };
function nightStart() { NIGHT.on = true; NIGHT.nvg = false; NIGHT.lampOn = true;
  const L = new THREE.SpotLight(0xfff0dc, 26, 42, 0.36, 0.55, 1.4); L.position.set(0.18, -0.12, 0); L.target.position.set(0.05, -0.1, -10); camera.add(L, L.target); NIGHT.lamp = L; if (!camera.parent) scene.add(camera);
  for (let i = 0; i < (settings.quality === 'low' ? 1 : 3); i++) { const s = new THREE.SpotLight(0xffeedd, 14, 30, 0.34, 0.6, 1.5); s.visible = false; scene.add(s, s.target); NIGHT.pool.push(s); } /* the nearest enemies' weapon lights really light the walls */
  showHint('NIGHT OPS · L WEAPON LIGHT · N NIGHT VISION', '#9ab4e8'); }
function nightStop() { NIGHT.on = false; if (NIGHT.vmL) { vmScene.remove(NIGHT.vmL); NIGHT.vmL = null; } if (NIGHT.lamp) { camera.remove(NIGHT.lamp, NIGHT.lamp.target); NIGHT.lamp.dispose && NIGHT.lamp.dispose(); NIGHT.lamp = null; } for (const s of NIGHT.pool) { scene.remove(s, s.target); s.dispose && s.dispose(); } NIGHT.pool = []; nvgSet(false);
  for (const g of NIGHT.glows) if (g.parent) g.parent.remove(g); NIGHT.glows = []; }
const _glowTex = (() => { let t = null; return () => t || (t = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,250,235,1)'); r.addColorStop(0.25, 'rgba(255,240,210,0.55)'); r.addColorStop(1, 'rgba(255,230,200,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })()); })();
function nightGear(o) { /* a lens glow and a faint beam on a soldier's weapon */ const gm = o.gun; if (!gm || !gm.flash || o._nlight === gm) return; o._nlight = gm; const fp = gm.flash.position, par = gm.flash.parent, fw = Math.sign(fp.z) || 1;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: _glowTex(), color: 0xfff2dc, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); sp.scale.setScalar(0.5); sp.position.set(fp.x, fp.y - 0.03, fp.z - fw * 0.12); par.add(sp);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(1.4, 9, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff0d8, transparent: true, opacity: 0.045, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: true }));
  cone.rotation.x = fw > 0 ? -Math.PI / 2 : Math.PI / 2; cone.position.set(fp.x, fp.y - 0.03, fp.z + fw * 4.4); par.add(cone); NIGHT.glows.push(sp, cone); o._nglow = sp; }
function nightTick(dt) { const L = NIGHT.lamp; if (L) L.visible = NIGHT.lampOn && player.alive && !NIGHT.nvg;
  if (!NIGHT.vmL) { NIGHT.vmL = new THREE.PointLight(0xfff0dc, 0.25, 1.2, 1.5); NIGHT.vmL.position.set(0.08, -0.12, -0.55); vmScene.add(NIGHT.vmL); } NIGHT.vmL.visible = !!(L && L.visible); /* your weapon light spills onto the gun and hands */
  const foes = []; for (const e of enemies) if (!e.dead && e.group && e.gun) { nightGear(e); if (e._nglow) e._nglow.visible = true; if (!isAlly(PLAYER_T, e)) foes.push(e); } else if (e.dead && e._nglow) e._nglow.visible = false;
  for (const r of remoteList) if (r.group && r.gun) nightGear(r);
  const cp = camera.position; foes.sort((a, b) => a.pos.distanceToSquared(cp) - b.pos.distanceToSquared(cp));
  NIGHT.pool.forEach((s, i) => { const e = foes[i]; if (!e || e.pos.distanceTo(cp) > 45) { s.visible = false; return; } s.visible = true; e.eye ? e.eye(s.position) : s.position.set(e.pos.x, e.pos.y + 1.4, e.pos.z); const y = e.yaw + Math.PI, p = e.aimPitch || 0;
    s.target.position.set(s.position.x - Math.sin(y) * 10 * Math.cos(p), s.position.y + Math.sin(p) * 10, s.position.z - Math.cos(y) * 10 * Math.cos(p)); s.target.updateMatrixWorld(); }); }
function nvgSet(on) { NIGHT.nvg = !!on; const c = renderer.domElement; c.style.filter = on ? 'brightness(3.4) contrast(1.25) grayscale(1) sepia(1) hue-rotate(58deg) saturate(2.6)' : ''; let ov = $('nvgov');
  if (!ov) { ov = document.createElement('div'); ov.id = 'nvgov'; document.body.appendChild(ov); } ov.className = on ? 'on' : ''; }
function nightKey(code) { if (!NIGHT.on || game.state !== 'play') return false; if (code === 'KeyL') { NIGHT.lampOn = !NIGHT.lampOn; sfx.play('mtap'); return true; } if (code === 'KeyN') { nvgSet(!NIGHT.nvg); sfx.play('switch'); showHint(NIGHT.nvg ? 'NIGHT VISION ON' : 'NIGHT VISION OFF', '#8f8'); return true; } return false; }
addEventListener('keydown', e => { if (!e.repeat && nightKey(e.code)) e.preventDefault(); });
/* ---- sandstorm ---- */
const SAND = { on: false, pts: null, v: null, t: 0 };
function sandStart() { SAND.on = true; const N = settings.quality === 'low' ? 700 : 1800, pos = new Float32Array(N * 3); SAND.v = new Float32Array(N); for (let i = 0; i < N; i++) { pos.set([rand(-24, 24), rand(-1, 9), rand(-24, 24)], i * 3); SAND.v[i] = rand(9, 18); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  SAND.pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xd0a878, size: 0.06, transparent: true, opacity: 0.55, depthWrite: false, sizeAttenuation: true, fog: true })); SAND.pts.frustumCulled = false; scene.add(SAND.pts);
  SAND.dir = new V3(1, 0, 0.35).normalize(); SAND.f0 = scene.fog ? scene.fog.far : 62; }
function sandStop() { SAND.on = false; if (SAND.pts) { scene.remove(SAND.pts); SAND.pts.geometry.dispose(); SAND.pts = null; } }
function sandTick(dt) { if (!SAND.pts) return; const a = SAND.pts.geometry.attributes.position.array, cp = camera.position, d = SAND.dir; SAND.t += dt; SAND.pts.position.set(Math.round(cp.x), Math.round(cp.y), Math.round(cp.z));
  const gust = 0.6 + 0.4 * Math.sin(SAND.t * 0.35) * Math.sin(SAND.t * 0.13 + 1); /* gusts: the haze thickens and thins */
  for (let i = 0, n = SAND.v.length; i < n; i++) { const k = i * 3, s = SAND.v[i] * dt * (0.6 + gust); a[k] += d.x * s; a[k + 2] += d.z * s; a[k + 1] += Math.sin(SAND.t * 3 + i) * dt * 0.6;
    if (a[k] > 24 || a[k + 2] > 24) { a[k] = -24 + rand(0, 4); a[k + 2] = rand(-24, 24); a[k + 1] = rand(-1, 9); if (Math.random() < 0.5) { a[k] = rand(-24, 24); a[k + 2] = -24; } } }
  SAND.pts.geometry.attributes.position.needsUpdate = true; if (scene.fog) { scene.fog.far = SAND.f0 * (1.25 - gust * 0.5); scene.fog.near = 1.5; }
  if (ambience.wind && ambience.wind.g && sfx.ok()) ambience.wind.g.gain.setTargetAtTime(0.13 + gust * 0.22, sfx.ctx.currentTime, 0.8); }
