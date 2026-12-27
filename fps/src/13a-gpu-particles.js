// ============================================================ #313 GPU PARTICLES
/* Smoke, dust, muzzle wisps and fire puffs move to the GPU: two instanced quads (alpha + additive) of 2048 slots each, written
   once at spawn and animated entirely in the vertex shader from that spawn data (the same drag / buoyancy / growth / fade curves
   the old sprites used, solved in closed form), so a firefight's worth of smoke is two draw calls instead of up to 180.
   Soft particles: on High/Ultra they are drawn in their own pass straight after the scene, reading the scene depth, and fade
   out where they meet walls, floors and bodies instead of slicing through them in hard lines; they also fade before they reach
   the lens. Below High (or with Soft particles off) they draw in the scene with an ordinary depth test.
   Settings → Graphics → Soft particles. */
const GPUP = { N: 2048, t: 0, sets: null, scene: new THREE.Scene(), pass: null, U: null, inPass: false };
const GPUP_VS = `
attribute vec3 aP, aV; attribute vec4 aT, aC, aX;
#ifdef CURL
${GSIM_NOISE}
#endif
uniform float uTime; varying vec2 vUv; varying vec4 vCol; varying float vZ, vR;
#include <fog_pars_vertex>
void main() {
  float age = uTime - aT.x, k = age / aT.y;
  if (k < 0.0 || k >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float e = exp(-2.2 * age); vec3 vt = vec3(0.0, aX.x / 2.2, 0.0);
  vec3 p = aP + vt * age + (aV - vt) * (1.0 - e) / 2.2;            /* dv/dt = -2.2 v + buoy: exact */
  #ifdef CURL
  p += gsCurl(aP * 0.35 + vec3(0.0, age * 0.25, 0.0)) * min(age, 4.0) * 0.22 * (aX.y > 0.5 ? 0.3 : 1.0); /* #320 curl-noise swirl: smoke curls instead of drifting in straight lines */
  #endif
  float s = aT.z * (1.0 + aT.w * sqrt(k)), r = aX.z + aX.w * age;
  float a = aC.a * min(1.0, k * 8.0) * (aX.x > 0.5 ? 1.0 - k * k : (1.0 - k) * (1.0 - k));
  vec3 c = aC.rgb; if (aX.y > 0.5) c *= vec3(1.0 - k * 0.5, 1.0 - k * 0.8, 1.0 - k); /* fire cools from yellow to deep red */
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0); vec2 q = position.xy; mvPosition.xy += mat2(cos(r), sin(r), -sin(r), cos(r)) * q * s;
  gl_Position = projectionMatrix * mvPosition; vUv = uv; vCol = vec4(c, a); vZ = -mvPosition.z; vR = s * 0.5;
  #include <fog_vertex>
}`;
const GPUP_FS = `
uniform sampler2D map, tDepth; uniform vec2 uRes; uniform float uSoft, uNear, uFar; varying vec2 vUv; varying vec4 vCol; varying float vZ, vR;
#include <fog_pars_fragment>
void main() {
  vec4 tx = texture2D(map, vUv); float a = tx.a * vCol.a;
  a *= clamp((vZ - uNear - 0.05) / max(0.4, vR), 0.0, 1.0);           /* never a wall of smoke stuck to the lens */
  if (uSoft > 0.5) { float d = texture2D(tDepth, gl_FragCoord.xy / uRes).x, sz = uNear * uFar / (uFar - d * (uFar - uNear));
    a *= clamp((sz - vZ) / max(0.15, vR * 0.6), 0.0, 1.0); }          /* soft: fade where the puff meets the scene */
  if (a < 0.003) discard;
  gl_FragColor = vec4(vCol.rgb * tx.rgb, a);
  #include <fog_fragment>
}`;
function gpupMake(add) {
  const N = GPUP.N, q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry();
  g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.instanceCount = N;
  const at = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
  const A = { aP: at('aP', 3), aV: at('aV', 3), aT: at('aT', 4), aC: at('aC', 4), aX: at('aX', 4) };
  for (let i = 0; i < N; i++) A.aT.array[i * 4] = -1e9, A.aT.array[i * 4 + 1] = 1; /* every slot starts long dead */
  const m = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: null }, tDepth: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uSoft: { value: 0 }, uNear: { value: 0.1 }, uFar: { value: 1000 }, uTime: { value: 0 } }]),
    vertexShader: GPUP_VS, fragmentShader: GPUP_FS, defines: GFX !== 'low' ? { CURL: 1 } : {}, transparent: true, depthWrite: false, fog: true, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending });
  m.uniforms.map.value = softPuffTex();
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 3; scene.add(mesh);
  return { mesh, m, A, i: 0, dirty: false };
}
function gpupInit() { if (!GPUP.sets) GPUP.sets = [gpupMake(false), gpupMake(true)]; return GPUP.sets; }
function gpuPuff(p, v, size, grow, life, col, op, add, buoy) {
  const S = gpupInit()[add ? 1 : 0], i = S.i, A = S.A; S.i = (i + 1) % GPUP.N; S.dirty = true;
  A.aP.array.set([p.x, p.y, p.z], i * 3); A.aV.array.set([v.x, v.y, v.z], i * 3); A.aT.array.set([GPUP.t, life, size, grow], i * 4);
  A.aC.array.set([col[0], col[1], col[2], op], i * 4); A.aX.array.set([buoy, add ? 1 : 0, Math.random() * 6.28, rand(-0.6, 0.6)], i * 4);
}
function gpupTick(dt) {
  GPUP.t += dt; if (!GPUP.sets) return;
  const soft = !!(GPUP.pass && composer && composer.passes.includes(GPUP.pass) && settings.cin_softp !== 'off'), home = soft ? GPUP.scene : scene;
  GPUP.scene.fog = scene.fog;
  for (const S of GPUP.sets) {
    if (S.mesh.parent !== home) home.add(S.mesh);
    S.m.uniforms.uTime.value = GPUP.t; if (!soft) { S.m.uniforms.uSoft.value = 0; S.m.depthTest = true; }
    if (S.dirty) { for (const k in S.A) S.A[k].needsUpdate = true; S.dirty = false; }
  }
}
/* the post pass (High/Ultra): after the scene (and the atmosphere pass, which leaves the scene depth on the other buffer) */
function gpupPass() {
  if (!HQ) return null;
  return GPUP.pass = { enabled: true, needsSwap: false, clear: false, renderToScreen: false, setSize() {}, dispose() {},
    render(r, wb, rb) {
      const pOk = !!(GPUP.sets && GPUP.sets[0].mesh.parent === GPUP.scene); if (!pOk && !(typeof VAPOR !== 'undefined' && VAPOR.meshes.size)) return;
      const at = CIN.atmos && CIN.atmos.enabled ? CIN.atmos.uniforms.tDepth.value : null, own = !at || at === rb.depthTexture; /* no atmosphere pass this frame: the depth is on the buffer we draw into, so use a plain depth test */
      try { vaporBind(own ? null : at, rb); } catch (e) {} /* #324 */
      if (pOk) for (const S of GPUP.sets) { const U = S.m.uniforms; U.tDepth.value = own ? null : at; U.uSoft.value = own ? 0 : 1; S.m.depthTest = own; U.uRes.value.set(rb.width, rb.height); U.uNear.value = camera.near; U.uFar.value = camera.far; }
      const ac = r.autoClear; r.autoClear = false; r.setRenderTarget(rb); r.render(GPUP.scene, camera); r.autoClear = ac;
    } };
}
/* sniper picture-in-picture scope renders the main scene: lend it the particles for that render (plain depth test) */
function gpupLend(sc, on) {
  try { for (const [sm] of VAPOR.meshes) if (sm.pts) sm.pts.visible = !!on; } catch (e) {} /* #324 the scope's render has no volumes: show the sprite clouds there */
  if (!GPUP.sets || GPUP.sets[0].mesh.parent === scene) return;
  for (const S of GPUP.sets) { if (on) { sc.add(S.mesh); S.m.uniforms.uSoft.value = 0; S.m.depthTest = true; } else GPUP.scene.add(S.mesh); }
}
if (window.__bpDebug) window.__bpPuff = (x, y, z, n) => { for (let i = 0; i < (n || 1); i++) spawnPuff(new V3(x + rand(-0.6, 0.6), y + rand(-0.2, 0.4), z + rand(-0.6, 0.6)), new V3(rand(-0.3, 0.3), rand(0, 0.3), rand(-0.3, 0.3)), 0.9, 1.5, 6, [0.8, 0.78, 0.75], 0.7, false, 0.1); }; /* test hook */
