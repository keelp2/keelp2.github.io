// ============================================================ CINEMATIC EXTRAS — light shafts & height fog, bounce lighting, detailed props
// Each one is a Settings switch (Auto / On / Off). Auto follows the graphics tier: shafts & fog and bounce lighting on High and Ultra,
// detailed props on Ultra. Light shafts & fog need the High/Ultra post-processing chain; bounce lighting is captured once per map, so
// it costs nothing while you play.
const CIN = { atmos: null, probe: null };
const cinOn = k => { const v = settings['cin_' + k]; if (v === 'on') return k !== 'atmos' || HQ; if (v === 'off') return false; return k === 'props' ? ULTRA : HQ; };

/* Light shafts + height fog, in one pass on the linear HDR image (before tone mapping), reading the scene depth:
   - height fog: exponential in height, integrated along each view ray, so streets fill with haze while rooftops and the sky stay clear;
     it glows toward the sun (in-scattering) like real atmosphere
   - light shafts: the sky that is visible around buildings is smeared toward the sun on screen, so beams stream past rooflines */
const ATMOS = { uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, projInv: { value: new THREE.Matrix4() }, viewInv: { value: new THREE.Matrix4() },
    camPos: { value: new THREE.Vector3() }, camQ: { value: new THREE.Matrix3() }, tanH: { value: 0.7 }, aspect: { value: 1.7 }, cNear: { value: 0.05 }, cFar: { value: 600 }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunUv: { value: new THREE.Vector2(0.5, 0.5) }, sunVis: { value: 0 },
    fogCol: { value: new THREE.Color(0xb8c4cc) }, sunCol: { value: new THREE.Color(0xfff0d0) }, density: { value: 0.014 }, falloff: { value: 0.09 }, base: { value: 0 }, shafts: { value: 1 }, fogOn: { value: 1 }, dbg: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse, tDepth; uniform mat4 projInv, viewInv; uniform mat3 camQ; uniform float tanH, aspect, cNear, cFar; uniform vec3 camPos, sunDir, fogCol, sunCol; uniform vec2 sunUv; uniform float sunVis, density, falloff, base, shafts, fogOn, dbg; varying vec2 vUv;
    vec3 worldAt(vec2 uv, float d){ vec4 v = projInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); v /= v.w; return (viewInv * v).xyz; }
    void main(){ vec4 src = texture2D(tDiffuse, vUv); vec3 col = src.rgb; float d = texture2D(tDepth, vUv).x; bool sky = d > 0.99999;
      vec3 vr = vec3((vUv.x * 2.0 - 1.0) * tanH * aspect, (vUv.y * 2.0 - 1.0) * tanH, -1.0); /* view-space ray through this pixel */
      float z = cNear * cFar / (cFar - d * (cFar - cNear)); /* linear depth along the view axis */
      vec3 rd = normalize(camQ * vr); float dist = sky ? 400.0 : z * length(vr); if (dist > 250.0) { sky = true; dist = 250.0; } /* the sky dome is a big sphere, not infinity */
      if (fogOn > 0.5) { /* exponential height fog, integrated along the ray */
        float h0 = max(camPos.y - base, 0.0), dy = max(rd.y * dist, -h0 - 1.5), k = falloff, f; /* a ray can't sink below the ground: that would blow the integral up */
        f = abs(dy) < 0.01 ? density * dist * exp(-k * h0) : density * dist * exp(-k * h0) * (1.0 - exp(-k * dy)) / (k * dy);
        float a = 1.0 - exp(-max(f, 0.0)); if (sky) a *= 0.35;
        float s = pow(max(dot(rd, sunDir), 0.0), 7.0); vec3 fc = mix(fogCol, sunCol * 1.25, s * 0.65);
        col = mix(col, fc, clamp(a, 0.0, 0.55)); if (dbg > 1.5) col = vec3(a, f * 0.2, fc.b); }
      if (shafts > 0.5 && sunVis > 0.001) { /* screen-space light shafts: march toward the sun gathering visible sky */
        vec2 dlt = (sunUv - vUv) / 28.0; vec2 uv = vUv; float sum = 0.0, w = 1.0;
        for (int i = 0; i < 28; i++) { uv += dlt; float dd = texture2D(tDepth, clamp(uv, 0.0, 1.0)).x; sum += (dd > 0.99999 ? 1.0 : 0.0) * w * smoothstep(0.45, 0.0, distance(uv, sunUv)); w *= 0.95; } /* only sky near the sun glows */
        sum /= 15.0; float fall = 1.0 - smoothstep(0.0, 0.85, distance(vUv, sunUv));
        col += sunCol * sum * fall * sunVis * 0.28; }
      if (dbg > 0.5 && dbg < 1.5) col = vec3(pow(d, 64.0), sky ? 1.0 : 0.0, dist / 200.0);
      gl_FragColor = vec4(col, src.a); }` };
function cinAtmosPass(P, c) { /* wired in setupPost, right after the scene render so the depth it reads is this frame's */
  if (!P.ShaderPass) return null; c.renderTarget1.depthTexture = new THREE.DepthTexture(innerWidth, innerHeight); c.renderTarget2.depthTexture = new THREE.DepthTexture(innerWidth, innerHeight);
  const sp = new P.ShaderPass(ATMOS), r0 = sp.render.bind(sp); sp.render = (renderer, wb, rb, dt, mask) => { sp.uniforms.tDepth.value = rb.depthTexture; r0(renderer, wb, rb, dt, mask); }; CIN.atmos = sp; return sp; }
const _sunNdc = new V3();
function cinTick() { const A = CIN.atmos; if (!A) return; const on = cinOn('atmos') && !!world; A.enabled = on; if (!on) return; const U = A.uniforms;
  camera.updateMatrixWorld(); U.camPos.value.copy(camera.position); U.camQ.value.setFromMatrix4(camera.matrixWorld); U.tanH.value = Math.tan(camera.fov * Math.PI / 360); U.aspect.value = camera.aspect; U.cNear.value = camera.near; U.cFar.value = camera.far;
  const sd = world.sunDir || new V3(0.4, 0.8, 0.3); U.sunDir.value.copy(sd);
  _sunNdc.copy(camera.position).addScaledVector(sd, 500).project(camera); const fwd = camera.getWorldDirection(new V3()).dot(sd);
  U.sunUv.value.set(_sunNdc.x * 0.5 + 0.5, _sunNdc.y * 0.5 + 0.5); U.sunVis.value = _sunNdc.z < 1 && fwd > 0 ? clamp(fwd * 1.4 - 0.25, 0, 1) * (1 - clamp((Math.abs(_sunNdc.x) + Math.abs(_sunNdc.y) - 1.2) / 0.8, 0, 1)) : 0;
  const th = world.def.theme; if (scene.fog) U.fogCol.value.copy(scene.fog.color); U.sunCol.value.setHex(th.sunLight || 0xfff0d0);
  U.density.value = th.hazeDensity || (th.stars ? 0.0035 : 0.0055); U.base.value = (world.L && world.L.groundY) || 0;
  U.shafts.value = settings.cin_shafts === 'off' ? 0 : 1; }

/* Bounce lighting: once per map, render the level from a few points into a tiny cube map and project it onto spherical harmonics.
   The result is a light probe — an ambient term coloured by the actual walls, ground and sky around you (warm sand, cool concrete)
   that fills the shadows the way bounced light does. Captured once, so free at runtime. */
function cinBounce() {
  if (CIN.probe) { scene.remove(CIN.probe); CIN.probe = null; } const hemi = world && world.group.children.find(o => o.isHemisphereLight);
  if (hemi && hemi.userData.i0 !== undefined) hemi.intensity = hemi.userData.i0;
  if (!world || !cinOn('bounce')) return;
  try { const N = 16, rt = new THREE.WebGLCubeRenderTarget(N, { type: THREE.UnsignedByteType }), cc = new THREE.CubeCamera(0.5, 300, rt), [x0, z0, x1, z1] = world.L.bounds, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const sh = new THREE.SphericalHarmonics3(), buf = new Uint8Array(N * N * 4), col = new THREE.Color(), dir = new V3(); let wsum = 0;
    const spots = [[cx, cz], [lerp(x0, x1, 0.25), lerp(z0, z1, 0.3)], [lerp(x0, x1, 0.75), lerp(z0, z1, 0.7)], [lerp(x0, x1, 0.3), lerp(z0, z1, 0.75)], [lerp(x0, x1, 0.7), lerp(z0, z1, 0.25)]];
    const hid = []; for (const o of [...enemies, ...remoteList]) if (o.group && o.group.visible) { o.group.visible = false; hid.push(o.group); } if (avatar && avatar.group.visible) { avatar.group.visible = false; hid.push(avatar.group); }
    const fogWas = scene.fog; scene.fog = null; scene.add(cc);
    for (const [sx, sz] of spots) { cc.position.set(sx, TH(sx, sz) + 1.6, sz); cc.update(renderer, scene);
      for (let face = 0; face < 6; face++) { renderer.readRenderTargetPixels(rt, 0, 0, N, N, buf, face);
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const cl = -1 + (i + 0.5) * 2 / N, rw = 1 - (j + 0.5) * 2 / N, k = (j * N + i) * 4; /* same face layout as three's LightProbeGenerator */
          switch (face) { case 0: dir.set(-1, rw, -cl); break; case 1: dir.set(1, rw, cl); break; case 2: dir.set(-cl, 1, -rw); break; case 3: dir.set(-cl, -1, rw); break; case 4: dir.set(-cl, rw, 1); break; default: dir.set(cl, rw, -1); }
          const l2 = dir.lengthSq(), w = 4 / (Math.sqrt(l2) * l2); dir.normalize(); col.setRGB(buf[k] / 255, buf[k + 1] / 255, buf[k + 2] / 255); /* the cube target holds linear colour */
          const b = THREE.SphericalHarmonics3.getBasisAt(dir, []); for (let q = 0; q < 9; q++) { sh.coefficients[q].x += b[q] * col.r * w; sh.coefficients[q].y += b[q] * col.g * w; sh.coefficients[q].z += b[q] * col.b * w; } wsum += w; } } }
    scene.remove(cc); scene.fog = fogWas; for (const g of hid) g.visible = true; rt.dispose();
    const norm = 4 * Math.PI / wsum; for (const c of sh.coefficients) c.multiplyScalar(norm);
    const probe = new THREE.LightProbe(sh, HQ ? 1.6 : 1.3); scene.add(probe); CIN.probe = probe;
    if (hemi) { if (hemi.userData.i0 === undefined) hemi.userData.i0 = hemi.intensity; hemi.intensity = hemi.userData.i0 * 0.45; } /* the probe now carries most of the ambient: shadows take on the colour of what's around them */
  } catch (e) { console.warn('bounce lighting failed', e); } }
