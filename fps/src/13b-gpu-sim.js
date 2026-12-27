// ============================================================ #320 GPU PARTICLE SIMULATION
/* Sparks, debris and embers simulated on the GPU (High/Ultra, float render targets): position+life and velocity+gravity live in
   two 64x64 float textures that a fragment shader steps every frame (ping-pong). Each step:
   - gravity, air drag, and curl-noise turbulence for light particles (embers, ash) so they swirl instead of falling in lines;
   - collision against the last frame's depth buffer: a particle that has slipped just behind the visible surface is put back,
     the surface normal is rebuilt from neighbouring depths, and it bounces (restitution 0.35, friction) — sparks skitter off
     walls and floors, debris rattles to a stop on crates and stairs; a ground plane catches anything off-screen.
   Sparks draw as streaks stretched along their screen-space motion, debris as small round flecks. Emission keeps the old
   Particles API (emit / burst / update): new particles are written into a small spawn texture, stamped with the frame number,
   and picked up by the next step. Medium/Low (or no float render targets) keep the CPU version. */
const GSIM_W = 64;
const GSIM_NOISE = `
vec3 gsH(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx) * 2.0 - 1.0; }
float gsN(vec3 p) { vec3 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(dot(gsH(i), f), dot(gsH(i + vec3(1, 0, 0)), f - vec3(1, 0, 0)), u.x), mix(dot(gsH(i + vec3(0, 1, 0)), f - vec3(0, 1, 0)), dot(gsH(i + vec3(1, 1, 0)), f - vec3(1, 1, 0)), u.x), u.y),
             mix(mix(dot(gsH(i + vec3(0, 0, 1)), f - vec3(0, 0, 1)), dot(gsH(i + vec3(1, 0, 1)), f - vec3(1, 0, 1)), u.x), mix(dot(gsH(i + vec3(0, 1, 1)), f - vec3(0, 1, 1)), dot(gsH(i + vec3(1, 1, 1)), f - vec3(1, 1, 1)), u.x), u.y), u.z); }
vec3 gsCurl(vec3 p) { const float e = 0.12; vec3 a = vec3(0.0, 31.4, 57.1), b = vec3(11.7, 0.0, 93.2);
  float n1 = gsN(p + vec3(0, e, 0) + b) - gsN(p - vec3(0, e, 0) + b), n2 = gsN(p + vec3(0, 0, e) + a) - gsN(p - vec3(0, 0, e) + a);
  float n3 = gsN(p + vec3(0, 0, e)) - gsN(p - vec3(0, 0, e)), n4 = gsN(p + vec3(e, 0, 0) + b) - gsN(p - vec3(e, 0, 0) + b);
  float n5 = gsN(p + vec3(e, 0, 0) + a) - gsN(p - vec3(e, 0, 0) + a), n6 = gsN(p + vec3(0, e, 0)) - gsN(p - vec3(0, e, 0));
  return vec3(n1 - n2, n3 - n4, n5 - n6) / (2.0 * e); }`;
const GSIM_STEP = `
uniform sampler2D tPos, tVel, tSpA, tSpB, tAttr, tDepth; uniform float uFrame, dt, uTime, uGround, uHasDepth, cNear, cFar; uniform mat4 uVP, uVPinv; uniform int uWhich; varying vec2 vUv;
${GSIM_NOISE}
vec3 wpos(vec2 uv) { float d = texture2D(tDepth, uv).x; vec4 c = uVPinv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return c.xyz / c.w; }
float lin(float d) { return cNear * cFar / (cFar - d * (cFar - cNear)); }
void main() {
  vec4 P = texture2D(tPos, vUv), V = texture2D(tVel, vUv), A = texture2D(tSpA, vUv);
  if (A.w == uFrame) { vec4 B = texture2D(tSpB, vUv); P = vec4(A.xyz, texture2D(tAttr, vUv).w); V = B; }       /* emitted this frame */
  else if (P.w > 0.0) {
    float grav = V.w; vec3 v = V.xyz; v.y -= 12.0 * grav * dt; v.xz *= 1.0 - 1.5 * dt;
    if (grav < 0.45) v += gsCurl(P.xyz * 0.6 + vec3(0.0, uTime * 0.4, 0.0)) * (0.45 - grav) * 6.0 * dt;  /* light particles ride the turbulence */
    vec3 np = P.xyz + v * dt;
    if (uHasDepth > 0.5) { vec4 c = uVP * vec4(np, 1.0);
      if (c.w > 0.2) { vec3 n3 = c.xyz / c.w; vec2 uv = n3.xy * 0.5 + 0.5;
        if (uv.x > 0.002 && uv.x < 0.998 && uv.y > 0.002 && uv.y < 0.998) { float sz = lin(texture2D(tDepth, uv).x), pz = c.w;
          if (pz > sz + 0.02 && pz < sz + 0.45 && sz > 1.2) {                                   /* slipped just behind a visible surface */
            vec3 s0 = wpos(uv), s1 = wpos(uv + vec2(0.004, 0.0)), s2 = wpos(uv + vec2(0.0, 0.004)); vec3 n = normalize(cross(s1 - s0, s2 - s0));
            if (dot(n, v) > 0.0) n = -n; float vn = dot(v, n); vec3 vt = v - n * vn; v = vt * 0.7 - n * vn * 0.35;  /* restitution 0.35, sliding friction 0.3 */
            np = P.xyz + n * 0.01; } } } }
    if (np.y < uGround) { np.y = uGround; if (v.y < 0.0) v.y = -v.y * 0.3; v.xz *= 0.7; }
    P = vec4(np, P.w - dt); V = vec4(v, grav);
  }
  gl_FragColor = uWhich == 0 ? P : V;
}`;
class GPUSim {
  constructor(additive, size, stretch) {
    const N = GSIM_W * GSIM_W; this.n = N; this.i = 0; this.F = 1; this.add = additive; this.size = size; this.dirty = false;
    const rt = () => new THREE.WebGLRenderTarget(GSIM_W, GSIM_W, { type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, stencilBuffer: false });
    this.pos = [rt(), rt()]; this.vel = [rt(), rt()]; this.cur = 0;
    const dtx = () => { const t = new THREE.DataTexture(new Float32Array(N * 4), GSIM_W, GSIM_W, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };
    this.spA = dtx(); this.spB = dtx(); this.attr = dtx(); for (let k = 0; k < N; k++) this.spA.image.data[k * 4 + 3] = -1;
    this.U = { tPos: { value: null }, tVel: { value: null }, tSpA: { value: this.spA }, tSpB: { value: this.spB }, tAttr: { value: this.attr }, tDepth: { value: null }, uFrame: { value: 0 }, dt: { value: 0 }, uTime: { value: 0 }, uGround: { value: -50 }, uHasDepth: { value: 0 },
      cNear: { value: 0.05 }, cFar: { value: 600 }, uVP: { value: new THREE.Matrix4() }, uVPinv: { value: new THREE.Matrix4() }, uWhich: { value: 0 } };
    this.simM = new THREE.ShaderMaterial({ uniforms: this.U, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: GSIM_STEP, depthTest: false, depthWrite: false });
    this.simS = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.simM); q.frustumCulled = false; this.simS.add(q); this.simC = new THREE.Camera();
    for (const r of [...this.pos, ...this.vel]) { renderer.setRenderTarget(r); renderer.setClearColor(0x000000, 0); renderer.clear(); } renderer.setRenderTarget(null);
    /* drawing: one instanced quad per particle, reading the simulated state */
    const g = new THREE.InstancedBufferGeometry(), pq = new THREE.PlaneGeometry(1, 1); g.index = pq.index; g.setAttribute('position', pq.attributes.position); g.setAttribute('uv', pq.attributes.uv);
    const ref = new Float32Array(N * 2); for (let k = 0; k < N; k++) { ref[k * 2] = (k % GSIM_W + 0.5) / GSIM_W; ref[k * 2 + 1] = (Math.floor(k / GSIM_W) + 0.5) / GSIM_W; }
    g.setAttribute('aRef', new THREE.InstancedBufferAttribute(ref, 2)); g.instanceCount = N;
    this.drawU = { tPos: { value: null }, tVel: { value: null }, tAttr: { value: this.attr }, uSize: { value: size }, uStretch: { value: stretch ? 1 : 0 }, map: { value: TEX.dot } };
    this.drawM = new THREE.ShaderMaterial({ uniforms: this.drawU, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `uniform sampler2D tPos, tVel, tAttr; uniform float uSize, uStretch; attribute vec2 aRef; varying vec3 vC; varying vec2 vUv;
        void main() { vec4 P = texture2D(tPos, aRef), A = texture2D(tAttr, aRef); if (P.w <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          vec3 v = texture2D(tVel, aRef).xyz; float f = clamp(P.w / max(A.w, 1e-3), 0.0, 1.0); vC = A.rgb * f; vUv = uv;
          vec4 c0 = projectionMatrix * viewMatrix * vec4(P.xyz, 1.0), c1 = projectionMatrix * viewMatrix * vec4(P.xyz - v * 0.035 * uStretch, 1.0);
          vec2 s0 = c0.xy / c0.w, s1 = c1.xy / max(c1.w, 1e-3), d = s0 - s1; float L = length(d); vec2 ax = L > 1e-4 ? d / L : vec2(1.0, 0.0), ay = vec2(-ax.y, ax.x);
          float w = uSize * projectionMatrix[1][1] / c0.w * 0.5; vec2 off = ay * position.y * w * 2.0 + ax * (position.x * (w * 2.0 + L * uStretch));
          gl_Position = vec4((s0 - d * 0.5 * uStretch + off) * c0.w, c0.z, c0.w); }`,
      fragmentShader: `uniform sampler2D map; varying vec3 vC; varying vec2 vUv; void main() { vec4 t = texture2D(map, vUv); float a = t.a; ${additive ? '' : 'if (a < 0.3) discard;'} gl_FragColor = vec4(vC * t.rgb, a); }` });
    this.mesh = new THREE.Mesh(g, this.drawM); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; fx.add(this.mesh); this.t = 0;
  }
  emit(x, y, z, vx, vy, vz, r, g, b, life, grav = 1) {
    const k = this.i; this.i = (this.i + 1) % this.n; const k4 = k * 4, A = this.spA.image.data, B = this.spB.image.data, C = this.attr.image.data;
    A[k4] = x; A[k4 + 1] = y; A[k4 + 2] = z; A[k4 + 3] = this.F; B[k4] = vx; B[k4 + 1] = vy; B[k4 + 2] = vz; B[k4 + 3] = grav; C[k4] = r; C[k4 + 1] = g; C[k4 + 2] = b; C[k4 + 3] = life;
    this.dirty = true;
  }
  burst(x, y, z, n, spd, r, g, b, life, grav = 1, nx = 0, ny = 0, nz = 0) { Particles.prototype.burst.call(this, x, y, z, n, spd, r, g, b, life, grav, nx, ny, nz); }
  update(dt) {
    if (dt <= 0) return; this.t += dt;
    if (this.dirty) { this.spA.needsUpdate = this.spB.needsUpdate = this.attr.needsUpdate = true; this.dirty = false; }
    const U = this.U, D = CIN.atmos && CIN.atmos.enabled && composer && game.state === 'play' ? CIN.atmos.uniforms.tDepth.value : null; U.dt.value = Math.min(dt, 0.05); U.uTime.value = this.t; U.uFrame.value = this.F;
    U.uHasDepth.value = D ? 1 : 0; U.tDepth.value = D || null; U.cNear.value = camera.near; U.cFar.value = camera.far; { let g = 0; try { g = TH(camera.position.x, camera.position.z); } catch (e) {} U.uGround.value = (isFinite(g) ? g : 0) - 0.02; } /* the terrain under you; visible surfaces are handled by the depth collision */
    U.uVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); U.uVPinv.value.copy(U.uVP.value).invert();
    const src = this.cur, dst = 1 - src, was = renderer.getRenderTarget(); U.tPos.value = this.pos[src].texture; U.tVel.value = this.vel[src].texture;
    U.uWhich.value = 0; renderer.setRenderTarget(this.pos[dst]); renderer.render(this.simS, this.simC);
    U.uWhich.value = 1; renderer.setRenderTarget(this.vel[dst]); renderer.render(this.simS, this.simC); renderer.setRenderTarget(was);
    this.cur = dst; this.drawU.tPos.value = this.pos[dst].texture; this.drawU.tVel.value = this.vel[dst].texture; this.F++;
  }
}
function gsimOk() { try { return HQ && settings.cin_gsim !== 'off' && renderer.capabilities.isWebGL2 && !!renderer.extensions.get('EXT_color_buffer_float'); } catch (e) { return false; } }
function makeParticles(n, additive, size, stretch) {
  if (gsimOk()) try { return new GPUSim(additive, size, stretch); } catch (e) { console.warn('GPU particles unavailable', e); }
  return new Particles(n, additive, size); }
/* rain: small splashes kick up off the ground around you */
let _splashT = 0;
function rainSplashes(dt) { if (!RAIN.on || !debris || !(debris instanceof GPUSim) || game.state !== 'play') return; _splashT += dt * 140;
  const c = camera.position; while (_splashT >= 1) { _splashT -= 1; const x = c.x + rand(-9, 9), z = c.z + rand(-9, 9), y = TH(x, z) + 0.02;
    for (let i = 0; i < 3; i++) debris.emit(x, y, z, rand(-0.6, 0.6), rand(1.2, 2.2), rand(-0.6, 0.6), 0.62, 0.66, 0.7, rand(0.18, 0.3), 1); } }
if (window.__bpDebug) window.__bpSim = { burst: (x, y, z, dx, dz) => { sparks.burst(x, y, z, 120, 9, 1, 0.8, 0.4, 1.2, 1, dx, 0.2, dz); debris.burst(x, y, z, 150, 6, 0.6, 0.55, 0.5, 3, 1, dx, 0.3, dz); },
  read: () => { const s = debris; if (!(s instanceof GPUSim)) return 'cpu'; const b = new Float32Array(GSIM_W * GSIM_W * 4); renderer.readRenderTargetPixels(s.pos[s.cur], 0, 0, GSIM_W, GSIM_W, b); let alive = 0, nan = 0, minY = 1e9, ys = []; for (let i = 0; i < b.length; i += 4) { if (b[i + 3] > 0) { alive++; if (!isFinite(b[i] + b[i + 1] + b[i + 2])) nan++; else { minY = Math.min(minY, b[i + 1]); ys.push([b[i], b[i + 1], b[i + 2]]); } } } return { alive, nan, minY, sample: ys.slice(0, 6), F: s.F, g: s.U.uGround.value, dt: s.U.dt.value, low: ys.filter(q => q[1] < -0.05).length }; } }; /* test hook */
