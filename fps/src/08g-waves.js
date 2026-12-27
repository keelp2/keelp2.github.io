// ============================================================ #323 WAVE SPECTRUM — moving water from a wind-wave spectrum
/* Water (the SALT DOCKS harbour, LOCKSIDE canal, river, ponds and fountains) is a sum of Gerstner (trochoidal) waves drawn from a
   Phillips spectrum instead of a flat sheet with a scrolling texture:
   - 14 waves, wavelengths log-spaced across the spectrum, amplitude = sqrt(2 P(k) dk) with directional spreading (cos^2 about
     the wind), deep-water dispersion w = sqrt(g k), so long swells roll slowly and short chop hurries;
   - every body scales the spectrum to its size (a harbour gets ~0.5 m swell, a canal a few cm of chop, a fountain a shiver) and
     calms toward its banks so waves never climb the quay walls;
   - the water is tessellated so the vertices really move; waves too short for the grid only shade (per-pixel normals);
   - foam where the trochoid crests pinch (Jacobian of the horizontal displacement drops), broken up by noise.
   High/Ultra; Low/Medium keep the flat sheet. */
const WAVE_N = 14, WAVE = { u: { uWT: { value: 0 }, uWD: { value: [] }, uWP: { value: [] } }, built: false };
const wavesOn = () => HQ && settings.cin_waves !== 'off';
function waveSpectrum() { if (WAVE.built) return; WAVE.built = true; const R = seeded(4242), g = 9.81, U = 7, Lp = U * U / g, wd = 0.6;
  const lmin = 1.2, lmax = 42; let sumA2 = 0; const W = [];
  for (let i = 0; i < WAVE_N; i++) { const f = (i + R() * 0.8) / WAVE_N, lam = lmin * Math.pow(lmax / lmin, f), k = 6.2832 / lam, dk = k * Math.log(lmax / lmin) / WAVE_N;
    let th = wd + (R() - 0.5) * 2.2 * (0.35 + 0.65 * (1 - f)); /* short waves spread wider than the swell */
    const cs = Math.cos(th - wd), P = Math.exp(-1 / Math.pow(k * Lp, 2)) / Math.pow(k, 4) * cs * cs * Math.exp(-k * k * 0.0004), A = Math.sqrt(2 * P * dk);
    W.push({ dx: Math.cos(th), dz: Math.sin(th), k, A, w: Math.sqrt(g * k), ph: R() * 6.2832 }); sumA2 += A * A; }
  const hs = 0.5, s = hs / (4 * Math.sqrt(sumA2 / 2)); /* normalise to a 0.5 m significant wave height at full scale */
  for (const w of W) { w.A *= s; w.q = Math.min(1, 0.55 / (w.k * w.A * WAVE_N)); WAVE.u.uWD.value.push(new THREE.Vector4(w.dx, w.dz, w.k, w.A)); WAVE.u.uWP.value.push(new THREE.Vector4(w.w, w.ph, w.q, 0)); } }
function waveGeo(list) { /* tessellated water with per-vertex (spectrum scale, amplitude incl. bank calm, grid cell) */
  const pos = [], uv = [], aw = [], idx = [];
  for (const [a, b, c, d, y = 0.03] of list) { const w = c - a, h = d - b, s = clamp(Math.min(w, h) / 60, 0.06, 1); let cell = clamp(s * 2.5, 0.25, 1.5); cell = Math.max(cell, Math.sqrt(w * h / 12000));
    const nx = Math.max(1, Math.ceil(w / cell)), nz = Math.max(1, Math.ceil(h / cell)), base = pos.length / 3, calm = 0.6 + 6 * s;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = a + w * i / nx, z = b + h * j / nz, e = Math.min(x - a, c - x, z - b, d - z);
      pos.push(x, y, z); uv.push(x / 4, z / 4); aw.push(s, 0.12 + 0.88 * smooth(0, calm, e), w / nx, 0); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const p = base + j * (nx + 1) + i; idx.push(p, p + nx + 1, p + 1, p + 1, p + nx + 1, p + nx + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aW', new THREE.Float32BufferAttribute(aw, 4));
  g.setIndex(idx); g.computeVertexNormals(); return g; }
const WAVE_GLSL = `
uniform float uWT; uniform vec4 uWD[${WAVE_N}], uWP[${WAVE_N}];
/* Gerstner sum at rest position p (world xz). s scales the spectrum, a the amplitude; minL drops waves shorter than the grid can carry */
vec3 wvDisp(vec2 p, float s, float a, float minL) { vec3 o = vec3(0.0);
  for (int i = 0; i < ${WAVE_N}; i++) { vec4 D = uWD[i], P = uWP[i]; float k = D.z / s, A = D.w * s * a, w = sqrt(9.81 * k), th = k * dot(D.xy, p) - w * uWT + P.y;
    float f = smoothstep(minL * 2.0, minL * 4.0, 6.2832 / k); o.xz += P.z * A * D.xy * cos(th) * f; o.y += A * sin(th) * f; } return o; }
vec4 wvNorm(vec2 p, float s, float a) { vec3 n = vec3(0.0, 1.0, 0.0); float J = 1.0;
  for (int i = 0; i < ${WAVE_N}; i++) { vec4 D = uWD[i], P = uWP[i]; float k = D.z / s, A = D.w * s * a, w = sqrt(9.81 * k), th = k * dot(D.xy, p) - w * uWT + P.y, kA = k * A;
    n.xz -= D.xy * kA * cos(th); n.y -= P.z * kA * sin(th); J -= P.z * kA * sin(th) * 1.0; } return vec4(normalize(n), J); }
float wvNoise(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f); float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5), b = fract(sin(dot(i + vec2(1, 0), vec2(127.1, 311.7))) * 43758.5),
  c = fract(sin(dot(i + vec2(0, 1), vec2(127.1, 311.7))) * 43758.5), d = fract(sin(dot(i + vec2(1, 1), vec2(127.1, 311.7))) * 43758.5); return mix(mix(a, b, u.x), mix(c, d, u.x), u.y); }`;
function waveMat(mat) { waveSpectrum(); const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : () => '';
  mat.onBeforeCompile = (sh, r) => { if (prev) prev.call(mat, sh, r); Object.assign(sh.uniforms, WAVE.u);
    sh.vertexShader = 'attribute vec4 aW; varying vec2 vWX; varying vec2 vWS;\n' + WAVE_GLSL + '\n' + sh.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n{ vec2 p0 = (modelMatrix * vec4(position, 1.0)).xz; objectNormal = wvNorm(p0, aW.x, aW.y).xyz; }')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n{ vec2 p0 = (modelMatrix * vec4(position, 1.0)).xz; vWX = p0; vWS = aW.xy; transformed += wvDisp(p0, aW.x, aW.y, aW.z); }');
    sh.fragmentShader = 'varying vec2 vWX; varying vec2 vWS;\n' + WAVE_GLSL + '\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec4 wvN = wvNorm(vWX, vWS.x, vWS.y); float wvF = smoothstep(0.62, 0.2, wvN.w) * smoothstep(0.25, 0.75, wvNoise(vWX * 1.3 / vWS.x + uWT * 0.15) * 0.6 + wvNoise(vWX * 4.1 / vWS.x - uWT * 0.2) * 0.4);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.86, 0.86), wvF * 0.9); diffuseColor.a = mix(diffuseColor.a, 1.0, wvF);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.7, wvF);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 nv = normalize((viewMatrix * vec4(wvN.xyz, 0.0)).xyz), ng = normalize(vNormal); normal = normalize(nv + (normal - ng) * 0.6); }`); /* the per-pixel wave slope, with the ripple map's fine detail on top */
  };
  mat.customProgramCacheKey = () => 'waves|' + key(); return mat; }
