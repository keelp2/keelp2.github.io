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
let dynScale = 1, dynAcc = 0, dynN = 0;
let composer = null, postFailed = false;
/* Cinematic colour grade (modern-shooter look): gentle filmic contrast, teal shadows / warm highlights, a touch more saturation,
   soft vignette and fine animated film grain. Runs after tone mapping, so it shapes the final image like a colourist's LUT would. */
const GRADE = { uniforms: { tDiffuse: { value: null }, time: { value: 0 }, amount: { value: 1 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, amount; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb, o = c; float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, 1.1);                                              /* saturation */
      c = c + (c - 0.5) * 0.12 * (1.0 - abs(c - 0.5) * 1.6);                 /* soft S-curve contrast */
      c += vec3(-0.012, 0.006, 0.02) * (1.0 - smoothstep(0.0, 0.5, l)) + vec3(0.03, 0.012, -0.022) * smoothstep(0.45, 1.0, l); /* split tone */
      vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.55;                       /* vignette */
      c += (h(vUv * vec2(1931.0, 1097.0) + fract(time)) - 0.5) * 0.028;      /* film grain */
      gl_FragColor = vec4(mix(o, clamp(c, 0.0, 1.0), amount), 1.0); }` };
function setupPost() {
  if (!HQ || composer || postFailed || !window.BP_POST) return; const P = window.BP_POST;
  try {
    const c = new P.EffectComposer(renderer); c.setPixelRatio(renderer.getPixelRatio()); c.setSize(innerWidth, innerHeight);
    c.addPass(new P.RenderPass(scene, camera));
    { const at = cinAtmosPass(P, c); if (at) c.addPass(at); } /* light shafts & height fog read this frame's depth, so they go straight after the scene */
    if (ULTRA) { const ao = new P.GTAOPass(scene, camera, innerWidth, innerHeight); ao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.4, thickness: 1.2, scale: 1.1, samples: 16 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 }); ao.blendIntensity = 0.9; c.addPass(ao); }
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
  renderer.setPixelRatio(QUALITY[settings.quality].pr() * dynScale * (menuRes ? 0.6 : 1)); // the menu's backdrop sits behind dimmed panels: render it lighter
  renderer.setSize(innerWidth, innerHeight);
  if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight); }
  camera.aspect = vmCam.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix(); vmCam.updateProjectionMatrix();
}
addEventListener('resize', resize);

