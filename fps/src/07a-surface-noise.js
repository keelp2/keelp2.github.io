// ============================================================ #305 PROCEDURAL SURFACE NOISE
/* A shared GPU noise library (hashed value noise, FBM, Worley cells) and the world-surface shader that uses it. Every world
   material from matFor() gets, in world space so it never repeats with the texture:
   - anti-tiling: organic textures (plaster, concrete, rock, dirt, asphalt, sand, grass) are sampled twice, the second copy
     rotated and rescaled, and the two are blended by a ~4 m noise field, so the repeat that shows at distance disappears;
   - macro variation: a ~9 m FBM tints and darkens patches, and a fine noise breaks up flat colour;
   - weathering on walls: ground damp that rises unevenly (noise-broken edge) and faint vertical rain streaks;
   - roughness variation (PBR tiers): the same fields push roughness up and down, so highlights break across one wall;
   - wet weather: in the rain, upward surfaces get puddle patches (dark, mirror-smooth) and walls darken.
   Settings → Graphics → Surface variation (Auto = Medium and up). Applies when a map loads. */
const SFX_GLSL = `
float sfxH(vec3 p) { p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float sfxN(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(sfxH(i), sfxH(i + vec3(1.0, 0.0, 0.0)), f.x), mix(sfxH(i + vec3(0.0, 1.0, 0.0)), sfxH(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
             mix(mix(sfxH(i + vec3(0.0, 0.0, 1.0)), sfxH(i + vec3(1.0, 0.0, 1.0)), f.x), mix(sfxH(i + vec3(0.0, 1.0, 1.0)), sfxH(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z); }
float sfxFbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 3; i++) { s += a * sfxN(p); p = p * 2.03 + vec3(17.1, 3.7, 9.2); a *= 0.5; } return s / 0.875; }
float sfxWorley(vec3 p) { vec3 i = floor(p), f = fract(p); float d = 8.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec3 o = vec3(float(x), float(y), float(z)), c = i + o;
    vec3 r = o + vec3(sfxH(c), sfxH(c + 31.7), sfxH(c + 57.3)) - f; d = min(d, dot(r, r)); }
  return sqrt(d); }
`;
const SFX_U = { uSfxWet: { get value() { return settings.weather === 'rain' ? 1 : 0; } } };
const SFX_ORGANIC = new Set(['plaster', 'concrete', 'castle', 'cliff', 'rock', 'dirt', 'dirtroad', 'asphalt', 'sand', 'grass', 'grassMud', 'mud', 'snowGround', 'gravel', 'burlap', 'hesco',
  'peeling_painted_wall', 'painted_plaster_wall', 'blue_plaster_weathered', 'damaged_plaster', 'cliff_side', 'chipped_concrete', 'stony_dirt_path', 'asphalt_02', 'dry_ground_01', 'sparse_grass', 'old_stone_wall', 'stone_wall']);
const sfxOn = () => GFX !== 'low' && settings.cin_surf !== 'off';
/* o: { tile: blend a rotated second sample (organic textures only), grime: wall weathering, ground: puddles + no streaks } */
function surfaceFX(mat, o = {}) {
  if (!sfxOn()) { if (o.grime) legacyGrime(mat); return mat; }
  const tile = !!(o.tile && mat.map), key = 'sfx' + (tile ? 't' : '') + (o.grime ? 'g' : '') + (o.ground ? 'w' : '');
  mat.onBeforeCompile = sh => {
    sh.uniforms.uSfxWet = SFX_U.uSfxWet;
    sh.vertexShader = 'varying vec3 vSW; varying vec3 vSN;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 sfxP = vec4(transformed, 1.0); vec3 sfxNo = objectNormal;
      #ifdef USE_INSTANCING
        sfxP = instanceMatrix * sfxP; sfxNo = mat3(instanceMatrix) * sfxNo;
      #endif
      vSW = (modelMatrix * sfxP).xyz; vSN = normalize(mat3(modelMatrix) * sfxNo);`);
    let fs = 'uniform float uSfxWet; varying vec3 vSW; varying vec3 vSN;\n' + SFX_GLSL + sh.fragmentShader;
    if (tile) fs = fs.replace('#include <map_fragment>', `#ifdef USE_MAP
      float sfxB = smoothstep(0.32, 0.68, sfxN(vSW * 0.24 + vec3(3.1, 7.7, 1.3)));
      vec2 sfxUv = mat2(0.8253, -0.5646, 0.5646, 0.8253) * vMapUv * 0.87 + vec2(0.413, 0.271);
      vec4 sampledDiffuseColor = mix(texture2D(map, vMapUv), texture2D(map, sfxUv), sfxB);
      diffuseColor *= sampledDiffuseColor;
      #endif`);
    fs = fs.replace('#include <color_fragment>', `#include <color_fragment>
      float sfxM = sfxFbm(vSW * 0.11), sfxD = sfxN(vSW * 1.7), sfxUp = clamp(vSN.y, 0.0, 1.0), sfxV = 1.0 - abs(vSN.y);
      diffuseColor.rgb *= (0.86 + 0.26 * sfxM) * (0.96 + 0.08 * sfxD);
      diffuseColor.rgb *= mix(vec3(1.0), vec3(1.03, 1.0, 0.95), smoothstep(0.55, 0.8, sfxM) * 0.6);
      ${o.grime ? `float sfxG = smoothstep(0.0, 1.3 + 0.9 * sfxM, vSW.y) * 0.75 + 0.25 * smoothstep(0.0, 0.25, vSW.y);
      float sfxS = smoothstep(0.55, 0.85, sfxN(vec3(vSW.x * 2.6, vSW.y * 0.12, vSW.z * 2.6))) * smoothstep(0.4, 2.5, vSW.y);
      diffuseColor.rgb *= mix(1.0, mix(0.55, 1.0, sfxG) * (1.0 - 0.16 * sfxS), sfxV * 0.85);` : ''}
      float sfxWet = uSfxWet * (${o.ground ? 'smoothstep(0.5, 0.62, sfxFbm(vSW * 0.33 + vec3(0.0, 4.0, 0.0))) * sfxUp + 0.35 * sfxUp' : '0.45 * sfxUp + 0.3 * sfxV'});
      diffuseColor.rgb *= mix(1.0, 0.62, clamp(sfxWet, 0.0, 1.0));`);
    /* #306 detail normals: a two-octave noise height field turned into a normal perturbation from screen derivatives
       (like three's bump mapping, but procedural and in world space), faded out past ~12 m so it never shimmers at distance */
    fs = fs.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {
        float sfxHt = sfxN(vSW * 5.0) * 0.55 + sfxN(vSW * 17.0) * 0.45; float sfxK = 0.018 * (1.0 - smoothstep(5.0, 12.0, length(vViewPosition)));
        vec3 sfxSX = dFdx(-vViewPosition), sfxSY = dFdy(-vViewPosition), sfxR1 = cross(sfxSY, normal), sfxR2 = cross(normal, sfxSX);
        float sfxDet = dot(sfxSX, sfxR1) * faceDirection; vec2 sfxDH = vec2(dFdx(sfxHt), dFdy(sfxHt)) * sfxK;
        vec3 sfxGrad = sign(sfxDet) * (sfxDH.x * sfxR1 + sfxDH.y * sfxR2), sfxNN = abs(sfxDet) * normal - sfxGrad; float sfxL = dot(sfxNN, sfxNN);
        if (sfxK > 0.0 && sfxL > 1e-20 && sfxL < 1e20) normal = sfxNN * inversesqrt(sfxL); /* degenerate derivatives (helper pixels, edge-on) keep the plain normal: a NaN here blooms into a black screen */
      }`);
    if (fs.includes('#include <roughnessmap_fragment>')) fs = fs.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = clamp(roughnessFactor * (0.8 + 0.42 * sfxM) * (0.94 + 0.12 * sfxD), 0.05, 1.0);
      roughnessFactor = mix(roughnessFactor, 0.07, clamp(sfxWet, 0.0, 1.0) * 0.9);`);
    sh.fragmentShader = fs;
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}
/* Low tier (or the switch off): the old cheap ground-contact grime, no noise */
function legacyGrime(mat) {
  if (GFX === 'low') return;
  mat.onBeforeCompile = sh => {
    sh.vertexShader = 'varying vec3 vGW; varying vec3 vGN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGW = (modelMatrix * vec4(position, 1.0)).xyz; vGN = normalize(mat3(modelMatrix) * normal);');
    sh.fragmentShader = 'varying vec3 vGW; varying vec3 vGN;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nfloat gH = smoothstep(0.0, 1.6, vGW.y) * 0.75 + 0.25 * smoothstep(0.0, 0.25, vGW.y); float gV = 1.0 - abs(vGN.y);\ndiffuseColor.rgb *= mix(1.0, mix(0.55, 1.0, gH), gV * 0.8);');
  };
  mat.customProgramCacheKey = () => 'grime';
}
/* #307 ROUGHNESS MAPS — every PBR surface gets a real roughnessMap (green channel), derived from its own albedo: a high-pass of
   luminance, so worn high points (brighter) read smoother and cavities, mortar and grime read rougher; contrast is per texture.
   Built once per texture on a fixed 512² canvas (fixed size, because GPU storage is allocated at first upload); photo albedos
   fill it in when their JPEG arrives. High/Ultra only (Medium's Lambert has no roughness). The #305 noise then modulates it. */
const RGHC = {};
function roughFromImage(img, cv) {
  const N = cv.width, g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, N, N);
  const d = g.getImageData(0, 0, N, N), px = d.data, L = new Float32Array(N * N); let mean = 0;
  for (let i = 0; i < N * N; i++) { L[i] = (px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11) / 255; mean += L[i]; } mean /= N * N;
  const B = new Float32Array(N * N), R = 6; /* box blur (separable, wrapping) → local mean for the high-pass */
  const T = new Float32Array(N * N); for (let y = 0; y < N; y++) { let s = 0; for (let k = -R; k <= R; k++) s += L[y * N + ((k + N) % N)]; for (let x = 0; x < N; x++) { T[y * N + x] = s / (2 * R + 1); s += L[y * N + (x + R + 1) % N] - L[y * N + (x - R + N) % N]; } }
  for (let x = 0; x < N; x++) { let s = 0; for (let k = -R; k <= R; k++) s += T[((k + N) % N) * N + x]; for (let y = 0; y < N; y++) { B[y * N + x] = s / (2 * R + 1); s += T[((y + R + 1) % N) * N + x] - T[((y - R + N) % N) * N + x]; } }
  let v = 0; for (let i = 0; i < N * N; i++) v += (L[i] - B[i]) ** 2; const k = 0.11 / Math.max(Math.sqrt(v / (N * N)), 0.01); /* per-texture contrast: the same spread on smooth plaster as on rough rock */
  for (let i = 0; i < N * N; i++) { const r = clamp(0.96 - (L[i] - B[i]) * k * 1.8 - (L[i] - mean) * 0.3, 0.4, 1.0) * 255; px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = r; px[i * 4 + 3] = 255; }
  g.putImageData(d, 0, 0);
}
function roughMap(key, src) { /* src: a canvas (generated texture) or a THREE.Texture still loading (photo) */
  if (!HQ || settings.cin_surf === 'off') return null; if (RGHC[key] !== undefined) return RGHC[key];
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const g0 = cv.getContext('2d', { willReadFrequently: true }); g0.fillStyle = '#dbdbdb'; g0.fillRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = Math.min(4, maxAniso);
  const fill = img => { try { roughFromImage(img, cv); t.needsUpdate = true; } catch (e) {} };
  if (src && src.getContext) fill(src);
  else if (src && src.isTexture) { const tryFill = () => { const im = src.image; if (im && im.width && (im.complete === undefined || im.complete)) { fill(im); return true; } return false; }; if (!tryFill()) { let n = 0; const iv = setInterval(() => { if (tryFill() || ++n > 240) clearInterval(iv); }, 250); } }
  return (RGHC[key] = t);
}
