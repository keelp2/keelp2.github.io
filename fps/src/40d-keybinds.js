// ---- #255 KEY REBINDING (CoD: every keyboard action can be moved). The game reads physical key codes everywhere, so instead of touching
//      each check, a capture-phase listener translates a rebound key into the code of the action's default key and re-dispatches it.
//      Binding a key that another action uses swaps the two, so every action always has exactly one key. Esc, Enter and mouse stay fixed.
const KB_ACTS = [['fwd', 'Move forward', 'KeyW'], ['back', 'Move back', 'KeyS'], ['left', 'Move left', 'KeyA'], ['right', 'Move right', 'KeyD'],
  ['jump', 'Jump / mantle', 'Space'], ['crouch', 'Crouch / prone (hold)', 'KeyC'], ['prone', 'Prone (toggle)', 'KeyX'], ['sprint', 'Sprint', 'ShiftLeft'], ['reload', 'Reload', 'KeyR'],
  ['melee', 'Melee', 'KeyV'], ['w1', 'Primary weapon', 'Digit1'], ['w2', 'Secondary weapon', 'Digit2'], ['w3', 'Knife', 'Digit3'],
  ['lethal', 'Lethal grenade', 'KeyG'], ['tactical', 'Tactical grenade', 'KeyQ'], ['ability', 'Class ability', 'KeyE'], ['use', 'Interact / plant', 'KeyF'],
  ['field', 'Field upgrade', 'KeyT'], ['streak', 'Killstreak', 'KeyZ'], ['stance', 'Tactical stance', 'KeyN'], ['score', 'Scoreboard', 'Tab'],
  ['armory', 'Armory / loadout', 'KeyB'], ['spray', 'Spray', 'KeyY'], ['ping', 'Ping', '']];
const KB_FIXED = new Set(['Escape', 'Enter', 'NumpadEnter', 'MetaLeft', 'MetaRight', 'ContextMenu', 'F5', 'F11', 'F12']);
let KB_T = {};
const kbCur = a => { const b = settings.binds || {}, d = KB_ACTS.find(x => x[0] === a); return d ? (a in b ? b[a] : d[2]) : ''; };
function kbName(c) { if (!c) return 'MOUSE 3'; const m = { Space: 'SPACE', ShiftLeft: 'L-SHIFT', ShiftRight: 'R-SHIFT', ControlLeft: 'L-CTRL', ControlRight: 'R-CTRL', AltLeft: 'L-ALT', AltRight: 'R-ALT',
    Tab: 'TAB', CapsLock: 'CAPS', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backspace: 'BKSP',
    ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Delete: 'DEL', Insert: 'INS', Home: 'HOME', End: 'END', PageUp: 'PGUP', PageDown: 'PGDN' };
  return m[c] || c.replace(/^Key/, '').replace(/^Digit/, '').replace(/^Numpad/, 'NUM ').toUpperCase(); }
const kbKey = a => kbName(kbCur(a));
function kbBuild() { const T = {}, used = new Set();
  for (const [a, , d] of KB_ACTS) { const c = kbCur(a); if (c) { used.add(c); T[c] = a === 'ping' ? '@ping' : d; } }
  for (const [a, , d] of KB_ACTS) if (d && !used.has(d)) T[d] = null; /* a default key whose action moved away does nothing now */
  for (const c in T) if (T[c] === c) delete T[c]; KB_T = T; }
let kbListen = null;
function kbTyping(e) { const t = e.target; return t && /INPUT|TEXTAREA|SELECT/.test(t.tagName) && t.type !== 'range'; }
addEventListener('keydown', e => {
  if (kbListen) { e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; const a = kbListen; kbListen = null;
    if (e.code !== 'Escape' && !KB_FIXED.has(e.code)) kbSet(a, e.code); kbRender(); return; }
  kbRoute(e); }, true);
addEventListener('keyup', e => { if (kbListen) { e.stopImmediatePropagation(); return; } kbRoute(e); }, true);
function kbRoute(e) { if (e.__kb || kbTyping(e) || !(e.code in KB_T)) return; const t = KB_T[e.code]; e.stopImmediatePropagation(); if (game.state === 'play' || game.state === 'dying') e.preventDefault();
  if (t === null) return; if (t === '@ping') { if (e.type === 'keydown' && !e.repeat) try { pingNow(); } catch (er) {} return; }
  const ev = new KeyboardEvent(e.type, { code: t, key: e.key, repeat: e.repeat, bubbles: true, cancelable: true, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, altKey: e.altKey, metaKey: e.metaKey });
  ev.__kb = 1; (document.body || document).dispatchEvent(ev); }
function kbSet(a, code) { const b = Object.assign({}, settings.binds || {}), old = kbCur(a), other = KB_ACTS.find(x => x[0] !== a && kbCur(x[0]) === code);
  if (other) b[other[0]] = old; b[a] = code; for (const [k, , d] of KB_ACTS) if (b[k] === d) delete b[k];
  settings.binds = b; saveSettings(); kbBuild(); for (const k in keys) keys[k] = false;
  if (other) { const el = document.querySelector('.kbtn[data-a="' + other[0] + '"]'); if (el) { el.classList.add('swap'); setTimeout(() => el.classList.remove('swap'), 900); } } }
const KB_LEG = { W: 'fwd', S: 'back', A: 'left', D: 'right', Space: 'jump', C: 'crouch', X: 'prone', Shift: 'sprint', R: 'reload', V: 'melee', 1: 'w1', 2: 'w2', 3: 'w3', G: 'lethal', Q: 'tactical', E: 'ability', F: 'use', T: 'field', Z: 'streak', N: 'stance', Tab: 'score', B: 'armory', Y: 'spray' };
function kbLegend() { const t = [...document.querySelectorAll('.ktab')].find(t => /keyboard/i.test(t.textContent.slice(0, 40))); if (!t) return;
  for (const k of t.querySelectorAll('kbd')) { if (!k.dataset.k) k.dataset.k = k.textContent; const a = KB_LEG[k.dataset.k]; if (a) { const c = kbCur(a), d = KB_ACTS.find(x => x[0] === a)[2]; k.textContent = c === d ? k.dataset.k : kbName(c); k.classList.toggle('kbmod', c !== d); } } }
function kbRender() { try { kbLegend(); } catch (e) {} for (const b of document.querySelectorAll('.kbtn')) { const a = b.dataset.a; b.textContent = kbListen === a ? 'PRESS A KEY…' : kbKey(a); b.classList.toggle('wait', kbListen === a); b.classList.toggle('mod', a in (settings.binds || {})); } }
(function kbUI() { kbBuild(); const g = document.querySelector('.sgroups .sgroup[data-st="2"]'); if (!g) return;
  const box = document.createElement('div'); box.className = 'kbinds'; box.innerHTML = '<h4>KEYBOARD <button type="button" class="kbreset">RESET TO DEFAULT</button></h4>';
  for (const [a, label] of KB_ACTS) { const r = document.createElement('div'); r.className = 'kbrow'; r.innerHTML = `<span>${label}</span><button type="button" class="kbtn" data-a="${a}"></button>`; box.appendChild(r); }
  g.appendChild(box);
  box.addEventListener('click', e => { const b = e.target.closest('.kbtn'); if (b) { e.preventDefault(); kbListen = kbListen === b.dataset.a ? null : b.dataset.a; kbRender(); return; }
    if (e.target.closest('.kbreset')) { settings.binds = {}; saveSettings(); kbListen = null; kbBuild(); kbRender(); } });
  box.addEventListener('mousedown', e => { if (kbListen && !e.target.closest('.kbtn')) { kbListen = null; kbRender(); } });
  kbRender(); })();
(function kbNote() { const g = document.querySelector('section.mtab[data-tab="controls"] > .cgrid'); if (!g) return; const n = document.createElement('div'); n.className = 'kbnote';
  n.innerHTML = 'Keys in gold are ones you changed · <b>Rebind keys in Settings → Controls</b>'; g.appendChild(n);
  n.querySelector('b').onclick = () => { const t = document.querySelector('.mtabs button[data-tab="settings"]'); if (t) t.click(); try { settingsTab(2); } catch (e) {} }; })();
