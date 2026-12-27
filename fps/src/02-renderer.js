// ============================================================ RENDERER
const renderer = new THREE.WebGLRenderer({ antialias: GFX === 'medium' && !/aa=0/.test(location.search), powerPreference: 'high-performance', stencil: false });
renderer.autoClear = false;
renderer.shadowMap.type = HQ ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
if (GFX !== 'low') { renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = HQ ? 1.05 : 1.15; }
// materials: physically based (metal/roughness, normal maps, sky reflections) on High/Ultra, cheap Lambert/Phong below
function MAT(p = {}) {
  p = Object.assign({}, p);
  if (HQ) { if (p.roughness === undefined) p.roughness = 0.82; if (p.metalness === undefined) p.metalness = 0; return new THREE.MeshStandardMaterial(p); }
  for (const k of ['roughness', 'metalness', 'envMapIntensity', 'roughnessMap', 'metalnessMap']) delete p[k];
  if (GFX === 'low') { delete p.normalMap; delete p.normalScale; }
  return new THREE.MeshLambertMaterial(p);
}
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
    sat: { value: 1.1 }, con: { value: 0.12 }, shT: { value: new THREE.Vector3(-0.012, 0.006, 0.02) }, hiT: { value: new THREE.Vector3(0.03, 0.012, -0.022) }, vig: { value: 0.55 }, grain: { value: 0.028 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, amount, sat, con, vig, grain; uniform vec3 lift, gamma, gain, shT, hiT; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb, o = c;
      c = pow(max(c * gain + lift * (1.0 - c), 0.0), 1.0 / gamma);         /* lift / gamma / gain (ASC-CDL style) */
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, sat);                                              /* saturation */
      c = c + (c - 0.5) * con * (1.0 - abs(c - 0.5) * 1.6);                  /* soft S-curve contrast */
      c += shT * (1.0 - smoothstep(0.0, 0.5, l)) + hiT * smoothstep(0.45, 1.0, l); /* split tone */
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
function gradeTick(g) { /* pick the grade for this map + weather + setting; cheap: only re-applies when something changed */
  const mode = settings.grade || 'map', wx = settings.weather || 'clear', nm = world && world.def ? world.def.name : '', key = mode + '|' + wx + '|' + nm; if (g.key === key) return; g.key = key;
  const U = g.uniforms; if (mode === 'off') { U.amount.value = 0; return; } U.amount.value = 1;
  const base = mode === 'neutral' ? GRADES.neutral : GRADES[nm] || GRADES.neutral, W = mode === 'map' && GRADES[wx], P = base.map((v, i) => !W ? v : Array.isArray(v) ? v.map((x, j) => (x + W[i][j]) / 2) : (v + W[i]) / 2);
  const v3 = (u, a) => u.value.set(a[0], a[1], a[2]); v3(U.lift, P[0]); v3(U.gamma, P[1]); v3(U.gain, P[2]); U.sat.value = P[3]; U.con.value = P[4]; v3(U.shT, P[5]); v3(U.hiT, P[6]); U.vig.value = P[7]; U.grain.value = P[8]; }
function setupPost() {
  if (!HQ || composer || postFailed || !window.BP_POST) return; const P = window.BP_POST;
  try {
    const c = new P.EffectComposer(renderer); c.setPixelRatio(renderer.getPixelRatio()); c.setSize(innerWidth, innerHeight);
    c.addPass(new P.RenderPass(scene, camera));
    { const at = cinAtmosPass(P, c); if (at) c.addPass(at); } /* light shafts & height fog read this frame's depth, so they go straight after the scene */
    if (HQ && settings.cin_ao !== 'off') { const ao = new P.GTAOPass(scene, camera, innerWidth, innerHeight); ao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.4, thickness: 1.2, scale: 1.1, samples: ULTRA ? 16 : 8 }); /* #308 High gets GTAO too, at half the samples */ ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: ULTRA ? 16 : 8 }); ao.blendIntensity = 0.9; c.addPass(ao); }
    c.addPass(new P.UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), ULTRA ? 0.32 : 0.22, 0.45, 0.88));
    c.addPass(new P.OutputPass());
    if (P.ShaderPass) { const gr = new P.ShaderPass(GRADE); c.addPass(gr); c.grade = gr; } /* cinematic grade, in display space */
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

