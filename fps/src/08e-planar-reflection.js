// ============================================================ #311 PLANAR REFLECTIONS
/* Real mirrored reflections on High/Ultra. Each frame one horizontal plane is chosen — the nearest stretch of water within 70 m,
   or (in the rain) the ground the puddles lie on — and the scene is rendered from a camera mirrored through it into a reduced-
   resolution target, with an oblique near plane (Lengyel) so nothing under the plane leaks in. Water, rain puddles and the wet
   patches of the #305 ground shader sample it projectively, rippled by their normals and weighted by Fresnel, so you see the
   buildings, the sky and other players upside down in them. Below High (or switched off) they keep the cube-map sky reflection.
   High renders it every other frame at half resolution, Ultra every frame at 0.6. Settings → Graphics → Reflections. */
const prefOn = () => HQ && settings.cin_refl !== 'off';
const PREF_U = { tRefl: { value: null }, mRefl: { value: new THREE.Matrix4() }, uReflH: { value: 0 }, uReflOn: { value: 0 } };
const PREF = { rt: null, cam: new THREE.PerspectiveCamera(), n: 0, hide: [], hideW: null, plane: new THREE.Plane(), clip: new THREE.Vector4(), q: new THREE.Vector4() };
const PREF_GLSL = `
uniform sampler2D tRefl; uniform mat4 mRefl; uniform float uReflH, uReflOn;
vec3 prefSample(vec3 wp, vec3 wn, float dist) { vec4 c = mRefl * vec4(wp.x + wn.x * dist, uReflH, wp.z + wn.z * dist, 1.0); return texture2DProj(tRefl, c).rgb; }
float prefFresnel(vec3 wp) { float ct = clamp(normalize(cameraPosition - wp).y, 0.0, 1.0); return 0.04 + 0.96 * pow(1.0 - ct, 5.0); }
float prefValid(vec3 wp) { return uReflOn * (1.0 - smoothstep(0.03, 0.12, abs(wp.y - uReflH))); }
`;
/* water and puddle materials: mix the mirrored scene over their lit colour. o.k = strength, o.dist = ripple distortion (m) */
function prefMat(mat, o = {}) {
  if (!prefOn() || !mat) return mat; const k = o.k !== undefined ? o.k : 1, dist = o.dist !== undefined ? o.dist : 0.05;
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, PREF_U);
    sh.vertexShader = 'varying vec3 vPW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 pwP = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\npwP = instanceMatrix * pwP;\n#endif\nvPW = (modelMatrix * pwP).xyz;');
    sh.fragmentShader = 'varying vec3 vPW;\n' + PREF_GLSL + sh.fragmentShader.replace('#include <opaque_fragment>', `
      { float pv = prefValid(vPW); if (pv > 0.0) { vec3 wn = inverseTransformDirection(normal, viewMatrix); float F = prefFresnel(vPW);
        outgoingLight = mix(outgoingLight, prefSample(vPW, wn, ${dist.toFixed(3)}), pv * clamp(${k.toFixed(3)} * (0.25 + 0.75 * F) * 1.15, 0.0, 0.95)); } }
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'pref' + k + ':' + dist;
  return mat;
}
function prefPickPlane() {
  if (!world || !world.L) return null; const c = camera.position; let best = null, bd = 70;
  for (const [a, b, cc, d, y = 0.03] of world.L.water || []) { const dx = Math.max(a - c.x, 0, c.x - cc), dz = Math.max(b - c.z, 0, c.z - d), dd = Math.hypot(dx, dz); if (dd < bd && c.y > y + 0.2) { bd = dd; best = y; } }
  if (best !== null) return best;
  if (settings.weather === 'rain' && settings.cin_surf !== 'off') { const g = TH(c.x, c.z) + 0.02; if (c.y > g + 0.2) return g; }
  return null;
}
function prefRender() {
  PREF_U.uReflOn.value = 0; if (!prefOn() || !world || game.state === 'menu') return;
  const h = prefPickPlane(); if (h === null) return;
  if (++PREF.n % (ULTRA ? 1 : 2) && PREF.h === h && PREF_U.tRefl.value) { PREF_U.uReflOn.value = 1; return; } /* High: reuse last frame's mirror */
  const sz = renderer.getDrawingBufferSize(new THREE.Vector2()), f = ULTRA ? 0.6 : 0.5, w = Math.max(64, sz.x * f | 0), hh = Math.max(64, sz.y * f | 0);
  if (!PREF.rt) PREF.rt = new THREE.WebGLRenderTarget(w, hh, { type: THREE.HalfFloatType, samples: 0 }); else if (PREF.rt.width !== w || PREF.rt.height !== hh) PREF.rt.setSize(w, hh);
  if (PREF.hideW !== world) { PREF.hideW = world; PREF.hide = []; world.group.traverse(o => { if (o.userData && o.userData.prefHide) PREF.hide.push(o); }); }
  const N = new V3(0, 1, 0), P0 = new V3(camera.position.x, h, camera.position.z), cw = new V3().setFromMatrixPosition(camera.matrixWorld), R = new THREE.Matrix4().extractRotation(camera.matrixWorld);
  const view = P0.clone().sub(cw); if (view.dot(N) > 0) return; view.reflect(N).negate().add(P0);
  const look = new V3(0, 0, -1).applyMatrix4(R).add(cw), tgt = P0.clone().sub(look).reflect(N).negate().add(P0), vc = PREF.cam;
  vc.position.copy(view); vc.up.set(0, 1, 0).applyMatrix4(R).reflect(N); vc.lookAt(tgt); vc.far = camera.far; vc.near = camera.near; vc.updateMatrixWorld(); vc.projectionMatrix.copy(camera.projectionMatrix);
  PREF_U.mRefl.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
  PREF.plane.setFromNormalAndCoplanarPoint(N, P0).applyMatrix4(vc.matrixWorldInverse); const cp = PREF.clip.set(PREF.plane.normal.x, PREF.plane.normal.y, PREF.plane.normal.z, PREF.plane.constant), e = vc.projectionMatrix.elements, q = PREF.q;
  q.x = (Math.sign(cp.x) + e[8]) / e[0]; q.y = (Math.sign(cp.y) + e[9]) / e[5]; q.z = -1; q.w = (1 + e[10]) / e[14]; cp.multiplyScalar(2 / cp.dot(q));
  e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1 - 0.003; e[14] = cp.w;
  const was = renderer.getRenderTarget(), au = renderer.shadowMap.autoUpdate, vis = PREF.hide.map(o => o.visible);
  for (const o of PREF.hide) o.visible = false;
  try { renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(PREF.rt); renderer.clear(); renderer.render(scene, vc); }
  finally { renderer.setRenderTarget(was); renderer.shadowMap.autoUpdate = au; PREF.hide.forEach((o, i) => { o.visible = vis[i]; }); }
  PREF_U.tRefl.value = PREF.rt.texture; PREF_U.uReflH.value = PREF.h = h; PREF_U.uReflOn.value = 1;
}
