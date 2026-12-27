// ============================================================ #324 RAY-MARCHED VAPOR — smoke, gas and phosphorus clouds as lit volumes
/* Every cloud made by makeSmoke (smoke grenades, white phosphorus, gas, killstreak smoke screens) becomes a real volume on
   High/Ultra instead of a ball of sprites. A box around the cloud is drawn from the inside faces; each pixel marches its view ray
   through it front to back:
   - density = a squashed ellipsoid (heavier near the ground, growing with the cloud) eroded by 3-octave 3D noise that boils
     upward and drifts with the wind, so the edge is wispy and the core is a solid wall;
   - lighting = one shadow tap toward the sun (Beer's law through the cloud) with a forward-scattering phase, so the sunny side
     glows, the underside goes dark and backlit edges silver; ambient from the sky/fog colour;
   - the march stops at the scene depth, so walls, floors and players cut the cloud softly instead of poking through sprites.
   The cloud's size, opacity and lifetime are exactly the gameplay ones (smokeBlocked is unchanged). Drawn in the soft-particle
   pass, which has the scene depth; without it (or with the setting off) the sprite clouds are used. */
const VAPOR = { meshes: new Map(), geo: null, t: 0 };
const vaporOn = () => HQ && settings.cin_vapor !== 'off' && !!(GPUP.pass && composer && composer.passes.includes(GPUP.pass)) && settings.cin_softp !== 'off';
const VAPOR_FS = `
uniform sampler2D tDepth; uniform vec2 uRes; uniform float uNear, uFar, uHasD, uTime, uR, uH, uOp, uSeed; uniform vec3 uC, uCol, uSun, uSunC, uAmb;
varying vec3 vW;
float vh(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(vh(i), vh(i + vec3(1, 0, 0)), f.x), mix(vh(i + vec3(0, 1, 0)), vh(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(vh(i + vec3(0, 0, 1)), vh(i + vec3(1, 0, 1)), f.x), mix(vh(i + vec3(0, 1, 1)), vh(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float dens(vec3 p, int oct) {
  vec3 q = p - uC; float h = uH; vec3 e = vec3(q.x / uR, (q.y + h * 0.15) / (h * 0.62), q.z / uR);
  float sh = 1.0 - length(e) + 0.25 * (1.0 - smoothstep(-0.9, 0.2, e.y)); if (sh < -0.35) return 0.0;  /* heavier, flatter base */
  vec3 w = p * 0.55 + vec3(uSeed, -uTime * 0.22 + uSeed * 0.3, uTime * 0.05); float n = vn(w) * 0.55 + vn(w * 2.1 + 3.1) * 0.3; if (oct > 2) n += vn(w * 4.7 - 1.7) * 0.15;
  return clamp(sh * 1.7 + (n - 0.5) * 1.6, 0.0, 1.0); }
void main() {
  vec3 ro = cameraPosition, rd = normalize(vW - ro);
  vec3 bmin = uC - vec3(uR * 1.1, uH * 0.75, uR * 1.1), bmax = uC + vec3(uR * 1.1, uH * 0.85, uR * 1.1);
  vec3 ia = (bmin - ro) / rd, ib = (bmax - ro) / rd, lo = min(ia, ib), hi = max(ia, ib); float t0 = max(max(max(lo.x, lo.y), lo.z), 0.0), t1 = min(min(hi.x, hi.y), hi.z);
  if (uHasD > 0.5) { float d = texture2D(tDepth, gl_FragCoord.xy / uRes).x, sz = uNear * uFar / (uFar - d * (uFar - uNear));
    vec3 fw = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]); t1 = min(t1, sz / max(dot(rd, fw), 1e-3)); }
  if (t1 <= t0) discard;
  float dt = (t1 - t0) / float(VSTEPS), j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uTime * 7.31), T = 1.0; vec3 C = vec3(0.0);
  float mu = dot(rd, uSun), ph = 0.55 + 0.45 * (1.0 - 0.36) / pow(1.0 + 0.36 - 1.2 * mu, 1.5) * 0.5; /* Henyey-Greenstein, forward lobe */
  for (int i = 0; i < VSTEPS; i++) { vec3 p = ro + rd * (t0 + (float(i) + j) * dt); float dd = dens(p, 3); if (dd > 0.002) {
      float sg = dd * uOp * 3.2, ls = dens(p + uSun * uR * 0.35, 2), tl = exp(-ls * uOp * 2.6 * uR * 0.35 * 0.9);
      vec3 L = uCol * (uAmb * (0.55 + 0.45 * (p.y - uC.y + uH) / (uH * 1.6)) + uSunC * tl * ph);
      float a = 1.0 - exp(-sg * dt); C += T * a * L; T *= 1.0 - a; if (T < 0.02) break; } }
  if (T > 0.995) discard;
  gl_FragColor = vec4(C, 1.0 - T); }`;
function vaporMat() { return new THREE.ShaderMaterial({ uniforms: { tDepth: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uNear: { value: 0.05 }, uFar: { value: 600 }, uHasD: { value: 0 }, uTime: { value: 0 },
    uR: { value: 1 }, uH: { value: 1 }, uOp: { value: 0 }, uSeed: { value: 0 }, uC: { value: new THREE.Vector3() }, uCol: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color(1, 1, 1) }, uAmb: { value: new THREE.Color(0.6, 0.65, 0.7) } },
  defines: { VSTEPS: ULTRA ? 36 : 22 }, vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: VAPOR_FS,
  transparent: true, depthWrite: false, depthTest: false, side: THREE.BackSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }); }
const _vSun = new THREE.Color(), _vAmb = new THREE.Color();
function vaporSync(dt) { const on = vaporOn(); VAPOR.t += dt;
  const home = GPUP.scene; for (const [s, m] of VAPOR.meshes) if (!smokes.includes(s) || !on) { if (m.parent) m.parent.remove(m); m.material.dispose(); VAPOR.meshes.delete(s); if (s.pts) s.pts.visible = true; }
  if (!on || !smokes.length) return; if (!VAPOR.geo) VAPOR.geo = new THREE.BoxGeometry(1, 1, 1);
  const th = world && (world.th || world.def.theme) || {}, sun = world && world.sun, sd = (world && world.sunDir) || new V3(0.4, 0.8, 0.3);
  _vSun.copy(sun ? sun.color : new THREE.Color(1, 0.95, 0.85)).multiplyScalar(sun ? clamp(sun.intensity * 0.45, 0.15, 1.6) : 1); _vAmb.set(th.fog || 0xb8c4cc).lerp(new THREE.Color(0x8a9098), 0.35).multiplyScalar(th.stars ? 0.35 : 0.85);
  for (const s of smokes) { let m = VAPOR.meshes.get(s); if (!m) { m = new THREE.Mesh(VAPOR.geo, vaporMat()); m.frustumCulled = false; m.renderOrder = 3; VAPOR.meshes.set(s, m); m.userData.seed = Math.random() * 40; }
    if (m.parent !== home) home.add(m); if (s.pts) s.pts.visible = false;
    const h = Math.min(s.hMax || 4.2, s.r * 0.75) + 0.6, U = m.material.uniforms, drift = s.age * 0.15;
    U.uC.value.set(s.x + drift, s.y + 0.3 + h * 0.5, s.z); U.uR.value = Math.max(0.6, s.r); U.uH.value = h; U.uTime.value = VAPOR.t; U.uSeed.value = m.userData.seed;
    U.uOp.value = s.pts.material.opacity * (s.gas ? 0.55 : 1); U.uCol.value.set(s.pts.material.color); U.uSun.value.copy(sd).normalize(); U.uSunC.value.copy(_vSun); U.uAmb.value.copy(_vAmb);
    m.position.copy(U.uC.value); m.position.y += h * 0.05; m.scale.set(U.uR.value * 2.2, h * 1.6, U.uR.value * 2.2); } }
function vaporBind(tD, rb) { for (const m of VAPOR.meshes.values()) { const U = m.material.uniforms; U.tDepth.value = tD; U.uHasD.value = tD ? 1 : 0; m.material.depthTest = !tD; U.uRes.value.set(rb.width, rb.height); U.uNear.value = camera.near; U.uFar.value = camera.far; } }
if (window.__bpDebug) window.__bpSmoke = (x, y, z) => makeSmoke(new V3(x, y, z)); /* test hook */
if (window.__bpDebug) window.__bpVap = () => [...VAPOR.meshes.values()].map(m => { const U = m.material.uniforms; return { inG: m.parent === GPUP.scene, C: U.uC.value.toArray().map(v => +v.toFixed(2)), R: U.uR.value, H: U.uH.value, op: U.uOp.value, hasD: U.uHasD.value, sun: U.uSunC.value.toArray(), amb: U.uAmb.value.toArray(), passOn: GPUP.pass && GPUP.pass.enabled, cam: camera.position.toArray().map(v => +v.toFixed(2)) }; });
if (window.__bpDebug) window.__bpVapAge = () => smokes.length ? smokes[0].age : 0;
