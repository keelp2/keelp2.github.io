// ============================================================ #312 SUBSURFACE SCATTERING
/* Cheap, convincing subsurface light for thin or fleshy things, Medium and up. Two terms are added to the sun's diffuse light:
   - wrap: light that soaks past the shadow terminator, tinted by the scatter colour (skin goes warm red at the shading edge
     instead of a hard grey line; leaves stay green rather than black on their dark side);
   - transmission: light coming *through* the surface when you look towards the sun from behind it, so canopies and grass glow
     when back-lit and a soldier's ears / fingers pick up a red rim against the light.
   The sun colour and direction come from the map's sun each frame. Settings → Graphics → Subsurface scattering. */
const SSS_SUN = new THREE.Color(), SSS_DIR = new THREE.Vector3(0, 1, 0);
const SSS_U = {
  uSssL: { get value() { if (world && world.sunDir) SSS_DIR.copy(world.sunDir).normalize(); return SSS_DIR; } },
  uSssC: { get value() { const s = world && world.sun; if (s) SSS_SUN.copy(s.color).multiplyScalar(s.intensity); else SSS_SUN.setRGB(0, 0, 0); return SSS_SUN; } },
};
const sssOn = () => GFX !== 'low' && settings.cin_sss !== 'off';
/* o.tint: scatter colour (multiplies the albedo), o.wrap: how far light wraps (0..1), o.wk / o.tk: wrap / transmission strength, o.p: transmission focus */
function sssFX(mat, o = {}) {
  if (!sssOn() || !mat || mat.isMeshBasicMaterial) return mat;
  const t = new THREE.Color(o.tint !== undefined ? o.tint : 0xffffff), f = v => v.toFixed(3);
  const W = f(o.wrap !== undefined ? o.wrap : 0.5), WK = f(o.wk !== undefined ? o.wk : 0.6), TK = f(o.tk !== undefined ? o.tk : 0.4), P = f(o.p || 4);
  const ob = mat.onBeforeCompile, ok = mat.customProgramCacheKey && mat.customProgramCacheKey !== THREE.Material.prototype.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : null;
  mat.onBeforeCompile = (sh, r) => {
    if (ob) ob.call(mat, sh, r);
    Object.assign(sh.uniforms, SSS_U);
    sh.fragmentShader = 'uniform vec3 uSssL, uSssC;\n' + sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { vec3 sL = normalize((viewMatrix * vec4(uSssL, 0.0)).xyz); float nl = dot(geometryNormal, sL);
        float sw = max(0.0, (nl + ${W}) / (1.0 + ${W})) - max(0.0, nl);
        float st = pow(clamp(dot(geometryViewDir, -sL), 0.0, 1.0), ${P}) * clamp(0.5 - nl * 0.5, 0.0, 1.0);
        reflectedLight.directDiffuse += diffuseColor.rgb * vec3(${f(t.r)}, ${f(t.g)}, ${f(t.b)}) * uSssC * RECIPROCAL_PI * (sw * ${WK} + st * ${TK}); }`);
  };
  const key = 'sss' + W + WK + TK + P + t.getHex();
  mat.customProgramCacheKey = () => (ok ? ok() : '') + key;
  mat.needsUpdate = true;
  return mat;
}
