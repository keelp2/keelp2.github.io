// ---- #148 WEAPON BLUEPRINTS: named preset builds per gun — pick one and every attachment slot (and, for the legendary, the camo) is set in
//      one click. A preset only offers parts that gun can take; it's locked until all its parts are unlocked. Each gun's LEGENDARY blueprint
//      unlocks at max weapon level and brings its own OBSIDIAN camo.
CAMOS.push({ id: 'obsidian', name: 'OBSIDIAN', lvl: WLV.length, tint: 0x24222c });
const BP_LEGEND = ['REAPER', 'NIGHTFALL', 'WARDEN', 'BASILISK', 'HALCYON', 'GRAVEDIGGER', 'TEMPEST', 'IRONSIDE', 'VANDAL', 'MONARCH'];
function bpList(id) { const W = WEAPONS[widx(id)]; if (!W || W.melee || W.launcher) return [];
  const op = ATT_OPTS.optic[id] || [], hasM = !!ATT_OPTS.muzzle[id], hasMag = !!ATT_OPTS.mag[id], hasAmmo = !!ATT_OPTS.ammo[id], pick = (...xs) => xs.find(x => op.includes(x)) || op[0];
  const mk = (name, o, mz, mg, am, extra) => { const a = {}; if (op.length) a.optic = o; if (hasM) a.muzzle = mz; if (hasMag) a.mag = mg; if (hasAmmo) a.ammo = am; return Object.assign({ name, att: a }, extra || {}); };
  const L = [mk('FACTORY', op[0], 'none', 'std', 'stdammo')];
  if (W.scope) { L.push(mk('OVERWATCH', pick('scope'), 'supp', 'std', 'stdammo'), mk('HEATSEEKER', pick('thermal', 'scope'), 'comp', 'ext', 'stdammo')); }
  else { L.push(mk('CQB', pick('holo', 'reddot'), 'comp', 'ext', hasAmmo ? 'dragon' : 'stdammo'), mk('RECON', pick('acog', 'thermal', 'holo'), 'supp', 'std', 'stdammo'), mk('GHOST', pick('reddot', 'holo'), 'supp', 'ext', 'stdammo')); }
  L.push(mk(BP_LEGEND[Math.abs(hashStr(id)) % BP_LEGEND.length], pick('holo', 'acog', 'scope', 'reddot'), hasM ? 'supp' : 'none', 'ext', hasAmmo ? 'dragon' : 'stdammo', { legend: true, camo: 'obsidian' }));
  const seen = new Set(); return L.filter(b => { const k = JSON.stringify(b.att) + (b.camo || ''); if (seen.has(k)) return false; seen.add(k); return true; }); }
function bpLocked(id, b) { if (b.legend && !(settings.unlockAll === true || wLevel(id).l >= WLV.length)) return 'MAX LEVEL'; for (const v of Object.values(b.att)) if (v && !attUnlocked(id, v)) return 'LV ' + (ATT_REQ[v] || 1); return ''; }
function bpCurrent(id, b) { const a = settings.att[id] || {}, ops = { optic: (ATT_OPTS.optic[id] || [])[0], muzzle: 'none', mag: 'std', ammo: 'stdammo' }; for (const k of Object.keys(b.att)) if ((a[k] || ops[k]) !== b.att[k]) return false; return !b.camo || (settings.camo || {})[id] === b.camo; }
function bpApply(id, b) { settings.att[id] = Object.assign({}, b.att); if (b.camo) settings.camo = Object.assign({}, settings.camo, { [id]: b.camo }); saveSettings(); const W = WEAPONS[widx(id)]; try { applyAttachments(W); } catch (e) {} try { rebuildViewmodels(); } catch (e) {} }
function bpPanel(right, sel, redraw) { const L = bpList(sel.id); if (L.length < 2) return; const row = document.createElement('div'); row.className = 'attrow'; row.innerHTML = `<small>${sel.short} BLUEPRINTS</small>`; const grp = document.createElement('div'); grp.className = 'seg sm';
  for (const b of L) { const lk = bpLocked(sel.id, b), bt = document.createElement('button'); bt.className = (bpCurrent(sel.id, b) ? 'on' : '') + (lk ? ' locked' : ''); bt.textContent = (b.legend ? '★ ' : '') + b.name + (lk ? ' · ' + lk : ''); if (b.legend) bt.style.color = lk ? '' : '#ffcf6b';
    bt.title = Object.values(b.att).map(v => ATT_NAMES[v] || v).join(' · ') + (b.camo ? ' · OBSIDIAN CAMO' : '');
    bt.onclick = () => { if (lk) { sfx.play('hit'); showMenuToast(`${b.name}: unlocks at ${lk === 'MAX LEVEL' ? sel.short + ' max level' : sel.short + ' ' + lk}`); return; } bpApply(sel.id, b); sfx.play('switch'); showMenuToast(`${sel.short} · ${b.name} BLUEPRINT EQUIPPED`); redraw(); }; grp.appendChild(bt); }
  row.appendChild(grp); right.appendChild(row); }
/* #158 NEBULA: an animated mastery camo (CoD's animated top camos): a dark violet coat with a slow teal/magenta swirl and drifting
   star specks running across the gun in its own model space; 200 kills + 50 headshots with that gun. */
CAMOS.push({ id: 'nebula', name: 'NEBULA', kills: 200, heads: 50, anim: true, tint: 0x140a26 });
const NEB = { t: { value: 0 } };
function nebMat(m) { m.color = new THREE.Color(0x140a26); m.metalness = 0.55; m.roughness = 0.32; m.emissive = new THREE.Color(0x000000);
  m.onBeforeCompile = sh => { sh.uniforms.uNebT = NEB.t;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNebP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvNebP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vNebP;\nuniform float uNebT;\nfloat nebH(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 q = vNebP * 9.0; float t = uNebT;
          float w = sin(q.x * 1.3 + t * 0.9 + sin(q.y * 2.1 - t * 0.6)) + sin(q.z * 1.7 - t * 0.7 + sin(q.x * 1.1 + t * 0.4)) + sin((q.x + q.y + q.z) * 0.8 + t * 0.5);
          w = w / 3.0 * 0.5 + 0.5; vec3 col = mix(vec3(0.05, 0.55, 0.65), vec3(0.75, 0.1, 0.7), smoothstep(0.25, 0.85, w)) * smoothstep(0.45, 0.95, w) * 0.65;
          vec3 cell = floor(vNebP * 60.0 + vec3(0.0, t * 0.6, 0.0)); float st = step(0.985, nebH(cell)) * (0.6 + 0.4 * sin(t * 4.0 + nebH(cell + 1.0) * 30.0));
          totalEmissiveRadiance += col + vec3(st); }`); };
  m.customProgramCacheKey = () => 'nebula'; }
{ let last = performance.now(); const loop = now => { NEB.t.value += Math.min(0.1, (now - last) / 1000); last = now; requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
