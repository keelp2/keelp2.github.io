// ---- #156 WEAPON SILHOUETTES (CoD): the kill feed and the ammo panel show a flat white side-on silhouette of the actual gun, rendered once
//      per weapon from the in-game model (no hands) with an orthographic camera into a small offscreen canvas, then cached as an image.
const WSIL = { r: null, cache: {}, hudId: null };
function wsilFind(label) { if (!label) return null; const s = String(label); return WEAPONS.find(w => w.id === s) || WEAPONS.find(w => w.short === s) || WEAPONS.find(w => w.name === s) || null; }
function wsilImg(W) { if (!W || W.melee && W.id !== 'knife') return null; if (WSIL.cache[W.id] !== undefined) return WSIL.cache[W.id];
  let url = null; try { if (!WSIL.scene) { WSIL.scene = new THREE.Scene(); WSIL.scene.overrideMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }); WSIL.rt = new THREE.WebGLRenderTarget(320, 110, { samples: 4 }); WSIL.buf = new Uint8Array(320 * 110 * 4); }
    const gm = buildGun(W.id, {}, false), g = gm.g || gm; g.traverse(o => { if (o.userData && (o.userData.hand || o.userData.arm)) o.visible = false; if (o.isLight) o.visible = false; if (o.isSprite || (o.material && o.material.blending === THREE.AdditiveBlending)) o.visible = false; });
    for (const k of ['flash', 'mflash', 'shell']) { const p = g.getObjectByName && g.getObjectByName(k); if (p) p.visible = false; }
    WSIL.scene.add(g); g.updateMatrixWorld(true); const bb = new THREE.Box3(); g.traverse(o => { if (o.isMesh && o.visible && o.geometry) { o.geometry.computeBoundingBox && o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; if (b) bb.union(b.clone().applyMatrix4(o.matrixWorld)); } });
    if (bb.isEmpty()) { WSIL.scene.remove(g); WSIL.err = 'empty bbox ' + W.id; return WSIL.cache[W.id] = null; } const c = bb.getCenter(new V3()), sz = bb.getSize(new V3()), asp = 320 / 110, hw = Math.max(sz.z / 2, sz.y / 2 * asp) * 1.06, hh = hw / asp;
    const cam = new THREE.OrthographicCamera(-hw, hw, hh, -hh, 0.01, 10); cam.position.set(c.x + 3, c.y, c.z); cam.lookAt(c.x, c.y, c.z); const R = renderer, prevT = R.getRenderTarget(), prevC = R.getClearColor(new THREE.Color()), prevA = R.getClearAlpha(), prevAuto = R.autoClear; R.setRenderTarget(WSIL.rt); R.setClearColor(0x000000, 0); R.autoClear = true; R.clear(); R.render(WSIL.scene, cam); R.readRenderTargetPixels(WSIL.rt, 0, 0, 320, 110, WSIL.buf); R.setRenderTarget(prevT); R.setClearColor(prevC, prevA); R.autoClear = prevAuto;
    const cv = document.createElement('canvas'); cv.width = 320; cv.height = 110; const cx = cv.getContext('2d'), im = cx.createImageData(320, 110); for (let y = 0; y < 110; y++) for (let x = 0; x < 320; x++) { const si = ((109 - y) * 320 + x) * 4, di = (y * 320 + x) * 4, a = WSIL.buf[si + 3]; im.data[di] = im.data[di + 1] = im.data[di + 2] = 255; im.data[di + 3] = a; } cx.putImageData(im, 0, 0); url = cv.toDataURL('image/png'); WSIL.scene.remove(g);
    g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } catch (e) { WSIL.err = String(e && e.stack || e).slice(0, 300); url = null; }
  return WSIL.cache[W.id] = url; }
const wsilHtml = (label, cls = 'fwi') => { const W = wsilFind(label), u = W && wsilImg(W); return u ? `<img class="${cls}" src="${u}" alt="${esc(W.short || W.name)}" title="${esc(W.short || W.name)}">` : ''; };
/* kill feed (#156, #289): every line says HOW the kill happened — the gun's silhouette AND its name, or an icon for grenades, fire,
   knives and falls; a red headshot badge; and on your own kills a backstab tag or the range of a long shot (from the medal check) */
const FEED_SVG = {
  nade: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M10 3h5v2h-1v2.1A7 7 0 1 1 7.6 9.4L6.2 8l1.4-1.4L9 8a7 7 0 0 1 2-0.8V5h-1z"/><path fill="currentColor" d="M15 4l4-1 1 1.5-4.5 1.5z"/></svg>',
  fire: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-7 .5 2 1.5 3 2.5 3-1-3 .5-6 .5-8z"/></svg>',
  knife: '<svg viewBox="0 0 32 14"><path fill="currentColor" d="M2 7l17-5h3v10h-3z"/><rect fill="currentColor" x="22" y="4" width="9" height="6" rx="1.5"/></svg>',
  boom: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 1l2 6 6-3-3 6 6 2-6 2 3 6-6-3-2 6-2-6-6 3 3-6-6-2 6-2-3-6 6 3z"/></svg>',
  skull: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2a9 9 0 0 0-9 9c0 3 1.5 5 3 6v3h3v-2h2v2h2v-2h2v2h3v-3c1.5-1 3-3 3-6a9 9 0 0 0-9-9zM8 9a2.2 2.2 0 1 1 0 4.4A2.2 2.2 0 0 1 8 9zm8 0a2.2 2.2 0 1 1 0 4.4A2.2 2.2 0 0 1 16 9zm-4 5l1.5 2.5h-3z"/></svg>',
  head: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/><path stroke="currentColor" stroke-width="2.4" d="M12 1v5M12 18v5M1 12h5M18 12h5"/></svg>'
};
const feedIcon = label => { const s = String(label || '').toUpperCase(); if (!s) return ['skull', '']; if (/MOLOTOV|FIRE|THERMITE|NAPALM/.test(s)) return ['fire', s]; if (/KNIFE|MELEE|BASH/.test(s)) return ['knife', s];
  if (/GRENADE|SEMTEX|FRAG|NADE|C4|CLAYMORE|MINE|DRILL/.test(s)) return ['nade', s === 'NADE' ? 'GRENADE' : s]; if (/ROCKET|LAUNCH|RPG|EXPLO|BARREL/.test(s)) return ['boom', s]; return null; };
{ const _km = killMedals; killMedals = function (o) { game._kmo = { dist: o.dist, back: o.back, melee: o.melee, ks: o.ks, t: game.time }; return _km.apply(this, arguments); }; }
feedLine = function (killer, kc, weapon, head, victim, vc, mine) {
  const nm = (n, c) => `<span class="fn"${c ? ` style="color:${c}"` : ''}>${clanByName(n)}${esc(n)}</span>`; let mid;
  if (KS_FEED[weapon]) mid = `<span class="fw fks">${KS_ICON[weapon]}${KS_FEED[weapon]}</span>`;
  else { const W = wsilFind(weapon), img = W && !W.melee && wsilHtml(weapon), ic = img ? null : W && W.melee ? ['knife', W.short || W.name] : feedIcon(weapon);
    const art = img || (ic ? `<i class="fic fic-${ic[0]}">${FEED_SVG[ic[0]]}</i>` : ''), name = img ? W.short || W.name : ic ? ic[1] || (killer ? '' : 'KILLED') : String(weapon || '');
    mid = `<span class="fw fwg">${art}${name ? `<small class="fwn">${esc(name)}</small>` : ''}</span>`; }
  if (head) mid += `<span class="fhs" title="Headshot">${FEED_SVG.head}</span>`;
  const k = game._kmo; if (mine && killer && k && game.time - k.t < 0.05 && !k.ks) { if (k.back) mid += '<span class="ftag">BACKSTAB</span>'; else if (k.dist > 30 && !k.melee) mid += `<span class="ftag">${Math.round(k.dist)}m</span>`; }
  addFeed(killer ? `${nm(killer, kc)} ${mid} ${nm(victim, vc)}` : `${mid} ${nm(victim, vc)}`, head, mine); };
/* ammo panel: the current gun's silhouette above its name */
KSFX.push(function wsilHud() { const n = document.getElementById('wname'); if (!n) return; let el = document.getElementById('wsil'); if (!el) { el = document.createElement('img'); el.id = 'wsil'; el.alt = ''; n.parentNode.insertBefore(el, n); }
  const W = WEAPONS[wst.cur], id = W ? W.id : null; if (id === WSIL.hudId) return; WSIL.hudId = id; const u = W && wsilImg(W); el.style.display = u ? 'block' : 'none'; if (u) el.src = u; });
{ const st = document.createElement('style'); st.textContent = '.fwi{height:22px;width:auto;vertical-align:middle;filter:drop-shadow(0 1px 1px rgba(0,0,0,.8));margin:0 2px}#feed .fw.fwg{background:none;padding:0 2px;display:inline-flex;align-items:center;gap:5px}#feed .fwn{font:700 10px var(--hf);letter-spacing:.1em;color:#e8e2c0;opacity:.8}#feed .fic{display:inline-flex;width:22px;height:22px;color:#fff;filter:drop-shadow(0 1px 1px rgba(0,0,0,.8))}#feed .fic svg{width:100%;height:100%}#feed .fic-knife{width:34px}#feed .fic-fire{color:#ff9a3c}#feed .fic-skull{color:#cfd3da}#feed .fhs{display:inline-flex;width:17px;height:17px;color:#ff5a4a;filter:drop-shadow(0 0 3px rgba(255,60,40,.55))}#feed .fhs svg{width:100%;height:100%}#feed .ftag{font:800 10px var(--hf);letter-spacing:.1em;color:#ffcf6b;border:1px solid rgba(255,207,107,.5);padding:0 4px;border-radius:2px}#wsil{height:34px;width:auto;margin:0 0 2px auto;opacity:.92;filter:drop-shadow(0 1px 2px rgba(0,0,0,.7))}'; document.head.appendChild(st); }
