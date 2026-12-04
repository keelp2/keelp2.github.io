// ---- #255 key names: the rebindable keyboard actions and their current keys (early, so menus built during boot can print them; the rebinding itself is in 40d-keybinds.js)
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
