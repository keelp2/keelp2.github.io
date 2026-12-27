// ============================================================ RENDERER
const renderer = new THREE.WebGLRenderer({ antialias: GFX === 'medium' && !/aa=0/.test(location.search), powerPreference: 'high-performance', stencil: false });
renderer.autoClear = false;
renderer.shadowMap.type = HQ && settings.cin_softsh === 'off' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap; /* #310 PCSS rides on PCF */
if (GFX !== 'low') { renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = HQ ? 1.05 : 1.15; }
// materials: physically based (metal/roughness, normal maps, sky reflections) on High/Ultra, cheap Lambert/Phong below
/* #317 physically plausible parameters: a surface is either metal (metalness 1, its albedo is its reflectance F0) or not (0, F0 4%).
   Old values like 0.2-0.7 faked shine on glass and water (which really reflect by Fresnel) and darkened everything else. Glass and
   water become clean dielectrics with a stronger environment reflection; dark 'metal' finishes (paint, parkerising) are dielectric;
   bright ones become true metal. Values driven by a metalness map are left alone. */
function pbrSane(p) {
  const m = p.metalness; if (!(m > 0 && m < 1) || p.metalnessMap) return p;
  const c = new THREE.Color(p.color !== undefined ? p.color : 0xffffff), L = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b, r = p.roughness !== undefined ? p.roughness : 0.82;
  if (r < 0.25 && (p.transparent || L < 0.4 || m < 0.5)) { p.metalness = 0; p.envMapIntensity = (p.envMapIntensity !== undefined ? p.envMapIntensity : 1) * 1.3; }
  else p.metalness = m >= 0.5 && L >= 0.1 ? 1 : 0;
  return p; }
function MAT(p = {}) {
  p = Object.assign({}, p);
  if (HQ) { if (p.roughness === undefined) p.roughness = 0.82; if (p.metalness === undefined) p.metalness = 0; pbrSane(p); return new THREE.MeshStandardMaterial(p); }
  for (const k of ['roughness', 'metalness', 'envMapIntensity', 'roughnessMap', 'metalnessMap']) delete p[k];
  if (GFX === 'low') { delete p.normalMap; delete p.normalScale; }
  return new THREE.MeshLambertMaterial(p);
}
/* #310 SOFT SHADOWS — PCSS (percentage-closer soft shadows) for the sun on High/Ultra: a 16-tap blocker search finds how far the
   occluder is above the receiver, and the filter widens with that gap, so a shadow is crisp where a post meets the ground and
   goes soft at the far end of a long building's shadow, like real sunlight. Poisson taps rotated per pixel (no banding).
   Switched on per light by shadow.radius >= 100 (radius - 100 = penumbra uv per unit of shadow depth, set each frame from the
   shadow camera size by updateSunShadow), so every other shadow keeps three's normal PCF. Settings → Graphics → Soft shadows. */
/* #322 screen-space reflections: opaque PBR surfaces write how glossy they are (from roughness, metalness and wetness) into the
   scene buffer's spare alpha channel, which the atmosphere pass reads to decide where to trace reflections. Only when drawing into
   the game's render target (no tone mapping there), so the menu preview's transparent canvas keeps its real alpha. */
const SSR_ON = HQ && settings.cin_ssr !== 'off';
if (SSR_ON) THREE.ShaderChunk.opaque_fragment += `
#if defined( STANDARD ) && defined( OPAQUE ) && ! defined( TONE_MAPPING )
gl_FragColor.a = 1.0 - ( 1.0 - smoothstep( 0.07, 0.58, material.roughness ) ) * mix( 0.6, 1.0, metalnessFactor );
#endif
`;
const PCSS_ON = HQ && settings.cin_softsh !== 'off';
if (PCSS_ON) try {
  const C = THREE.ShaderChunk; let s = C.shadowmap_pars_fragment; const g = s.indexOf('float getShadow(');
  const fn = `
  const vec2 PCSS_P[16] = vec2[](vec2(-0.94201624, -0.39906216), vec2(0.94558609, -0.76890725), vec2(-0.094184101, -0.92938870), vec2(0.34495938, 0.29387760),
    vec2(-0.91588581, 0.45771432), vec2(-0.81544232, -0.87912464), vec2(-0.38277543, 0.27676845), vec2(0.97484398, 0.75648379),
    vec2(0.44323325, -0.97511554), vec2(0.53742981, -0.47373420), vec2(-0.26496911, -0.41893023), vec2(0.79197514, 0.19090188),
    vec2(-0.24188840, 0.99706507), vec2(-0.81409955, 0.91437590), vec2(0.19984126, 0.78641367), vec2(0.14383161, -0.14100790));
  float pcssShadow(sampler2D sm, vec2 smSize, float K, vec3 sc) {
    vec2 tx = 1.0 / smSize; float a = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.2831853; mat2 R = mat2(cos(a), -sin(a), sin(a), cos(a));
    float bs = 0.0, bn = 0.0;
    for (int i = 0; i < 16; i++) { float d = unpackRGBAToDepth(texture2D(sm, sc.xy + R * PCSS_P[i] * 10.0 * tx)); if (d < sc.z) { bs += d; bn += 1.0; } }
    if (bn < 0.5) return 1.0;
    float r = clamp((sc.z - bs / bn) * K / tx.x, 1.2, 16.0), sh = 0.0;
    for (int i = 0; i < 16; i++) sh += texture2DCompare(sm, sc.xy + R * PCSS_P[i] * r * tx, sc.z);
    return sh / 16.0;
  }
  `;
  s = s.slice(0, g) + fn + s.slice(g); const f = s.indexOf('bool frustumTest', s.indexOf('float getShadow(')), e = s.indexOf(';', f) + 1;
  s = s.slice(0, e) + '\n if ( frustumTest && shadowRadius >= 100.0 ) return pcssShadow( shadowMap, shadowMapSize, shadowRadius - 100.0, shadowCoord.xyz );' + s.slice(e);
  C.shadowmap_pars_fragment = s;
} catch (e) { console.warn('PCSS patch failed', e); }
function PHONG(p = {}) {
  if (!HQ) return new THREE.MeshPhongMaterial(p);
  const q = Object.assign({}, p), sp = new THREE.Color(p.specular !== undefined ? p.specular : 0x111111), sh = p.shininess !== undefined ? p.shininess : 30;
  delete q.specular; delete q.shininess; const lum = (sp.r + sp.g + sp.b) / 3;
  q.roughness = clamp(1 - Math.sqrt(sh / 140), 0.18, 0.9); q.metalness = lum > 0.28 ? 0.85 : lum > 0.12 ? 0.35 : 0.05;
  return new THREE.MeshStandardMaterial(q);
}
$('game').appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(85, 1, 0.05, 600);
camera.rotation.order = 'YXZ';
const vmScene = new THREE.Scene();
const vmCam = new THREE.PerspectiveCamera(54, 1, 0.045, 10);
vmScene.add(new THREE.HemisphereLight(0xdde6ff, 0x3a3530, 1.5));
const vmSun = new THREE.DirectionalLight(0xffffff, 1.8); vmSun.position.set(0.4, 1, 0.5); vmScene.add(vmSun);
/* viewmodel rig, like a shooter's first-person lighting: a soft fill from the viewer so the gun's near side isn't a black silhouette, and a cool rim from behind that traces its edges */
const vmFill = new THREE.DirectionalLight(0xfff1e0, 0.85); vmFill.position.set(-0.6, 0.25, 1); vmScene.add(vmFill);
const vmRim = new THREE.DirectionalLight(0xbfd6ff, 1.1); vmRim.position.set(0.7, 0.5, -1); vmScene.add(vmRim);
let shadowsOn = false;
let dynScale = 1, dynAcc = 0, dynN = 0, dynLock = 0, shadowLite = false, shadowN = 0; /* dynLock: a test pins the resolution scale */
let composer = null, postFailed = false;
/* Cinematic colour grade (modern-shooter look): gentle filmic contrast, teal shadows / warm highlights, a touch more saturation,
   soft vignette and fine animated film grain. Runs after tone mapping, so it shapes the final image like a colourist's LUT would. */
const GRADE = { uniforms: { tDiffuse: { value: null }, time: { value: 0 }, amount: { value: 1 }, lift: { value: new THREE.Vector3() }, gamma: { value: new THREE.Vector3(1, 1, 1) }, gain: { value: new THREE.Vector3(1, 1, 1) },
    tLut: { value: null }, lutAmt: { value: 0 }, sat: { value: 1.1 }, con: { value: 0.12 }, shT: { value: new THREE.Vector3(-0.012, 0.006, 0.02) }, hiT: { value: new THREE.Vector3(0.03, 0.012, -0.022) }, vig: { value: 0.55 }, grain: { value: 0.028 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `precision highp sampler3D; uniform sampler3D tLut; uniform float lutAmt;
    uniform sampler2D tDiffuse; uniform float time, amount, sat, con, vig, grain; uniform vec3 lift, gamma, gain, shT, hiT; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb, o = c;
      c = pow(max(c * gain + lift * (1.0 - c), 0.0), 1.0 / gamma);         /* lift / gamma / gain (ASC-CDL style) */
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, sat);                                              /* saturation */
      c = c + (c - 0.5) * con * (1.0 - abs(c - 0.5) * 1.6);                  /* soft S-curve contrast */
      c += shT * (1.0 - smoothstep(0.0, 0.5, l)) + hiT * smoothstep(0.45, 1.0, l); /* split tone */
      if (lutAmt > 0.0) { vec3 lc = clamp(c, 0.0, 1.0) * (31.0 / 32.0) + 0.5 / 32.0; c = mix(c, texture(tLut, lc).rgb, lutAmt); } /* #316 per-mood film LUT */
      vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * vig;                        /* vignette */
      c += (h(vUv * vec2(1931.0, 1097.0) + fract(time)) - 0.5) * grain;      /* film grain */
      gl_FragColor = vec4(mix(o, clamp(c, 0.0, 1.0), amount), 1.0); }` };
/* Per-map colour grade, the way CoD gives every map its own mood. [lift, gamma, gain, sat, contrast, shadow tint, highlight tint, vignette, grain] */
const GRADES = {
  neutral: [[0, 0, 0], [1, 1, 1], [1, 1, 1], 1.1, 0.12, [-0.012, 0.006, 0.02], [0.03, 0.012, -0.022], 0.55, 0.028],
  'OLD QUARTER': [[0.02, 0.012, 0], [1.02, 1, 0.96], [1.04, 1, 0.92], 1.05, 0.16, [-0.006, 0.008, 0.02], [0.04, 0.018, -0.03], 0.6, 0.03],      /* sun-baked amber, teal shade */
  BAZAAR: [[0.045, 0.03, 0.01], [1.04, 1, 0.94], [1.02, 0.98, 0.9], 0.92, 0.08, [0.01, 0.006, 0], [0.035, 0.02, -0.02], 0.65, 0.034],              /* dusty orange haze, lifted blacks */
  CROSSROADS: [[0.01, 0.014, 0.022], [0.98, 1, 1.03], [0.98, 1, 1.03], 0.82, 0.18, [-0.015, 0, 0.022], [0.012, 0.01, 0.004], 0.7, 0.036],          /* grey-blue war city, drained */
  'FREIGHT YARD': [[0, 0.006, 0.03], [1.03, 0.98, 1], [1.08, 0.98, 0.9], 1.12, 0.2, [-0.02, -0.004, 0.035], [0.05, 0.012, -0.01], 0.65, 0.03],   /* sunset: magenta-orange highs, blue shade */
  FIREBASE: [[0.03, 0.025, 0.012], [1.03, 1.01, 0.97], [1.06, 1.03, 0.95], 0.88, 0.1, [0, 0.004, 0.012], [0.03, 0.02, -0.01], 0.5, 0.032],        /* bleached desert glare */
  MERIDIAN: [[0, 0.004, 0.012], [1, 1, 1.01], [1.03, 1.02, 1.02], 1.16, 0.15, [-0.016, 0.008, 0.026], [0.025, 0.016, -0.01], 0.45, 0.022],        /* crisp Mediterranean */
  OASIS: [[0.02, 0.01, 0], [1.04, 1, 0.94], [1.08, 1.01, 0.88], 1.12, 0.14, [-0.004, 0.006, 0.024], [0.05, 0.028, -0.034], 0.6, 0.026],            /* golden hour */
  MILLBROOK: [[0.004, 0.008, 0.012], [0.99, 1.01, 1], [1, 1.02, 0.98], 1.02, 0.13, [-0.012, 0.008, 0.016], [0.02, 0.016, -0.012], 0.55, 0.026],    /* green countryside, cool shade */
  rain: [[0.014, 0.018, 0.026], [0.98, 1, 1.03], [0.94, 0.97, 1.0], 0.72, 0.1, [-0.01, 0.004, 0.024], [0, 0.006, 0.012], 0.7, 0.03],
  dusk: [[0.006, 0, 0.026], [1.03, 0.98, 0.98], [1.1, 0.98, 0.86], 1.08, 0.18, [-0.022, -0.006, 0.04], [0.06, 0.016, -0.03], 0.75, 0.032],
};
/* #316 3D LUTs: one 32^3 film look per mood, generated here (hue-selective moves a flat lift/gamma/gain can't do), sampled at the end
   of the grade. warm: teal-and-orange — skin and sand richer, greens pulled to olive, blues to teal. dusk: reds/magentas deeper, blues
   to violet. overcast: drained greens and reds, cool mids. night: slightly drained, with a blue lift in the shadows (colours keep their hue). */
const LUTS = {};
function lutBuild(mood) {
  if (LUTS[mood]) return LUTS[mood]; const N = 32, d = new Uint8Array(N * N * N * 4), c = new THREE.Color(), hsl = {};
  const bump = (h, ctr, w) => { let x = Math.abs(h - ctr); x = Math.min(x, 1 - x); return Math.max(0, 1 - x / w); };
  for (let b = 0; b < N; b++) for (let g = 0; g < N; g++) for (let r = 0; r < N; r++) {
    c.setRGB(r / (N - 1), g / (N - 1), b / (N - 1), THREE.LinearSRGBColorSpace); c.getHSL(hsl, THREE.LinearSRGBColorSpace);
    let { h, s, l } = hsl; const org = bump(h, 0.08, 0.08), grn = bump(h, 0.3, 0.12), blu = bump(h, 0.58, 0.12), mag = bump(h, 0.9, 0.1);
    if (mood === 'warm') { s *= 1 + 0.12 * org - 0.18 * grn + 0.06 * blu; h += -0.035 * grn + 0.025 * bump(h, 0.62, 0.1) - 0.02 * bump(h, 0.53, 0.06); }
    else if (mood === 'dusk') { s *= 1 + 0.15 * mag + 0.1 * org - 0.12 * grn; h += 0.03 * blu - 0.02 * grn; }
    else if (mood === 'overcast') { s *= 1 - 0.22 * grn - 0.15 * org - 0.1 * mag; h += -0.02 * grn; }
    else if (mood === 'night') { s *= 0.92 - 0.12 * (1 - l); }
    c.setHSL(((h % 1) + 1) % 1, Math.min(1, s), l, THREE.LinearSRGBColorSpace);
    if (mood === 'night') { c.r *= 0.92; c.b = Math.min(1, c.b * 1.06 + 0.012 * (1 - l)); }
    const i = (r + g * N + b * N * N) * 4; d[i] = Math.round(c.r * 255); d[i + 1] = Math.round(c.g * 255); d[i + 2] = Math.round(c.b * 255); d[i + 3] = 255; }
  const t = new THREE.Data3DTexture(d, N, N, N); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
  return LUTS[mood] = t; }
function lutMood() { const th = world && (world.th || world.def.theme) || {}, wx = settings.weather || 'clear', nm = world && world.def ? world.def.name : '';
  if (th.stars || th.night) return 'night'; if (wx === 'rain' || nm === 'CROSSROADS' || nm === 'SALVAGE YARD') return 'overcast'; if (wx === 'dusk' || nm === 'FREIGHT YARD' || nm === 'REFINERY') return 'dusk'; return 'warm'; }
/* #316 eye adaptation: every 12 frames shrink the graded image to 16x16, read it back (tiny), and ease tone-mapping exposure toward a
   mid-grey log-average — dark interiors open up over a second or two, and stepping out into desert sun briefly blows out then settles. */
const EXPO = { rt: null, q: null, n: 0, buf: new Uint8Array(16 * 16 * 4), k: 1, tgt: 1, base: renderer.toneMappingExposure };
function expoTick(tex, dt) {
  if (game.state === 'paused' || game.state === 'dying') return; /* hold the eye while paused */
  if (settings.cin_adapt === 'off' || !world || game.state !== 'play') { EXPO.k += (1 - EXPO.k) * Math.min(1, dt * 2); renderer.toneMappingExposure = EXPO.base * EXPO.k; return; }
  if (++EXPO.n % 12 === 0) try {
    if (!EXPO.rt) { EXPO.rt = new THREE.WebGLRenderTarget(16, 16); EXPO.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { t: { value: null } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform sampler2D t; varying vec2 u; void main(){ gl_FragColor = texture2D(t, u); }', depthTest: false })); EXPO.q.frustumCulled = false; EXPO.s = new THREE.Scene(); EXPO.s.add(EXPO.q); EXPO.c = new THREE.Camera(); }
    EXPO.q.material.uniforms.t.value = tex; const was = renderer.getRenderTarget(); renderer.setRenderTarget(EXPO.rt); renderer.render(EXPO.s, EXPO.c); renderer.readRenderTargetPixels(EXPO.rt, 0, 0, 16, 16, EXPO.buf); renderer.setRenderTarget(was);
    let sl = 0, sw = 0; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const i = (y * 16 + x) * 4, L = (0.2126 * EXPO.buf[i] + 0.7152 * EXPO.buf[i + 1] + 0.0722 * EXPO.buf[i + 2]) / 255, w = 1.2 - Math.hypot(x - 7.5, y - 7.5) / 12; sl += Math.log(0.02 + L) * w; sw += w; }
    const avg = Math.exp(sl / sw) - 0.02; EXPO.tgt = clamp(EXPO.tgt * Math.pow(0.44 / Math.max(0.05, avg), 0.35), 0.82, 1.4);
  } catch (e) { settings.cin_adapt = 'off'; }
  const up = EXPO.tgt > EXPO.k; EXPO.k += (EXPO.tgt - EXPO.k) * Math.min(1, dt * (up ? 0.9 : 1.8)); renderer.toneMappingExposure = EXPO.base * EXPO.k; }
function gradeTick(g) { /* pick the grade for this map + weather + setting; cheap: only re-applies when something changed */
  const mode = settings.grade || 'map', wx = settings.weather || 'clear', nm = world && world.def ? world.def.name : '', key = mode + '|' + wx + '|' + nm + '|' + settings.cin_lut; if (g.key === key) return; g.key = key;
  g.uniforms.lutAmt.value = mode === 'off' || settings.cin_lut === 'off' ? 0 : 0.8; if (g.uniforms.lutAmt.value) g.uniforms.tLut.value = lutBuild(lutMood());
  const U = g.uniforms; if (mode === 'off') { U.amount.value = 0; return; } U.amount.value = 1;
  const base = mode === 'neutral' ? GRADES.neutral : GRADES[nm] || GRADES.neutral, W = mode === 'map' && GRADES[wx], P = base.map((v, i) => !W ? v : Array.isArray(v) ? v.map((x, j) => (x + W[i][j]) / 2) : (v + W[i]) / 2);
  const v3 = (u, a) => u.value.set(a[0], a[1], a[2]); v3(U.lift, P[0]); v3(U.gamma, P[1]); v3(U.gain, P[2]); U.sat.value = P[3]; U.con.value = P[4]; v3(U.shT, P[5]); v3(U.hiT, P[6]); U.vig.value = P[7]; U.grain.value = P[8]; }
function setupPost() {
  if (!HQ || composer || postFailed || !window.BP_POST) return; const P = window.BP_POST;
  try {
    const c = new P.EffectComposer(renderer); c.setPixelRatio(renderer.getPixelRatio()); c.setSize(innerWidth, innerHeight);
    c.addPass(new P.RenderPass(scene, camera));
    { const at = cinAtmosPass(P, c); if (at) c.addPass(at); }
    { const pp = gpupPass(); if (pp) c.addPass(pp); } /* #313 soft particles read the scene depth */ /* light shafts & height fog read this frame's depth, so they go straight after the scene */
    if (HQ && settings.cin_ao !== 'off') { const ao = new P.GTAOPass(scene, camera, innerWidth, innerHeight); ao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.4, thickness: 1.2, scale: 1.1, samples: ULTRA ? 16 : 8 }); /* #308 High gets GTAO too, at half the samples */ ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: ULTRA ? 16 : 8 }); ao.blendIntensity = 0.9; c.addPass(ao); }
    c.addPass(new P.UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), ULTRA ? 0.32 : 0.22, 0.45, 0.88));
    { const an = anamPass(); if (an) c.addPass(an); } /* #327 anamorphic streaks on the HDR image, before tone mapping */
    c.addPass(new P.OutputPass());
    if (P.ShaderPass) { const gr = new P.ShaderPass(GRADE); c.addPass(gr); c.grade = gr; const r0 = gr.render.bind(gr); gr.render = (r, wb, rb, dt, m) => { r0(r, wb, rb, dt, m); try { expoTick(rb.texture, dt || 0.016); } catch (e) {} }; } /* cinematic grade, in display space */
    c.addPass(new P.SMAAPass(innerWidth * renderer.getPixelRatio(), innerHeight * renderer.getPixelRatio()));
    composer = c;
  } catch (e) { console.warn('post-processing unavailable', e); postFailed = true; composer = null; }
}
addEventListener('bp-post', () => setupPost());
let menuRes = false, dynUp = 0;
function resize() {
  const rr = +settings.rres || 0; /* #257 fixed render resolution (percent of the display) instead of the automatic dynamic scale */
  renderer.setPixelRatio((rr ? Math.min(window.devicePixelRatio || 1, 2) * rr / 100 : QUALITY[settings.quality].pr() * dynScale) * (menuRes ? 0.6 : 1)); // the menu's backdrop sits behind dimmed panels: render it lighter
  renderer.setSize(innerWidth, innerHeight);
  if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight); }
  camera.aspect = vmCam.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix(); vmCam.updateProjectionMatrix();
}
addEventListener('resize', resize);

