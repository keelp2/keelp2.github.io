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
    fogCol: { value: new THREE.Color(0xb8c4cc) }, sunCol: { value: new THREE.Color(0xfff0d0) }, density: { value: 0.014 }, falloff: { value: 0.09 }, base: { value: 0 }, shafts: { value: 1 }, fogOn: { value: 1 }, dbg: { value: 0 },
    tShadow: { value: null }, shadowM: { value: new THREE.Matrix4() }, volOn: { value: 0 }, volK: { value: 3 }, volJit: { value: 0 }, prevVP: { value: new THREE.Matrix4() }, mbK: { value: 0 },
    ssrOn: { value: 0 }, ssrP: { value: new THREE.Matrix4() }, ssrPi: { value: new THREE.Matrix4() }, ssrPx: { value: new THREE.Vector2(1e-3, 1e-3) } }, defines: { VSTEPS: 16, MBTAPS: 8, SSTEPS: 24, RSTEPS: 40 },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse, tDepth; uniform mat4 projInv, viewInv; uniform mat3 camQ; uniform float tanH, aspect, cNear, cFar; uniform vec3 camPos, sunDir, fogCol, sunCol; uniform vec2 sunUv; uniform float sunVis, density, falloff, base, shafts, fogOn, dbg; varying vec2 vUv;
    #include <packing>
    uniform sampler2D tShadow; uniform mat4 shadowM; uniform float volOn, volK, volJit; uniform mat4 prevVP; uniform float mbK;
    uniform float ssrOn; uniform mat4 ssrP, ssrPi; uniform vec2 ssrPx;
    vec3 vpos(vec2 uv){ float d = texture2D(tDepth, uv).x; vec4 v = ssrPi * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return v.xyz / v.w; }
    vec3 ssr(vec3 col, float gl){ /* #322 trace the mirrored ray through the depth buffer */
      vec3 P = vpos(vUv), Pr = vpos(vUv + vec2(ssrPx.x, 0.0)), Pl = vpos(vUv - vec2(ssrPx.x, 0.0)), Pu = vpos(vUv + vec2(0.0, ssrPx.y)), Pd = vpos(vUv - vec2(0.0, ssrPx.y));
      float pz = -P.z; if (pz < 1.2 || pz > 140.0) return col;   /* never the gun in your hands; far pixels are too small to matter */
      vec3 dx = abs(Pr.z - P.z) < abs(P.z - Pl.z) ? Pr - P : P - Pl, dy = abs(Pu.z - P.z) < abs(P.z - Pd.z) ? Pu - P : P - Pd; /* the flatter side, so edges don't smear */
      vec3 N = normalize(cross(dx, dy)), V = normalize(P), R = reflect(V, N); float NoV = clamp(dot(N, -V), 0.0, 1.0);
      float F = 0.18 + 0.82 * pow(1.0 - NoV, 5.0), k = gl * F * (1.0 - smoothstep(0.15, 0.55, R.z)); if (k < 0.01) return col; /* rays back toward the lens have nothing on screen to hit */
      float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + volJit * 1.7);
      float st = 0.08 + pz * 0.03, t = st * (0.5 + jit), tp = 0.0; vec2 huv = vec2(-1.0); float hit = 0.0, fi = 0.0;
      for (int i = 0; i < SSTEPS; i++) { vec3 q = P + R * t; vec4 c = ssrP * vec4(q, 1.0); vec2 uv = c.xy / c.w * 0.5 + 0.5;
        if (c.w <= 0.0 || uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
        float sz = -vpos(uv).z, qz = -q.z, th = max(0.25, st * 2.5);
        if (qz > sz + 0.02 && qz < sz + th) { float a = tp, b = t; /* behind a surface: bisect to the crossing */
          for (int j = 0; j < 5; j++) { float m = 0.5 * (a + b); vec3 qm = P + R * m; vec4 cm = ssrP * vec4(qm, 1.0); vec2 um = cm.xy / cm.w * 0.5 + 0.5; if (-qm.z > -vpos(um).z) b = m; else a = m; uv = um; }
          if (texture2D(tDepth, uv).x < 0.99999 && -vpos(uv).z > 1.2) { huv = uv; hit = 1.0; fi = float(i); } break; }
        tp = t; st *= 1.12; t += st; }
      if (hit < 0.5) return col;
      vec2 e = smoothstep(vec2(0.0), vec2(0.08), huv) * smoothstep(vec2(0.0), vec2(0.08), 1.0 - huv); /* fade toward the screen edges, where rays run out of picture */
      float conf = e.x * e.y * (1.0 - fi / float(SSTEPS)) * (1.0 - smoothstep(60.0, 140.0, pz));
      return mix(col, texture2D(tDiffuse, huv).rgb, clamp(k * conf, 0.0, 0.92)); }
    vec3 worldAt(vec2 uv, float d){ vec4 v = projInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); v /= v.w; return (viewInv * v).xyz; }
    void main(){ vec4 src = texture2D(tDiffuse, vUv); vec3 col = src.rgb; float d = texture2D(tDepth, vUv).x; bool sky = d > 0.99999;
      vec3 vr = vec3((vUv.x * 2.0 - 1.0) * tanH * aspect, (vUv.y * 2.0 - 1.0) * tanH, -1.0); /* view-space ray through this pixel */
      float z = cNear * cFar / (cFar - d * (cFar - cNear)); /* linear depth along the view axis */
      vec3 rd = normalize(camQ * vr); float dist = sky ? 400.0 : z * length(vr); if (dist > 250.0) { sky = true; dist = 250.0; } /* the sky dome is a big sphere, not infinity */
      if (mbK > 0.0 && z > 1.0) { /* #315 camera motion blur: reproject this pixel with last frame's camera and smear along the screen motion */
        vec4 pc = prevVP * vec4(camPos + rd * (sky ? 2000.0 : dist), 1.0); vec2 vel = (vUv - (pc.xy / pc.w * 0.5 + 0.5)) * mbK; float vl = length(vel);
        if (pc.w > 0.0 && vl > 0.0012 && vl < 0.3) { vel *= min(1.0, 0.03 / vl); vec3 acc = col; float ws = 1.0, jj = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + volJit * 1.7);
          for (int i = 0; i < MBTAPS; i++) { vec2 u = clamp(vUv + vel * ((float(i) + jj) / float(MBTAPS) - 0.5), 0.0, 1.0); float dd = texture2D(tDepth, u).x, zz = cNear * cFar / (cFar - dd * (cFar - cNear));
            float w = zz > 1.0 ? 1.0 : 0.0; acc += texture2D(tDiffuse, u).rgb * w; ws += w; } /* the gun in your hands never smears into the world */
          col = acc / ws; } }
      if (ssrOn > 0.5 && !sky && src.a < 0.98) col = ssr(col, 1.0 - src.a); /* #322 glossy, metal and wet surfaces reflect what's on screen */
      if (fogOn > 0.5) { /* exponential height fog, integrated along the ray */
        float h0 = max(camPos.y - base, 0.0), dy = max(rd.y * dist, -h0 - 1.5), k = falloff, f; /* a ray can't sink below the ground: that would blow the integral up */
        f = abs(dy) < 0.01 ? density * dist * exp(-k * h0) : density * dist * exp(-k * h0) * (1.0 - exp(-k * dy)) / (k * dy);
        float a = 1.0 - exp(-max(f, 0.0)); if (sky) a *= 0.35;
        float s = pow(max(dot(rd, sunDir), 0.0), 7.0); vec3 fc = mix(fogCol, sunCol * 1.25, s * 0.65);
        col = mix(col, fc, clamp(a, 0.0, 0.55)); if (dbg > 1.5) col = vec3(a, f * 0.2, fc.b); }
      if (volOn > 0.5) { /* #314 volumetric light: march the view ray through the haze, testing each step against the sun's shadow map */
        vec4 c0 = shadowM * vec4(camPos + vec3(0.0, 0.2, 0.0), 1.0); float camLit = 1.0;  /* #326 standing in shade (indoors, an alley): beams read stronger, as your eyes would see them */
        if (c0.x > 0.0 && c0.x < 1.0 && c0.y > 0.0 && c0.y < 1.0 && c0.z < 1.0) camLit = step(c0.z - 0.002, unpackRGBAToDepth(texture2D(tShadow, c0.xy)));
        float L = min(dist, 70.0), sl = L / float(VSTEPS), j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + volJit), acc = 0.0, od = 0.0;
        for (int i = 0; i < VSTEPS; i++) { vec3 p = camPos + rd * (sl * (float(i) + j));
          float dn = max(density * exp(-falloff * max(p.y - base, 0.0)), 0.0025);
          vec4 sc = shadowM * vec4(p, 1.0); float lit = 1.0;
          if (sc.x > 0.0 && sc.x < 1.0 && sc.y > 0.0 && sc.y < 1.0 && sc.z < 1.0) lit = step(sc.z - 0.0015, unpackRGBAToDepth(texture2D(tShadow, sc.xy)));
          acc += lit * dn * exp(-od) * sl; od += dn * sl; }
        float cs = dot(rd, sunDir), g = 0.66, ph = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * cs, 1.5) * 0.0796;
        col += sunCol * acc * (ph + 0.012) * volK * mix(1.75, 1.0, camLit); if (dbg > 2.5) col = vec3(acc * 4.0); }
      if (shafts > 0.0 && sunVis > 0.001) { /* #326 crepuscular rays: march toward the sun gathering the bright sky it lights, so clouds, roofs and trees cut the beams */
        vec2 dv = sunUv - vUv, dlt = dv / float(RSTEPS); float jj = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + volJit * 1.3);
        vec2 uv = vUv + dlt * jj; float sum = 0.0, w = 1.0, ws = 0.0;
        for (int i = 0; i < RSTEPS; i++) { vec2 u = clamp(uv, 0.0, 1.0); float dd = texture2D(tDepth, u).x; float lum = dot(texture2D(tDiffuse, u).rgb, vec3(0.2126, 0.7152, 0.0722));
          sum += (dd > 0.99999 ? 1.0 : 0.0) * smoothstep(0.5, 1.3, lum) * smoothstep(0.5, 0.0, distance(u, sunUv)) * w; ws += w; w *= 0.965; uv += dlt; }
        sum /= ws; float fall = 1.0 - smoothstep(0.0, 0.9, length(dv * vec2(aspect, 1.0)) * 0.75);
        col += sunCol * sum * fall * sunVis * 0.85 * shafts; }
      if (dbg > 0.5 && dbg < 1.5) col = vec3(pow(d, 64.0), sky ? 1.0 : 0.0, dist / 200.0);
      gl_FragColor = vec4(col, 1.0); }` };
function cinAtmosPass(P, c) { /* wired in setupPost, right after the scene render so the depth it reads is this frame's */
  if (!P.ShaderPass) return null; c.renderTarget1.depthTexture = new THREE.DepthTexture(innerWidth, innerHeight); c.renderTarget2.depthTexture = new THREE.DepthTexture(innerWidth, innerHeight);
  ATMOS.defines.VSTEPS = ULTRA ? 28 : 16; ATMOS.defines.MBTAPS = ULTRA ? 12 : 8; ATMOS.defines.SSTEPS = ULTRA ? 40 : 24; ATMOS.defines.RSTEPS = ULTRA ? 64 : 40;
  const sp = new P.ShaderPass(ATMOS), r0 = sp.render.bind(sp); sp.render = (renderer, wb, rb, dt, mask) => { sp.uniforms.tDepth.value = rb.depthTexture; volBind(sp.uniforms); ssrBind(sp.uniforms, rb); mbBind(sp.uniforms, dt); r0(renderer, wb, rb, dt, mask); }; CIN.atmos = sp; return sp; }
const ssrOn = () => SSR_ON && !!world && game.state !== 'menu';
function ssrBind(U, rb) { const on = ssrOn(); U.ssrOn.value = on ? 1 : 0; if (!on) return; camera.updateMatrixWorld(); U.ssrP.value.copy(camera.projectionMatrix); U.ssrPi.value.copy(camera.projectionMatrixInverse); U.ssrPx.value.set(1 / rb.width, 1 / rb.height); }
const MB = { vp: new THREE.Matrix4(), has: false };
const mbOn = () => HQ && settings.cin_mblur !== 'off' && !!world && game.state === 'play';
function mbBind(U, dt) { /* last frame's view-projection, and a shutter normalised to 60 fps (half-open, like a 180-degree film shutter) */
  const vp = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  U.prevVP.value.copy(MB.has ? MB.vp : vp); U.mbK.value = mbOn() && MB.has && dt > 0 ? 0.5 * clamp(1 / 60 / dt, 0.25, 1.5) * (+settings.mblurAmt || 1) : 0; MB.vp.copy(vp); MB.has = true; }
function volBind(U) { /* the shadow matrix is this frame's (the scene pass just rendered the shadow map) */
  const sun = world && world.sun, on = !!(sun && sun.castShadow && shadowsOn && sun.shadow.map && settings.cin_vol !== 'off' && cinOn('atmos'));
  U.volOn.value = on ? 1 : 0; if (!on) return; U.tShadow.value = sun.shadow.map.texture; U.shadowM.value.copy(sun.shadow.matrix); U.volJit.value = Math.random();
  const th = world.th || world.def.theme; U.volK.value = (th.stars ? 1.2 : 3.2) * (settings.weather === 'rain' ? 0.6 : 1) * raysArt(); U.shafts.value *= 0.7; } /* #326 both: the volume for beams in the air around you, the screen rays for the sun itself */
const _sunNdc = new V3();
function cinTick() { const A = CIN.atmos; if (!A) return; const on = cinOn('atmos') && !!world, U = A.uniforms; A.enabled = on || mbOn() || ssrOn(); U.fogOn.value = on ? 1 : 0; /* the pass also carries #315 motion blur */
  if (!on) { U.shafts.value = 0; return; }
  camera.updateMatrixWorld(); U.camPos.value.copy(camera.position); U.camQ.value.setFromMatrix4(camera.matrixWorld); U.tanH.value = Math.tan(camera.fov * Math.PI / 360); U.aspect.value = camera.aspect; U.cNear.value = camera.near; U.cFar.value = camera.far;
  const sd = world.sunDir || new V3(0.4, 0.8, 0.3); U.sunDir.value.copy(sd);
  _sunNdc.copy(camera.position).addScaledVector(sd, 500).project(camera); const fwd = camera.getWorldDirection(new V3()).dot(sd);
  U.sunUv.value.set(_sunNdc.x * 0.5 + 0.5, _sunNdc.y * 0.5 + 0.5); U.sunVis.value = _sunNdc.z < 1 && fwd > 0 ? clamp(fwd * 1.4 - 0.25, 0, 1) * (1 - clamp((Math.abs(_sunNdc.x) + Math.abs(_sunNdc.y) - 1.2) / 0.8, 0, 1)) : 0;
  const th = world.th || world.def.theme; if (scene.fog) U.fogCol.value.copy(scene.fog.color); U.sunCol.value.setHex(th.sunLight || 0xfff0d0);
  U.density.value = th.hazeDensity || (th.stars ? 0.0035 : 0.0055); U.base.value = (world.L && world.L.groundY) || 0;
  U.shafts.value = settings.cin_shafts === 'off' ? 0 : raysArt(); }
function raysArt() { /* #326 art direction: a low sun and dusk throw long strong rays, rain mutes them; maps can set th.rays */
  const th = (world && (world.th || world.def.theme)) || {}, sd = world && world.sunDir, wx = settings.weather || 'clear';
  return (th.rays !== undefined ? th.rays : 1) * (wx === 'rain' ? 0.4 : wx === 'dusk' ? 1.45 : 1) * (1 + 0.9 * clamp(1 - (sd ? sd.y : 0.7) * 1.6, 0, 1)); }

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
          const b = []; THREE.SphericalHarmonics3.getBasisAt(dir, b); for (let q = 0; q < 9; q++) { sh.coefficients[q].x += b[q] * col.r * w; sh.coefficients[q].y += b[q] * col.g * w; sh.coefficients[q].z += b[q] * col.b * w; } wsum += w; } } }
    scene.remove(cc); scene.fog = fogWas; for (const g of hid) g.visible = true; rt.dispose();
    const norm = 4 * Math.PI / wsum; for (const c of sh.coefficients) c.multiplyScalar(norm);
    const probe = new THREE.LightProbe(sh, HQ ? 1.6 : 1.3); scene.add(probe); CIN.probe = probe;
    if (hemi) { if (hemi.userData.i0 === undefined) hemi.userData.i0 = hemi.intensity; hemi.intensity = hemi.userData.i0 * 0.45; } /* the probe now carries most of the ambient: shadows take on the colour of what's around them */
  } catch (e) { console.warn('bounce lighting failed', e); } }

/* Window light & dust (Settings → Window light & dust; Auto = High/Ultra). Sunlight through every real window is projected along the sun
   onto the floor inside as a warm, soft-edged patch; houses get a soft pool of warm bounce on the floor; and dust motes drift around you,
   catching the light when you face the sun. All additive decals and one points cloud: no extra lights, so it costs almost nothing */
function cinLight() { if (CIN.light) { scene.remove(CIN.light); CIN.light.traverse(o => { if (o.geometry) o.geometry.dispose(); }); CIN.light = null; }
  if (!world || !cinOn('light')) return; const L = world.L, sd = world.sunDir || new V3(0.4, 0.8, 0.3), g = new THREE.Group(); CIN.light = g; scene.add(g);
  const soft = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 64, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.18, 'rgba(255,255,255,1)'); gr.addColorStop(0.82, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    const v = x.getImageData(0, 0, 64, 64); for (let j = 0; j < 64; j++) { const e = Math.min(1, Math.min(j, 63 - j) / 11); for (let i = 0; i < 64; i++) v.data[(j * 64 + i) * 4 + 3] *= e; } x.putImageData(v, 0, 0); return new THREE.CanvasTexture(c); })();
  const zones = L.flatZones || [], inside = (x, z) => zones.some(f => x > f[0] && x < f[2] && z > f[1] && z < f[3]), sunC = new THREE.Color(world.def.theme.sunLight || 0xfff0d0);
  const pos = [], uv = []; if (sd.y > 0.12) for (const w of L.windows || []) { if (w.type === 'boarded' || w.type === 'shutter') continue; const fy = w.y0 - 0.75, k0 = (w.y0 - fy) / sd.y, k1 = (w.y1 - fy) / sd.y;
    const P = (u, k) => w.ax === 'x' ? [u - sd.x * k, fy + 0.02, w.c - sd.z * k] : [w.c - sd.x * k, fy + 0.02, u - sd.z * k], mid = P((w.a + w.b) / 2, (k0 + k1) / 2); if (!inside(mid[0], mid[2])) continue; /* the light must land indoors */
    const A = P(w.a, k0), B = P(w.b, k0), C = P(w.b, k1), D = P(w.a, k1); pos.push(...A, ...B, ...C, ...A, ...C, ...D); uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1); }
  if (pos.length) { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: soft, color: sunC.clone().multiplyScalar(0.55), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, fog: false })); m.renderOrder = 2; g.add(m); }
  const pool = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const pm = new THREE.MeshBasicMaterial({ map: pool, color: 0xffb070, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, fog: false }), pg = new THREE.PlaneGeometry(1, 1);
  for (const f of zones) { const m = new THREE.Mesh(pg, pm.clone()); m.material.opacity = 0.32; m.rotation.x = -Math.PI / 2; m.position.set((f[0] + f[2]) / 2, TH((f[0] + f[2]) / 2, (f[1] + f[3]) / 2) + 0.025, (f[1] + f[3]) / 2); m.scale.set((f[2] - f[0]) * 0.9, (f[3] - f[1]) * 0.9, 1); g.add(m); }
  /* dust motes */ const N = 260, mp = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) mp[i] = rand(-4, 4); const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  const dm = new THREE.PointsMaterial({ size: 0.012, color: sunC, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0, sizeAttenuation: true, fog: false }), dust = new THREE.Points(dg, dm); dust.frustumCulled = false; g.add(dust); CIN.dust = dust; }
function cinDustTick(dt) { const D = CIN.dust; if (!D || !CIN.light || !CIN.light.parent) return; const P = D.geometry.attributes.position, a = P.array, cp = camera.position, t = game.time;
  for (let i = 0; i < a.length; i += 3) { a[i] += Math.sin(t * 0.3 + i) * 0.02 * dt; a[i + 1] += (Math.sin(t * 0.21 + i * 1.7) * 0.03 - 0.01) * dt; a[i + 2] += Math.cos(t * 0.27 + i) * 0.02 * dt;
    for (let k = 0; k < 3; k++) { const r = a[i + k] + D.position.getComponent(k) - cp.getComponent(k); if (r > 4) a[i + k] -= 8; else if (r < -4) a[i + k] += 8; } } /* motes live in a box that follows you */
  P.needsUpdate = true; const sd = world.sunDir || new V3(0, 1, 0), f = camera.getWorldDirection(_sunNdc).dot(sd); D.material.opacity = clamp(f * 1.3 - 0.1, 0, 1) * 0.55 + 0.1; }
