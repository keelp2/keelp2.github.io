// ============================================================ SKY
const skyMat = new THREE.ShaderMaterial({
  uniforms: { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() }, sunDir: { value: new V3(0, 1, 0) }, sunColor: { value: new THREE.Color() },
    hdri: { value: null }, hdriK: { value: 0 }, hdriRot: { value: 0 }, hdriExp: { value: 1 }, hdriTint: { value: new THREE.Color(1, 1, 1) },
    cloudK: { value: 0 }, cloudT: { value: 0 }, cloudCol: { value: new THREE.Color(1, 1, 1) }, cloudDark: { value: new THREE.Color(0.5, 0.55, 0.6) }, cloudWind: { value: new THREE.Vector2(1, 0.3) } }, defines: { CSTEPS: 12 },
  vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform vec3 top; uniform vec3 bottom; uniform vec3 sunDir; uniform vec3 sunColor; varying vec3 vP;
    uniform sampler2D hdri; uniform float hdriK, hdriRot, hdriExp; uniform vec3 hdriTint;
    uniform float cloudK, cloudT; uniform vec3 cloudCol, cloudDark; uniform vec2 cloudWind;
    float ch(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float cn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(ch(i), ch(i + vec3(1, 0, 0)), f.x), mix(ch(i + vec3(0, 1, 0)), ch(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(ch(i + vec3(0, 0, 1)), ch(i + vec3(1, 0, 1)), f.x), mix(ch(i + vec3(0, 1, 1)), ch(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
    /* #325 cloud density in a slab 1.5-2.8 km up (units: km); coverage cloudK eats into a billowing fbm */
    float cd(vec3 p, int o) { vec3 q = p * 0.9 + vec3(cloudWind.x, 0.0, cloudWind.y) * cloudT * 0.012; float n = cn(q) * 0.5 + cn(q * 2.03 + 1.7) * 0.28; if (o > 2) n += cn(q * 4.1 - 3.1) * 0.14 + cn(q * 8.3 + 5.3) * 0.08;
      float hh = (p.y - 1.5) / 1.3, prof = smoothstep(0.0, 0.18, hh) * smoothstep(1.0, 0.45, hh); /* flat-ish bases, rounded tops */
      return clamp((n - (1.0 - cloudK)) * 2.6 * prof, 0.0, 1.0); }
    vec4 clouds(vec3 d) { if (d.y < 0.015) return vec4(0.0, 0.0, 0.0, 1.0); float t0 = 1.5 / d.y, t1 = min(2.8 / d.y, 40.0); if (t0 > 38.0) return vec4(0.0, 0.0, 0.0, 1.0);
      float dt = (t1 - t0) / float(CSTEPS), j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), T = 1.0; vec3 C = vec3(0.0), sd = normalize(sunDir);
      float mu = dot(d, sd), ph = 0.6 + 1.4 * pow(max(mu, 0.0), 8.0); /* bright silver lining toward the sun */
      for (int i = 0; i < CSTEPS; i++) { vec3 p = d * (t0 + (float(i) + j) * dt); float dn = cd(p, 3); if (dn > 0.01) {
          float sh = exp(-cd(p + sd * 0.25, 2) * 3.5), up = clamp((p.y - 1.5) / 1.3, 0.0, 1.0);
          vec3 L = mix(cloudDark, cloudCol, sh * 0.75 + up * 0.25) * (0.85 + 0.15 * ph) + sunColor * sh * ph * 0.18;
          float a = 1.0 - exp(-dn * dt * 9.0); C += T * a * L; T *= 1.0 - a; if (T < 0.03) break; } }
      float far = smoothstep(38.0, 12.0, t0); return vec4(C * far, mix(1.0, T, far)); } /* thin out toward the horizon, where the photo's haze takes over */
    void main(){ vec3 d = normalize(vP); float h = clamp(d.y*1.4+0.12,0.0,1.0); vec3 c = mix(bottom, top, pow(h,0.65));
    if (hdriK > 0.0) { /* #309 photographed CC0 sky (Poly Haven HDRI, sun removed offline), turned so its sun sits where this map's sun is */
      float ca = cos(hdriRot), sa = sin(hdriRot); vec3 r = vec3(ca * d.x - sa * d.z, d.y, sa * d.x + ca * d.z);
      float u1 = atan(r.z, r.x) * 0.15915494 + 0.5, u2 = fract(u1 + 0.5) - 0.5; float uu = fwidth(u1) < fwidth(u2) + 1e-6 ? u1 : u2; /* no seam line where the panorama wraps */
      vec3 hc = texture2D(hdri, vec2(uu, asin(clamp(r.y, -1.0, 1.0)) * 0.31830989 + 0.5)).rgb * hdriExp * hdriTint;
      float hm = smoothstep(-0.02, 0.2, d.y); hc = mix(bottom, hc, hm); /* below the horizon it melts into this map's haze */
      c = mix(c, hc, hdriK); }
    float s = max(dot(d, normalize(sunDir)),0.0); c += sunColor*(pow(s,600.0)*3.0 + pow(s,12.0)*0.25);
    if (cloudK > 0.0) { vec4 cl = clouds(d); c = c * cl.a + cl.rgb; }
    gl_FragColor = vec4(c,1.0);
    #include <colorspace_fragment>
    }`,
  side: THREE.BackSide, depthWrite: false, fog: false,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(450, 32, 16), skyMat); sky.frustumCulled = false; sky.renderOrder = -10; sky.userData.noAO = true; scene.add(sky);
/* #309 HDRI SKIES: per weather, a real CC0 panorama (Poly Haven, Greg Zaal / Jarod Guest) baked offline to a 2K sun-free display
   sky; az = its sun's azimuth. Day maps on Medium and up; night maps keep their star field. It also feeds the reflection
   environment (makeEnvMap renders this same sky), so metal, glass and wet ground mirror the photographed clouds. */
const HDRI = { clear: { f: 'sky_clear', az: 0.5967, exp: 1.0 }, rain: { f: 'sky_rain', az: 0.5139, exp: 0.95 }, dusk: { f: 'sky_dusk', az: 0.6274, exp: 1.05 } }, HDRC = {};
const hdriOn = () => GFX !== 'low' && settings.cin_hdri !== 'off';
const cloudsOn = () => HQ && settings.cin_clouds !== 'off';
function applyClouds(th) { /* #325 coverage and colour by weather; night skies keep their stars clear */
  const U = skyMat.uniforms, wx = settings.weather || 'clear'; skyMat.defines.CSTEPS = ULTRA ? 22 : 12; skyMat.needsUpdate = true;
  if (!cloudsOn() || th.stars || th.night) { U.cloudK.value = 0; return; }
  U.cloudK.value = wx === 'rain' ? 0.72 : wx === 'dusk' ? 0.44 : 0.36 + (hashStr(String(th.skyTop)) % 7) * 0.012;
  const sc = new THREE.Color(th.sunColor || 0xfff0d0), top = new THREE.Color(th.skyTop || 0x88aadd);
  U.cloudCol.value.set(1, 1, 1).lerp(sc, 0.35).multiplyScalar(wx === 'rain' ? 0.62 : 1.0); U.cloudDark.value.copy(top).lerp(new THREE.Color(0x707884), 0.6).multiplyScalar(wx === 'rain' ? 0.55 : 0.8);
  const a = (hashStr(String(th.fog)) % 628) / 100; U.cloudWind.value.set(Math.cos(a), Math.sin(a)); }
function applyHdriSky(th) {
  try { applyClouds(th); } catch (e) {}
  const U = skyMat.uniforms; U.hdriK.value = 0; HDRI.k = 0; if (!hdriOn() || th.night || th.stars) return;
  const h = HDRI[settings.weather] || HDRI.clear, sd = U.sunDir.value; U.hdriRot.value = h.az - Math.atan2(sd.z, sd.x);
  const top = new THREE.Color(th.skyTop), lum = Math.max(0.02, top.r * 0.2126 + top.g * 0.7152 + top.b * 0.0722); U.hdriTint.value.set(1, 1, 1).lerp(top.clone().multiplyScalar(0.5 / lum).addScalar(0.5), 0.22);
  U.hdriExp.value = h.exp * (th.sun !== undefined ? clamp(0.75 + 0.25 * th.sun, 0.75, 1.15) : 1);
  const w = world, done = t => { if (world !== w) return; U.hdri.value = t; U.hdriK.value = 1; HDRI.k = 1; makeEnvMap(th); };
  if (HDRC[h.f] && HDRC[h.f].image) return done(HDRC[h.f]);
  const t = (HDRC[h.f] = phLoader.load('tex/' + h.f + '.jpg', tt => done(tt), undefined, () => console.warn('sky failed', h.f)));
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = Math.min(4, maxAniso);
}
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
/* #196 rain that sounds like rain: thousands of single droplets (short decaying 'plips' of random pitch and loudness) over a soft low wash, built once into a seamless 6 s stereo loop. White noise alone reads as static. */
function rainBuffer(c) { if (RAIN.buf && RAIN.buf.sampleRate === c.sampleRate) return RAIN.buf; const sr = c.sampleRate, L = sr * 6, X = (sr * 0.25) | 0, b = c.createBuffer(2, L, sr);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch), wash = new Float32Array(L + X); let br = 0, lp = 0;
    for (let i = 0; i < L + X; i++) { const w = Math.random() * 2 - 1; br = (br + 0.02 * w) / 1.02; lp += (w - lp) * 0.12; wash[i] = br * 2.2 + lp * 0.35; }
    for (let i = 0; i < L; i++) d[i] = i < X ? wash[i] * (i / X) + wash[L + i] * (1 - i / X) : wash[i];
    for (let k = 0; k < 6 * 650; k++) { const t0 = (Math.random() * L) | 0, big = Math.random() < 0.06, f = (big ? 900 : 2200) + Math.random() * (big ? 1600 : 4800), dec = (big ? 0.004 : 0.0012) + Math.random() * 0.004, a = (0.03 + Math.random() * 0.12) * (big ? 2.2 : 1), n = Math.min((dec * 7 * sr) | 0, L), w = 2 * Math.PI * f / sr, ph = Math.random() * 6.28, fd = 1 - 0.3 * Math.random() / n;
      let ff = w; for (let j = 0; j < n; j++) { d[(t0 + j) % L] += a * Math.sin(ph + ff * j) * Math.exp(-j / (dec * sr)); ff *= fd; } }
    let pk = 0; for (let i = 0; i < L; i++) pk = Math.max(pk, Math.abs(d[i])); const s = 0.9 / (pk || 1); for (let i = 0; i < L; i++) d[i] *= s; }
  return RAIN.buf = b; }
function weatherStart() { weatherStop(); if ((settings.weather || 'clear') !== 'rain' || !world) return; RAIN.on = true;
  const N = settings.quality === 'low' ? 600 : 1500, pos = new Float32Array(N * 6); RAIN.v = new Float32Array(N);
  for (let i = 0; i < N; i++) { const x = rand(-22, 22), y = rand(-2, 18), z = rand(-22, 22); pos.set([x, y, z, x + 0.03, y - 0.55, z + 0.02], i * 6); RAIN.v[i] = rand(16, 22); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  RAIN.mesh = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xc8d4e0, transparent: true, opacity: 0.32, depthWrite: false, fog: true })); RAIN.mesh.frustumCulled = false; scene.add(RAIN.mesh);
  for (const o of [world.group]) o.traverse(m => { const M = m.isMesh && m.material; if (M && M.isMeshStandardMaterial && !M.userData.wet && !m.userData.gd && !M.transparent) { M.userData.wet = true; M.roughness = Math.max(0.3, M.roughness * 0.7); M.envMapIntensity = Math.min(1.2, (M.envMapIntensity || 1) * 1.25); } }); /* everything glistens — once per MATERIAL (#198: shared materials were wetted once per mesh, roughness fell to 0 and reflections blew out to white squares) */
  try { if (sfx.ok()) { const c = sfx.ctx, n = c.createBufferSource(), lp = c.createBiquadFilter(), g2 = c.createGain(); n.buffer = rainBuffer(c); n.loop = true; lp.type = 'lowpass'; lp.frequency.value = 6500; lp.Q.value = 0.5; g2.gain.setValueAtTime(0.0001, c.currentTime); g2.gain.linearRampToValueAtTime(0.03, c.currentTime + 2.5); n.connect(lp); lp.connect(g2); g2.connect(sfx.sfxBus || c.destination); n.start(); RAIN.snd = { n, g2 }; } } catch (e) {} /* #196 quiet bed under the fight, not a wall of static */
  RAIN.nextThunder = game.time + rand(8, 25); }
function weatherStop() { RAIN.on = false; if (RAIN.mesh) { scene.remove(RAIN.mesh); RAIN.mesh.geometry.dispose(); RAIN.mesh = null; } if (RAIN.snd) { try { RAIN.snd.n.stop(); } catch (e) {} RAIN.snd = null; } }
function weatherTick(dt) { if (!RAIN.on || !RAIN.mesh) return; const P = RAIN.mesh.geometry.attributes.position, a = P.array, cp = camera.position;
  RAIN.mesh.position.set(Math.round(cp.x), Math.round(cp.y), Math.round(cp.z));
  for (let i = 0, n = RAIN.v.length; i < n; i++) { const k = i * 6, dy = RAIN.v[i] * dt; a[k + 1] -= dy; a[k + 4] -= dy; a[k] += dy * 0.06; a[k + 3] += dy * 0.06;
    if (a[k + 1] < -3) { const x = rand(-22, 22), z = rand(-22, 22), y = rand(14, 18); a[k] = x; a[k + 1] = y; a[k + 2] = z; a[k + 3] = x + 0.03; a[k + 4] = y - 0.55; a[k + 5] = z + 0.02; } }
  P.needsUpdate = true;
  if (game.time > RAIN.nextThunder) { RAIN.nextThunder = game.time + rand(15, 40); try { sfx.boom(600 + rand(0, 900), 0, 0.5); } catch (e) {} const h = world.group.children.find(o => o.isHemisphereLight); if (h) { const i0 = h.intensity; h.intensity = i0 * 3.5; setTimeout(() => { h.intensity = i0; }, 90); } } } /* distant thunder with a sheet-lightning flash */
