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
