// ---- #220 SETTINGS IN CoD-STYLE TABS: Graphics · Audio · Controls · Gameplay & HUD, in the main menu and the pause menu alike.
// The three side-by-side columns had drifted (weapon unlocks and the online-list toggle sat under Audio, crosshair and FOV under Graphics);
// each option now lives under the tab a player would look in, one tab shown at a time in two even columns.
(function settingsTabs() {
  const sg = document.querySelector('.sgroups'); if (!sg || sg.classList.contains('tabbed')) return;
  const TABS = [
    ['GRAPHICS', ['quality', 'rres', 'bright', 'cin_atmos', 'cin_shafts', 'cin_bounce', 'cin_props', 'grade', 'cin_ground', 'cin_surf', 'cin_ao', 'cin_hdri', 'cin_softsh', 'cin_refl', 'cin_sss', 'cin_softp', 'cin_vol', 'cin_mblur', 'cin_lut', 'cin_adapt', 'cin_gsim', 'cin_ssr', 'cin_waves', 'cin_vapor', 'cin_clouds', 'cin_anam', 'weather', 'cin_light', 'pip', 'fullscreen', 'showFps']],
    ['AUDIO', ['vol', 'dlg', 'mus', 'ambience', 'hmSound', 'announcer', 'subs', 'voices']],
    ['CONTROLS', ['sens', 'adsMul', 'adsToggle', 'sprintMode', 'invertY', 'aimAssist', 'padSens', 'padCurve', 'padDz', 'rumble']],
    ['GAMEPLAY & HUD', ['fov', 'wfov', 'shakeK', 'armsStyle', 'xhair', 'xcolor', 'hudSize', 'mmShape', 'mmNorth', 'cblind', 'dmgNums', 'blood', 'inspect', 'intro', 'unlockAll', 'presence']]];
  const old = [...sg.querySelectorAll('.sgroup')], placed = new Set(), bar = document.createElement('div'); bar.className = 'stabs';
  const groups = TABS.map(([name, ids], k) => { const g = document.createElement('div'); g.className = 'sgroup' + (k ? '' : ' on'); g.dataset.st = k;
    for (const id of ids) { const el = document.getElementById(id), row = el && el.closest('.set'); if (row) { g.appendChild(row); placed.add(row); } }
    const b = document.createElement('button'); b.type = 'button'; b.textContent = name; if (!k) b.className = 'on'; b.onclick = () => settingsTab(k); bar.appendChild(b); return g; });
  for (const o of old) { for (const row of [...o.querySelectorAll('.set')]) if (!placed.has(row)) groups[3].appendChild(row); /* anything new lands under Gameplay rather than vanishing */
    const extra = [...o.children].filter(c => c.tagName !== 'H3' && !c.classList.contains('set')); for (const c of extra) groups[3].appendChild(c); o.remove(); }
  sg.classList.add('tabbed'); sg.append(bar, ...groups);
  window.settingsTab = settingsTab; function settingsTab(k) { [...bar.children].forEach((b, i) => b.classList.toggle('on', i === k)); groups.forEach((g, i) => g.classList.toggle('on', i === k)); const p = sg.closest('.panel,.mbody'); if (p) p.scrollTop = 0; }
})();
{ const _ps = pauseSettings; pauseSettings = function (open) { const r = _ps.apply(this, arguments); if (open) { try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); const b = document.querySelector('.sgroups .stabs button.on'); if (b) b.focus({ preventScroll: true }); } catch (e) {} } return r; }; } /* open on the tab bar, not on whichever dropdown had focus last */
