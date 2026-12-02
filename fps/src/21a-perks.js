// ============================================================ PERKS — three slots per loadout, CoD style (one pick from each tier)
const PERKS = [
  [{ id: 'flak', name: 'FLAK JACKET', desc: 'Explosives, fire and killstreaks do half damage to you' }, { id: 'light', name: 'LIGHTWEIGHT', desc: 'Move 8% faster' }],
  [{ id: 'cold', name: 'COLD-BLOODED', desc: 'Enemies take longer to react when they spot you' }, { id: 'hard', name: 'HARDLINE', desc: 'Every killstreak needs one kill fewer' }],
  [{ id: 'silent', name: 'DEAD SILENCE', desc: 'Your footsteps make no sound to enemies' }, { id: 'quick', name: 'QUICK FIX', desc: 'Health starts coming back 2 seconds sooner' }]];
function perksOf(lo = getLO()) { const v = Array.isArray(lo.perks) ? lo.perks : []; return PERKS.map((tier, i) => tier.some(p => p.id === v[i]) ? v[i] : tier[0].id); }
const hasPerk = id => { try { return perksOf().includes(id); } catch (e) { return false; } };
function setPerk(tier, id) { const lo = getLO(), v = perksOf(lo); v[tier] = id; setLO('perks', v); }
function perksPanel(right, lo, rerender) { const cur = perksOf(lo), tip = document.createElement('div'); tip.className = 'kstip'; tip.innerHTML = 'Pick <b>one perk from each tier</b>.'; right.appendChild(tip);
  PERKS.forEach((tier, t) => { const row = document.createElement('div'); row.className = 'wcards'; const h = document.createElement('small'); h.className = 'perkh'; h.textContent = 'PERK ' + (t + 1); right.appendChild(h);
    for (const P of tier) { const b = document.createElement('button'); b.className = 'wcard' + (cur[t] === P.id ? ' on' : ''); b.innerHTML = `<b>${P.name}</b><span>${P.desc}</span>`; b.onclick = () => { setPerk(t, P.id); sfx.play('mtap'); rerender(); }; row.appendChild(b); }
    right.appendChild(row); }); }
