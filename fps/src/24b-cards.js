// ---- CALLING CARDS (CoD-style): a banner behind your name and emblem, unlocked by levels, daily challenges, headshots and weapon
//      mastery, picked on the Career tab. Shown on the KILLED BY card (bots carry one too), and on the end-of-match banner.
const CARD_SVG = {
  dunes: '<path d="M0 52 Q60 30 120 46 T240 40 T360 48 V64 H0Z" fill="#000" opacity=".18"/><path d="M0 60 Q80 40 170 56 T360 54 V64 H0Z" fill="#000" opacity=".22"/>',
  scan: '<g opacity=".25">' + Array.from({ length: 16 }, (_, i) => `<rect x="0" y="${i * 4}" width="360" height="1.4" fill="#8f8"/>`).join('') + '</g><circle cx="300" cy="32" r="22" fill="none" stroke="#9f9" stroke-width="1.5" opacity=".5"/><path d="M278 32h44M300 10v44" stroke="#9f9" opacity=".5"/>',
  tiger: Array.from({ length: 9 }, (_, i) => `<path d="M${i * 44 - 10} 0 q18 22 -4 34 q22 12 6 30 h12 q12-20 -6-32 q18-14 4-32z" fill="#140c06" opacity=".85"/>`).join(''),
  ice: '<path d="M0 64 L40 30 L70 50 L110 18 L150 44 L190 24 L230 52 L270 20 L320 46 L360 28 V64Z" fill="#fff" opacity=".35"/><path d="M0 64 L60 44 L120 58 L200 40 L280 58 L360 44 V64Z" fill="#fff" opacity=".45"/>',
  speed: Array.from({ length: 12 }, (_, i) => `<rect x="${(i * 53) % 300 - 20}" y="${6 + i * 5}" width="${80 + (i * 37) % 90}" height="2" fill="#fff" opacity=".22"/>`).join(''),
  chev: Array.from({ length: 8 }, (_, i) => `<path d="M${i * 48 - 8} 8 l24 24 -24 24 h12 l24-24 -24-24z" fill="#fff" opacity=".1"/>`).join(''),
  stars: Array.from({ length: 22 }, (_, i) => `<circle cx="${(i * 97) % 360}" cy="${(i * 41) % 64}" r="${(i % 3) * 0.6 + 0.6}" fill="#fff" opacity="${0.3 + (i % 4) * 0.15}"/>`).join(''),
  plates: Array.from({ length: 6 }, (_, i) => `<rect x="${i * 62 + 4}" y="6" width="56" height="52" fill="none" stroke="#fff" opacity=".12"/><circle cx="${i * 62 + 10}" cy="12" r="1.6" fill="#fff" opacity=".3"/><circle cx="${i * 62 + 54}" cy="52" r="1.6" fill="#fff" opacity=".3"/>`).join(''),
  xhair: '<g stroke="#ff6a4a" fill="none" opacity=".55"><circle cx="300" cy="32" r="24"/><circle cx="300" cy="32" r="3"/><path d="M262 32h28M310 32h28M300 2v24M300 38v26"/></g>',
  laurel: '<g fill="#ffd77a" opacity=".35">' + Array.from({ length: 7 }, (_, i) => `<ellipse cx="${262 + i * 6}" cy="${50 - i * 6}" rx="6" ry="2.4" transform="rotate(${-50 + i * 8} ${262 + i * 6} ${50 - i * 6})"/><ellipse cx="${338 - i * 6}" cy="${50 - i * 6}" rx="6" ry="2.4" transform="rotate(${50 - i * 8} ${338 - i * 6} ${50 - i * 6})"/>`).join('') + '</g>',
};
const CARDS = [
  { id: 'recruit', name: 'RECRUIT', bg: 'repeating-linear-gradient(135deg,#2a3038 0 14px,#232830 14px 28px)', req: 'Starter card', ok: () => true },
  { id: 'dust', name: 'DUST STORM', bg: 'linear-gradient(180deg,#e3b878,#b47a3e)', svg: 'dunes', req: 'Reach level 5', ok: L => L >= 5 },
  { id: 'nightops', name: 'NIGHT OPS', bg: 'linear-gradient(90deg,#06140a,#0d2a14)', svg: 'scan', req: 'Reach level 10', ok: L => L >= 10 },
  { id: 'tiger', name: 'TIGER', bg: 'linear-gradient(90deg,#e0862a,#f0a040)', svg: 'tiger', req: 'Reach level 15', ok: L => L >= 15 },
  { id: 'arctic', name: 'ARCTIC', bg: 'linear-gradient(180deg,#8fb6d6,#d8e8f2)', svg: 'ice', req: 'Reach level 20', ok: L => L >= 20 },
  { id: 'redline', name: 'REDLINE', bg: 'linear-gradient(90deg,#1a0606,#8a1010 70%,#c02020)', svg: 'speed', req: 'Reach level 25', ok: L => L >= 25 },
  { id: 'chevron', name: 'OLD GUARD', bg: 'linear-gradient(90deg,#3a4224,#5a6436)', svg: 'chev', req: 'Reach level 30', ok: L => L >= 30 },
  { id: 'daily', name: 'DAILY GRIND', bg: 'linear-gradient(120deg,#2a1450,#6a2a8a)', svg: 'stars', req: 'Complete 5 daily challenges', ok: () => (STATS.chDone | 0) >= 5 },
  { id: 'veteran', name: 'VETERAN', bg: 'linear-gradient(90deg,#141414,#2c2c2c)', svg: 'laurel', req: 'Complete 15 daily challenges', ok: () => (STATS.chDone | 0) >= 15 },
  { id: 'marksman', name: 'MARKSMAN', bg: 'linear-gradient(90deg,#101820,#24303c)', svg: 'xhair', req: '100 headshots', ok: () => (STATS.ai.heads + STATS.pvp.heads) >= 100 },
  { id: 'gunsmith', name: 'GUNSMITH', bg: 'linear-gradient(180deg,#5c6470,#353b44)', svg: 'plates', req: 'Max out any weapon level', ok: () => Object.keys(STATS.weapons).some(id => wLevel(id).l >= WLV.length) },
  { id: 'prestige', name: 'PRESTIGE', bg: 'linear-gradient(110deg,#6a4a10,#d4a634 45%,#ffe08a 55%,#a07820)', svg: 'laurel', req: 'Enter prestige', ok: () => prestigeN() > 0 },
];
const cardById = id => CARDS.find(c => c.id === id) || CARDS[0];
const cardUnlocked = c => settings.unlockAll === true || (() => { try { return c.ok(lvlOf(STATS.xp).l); } catch (e) { return false; } })();
const myCard = () => { const c = cardById(settings.card); return cardUnlocked(c) ? c.id : 'recruit'; };
function botCard(name) { let h = 0; for (const ch of String(name)) h = h * 31 + ch.charCodeAt(0) | 0; return CARDS[1 + Math.abs(h) % (CARDS.length - 2)].id; } /* bots wear a stable card each (never prestige) */
function cardHTML(id, name, sub, lvl, cls = '') { const c = cardById(id);
  return `<div class="ccard ${cls}" style="background:${c.bg}"><svg class="cbg" viewBox="0 0 360 64" preserveAspectRatio="xMidYMid slice">${CARD_SVG[c.svg] || ''}</svg>${lvl ? emblem(lvl, 40) : ''}<div class="cct"><b>${esc(String(name || ''))}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div></div>`; }
function cardPicker() { const cur = myCard();
  return `<div class="cpick"><div class="chh"><b>CALLING CARD</b><small>Shown when you kill someone and at the end of the match</small></div><div class="cgrid">${CARDS.map(c => { const u = cardUnlocked(c);
    return `<button class="cpk${c.id === cur ? ' on' : ''}${u ? '' : ' locked'}" data-card="${c.id}" title="${c.req}">${cardHTML(c.id, c.name, u ? '' : '🔒 ' + c.req, 0, 'sm')}</button>`; }).join('')}</div></div>`; }
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.cpk'); if (!b) return; const c = cardById(b.dataset.card);
  if (!cardUnlocked(c)) { sfx.play('hit'); showMenuToast(c.name + ': ' + c.req); return; } settings.card = c.id; saveSettings(); try { sendInfo(); } catch (err) {} renderCareer(); });
