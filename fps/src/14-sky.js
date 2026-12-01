// ============================================================ SKY
const skyMat = new THREE.ShaderMaterial({
  uniforms: { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() }, sunDir: { value: new V3(0, 1, 0) }, sunColor: { value: new THREE.Color() } },
  vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform vec3 top; uniform vec3 bottom; uniform vec3 sunDir; uniform vec3 sunColor; varying vec3 vP;
    void main(){ vec3 d = normalize(vP); float h = clamp(d.y*1.4+0.12,0.0,1.0); vec3 c = mix(bottom, top, pow(h,0.65));
    float s = max(dot(d, normalize(sunDir)),0.0); c += sunColor*(pow(s,600.0)*3.0 + pow(s,12.0)*0.25);
    gl_FragColor = vec4(c,1.0);
    #include <colorspace_fragment>
    }`,
  side: THREE.BackSide, depthWrite: false, fog: false,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(450, 32, 16), skyMat); sky.frustumCulled = false; sky.renderOrder = -10; sky.userData.noAO = true; scene.add(sky);
let stars = null;
function makeStars() {
  const n = 900, p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const u = Math.random(), v = rand(0.05, 1); const th = u * Math.PI * 2, r = Math.sqrt(1 - v * v); p[i * 3] = Math.cos(th) * r * 420; p[i * 3 + 1] = v * 420; p[i * 3 + 2] = Math.sin(th) * r * 420; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false }));
}


// ---------------------------------------------------------------- WEATHER (Settings → Weather: Clear / Rain / Dusk; works on every map)
/* Rain: overcast sky, thick grey fog, a dim cool sun, wet ground, falling streaks around you and a hiss of rain with the odd roll of thunder.
   Dusk: a low orange sun with long shadows, a warm dark sky and fog, the lamps standing out. Visual + audio only (online play is unaffected) */
function weatherTheme(th) { const w = settings.weather || 'clear'; if (w === 'clear') return th; const t = Object.assign({}, th);
  if (w === 'rain') Object.assign(t, { skyTop: 0x4a525c, skyBottom: 0x8a929a, sunColor: 0x9aa4ae, fog: 0x7c848c, fogNear: Math.min(th.fogNear, 10), fogFar: Math.min(th.fogFar, 140), hemiSky: 0x9aa6b4, hemiGround: 0x3a3c3e, hemi: th.hemi * 0.95, sunLight: 0xc8d2dc, sun: th.sun * 0.32, hazeDensity: 0.012, stars: false });
  else if (w === 'dusk') { const sd = th.shadowSun || th.sunDir; Object.assign(t, { skyTop: 0x2c3a5c, skyBottom: 0xf08a4a, sunColor: 0xff9a50, fog: 0xa0705a, fogNear: Math.min(th.fogNear, 20), fogFar: Math.min(th.fogFar, 220), hemiSky: 0x8a7aa0, hemiGround: 0x3a2a22, hemi: th.hemi * 0.7, sunLight: 0xffa060, sun: th.sun * 0.75, hazeDensity: 0.008, stars: false,
      sunDir: [sd[0], 0.16, sd[2]], shadowSun: [sd[0], 0.22, sd[2]] }); }
  return t; }
const RAIN = { on: false, mesh: null, snd: null, nextThunder: 0 };
function weatherStart() { weatherStop(); if ((settings.weather || 'clear') !== 'rain' || !world) return; RAIN.on = true;
  const N = settings.quality === 'low' ? 600 : 1500, pos = new Float32Array(N * 6); RAIN.v = new Float32Array(N);
  for (let i = 0; i < N; i++) { const x = rand(-22, 22), y = rand(-2, 18), z = rand(-22, 22); pos.set([x, y, z, x + 0.03, y - 0.55, z + 0.02], i * 6); RAIN.v[i] = rand(16, 22); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  RAIN.mesh = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xc8d4e0, transparent: true, opacity: 0.32, depthWrite: false, fog: true })); RAIN.mesh.frustumCulled = false; scene.add(RAIN.mesh);
  for (const o of [world.group]) o.traverse(m => { if (m.isMesh && m.material && m.material.isMeshStandardMaterial && !m.userData.wet) { m.userData.wet = true; m.material.roughness *= 0.55; m.material.envMapIntensity = (m.material.envMapIntensity || 1) * 1.5; } }); /* everything glistens */
  try { if (sfx.ok()) { const c = sfx.ctx, n = c.createBufferSource(), bp = c.createBiquadFilter(), g2 = c.createGain(); n.buffer = sfx.nb; n.loop = true; bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 0.4; g2.gain.value = 0.07; n.connect(bp); bp.connect(g2); g2.connect(sfx.sfxBus || c.destination); n.start(); RAIN.snd = { n, g2 }; } } catch (e) {}
  RAIN.nextThunder = game.time + rand(8, 25); }
function weatherStop() { RAIN.on = false; if (RAIN.mesh) { scene.remove(RAIN.mesh); RAIN.mesh.geometry.dispose(); RAIN.mesh = null; } if (RAIN.snd) { try { RAIN.snd.n.stop(); } catch (e) {} RAIN.snd = null; } }
function weatherTick(dt) { if (!RAIN.on || !RAIN.mesh) return; const P = RAIN.mesh.geometry.attributes.position, a = P.array, cp = camera.position;
  RAIN.mesh.position.set(Math.round(cp.x), Math.round(cp.y), Math.round(cp.z));
  for (let i = 0, n = RAIN.v.length; i < n; i++) { const k = i * 6, dy = RAIN.v[i] * dt; a[k + 1] -= dy; a[k + 4] -= dy; a[k] += dy * 0.06; a[k + 3] += dy * 0.06;
    if (a[k + 1] < -3) { const x = rand(-22, 22), z = rand(-22, 22), y = rand(14, 18); a[k] = x; a[k + 1] = y; a[k + 2] = z; a[k + 3] = x + 0.03; a[k + 4] = y - 0.55; a[k + 5] = z + 0.02; } }
  P.needsUpdate = true;
  if (game.time > RAIN.nextThunder) { RAIN.nextThunder = game.time + rand(15, 40); try { sfx.boom(600 + rand(0, 900), 0, 0.5); } catch (e) {} const h = world.group.children.find(o => o.isHemisphereLight); if (h) { const i0 = h.intensity; h.intensity = i0 * 3.5; setTimeout(() => { h.intensity = i0; }, 90); } } } /* distant thunder with a sheet-lightning flash */
