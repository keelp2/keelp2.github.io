// ============================================================ #327 ANAMORPHIC LENS — horizontal streak flares and oval glow
/* Cinema anamorphic lenses smear very bright points into long thin horizontal streaks (with a cool blue cast from their coatings)
   and squash out-of-focus glow into ovals. A post pass after bloom, on the linear HDR image:
   - the brightest light (the sun's disc, muzzle flashes, explosions, lamps; soft threshold ~1.5) is pulled into a buffer at a
     quarter of the width and an eighth of the height;
   - three horizontal blur passes with a growing stride (1, 3, 9 texels; 9 taps each) stretch it into a streak about a third of the screen
     long, brightest at its source;
   - a second, wider-than-tall blur gives the oval glow;
   - both are added back, tinted. High/Ultra; Settings → Anamorphic lens. */
const ANAM = { on: () => HQ && settings.cin_anam !== 'off' };
function anamPass() {
  if (!ANAM.on()) return null;
  const mk = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
  const A = mk(), B = mk(), O = mk(), O2 = mk(), sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; sc.add(quad);
  const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const ext = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, thr: { value: 1.0 } }, vertexShader: vs, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D t; uniform float thr; varying vec2 vUv; void main(){ vec3 c = texture2D(t, vUv).rgb; float l = max(max(c.r, c.g), c.b); float k = max(l - thr, 0.0); k = k * k / (k + 0.5); gl_FragColor = vec4(c / max(l, 1e-4) * min(k, 30.0), 1.0); }` });
  const blur = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, dir: { value: new THREE.Vector2() } }, vertexShader: vs, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D t; uniform vec2 dir; varying vec2 vUv; void main(){ vec3 s = vec3(0.0); float ws = 0.0;
      for (int i = -4; i <= 4; i++) { float w = exp(-float(i * i) / 8.0); s += texture2D(t, vUv + dir * float(i)).rgb * w; ws += w; } gl_FragColor = vec4(s / ws, 1.0); }` });
  const comp = new THREE.ShaderMaterial({ uniforms: { tS: { value: null }, tO: { value: null }, kS: { value: 0.5 }, kO: { value: 0.3 }, tint: { value: new THREE.Color(0.55, 0.72, 1.25) } }, vertexShader: vs,
    depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending,
    fragmentShader: `uniform sampler2D tS, tO; uniform float kS, kO; uniform vec3 tint; varying vec2 vUv; void main(){ vec3 s = texture2D(tS, vUv).rgb, o = texture2D(tO, vUv).rgb;
      float lum = dot(s, vec3(0.333)); gl_FragColor = vec4(mix(s, vec3(lum), 0.6) * tint * kS + o * mix(vec3(1.0), tint, 0.35) * kO, 1.0); }` });
  const run = (r, m, dst) => { quad.material = m; r.setRenderTarget(dst); r.render(sc, cam); };
  return ANAM.pass = { enabled: true, needsSwap: false, clear: false, renderToScreen: false, dispose() {},
    setSize(w, h) { A.setSize(Math.max(8, w >> 2), Math.max(8, h >> 3)); B.setSize(A.width, A.height); O.setSize(Math.max(8, w >> 3), Math.max(8, h >> 3)); O2.setSize(O.width, O.height); },
    render(r, wb, rb) { if (A.width < 9) this.setSize(rb.width, rb.height); const was = r.getRenderTarget(), ac = r.autoClear; r.autoClear = false;
      ext.uniforms.t.value = rb.texture; { const th = (world && (world.th || world.def.theme)) || {}; ext.uniforms.thr.value = th.stars || th.night ? 0.45 : 2.8; } /* only what really outshines the scene: lamps and flashes at night; the sun, flashes and fire by day */ run(r, ext, A);  run(r, ext, O);                                                                   /* bright pass */
      for (const st of [1, 3, 9]) { blur.uniforms.t.value = A.texture; blur.uniforms.dir.value.set(st / A.width, 0); run(r, blur, B); blur.uniforms.t.value = B.texture; blur.uniforms.dir.value.set(st * 1.5 / A.width, 0); run(r, blur, A); } /* the streak */
      blur.uniforms.t.value = O.texture; blur.uniforms.dir.value.set(2.4 / O.width, 0); run(r, blur, O2); blur.uniforms.t.value = O2.texture; blur.uniforms.dir.value.set(0, 1.2 / O.height); run(r, blur, O); /* oval glow: twice as wide as tall */
      blur.uniforms.t.value = O.texture; blur.uniforms.dir.value.set(4.8 / O.width, 0); run(r, blur, O2); blur.uniforms.t.value = O2.texture; blur.uniforms.dir.value.set(0, 2.4 / O.height); run(r, blur, O);
      comp.uniforms.tS.value = A.texture; comp.uniforms.tO.value = O.texture; comp.uniforms.kS.value = 14 * (+settings.anamAmt || 1); run(r, comp, rb);    /* add onto the frame */
      r.autoClear = ac; r.setRenderTarget(was); } };
}
