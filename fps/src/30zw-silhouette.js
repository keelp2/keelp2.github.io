// ---- #156 WEAPON SILHOUETTES (CoD): the kill feed and the ammo panel show a flat white side-on silhouette of the actual gun, rendered once
//      per weapon from the in-game model (no hands) with an orthographic camera into a small offscreen canvas, then cached as an image.
const WSIL = { r: null, cache: {}, hudId: null };
function wsilFind(label) { if (!label) return null; const s = String(label); return WEAPONS.find(w => w.id === s) || WEAPONS.find(w => w.short === s) || WEAPONS.find(w => w.name === s) || null; }
function wsilImg(W) { if (!W || W.melee && W.id !== 'knife') return null; if (WSIL.cache[W.id] !== undefined) return WSIL.cache[W.id];
  let url = null; try { if (!WSIL.r) { const c = document.createElement('canvas'); c.width = 320; c.height = 110; WSIL.r = new THREE.WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true }); WSIL.r.setClearColor(0x000000, 0); WSIL.scene = new THREE.Scene(); WSIL.scene.overrideMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }); }
    const g = buildGun(W.id, {}, false); g.traverse(o => { if (o.userData && (o.userData.hand || o.userData.arm)) o.visible = false; if (o.isLight) o.visible = false; if (o.isSprite || (o.material && o.material.blending === THREE.AdditiveBlending)) o.visible = false; });
    for (const k of ['flash', 'mflash', 'shell']) { const p = g.getObjectByName && g.getObjectByName(k); if (p) p.visible = false; }
    WSIL.scene.add(g); g.updateMatrixWorld(true); const bb = new THREE.Box3(); g.traverse(o => { if (o.isMesh && o.visible && o.geometry) { o.geometry.computeBoundingBox && o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; if (b) bb.union(b.clone().applyMatrix4(o.matrixWorld)); } });
    if (bb.isEmpty()) { WSIL.scene.remove(g); return WSIL.cache[W.id] = null; } const c = bb.getCenter(new V3()), sz = bb.getSize(new V3()), asp = 320 / 110, hw = Math.max(sz.x / 2, sz.y / 2 * asp) * 1.06, hh = hw / asp;
    const cam = new THREE.OrthographicCamera(-hw, hw, hh, -hh, 0.01, 10); cam.position.set(c.x, c.y, c.z + 3); cam.lookAt(c.x, c.y, c.z); WSIL.r.render(WSIL.scene, cam); url = WSIL.r.domElement.toDataURL('image/png'); WSIL.scene.remove(g);
    g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } catch (e) { console.warn('wsil', e); url = null; }
  return WSIL.cache[W.id] = url; }
const wsilHtml = (label, cls = 'fwi') => { const W = wsilFind(label), u = W && wsilImg(W); return u ? `<img class="${cls}" src="${u}" alt="${esc(W.short || W.name)}" title="${esc(W.short || W.name)}">` : ''; };
/* kill feed: replace the gun's name with its silhouette */
{ const _fl = feedLine; feedLine = function (killer, kc, weapon, head, victim, vc, mine) { const img = !KS_FEED[weapon] && wsilHtml(weapon); if (!img) return _fl.apply(this, arguments);
    const nm = (n, c) => `<span class="fn"${c ? ` style="color:${c}"` : ''}>${clanByName(n)}${esc(n)}</span>`, mid = `<span class="fw fwg">${img}</span>` + (head ? '<span class="fh">◎</span>' : '');
    addFeed(killer ? `${nm(killer, kc)} ${mid} ${nm(victim, vc)}` : `${mid} ${nm(victim, vc)}`, head, mine); }; }
/* ammo panel: the current gun's silhouette above its name */
KSFX.push(function wsilHud() { const n = document.getElementById('wname'); if (!n) return; let el = document.getElementById('wsil'); if (!el) { el = document.createElement('img'); el.id = 'wsil'; el.alt = ''; n.parentNode.insertBefore(el, n); }
  const W = WEAPONS[wst.cur], id = W ? W.id : null; if (id === WSIL.hudId) return; WSIL.hudId = id; const u = W && wsilImg(W); el.style.display = u ? 'block' : 'none'; if (u) el.src = u; });
{ const st = document.createElement('style'); st.textContent = '.fwi{height:18px;width:auto;vertical-align:middle;filter:drop-shadow(0 1px 1px rgba(0,0,0,.8));margin:0 2px}.fw.fwg{background:none;padding:0 2px}#wsil{height:34px;width:auto;margin:0 0 2px auto;opacity:.92;filter:drop-shadow(0 1px 2px rgba(0,0,0,.7))}'; document.head.appendChild(st); }
