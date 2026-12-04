// Colour-blind filters (CoD-style accessibility): a daltonize colour matrix applied to the game view and HUD
// through an SVG feColorMatrix, so it works on every graphics tier (Medium has no post-process pass).
const CB_SIM = {
  protan: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deutan: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.011820, 0.042940, 0.968881],
  tritan: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.303900]
};
// error-shift: move the information the viewer cannot see into channels they can
const CB_ERR = { protan: [0, 0, 0, 0.7, 1, 0, 0.7, 0, 1], deutan: [1, 0.7, 0, 0, 0, 0, 0, 0.7, 1], tritan: [1, 0, 0.7, 0, 1, 0.7, 0, 0, 0] };
function cbMatrix(k) { // M = I + E·(I − S)
  const S = CB_SIM[k], E = CB_ERR[k], D = [1 - S[0], -S[1], -S[2], -S[3], 1 - S[4], -S[5], -S[6], -S[7], 1 - S[8]], M = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { let v = r === c ? 1 : 0; for (let i = 0; i < 3; i++) v += E[r * 3 + i] * D[i * 3 + c]; M.push(v); }
  return M;
}
function applyColorBlind() {
  const k = CB_SIM[settings.cblind] ? settings.cblind : null; let svg = document.getElementById('cbsvg');
  if (k) {
    if (!svg) { svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.id = 'cbsvg'; svg.setAttribute('style', 'position:absolute;width:0;height:0'); svg.innerHTML = '<filter id="cbf" color-interpolation-filters="sRGB"><feColorMatrix type="matrix"/></filter>'; document.body.appendChild(svg); }
    const M = cbMatrix(k), f = n => n.toFixed(4);
    svg.querySelector('feColorMatrix').setAttribute('values', [0, 1, 2].map(r => f(M[r * 3]) + ' ' + f(M[r * 3 + 1]) + ' ' + f(M[r * 3 + 2]) + ' 0 0').join(' ') + ' 0 0 0 1 0');
  }
  document.body.classList.toggle('cb', !!k);
  const b = +settings.bright || 1, g = $('game'); if (g) g.style.filter = [b !== 1 ? 'brightness(' + b + ')' : '', k ? 'url(#cbf)' : ''].join(' ').trim(); /* #242 */
}
{ const el = $('cblind'); if (el) { el.value = settings.cblind || 'off'; el.addEventListener('change', () => { settings.cblind = el.value; saveSettings(); applyColorBlind(); }); } applyColorBlind(); }
{ const el = $('bright'), v = $('brightv'); if (el) { el.value = settings.bright || 1; const lab = () => { if (v) v.textContent = Math.round((+el.value) * 100) + '%'; }; lab(); el.addEventListener('input', () => { settings.bright = +el.value; lab(); applyColorBlind(); }); el.addEventListener('change', saveSettings); } }
