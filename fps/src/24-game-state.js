// ============================================================ GAME STATE
// ---- career stats (saved in this browser)
const BUCKET = () => ({ matches: 0, wins: 0, losses: 0, draws: 0, kills: 0, deaths: 0, heads: 0, shots: 0, hits: 0 });
const STATS = (() => { let d = null; try { d = JSON.parse(localStorage.getItem('bp_stats') || 'null'); } catch (e) {}
  d = d || {}; if (!d.pvp) { const ai = BUCKET(); for (const k in ai) if (typeof d[k] === 'number') ai[k] = d[k]; d = { ai, pvp: BUCKET(), time: d.time || 0, bestStreak: d.bestStreak || 0, bestWave: d.bestWave || 0, bestScore: d.bestScore || 0, runs: d.runs || 0, weapons: d.weapons || {}, recent: d.recent || [], xp: d.xp || 0 }; } // migrate: old totals were all vs bots
  return Object.assign({ ai: BUCKET(), pvp: BUCKET(), time: 0, bestStreak: 0, bestWave: 0, bestScore: 0, runs: 0, weapons: {}, recent: [], xp: 0 }, d, { ai: Object.assign(BUCKET(), d.ai), pvp: Object.assign(BUCKET(), d.pvp) }); })();
const saveStats = () => { try { localStorage.setItem('bp_stats', JSON.stringify(STATS)); } catch (e) {} cloudQueue(); };
const freshStats = () => ({ ai: BUCKET(), pvp: BUCKET(), time: 0, bestStreak: 0, bestWave: 0, bestScore: 0, runs: 0, weapons: {}, recent: [], xp: 0, xpv: 2 });
function replaceStats(d) { d = d || {}; for (const k of Object.keys(STATS)) delete STATS[k]; Object.assign(STATS, freshStats(), d, { ai: Object.assign(BUCKET(), d.ai), pvp: Object.assign(BUCKET(), d.pvp), weapons: d.weapons || {}, recent: Array.isArray(d.recent) ? d.recent : [] }); STATS.xpv = 2; try { localStorage.setItem('bp_stats', JSON.stringify(STATS)); } catch (e) {} }
// ---- PLAYER PROFILE: a permanent identity (like a Battle.net / Activision ID). Rename freely; the #TAG stays, so people
// still know it's you. Lives in this browser as a guest; signing in (Supabase) links it to an account on every device.
const PROFILE = (() => { let p = null; try { p = JSON.parse(localStorage.getItem('bp_profile') || 'null'); } catch (e) {}
  if (!p || !/^[0-9a-f]{32}$/.test(p.id || '')) { const a = new Uint8Array(16); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach((_, i) => a[i] = Math.random() * 256 | 0);
    const id = [...a].map(b => b.toString(16).padStart(2, '0')).join(''); p = { id, tag: id.slice(0, 4).toUpperCase(), created: Date.now() }; }
  try { localStorage.setItem('bp_profile', JSON.stringify(p)); } catch (e) {} return p; })();
const saveProfile = () => { try { localStorage.setItem('bp_profile', JSON.stringify(PROFILE)); } catch (e) {} };
const cleanClan = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); /* clan tag: up to 4 letters/digits, shown as [TAG] */
const cleanTag = t => /^[0-9A-F]{4}$/.test(String(t || '')) ? String(t) : '';
const wstat = id => STATS.weapons[id] || (STATS.weapons[id] = { kills: 0, shots: 0, hits: 0 });
// Level curve: L2 after about one match; every unlock (L22) takes ~60 bot matches or ~20-25 online matches.
const xpNeed = l => 1500 + (l - 1) * 300;
const lvlOf = xp => { let l = 1, need = xpNeed(1); while (xp >= need && l < 150) { xp -= need; l++; need = xpNeed(l); } return { l, cur: xp, need }; };
{ if (STATS.xpv !== 2) { // keep everyone's level when the curve changed: same level, same progress through it
  let xp = STATS.xp || 0, l = 1, need = 1000; while (xp >= need && l < 150) { xp -= need; l++; need = 1000 + (l - 1) * 200; }
  let cum = 0; for (let k = 1; k < l; k++) cum += xpNeed(k); STATS.xp = cum + Math.round(xp / need * xpNeed(l)); STATS.xpv = 2; saveStats(); } }
// kill XP by victim: a real player is worth the most; bots and survival enemies (which come in waves of dozens) far less
const KILL_XP = { pvp: [100, 50], bot: [50, 25], ai: [15, 10] };
function statKill(head, kind = 'ai') { chKill(head); if (MP.active) try { crankMe(); } catch (e) {} try { perkKill(); } catch (e) {} const id = game.lastNadeKill ? 'nade' : WEAPONS[wst.cur].id, lv0 = wLevel(id).l; if (!game.wk0) game.wk0 = {}; if (!(id in game.wk0)) game.wk0[id] = wstat(id).kills | 0; wstat(id).kills++; if (head) wstat(id).heads = (wstat(id).heads || 0) + 1;
  { const lv = wLevel(id).l, W = WEAPONS.find(x => x.id === id); if (W && lv > lv0) { const got = Object.keys(ATT_REQ).filter(o => ATT_REQ[o] === lv && ((ATT_OPTS.optic[id] || []).includes(o) || (o === 'supp' || o === 'comp') && ATT_OPTS.muzzle[id] || o === 'ext' && ATT_OPTS.mag[id])); showMsg(W.short + ' LEVEL ' + lv, got.length ? got.map(o => ATT_NAMES[o].toUpperCase()).join(' · ') + ' UNLOCKED' : '', 2.2); sfx.play('levelup'); }
    if (W) for (const C of CAMOS) if ((C.kills || C.heads) && camoUnlocked(id, C) && !(STATS.camoSeen || (STATS.camoSeen = {}))[id + ':' + C.id]) { STATS.camoSeen[id + ':' + C.id] = 1; setTimeout(() => showMsg(C.name + ' CAMO UNLOCKED', W.name, 2.2), 2300); } } STATS.bestStreak = Math.max(STATS.bestStreak, game.streak || 1); const [b, h] = KILL_XP[kind] || KILL_XP.ai; gainXP(b + (head ? h : 0), head ? 'HEADSHOT' : 'KILL'); }
// XP lands the moment you earn it (CoD-style): a small +N popup, and a full level-up moment mid-match
function gainXP(n, label) {
  const amt = Math.round(n * (MP.active ? 1.5 : 1)), before = lvlOf(STATS.xp).l; STATS.xp += amt; game.xpGiven = (game.xpGiven || 0) + amt; const after = lvlOf(STATS.xp).l;
  const el = document.createElement('div'); el.className = 'xppop'; el.innerHTML = `<b>+${amt}</b>${label ? ' ' + label : ''}`; $('hud').appendChild(el); setTimeout(() => el.remove(), 1500);
  if (after > before) levelUpFx(after);
}
function showMenuToast(msg) { let t = document.getElementById('mtoast'); if (!t) { t = document.createElement('div'); t.id = 'mtoast'; document.body.appendChild(t); } t.textContent = msg; t.classList.remove('on'); void t.offsetWidth; t.classList.add('on'); clearTimeout(showMenuToast.t); showMenuToast.t = setTimeout(() => t.classList.remove('on'), 2200); }
function levelUpFx(l) {
  saveStats(); renderRank(); sfx.play('levelup'); rumble(0.3, 0.5, 250);
  let b = $('lvlup'); if (!b) { b = document.createElement('div'); b.id = 'lvlup'; $('hud').appendChild(b); }
  const un = unlocksAt(l).map(k => (WEAPONS.find(w => w.id === k) || EQUIP[k] || {}).name).filter(Boolean);
  b.innerHTML = `${emblem(l, 64)}<div><small>LEVEL UP</small><b>LEVEL ${l}</b><i>${rankName(l)}</i>${un.length ? `<em>UNLOCKED: ${un.join(' · ')}</em>` : ''}</div>`; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on');
  clearTimeout(levelUpFx.t); levelUpFx.t = setTimeout(() => b.classList.remove('on'), 3600);
}
function statEnd(mode, result, deaths) { // result: 'win' | 'loss' | 'draw' | 'run' — only real multiplayer counts toward K/D, W/L and accuracy
  if (game.statDone) return ''; game.statDone = true; chEvent({ match: 1, result }); const B = mode === 'MULTIPLAYER' ? STATS.pvp : STATS.ai;
  B.matches++; if (result === 'win') B.wins++; else if (result === 'loss') B.losses++; else if (result === 'draw') B.draws++; else STATS.runs++;
  B.kills += game.kills; B.deaths += deaths; B.heads += game.heads; B.shots += game.shots; B.hits += game.hits; STATS.time += game.runTime || game.time || 0;
  if (mode === 'SURVIVAL') { STATS.bestWave = Math.max(STATS.bestWave, game.wave); STATS.bestScore = Math.max(STATS.bestScore, game.score); }
  const vsAI = mode !== 'MULTIPLAYER', bonus = Math.round((result === 'win' ? 600 : result === 'draw' ? 300 : result === 'loss' ? 150 : game.wave * 60) * (vsAI ? (result === 'run' ? 1 : 0.6) : 1.5)); // match bonus; kill XP was granted live
  const given = game.xpGiven || 0, xp = given + bonus, before = lvlOf(STATS.xp - given).l, rest = bonus; STATS.xp += rest; const after = lvlOf(STATS.xp).l; if (lvlOf(STATS.xp - rest).l < after && game.state !== 'menu') levelUpFx(after); // kill XP was already granted live
  STATS.recent.unshift({ mode, map: world ? world.def.name : '', result, k: game.kills, d: deaths, acc: game.shots ? Math.round(game.hits / game.shots * 100) : 0, at: Date.now() }); STATS.recent = STATS.recent.slice(0, 10);
  saveStats(); renderCareer(); renderRank(); const L1 = lvlOf(STATS.xp), L0 = lvlOf(STATS.xp - Math.max(xp, given)), from = L1.l > L0.l ? 0 : Math.round(L0.cur / L0.need * 100), to = Math.round(L1.cur / L1.need * 100);
  return `<div class="xpres">${emblem(L1.l, 34)}<b>LEVEL ${L1.l}</b><i><u data-from="${from}" data-to="${to}" style="width:${from}%"></u></i></div>${game.kills} kills · ${deaths} deaths · ${game.shots ? Math.round(game.hits / game.shots * 100) : 0}% accuracy · <b>+${xp} XP</b>${after > before ? ` · <b class="lvup">LEVEL UP — ${after}</b>` : ''}${mode === 'MULTIPLAYER' ? '' : ' · <small>(vs AI: not counted in PvP K/D)</small>'}` + wxpRes() + (typeof accoRes === 'function' ? accoRes(deaths) : '');
}
/* #152 after-action weapon progress (MW2019): every gun you got kills with this match, its level, and a bar from where it started to where it is now */
function wxpRes() { const k0 = game.wk0; if (!k0) return ''; const pct = (k, l) => { const a = WLV[l - 1] || 0, b = WLV[l]; return b ? Math.round((k - a) / (b - a) * 100) : 100; };
  const rows = Object.keys(k0).map(id => { const W = WEAPONS.find(w => w.id === id); if (!W) return ''; const k1 = wstat(id).kills | 0, a = k0[id], L = wLevel(id), l0 = (() => { let l = 1; for (let i = 1; i < WLV.length; i++) if (a >= WLV[i]) l = i + 1; return l; })(), up = L.l > l0;
    return `<div class="wxr"><span><b>${esc(W.short || W.name)}</b> LV ${L.l}${L.next ? '' : ' MAX'}${up ? ' <em>LEVEL UP</em>' : ''}</span><i><u data-from="${up ? 0 : pct(a, l0)}" data-to="${pct(k1, L.l)}" style="width:${up ? 0 : pct(a, l0)}%"></u></i><small>+${k1 - a} kill${k1 - a === 1 ? '' : 's'}${L.next ? ' · ' + (L.next - k1) + ' to LV ' + (L.l + 1) : ''}</small></div>`; }).filter(Boolean).slice(0, 4);
  return rows.length ? `<div class="wxres"><h5>WEAPON PROGRESS</h5>${rows.join('')}</div>` : ''; }
{ const st = document.createElement('style'); st.textContent = '.wxres{margin:10px auto 0;max-width:460px;text-align:left}.wxres h5{margin:0 0 6px;font:700 11px/1 Rajdhani,Arial,sans-serif;letter-spacing:3px;color:#9aa4ae}.wxr{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr) auto;gap:10px;align-items:center;margin:4px 0;font-size:13px}.wxr span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.wxr em{color:#ffcf6b;font-style:normal;font-weight:700;margin-left:4px}.wxr i{display:block;height:6px;background:rgba(255,255,255,.12);border-radius:3px;overflow:hidden}.wxr u{display:block;height:100%;background:linear-gradient(90deg,#ffb030,#ffd86b);width:0}.wxr small{color:#9aa4ae;white-space:nowrap}@media(max-width:560px){.wxr{grid-template-columns:1fr 1fr}.wxr small{grid-column:1/3}}'; document.head.appendChild(st); }
const RANKS = ['RECRUIT', 'PRIVATE', 'CORPORAL', 'SERGEANT', 'STAFF SERGEANT', 'LIEUTENANT', 'CAPTAIN', 'MAJOR', 'COLONEL', 'GENERAL'];
function rankName(l) { return RANKS[Math.min(RANKS.length - 1, Math.floor((l - 1) / 10))]; }
/* Prestige (CoD): from level 30 you can reset to level 1 for a prestige badge (10 in all); you keep every unlock */
const PRESTIGE_AT = 30, PRESTIGE_MAX = 10, prestigeN = () => Math.min(PRESTIGE_MAX, STATS.prestige | 0);
function prestigeEmblem(p, size) { const C = [['#3a1010', '#ff5a4a'], ['#3a2a08', '#ffc040'], ['#0a2a3a', '#6ae0ff'], ['#2a0a3a', '#d080ff'], ['#0a3a1a', '#6aff9a'], ['#3a3a3a', '#ffffff']][Math.min(5, Math.floor((p - 1) / 2))];
  let g = `<circle cx="50" cy="51" r="44" fill="${C[0]}" stroke="${C[1]}" stroke-width="5"/><circle cx="50" cy="51" r="34" fill="none" stroke="${C[1]}" stroke-width="1.5" opacity=".6"/>`;
  let path = ''; for (let i = 0; i < 5; i++) { const a0 = -Math.PI / 2 + i * 2 * Math.PI / 5, a1 = a0 + Math.PI / 5; path += `${i ? 'L' : 'M'}${(50 + Math.cos(a0) * 26).toFixed(1)} ${(51 + Math.sin(a0) * 26).toFixed(1)} L${(50 + Math.cos(a1) * 11).toFixed(1)} ${(51 + Math.sin(a1) * 11).toFixed(1)} `; }
  g += `<path d="${path}Z" fill="${C[1]}"/><text x="50" y="98" text-anchor="middle" font-size="22" font-weight="900" fill="#fff" stroke="#000" stroke-width="3" paint-order="stroke" font-family="sans-serif">${p}</text>`;
  return `<svg class="emblem" viewBox="-10 0 120 102" width="${size}" height="${size}">${g}</svg>`; }
function doPrestige() { const L = lvlOf(STATS.xp); if (L.l < PRESTIGE_AT || prestigeN() >= PRESTIGE_MAX) return; if (!confirm(`Enter Prestige ${prestigeN() + 1}? Your level goes back to 1 (you keep every unlock).`)) return;
  STATS.prestige = prestigeN() + 1; STATS.xp = 0; saveStats(); try { sfx.play('levelup'); } catch (e) {} renderCareer(); renderRank(); }
function emblem(l, size = 44) { if (prestigeN() > 0) return prestigeEmblem(prestigeN(), size); // evolves every level: tier colour per 10 levels, chevrons within the tier, stars at the top
  const tier = Math.min(9, Math.floor((l - 1) / 10)), within = (l - 1) % 10, T = [['#7a4a2a', '#c8874a'], ['#6a4026', '#e0a060'], ['#5a6068', '#c8d0d8'], ['#6a7078', '#eef2f6'], ['#7a5a10', '#f0c040'], ['#8a6a10', '#ffe080'], ['#2a6a7a', '#9ae8ff'], ['#6a1a1a', '#ff6a5a'], ['#18181c', '#f0c040'], ['#101014', '#ffffff']][tier];
  const chev = 1 + Math.floor(within / 3.4), stars = tier >= 5 ? tier - 4 : 0, wings = tier >= 7;
  let g = `<path d="M50 4 L92 22 L92 58 Q92 84 50 98 Q8 84 8 58 L8 22 Z" fill="${T[0]}" stroke="${T[1]}" stroke-width="5"/>`;
  if (wings) g += `<path d="M8 40 L-8 30 L2 52 Z M92 40 L108 30 L98 52 Z" fill="${T[1]}"/>`;
  for (let i = 0; i < chev; i++) { const y = 62 - i * 13; g += `<path d="M26 ${y} L50 ${y - 12} L74 ${y} L74 ${y + 7} L50 ${y - 5} L26 ${y + 7} Z" fill="${T[1]}"/>`; }
  for (let i = 0; i < stars; i++) { const x = 50 + (i - (stars - 1) / 2) * 17, y = 20; g += `<path d="M${x} ${y - 7} L${x + 2.2} ${y - 2} L${x + 7} ${y - 2} L${x + 3} ${y + 1.5} L${x + 4.5} ${y + 7} L${x} ${y + 3.5} L${x - 4.5} ${y + 7} L${x - 3} ${y + 1.5} L${x - 7} ${y - 2} L${x - 2.2} ${y - 2} Z" fill="${T[1]}"/>`; }
  return `<svg class="emblem" viewBox="-10 0 120 102" width="${size}" height="${size}">${g}</svg>`;
}
function renderRank() { const L = lvlOf(STATS.xp), el = $('mrank'); if (el) el.innerHTML = `${emblem(L.l, 46)}<div class="rk"><b>${prestigeN() ? '<em style="font-style:normal;color:#ffcf6b;font-size:.7em">P' + prestigeN() + '</em> ' : ''}${L.l}</b><small>${rankName(L.l)}</small><i><u style="width:${Math.round(L.cur / L.need * 100)}%"></u></i></div>`; }
// ---- CLOUD ACCOUNTS (Supabase): optional. Fill fps/cloud-config.js with your project URL + publishable (anon) key.
var CLOUD = { sb: null, user: null, state: 'off', msg: '', t: 0, busy: false, fromLink: /access_token|[?&]code=|type=magiclink|type=signup/.test(location.hash + location.search) };
const cloudCfg = () => { const c = window.BP_SUPA; return c && c.url && c.key ? c : null; };
function loadSupa() { return window.supabase && window.supabase.createClient ? Promise.resolve() : new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'vendor/supabase.js?v=2.45.4'; sc.onload = res; sc.onerror = () => rej(new Error('Could not load the sign-in library')); document.head.appendChild(sc); }); }
async function cloudInit() {
  const c = cloudCfg(); if (!c || CLOUD.sb) return;
  try { await loadSupa(); CLOUD.sb = window.supabase.createClient(c.url, c.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'bp_auth' } });
    CLOUD.sb.auth.onAuthStateChange((ev, session) => { const u = session && session.user;
      if (u && (!CLOUD.user || CLOUD.user.id !== u.id)) { CLOUD.user = u; setTimeout(cloudPull, 0); }
      else if (!u && CLOUD.user) { CLOUD.user = null; CLOUD.state = 'off'; delete PROFILE.cloud; saveProfile(); renderCareer(); } });
    if (/access_token|error_description/.test(location.hash)) setTimeout(() => { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} }, 1500);
  } catch (e) { CLOUD.state = 'error'; CLOUD.msg = e.message; renderCareer(); }
}
async function cloudPull() {
  const sb = CLOUD.sb, u = CLOUD.user; if (!sb || !u) return; CLOUD.state = 'sync'; CLOUD.msg = ''; renderCareer();
  try {
    const { data, error } = await sb.from('profiles').select('*').eq('user_id', u.id).maybeSingle(); if (error) throw error;
    if (!data) { // first sign-in: this browser's profile becomes the account
      const { error: e2 } = await sb.from('profiles').insert({ user_id: u.id, player_id: PROFILE.id, tag: PROFILE.tag, name: cleanName(settings.name), stats: STATS, xp: STATS.xp | 0 }); if (e2) throw e2;
    } else { // the account's identity wins; progress: whichever copy is further along
      PROFILE.id = /^[0-9a-f]{32}$/.test(data.player_id) ? data.player_id : PROFILE.id; PROFILE.tag = cleanTag(data.tag) || PROFILE.tag; settings.name = cleanName(data.name); saveSettings();
      if ((data.xp | 0) >= (STATS.xp | 0) && data.stats && data.stats.pvp) replaceStats(data.stats); else await cloudPush(true);
    }
    PROFILE.cloud = u.id; saveProfile(); CLOUD.state = 'on'; CLOUD.t = Date.now(); if (CLOUD.fromLink) { CLOUD.fromLink = false; welcomeBack(!data); }
  } catch (e) { CLOUD.state = 'error'; CLOUD.msg = e.message || String(e); }
  renderCareer(); renderRank(); try { menuRefresh(); } catch (e) {}
}
function cloudQueue() { if (!CLOUD || !CLOUD.user || CLOUD.state !== 'on') return; clearTimeout(cloudQueue.t); cloudQueue.t = setTimeout(() => cloudPush(), 4000); }
async function cloudPush(now) {
  const sb = CLOUD.sb, u = CLOUD.user; if (!sb || !u) return;
  try { const { error } = await sb.from('profiles').update({ name: cleanName(settings.name), stats: STATS, xp: STATS.xp | 0, updated_at: new Date().toISOString() }).eq('user_id', u.id); if (error) throw error; CLOUD.t = Date.now(); if (CLOUD.state === 'error') { CLOUD.state = 'on'; CLOUD.msg = ''; } }
  catch (e) { CLOUD.state = 'error'; CLOUD.msg = e.message || String(e); }
}
async function cloudSignIn(kind, email) {
  await cloudInit(); const sb = CLOUD.sb; if (!sb) return; const to = location.origin + location.pathname;
  try {
    if (kind === 'google') { const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: to } }); if (error) throw error; }
    else { if (!/^\S+@\S+\.\S+$/.test(email || '')) { CLOUD.msg = 'Enter a valid email address.'; renderCareer(); return; }
      const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: to } }); if (error) throw error; CLOUD.state = 'sent'; CLOUD.msg = 'Orders sent! Look for an email from "Supabase Auth" titled "Your sign-in link" (check spam), then open it in this browser.'; }
  } catch (e) { CLOUD.state = 'error'; CLOUD.msg = e.message || String(e); }
  renderCareer();
}
function welcomeBack(first) { // the branded landing after the (plain) sign-in email: rank, name, #TAG, then into the menu
  const L = lvlOf(STATS.xp), el = document.createElement('div'); el.id = 'welcome';
  el.innerHTML = `<div class="wb"><small>${first ? 'ENLISTMENT CONFIRMED' : 'IDENTITY CONFIRMED'}</small><h1>${first ? 'WELCOME TO THE LATRINE,' : 'WELCOME BACK,'}<br><span>${esc(cleanName(settings.name).toUpperCase())}<em>#${PROFILE.tag}</em></span></h1>
    <div class="wrank">${emblem(L.l, 72)}<div><b>LEVEL ${L.l}</b><i>${rankName(L.l)}</i></div></div>
    <p>${first ? 'Your profile is now saved to your account. Sign in on any device to bring it with you.' : 'Your rank, stats and loadouts are synced to this device.'}</p><button class="pbtn" id="wbGo">REPORT FOR DUTY ›</button><u>— Sgt. Stinky, Recruitment Office 💩</u></div>`;
  document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('on'));
  const close = () => { if (!el.isConnected) return; el.classList.remove('on'); setTimeout(() => el.remove(), 400); };
  el.querySelector('#wbGo').onclick = close; el.addEventListener('click', e => { if (e.target === el) close(); }); setTimeout(close, 9000);
  try { sfx.play('levelup'); } catch (e) {}
}
async function cloudSignOut() { try { await cloudPush(true); await CLOUD.sb.auth.signOut(); } catch (e) {} CLOUD.user = null; CLOUD.state = 'off'; delete PROFILE.cloud; saveProfile(); renderCareer(); }
// export / import: move a guest profile to another device without an account
function exportCode() { return 'BP1.' + btoa(unescape(encodeURIComponent(JSON.stringify({ p: { id: PROFILE.id, tag: PROFILE.tag, created: PROFILE.created }, n: settings.name, s: STATS })))); }
function importCode(code) { try { const j = JSON.parse(decodeURIComponent(escape(atob(String(code).trim().replace(/^BP1\./, ''))))); if (!j.p || !/^[0-9a-f]{32}$/.test(j.p.id) || !j.s || !j.s.pvp) throw 0;
  Object.assign(PROFILE, { id: j.p.id, tag: cleanTag(j.p.tag) || j.p.id.slice(0, 4).toUpperCase(), created: j.p.created || Date.now() }); saveProfile(); settings.name = cleanName(j.n); saveSettings(); replaceStats(j.s); cloudQueue(); return true; } catch (e) { return false; } }
function resetProgress() { replaceStats(freshStats()); if (CLOUD.user) cloudPush(true); renderCareer(); renderRank(); try { menuRefresh(); } catch (e) {} }
function menuRefresh() { const e = $('mpname2'); if (e) e.innerHTML = esc((settings.name || 'OPERATOR').toUpperCase()) + `<em class="ptag">#${PROFILE.tag}</em>`; }
function profileCard() {
  const cfg = !!cloudCfg(), u = CLOUD.user, since = new Date(PROFILE.created || Date.now()).toLocaleDateString();
  const acct = !cfg ? `<p class="cnote">Cloud accounts aren't set up on this server yet — your profile is saved in this browser. Use an export code to move it.</p>`
    : u ? `<div class="prow"><span class="pchip on">SIGNED IN</span><span class="pmail">${esc(u.email || 'account')}</span><span class="psync">${CLOUD.state === 'sync' ? 'Syncing…' : CLOUD.state === 'error' ? 'Sync problem' : 'Saved to your account'}</span><button class="pbtn" id="pfOut">SIGN OUT</button></div>`
    : `<div class="prow"><span class="pchip">GUEST</span><span class="psync">Sign in to keep this profile on every device.</span></div><div class="prow"><input class="mpin" id="pfMail" type="email" placeholder="you@example.com" autocomplete="email"><button class="pbtn" id="pfMailBtn">EMAIL ME A SIGN-IN LINK</button>${window.BP_SUPA && window.BP_SUPA.google ? '<button class="pbtn" id="pfGoogle">GOOGLE</button>' : ''}</div>`;
  return `<div class="pcard"><div class="ptop"><div class="pname"><b id="pfName">${cleanClan(settings.clan) ? `<span class="clan">[${cleanClan(settings.clan)}]</span>` : ''}${esc(cleanName(settings.name))}</b><em>#${PROFILE.tag}</em></div><small>Player ID ${PROFILE.id.slice(0, 8).toUpperCase()}… · since ${since}</small></div>
    <div class="prow"><input class="mpin" id="pfRename" maxlength="16" value="${esc(cleanName(settings.name))}"><button class="pbtn" id="pfRenameBtn">RENAME</button><span class="psync">Your #${PROFILE.tag} never changes, so friends still know it's you.</span></div>
    <div class="prow"><input class="mpin" id="pfClan" maxlength="4" style="max-width:110px;text-transform:uppercase" placeholder="TAG" value="${esc(cleanClan(settings.clan))}"><button class="pbtn" id="pfClanBtn">SET CLAN TAG</button><span class="psync">Up to 4 letters or digits. Shows as [TAG] in the kill feed, the scoreboard and over your head. Leave empty for none.</span></div>
    ${acct}${CLOUD.msg ? `<p class="cnote pmsg">${esc(CLOUD.msg)}</p>` : ''}
    <div class="prow"><button class="pbtn" id="pfExport">EXPORT CODE</button><button class="pbtn" id="pfImport">IMPORT CODE</button><button class="pbtn warn" id="pfReset">RESET PROGRESS</button></div><textarea class="mpin pcode" id="pfCode" style="display:none" spellcheck="false"></textarea></div>`;
}
function wireProfile() {
  const on = (id, f) => { const e = $(id); if (e) e.onclick = f; };
  on('pfRenameBtn', () => { settings.name = cleanName($('pfRename').value); saveSettings(); try { sendInfo(); } catch (e) {} if ($('mpname')) $('mpname').value = settings.name; cloudQueue(); renderCareer(); try { menuRefresh(); } catch (e) {} showMenuToast('Name changed to ' + settings.name + '#' + PROFILE.tag); });
  on('pfClanBtn', () => { settings.clan = cleanClan($('pfClan').value); saveSettings(); try { sendInfo(); } catch (e) {} cloudQueue(); renderCareer(); try { menuRefresh(); } catch (e) {} showMenuToast(settings.clan ? 'Clan tag set to [' + settings.clan + ']' : 'Clan tag removed'); });
  on('pfMailBtn', () => cloudSignIn('email', $('pfMail').value.trim())); on('pfGoogle', () => cloudSignIn('google')); on('pfOut', cloudSignOut);
  on('pfExport', () => { const t = $('pfCode'); t.style.display = 'block'; t.value = exportCode(); t.select(); try { navigator.clipboard.writeText(t.value).then(() => showMenuToast('Export code copied — paste it into IMPORT on your other device'), () => showMenuToast('Copy the code below and paste it into IMPORT on your other device')); } catch (e) {} });
  on('pfImport', () => { const t = $('pfCode'); if (t.style.display !== 'block' || !t.value || t.value === exportCode()) { t.style.display = 'block'; t.value = ''; t.placeholder = 'Paste an export code here, then press IMPORT CODE again'; t.focus(); return; }
    if (importCode(t.value)) { showMenuToast('Profile imported'); renderCareer(); renderRank(); try { menuRefresh(); } catch (e) {} } else showMenuToast('That code is not a valid profile'); });
  on('pfReset', () => { const b = $('pfReset'); if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = 'PRESS AGAIN TO WIPE LEVEL & STATS'; setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = 'RESET PROGRESS'; } }, 4000); return; }
    resetProgress(); showMenuToast('Progress reset — your name and #' + PROFILE.tag + ' stay'); });
}
function renderCareer() {
  const el = $('career'); if (!el) return; const P = STATS.pvp, A = STATS.ai, L = lvlOf(STATS.xp);
  const kd = B => (B.kills / Math.max(1, B.deaths)).toFixed(2), acc = B => (B.shots ? (B.hits / B.shots * 100).toFixed(1) : '0.0') + '%', wl = B => (B.wins / Math.max(1, B.losses)).toFixed(2), hs = B => (B.kills ? Math.round(B.heads / B.kills * 100) : 0) + '%';
  const t = Math.floor(STATS.time), tp = Math.floor(t / 3600) + 'h ' + Math.floor(t / 60) % 60 + 'm';
  const big = [['PVP K/D', kd(P)], ['PVP W/L', wl(P)], ['PVP ACCURACY', acc(P)], ['PVP WINS', P.wins], ['PVP KILLS', P.kills], ['PVP HEADSHOT %', hs(P)], ['LEVEL', L.l], ['BEST STREAK', STATS.bestStreak]];
  const ai = [['Matches vs AI', A.matches], ['Kills / deaths', A.kills + ' / ' + A.deaths], ['K/D vs AI', kd(A)], ['Assists', STATS.assists || 0], ['Accuracy vs AI', acc(A)], ['Survival runs', STATS.runs], ['Best wave', STATS.bestWave], ['Best score', STATS.bestScore], ['Time played', tp]];
  const ws = Object.entries(STATS.weapons).filter(([id, w]) => w.kills || w.shots).sort((a, b) => b[1].kills - a[1].kills).slice(0, 8);
  const wname = id => id === 'nade' ? 'GRENADES & EXPLOSIVES' : (WEAPONS.find(w => w.id === id) || { name: id }).name;
  el.innerHTML = `<div class="xpbar">${emblem(L.l, 60)}<b>${prestigeN() ? 'PRESTIGE ' + prestigeN() + ' · ' : ''}LEVEL ${L.l} · ${rankName(L.l)}</b><i><u style="width:${Math.round(L.cur / L.need * 100)}%"></u></i><small>${L.cur} / ${L.need} XP to level ${L.l + 1}${prestigeN() < PRESTIGE_MAX ? (L.l >= PRESTIGE_AT ? '' : ` · Prestige unlocks at level ${PRESTIGE_AT}`) : ' · Max prestige'}</small>${L.l >= PRESTIGE_AT && prestigeN() < PRESTIGE_MAX ? `<button class="btn2" id="prestigeBtn" onclick="window.__prestige && window.__prestige()">ENTER PRESTIGE ${prestigeN() + 1}</button>` : ''}</div>
    <div class="cbig">${big.map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('')}</div>
    <p class="cnote">K/D, W/L and accuracy above count real multiplayer matches only. Bot matches and survival are tracked separately.</p>
` + chPanel() + `
    <div class="ccols"><div><h3>Vs AI</h3><table class="ktab">${ai.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</table></div>
    <div><h3>Weapons (all modes)</h3><table class="ktab"><tr><th>WEAPON</th><th>KILLS</th><th>ACC</th></tr>${ws.length ? ws.map(([id, w]) => `<tr><td>${esc(wname(id))}</td><td>${w.kills}</td><td>${w.shots ? Math.round(w.hits / w.shots * 100) + '%' : '—'}</td></tr>`).join('') : '<tr><td colspan="3">Play a match to start tracking.</td></tr>'}</table></div>
    <div><h3>Recent matches</h3><table class="ktab"><tr><th>MODE</th><th>RESULT</th><th>K/D</th><th>ACC</th></tr>${STATS.recent.length ? STATS.recent.map(r => `<tr><td>${esc(r.mode)}<br><small>${esc(r.map)}</small></td><td class="r_${r.result}">${r.result.toUpperCase()}</td><td>${r.k}/${r.d}</td><td>${r.acc}%</td></tr>`).join('') : '<tr><td colspan="4">No matches yet.</td></tr>'}</table></div></div>` + cardPicker() + `<h3 class="accth">PROFILE &amp; ACCOUNT</h3>` + profileCard(); /* #267 CoD order: rank, stats and challenges first; account tools last */
  wireProfile();
}
const game = { state: 'menu', time: 0, score: 0, kills: 0, heads: 0, shots: 0, hits: 0, wave: 0, queue: [], spawnT: 0, interT: 0, phase: 'inter', streak: 0, lastKill: -9, shake: 0, runTime: 0 };

function disposeGroup(g) {
  const shared = new Set([...Object.values(CG), ...Object.values(PG), ...ROCKS, barrelGeo, bandGeo, potionGeo, roundGeo, hpGeo, amGeo, ringGeo, crossA, crossB]);
  g.traverse(o => { if (o.geometry && !shared.has(o.geometry)) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); });
}
let radarImg = null;
function loadMap(i) { game.ksMarks = []; game.deathMarks = [];
  SURV.support = []; SURV.tgt = null; game.ks = 0; game.uavT = 0; game.nukeWin = null; game.nukeEnd = false; NUKE.camK = 0; $('hud').classList.remove('nukemode'); game.firstBlood = false; game.lifeK = 0; game.nemesis = null; MEDALS.q.length = 0; NUKE.t = 0; NUKE.phase = null; for (const m of [NUKE.mush, NUKE.wave, NUKE.wave2]) if (m) scene.remove(m); NUKE.mush = NUKE.wave = NUKE.wave2 = null; { const no = document.getElementById('nukeov'); if (no) no.classList.remove('on'); } { const tb = document.getElementById('tablet'); if (tb) tb.classList.remove('on'); }
  if (world) { scene.remove(world.group); disposeGroup(world.group); }
  enemies = []; pickups = []; barrels = []; grenades.forEach(g => fx.remove(g.mesh)); grenades = [];
  const def = MAPS[i], th = weatherTheme(def.theme), L = new LevelBuilder(); L.night = !!th.night; def.build(L);
  world = { def, L, boxes: L.boxes, group: new THREE.Group(), th };
  skyMat.uniforms.top.value.setHex(th.skyTop); skyMat.uniforms.bottom.value.setHex(th.skyBottom);
  skyMat.uniforms.sunColor.value.setHex(th.sunColor); skyMat.uniforms.sunDir.value.set(...th.sunDir).normalize();
  scene.fog = new THREE.Fog(th.fog, th.fogNear, th.fogFar);
  if (stars) { scene.remove(stars); stars = null; } if (th.stars) { stars = makeStars(); scene.add(stars); }
  world.group.add(new THREE.HemisphereLight(th.hemiSky, th.hemiGround, th.hemi * (HQ ? 0.55 : 1)));
  makeEnvMap(th); /* every tier: one cheap pre-filtered sky so metal, glass and the gun in your hands reflect the world */
  applyHdriSky(th); /* #309: re-renders the env map once the photographed sky arrives */
  vmTheme(th);
  const sun = new THREE.DirectionalLight(th.sunLight, th.sun * (HQ ? 1.12 : 1)); world.sun = sun; world.sunDir = new V3(...th.shadowSun).normalize();
  const sd = new V3(...th.shadowSun).normalize(); sun.position.copy(sd).multiplyScalar(60); sun.target.position.set(0, 0, 0);
  world.group.add(sun, sun.target);
  shadowsOn = QUALITY[settings.quality].shadows; renderer.shadowMap.enabled = shadowsOn;
  muzzleLight.visible = boomLight.visible = settings.quality !== 'low';
  if (shadowsOn) {
    sun.castShadow = true; const [x0, z0, x1, z1] = L.bounds, ext = Math.max(x1 - x0, z1 - z0) * 0.62;
    const Q = QUALITY[settings.quality]; sun.shadow.mapSize.set(Q.sm, Q.sm); world.shadowFull = ext; world.shadowExt = -1; Object.assign(sun.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 1, far: 260 });
    sun.shadow.bias = HQ ? -0.0003 : -0.0006; sun.shadow.normalBias = HQ ? 0.02 : 0.03; if (HQ) sun.shadow.radius = 3; sun.shadow.camera.updateProjectionMatrix();
  }
  for (let i = L.decor.length - 1; i >= 0; i--) { const b = L.decor[i], h = b.y1 - b.y0, a = (b.x1 - b.x0) * (b.z1 - b.z0);
    if (h >= 0.04 && h <= 0.35 && a >= 0.8 && b.y1 > 0.6 && !['lampglow', 'glass', 'skylight', 'carglass', 'white', 'pavement'].includes(b.m) && Math.min(b.x1 - b.x0, b.z1 - b.z0) >= 0.5) { L.decor.splice(i, 1); L.boxes.push(b); } }
  for (const pr of L.props) if (pr.k === 'cloth' || pr.k === 'stall') {} // stalls already have a solid table
  dressEdges(L, def.name);
  coverPass(L, def.name);
  buildTerrain(L, def.name);
  try { const n = laneCover(L, i); if (window.__bpDebug) console.log('cover pass', MAPS[i].name, n); } catch (e) { console.warn('cover pass failed', e); } /* before windows/nav: these are real cover */
  try { bakeGroundAO(L); } catch (e) { console.warn('ground AO bake failed', e); } /* #308 */
  buildWindows(L); // before the nav grid: bots must know intact glass and boards block a window
  world.nav = new Nav(L.boxes, L.bounds, L.links);
  for (let pass = 0; pass < 3 && L.rstairs && L.rstairs.length; pass++) { // rooftop stairs must lead somewhere you can actually get to and off
    const N = world.nav, s0 = N.nodeAt(L.spawn.x, L.spawn.y, L.spawn.z, 5), seen = new Uint8Array(N.n), st = s0 >= 0 ? [s0] : []; if (s0 >= 0) seen[s0] = 1;
    while (st.length) { const n = st.pop(); for (let e = N.eS[n]; e < N.eS[n + 1]; e++) { const q = N.eTo[e]; if (!seen[q]) { seen[q] = 1; st.push(q); } } }
    const ok = (x, y, z) => { const n = N.nodeAt(x, y, z, 1.5); return n >= 0 && seen[n] && Math.abs(N.nodeH[n] - y) < 1; };
    const dead = L.rstairs.filter(r => r.link && !(ok(r.link[0], r.link[1], r.link[2]) && ok(r.link[3], r.link[4], r.link[5])));
    if (dead.length) { const db = new Set(), dl = new Set(); for (const r of dead) { r.boxes.forEach(b => db.add(b)); dl.add(r.link); }
      for (let q = L.boxes.length - 1; q >= 0; q--) if (db.has(L.boxes[q])) L.boxes.splice(q, 1); for (let q = L.links.length - 1; q >= 0; q--) if (dl.has(L.links[q])) L.links.splice(q, 1);
      world.boxes = L.boxes; world.nav = new Nav(L.boxes, L.bounds, L.links); L.rstairs = L.rstairs.filter(r => !dl.has(r.link)); } else break;
  }
  world.nav.markSafe(L.spawn.x, L.spawn.y, L.spawn.z);
  try { wallCoping(L); } catch (e) { console.warn('coping failed', e); }
  const dCrates = dpropClaim(L); /* detailed props: crates handed to the real models skip the merge */
  buildLevelMeshes(L, th, world.group); try { mashBuild(L, world.group); } catch (e) { console.warn('mashrabiya failed', e); } try { doorsBuild(L, world.group); } catch (e) { console.warn('doors failed', e); } game.crateNearT = undefined; game.crateNear = 0; if (dCrates) try { dpropBuild(L, dCrates, world.group); } catch (e) { console.warn('detailed props failed', e); }
  world.anim = {}; buildScenery(L, th, world.group); buildEnvironment(L, th, world.group, world.anim); try { groundDetail(L, world.group); } catch (e) { console.warn('ground detail failed', e); } try { contactShadows(L, world.group); } catch (e) { console.warn('contact shadows failed', e); } try { vehBuild(L, world.group); } catch (e) { console.warn('vehicles failed', e); } world.vehOK = vehReady();
  for (const pk of L.pickups) if (!world.nav.freeAt(pk[1], pk[2], pk[3]) && !world.nav.freeAt(pk[1], TH(pk[1], pk[3]), pk[3])) { const k = world.nav.nearestFree(pk[1], pk[3], 5); if (k >= 0) { const [cx, cz] = world.nav.center(k); pk[1] = cx; pk[2] = TH(cx, cz); pk[3] = cz; } }
  for (const br of L.barrels) if (!world.nav.freeAt(br[0], 0, br[1])) { const k = world.nav.nearestFree(br[0], br[1], 5); if (k >= 0) { const [cx, cz] = world.nav.center(k); br[0] = cx; br[1] = cz; } }
  for (const [x, z] of L.barrels) { const b = new Barrel(x, z); barrels.push(b); if (dCrates) try { dpropBarrel(b); } catch (e) {} }
  for (const [t, x, y, z] of L.pickups) { const p = new Pickup(t, x, y, z, false); p.idx = pickups.length; pickups.push(p); }
  scene.add(world.group);
  // radar
  const [x0, z0, x1, z1] = L.bounds, RS = 3; const c = document.createElement('canvas'); c.width = (x1 - x0 + 4) * RS; c.height = (z1 - z0 + 4) * RS;
  const g = c.getContext('2d'); g.fillStyle = 'rgba(60,70,85,.35)'; g.fillRect(0, 0, c.width, c.height);
  for (const b of L.boxes.slice().sort((a, b) => a.y1 - b.y1)) {
    if (b.y1 <= 0.3) continue; const v = clamp(78 + b.y1 * 7, 78, 150) | 0, rx = (b.x0 - x0 + 2) * RS, rz = (b.z0 - z0 + 2) * RS, rw = (b.x1 - b.x0) * RS, rh = (b.z1 - b.z0) * RS; /* #274 CoD-style muted map: tall buildings were near-white slabs */
    g.fillStyle = b.pad ? '#39ff88' : `rgb(${v},${v + 3},${v + 10})`; g.fillRect(rx, rz, rw, rh); if (!b.pad && b.y1 > 1.2 && rw > 3 && rh > 3) { g.strokeStyle = `rgba(${v + 70},${v + 75},${v + 85},.75)`; g.lineWidth = 1; g.strokeRect(rx + 0.5, rz + 0.5, rw - 1, rh - 1); }
  }
  radarImg = { c, x0: x0 - 2, z0: z0 - 2, RS };
  { const w0 = world; setTimeout(() => { if (world === w0) cinBounce(); }, 1500); } try { weatherStart(); } catch (e) { console.warn('weather failed', e); } try { cinLight(); } catch (e) { console.warn('window light failed', e); } /* after textures arrive, so the bounce picks up real wall colours */
}

// sky reflections for physically based materials
let envRT = null;
function vmTheme(th) { /* light the gun in your hands with this map's sun and sky, so it sits in the scene instead of looking pasted on */
  try { vmSun.color.setHex(th.sunLight).lerp(new THREE.Color(0xffffff), 0.35); vmSun.intensity = 1.5 + 0.35 * (th.sun || 1); vmSun.userData.base = vmSun.intensity; const sd = new V3(...(th.shadowSun || th.sunDir)).normalize(); vmSun.position.set(sd.x * 0.6 + 0.3, Math.max(0.5, sd.y), sd.z * 0.6 + 0.5);
    const hm = vmScene.children.find(o => o.isHemisphereLight); if (hm) { hm.color.setHex(th.hemiSky).lerp(new THREE.Color(0xdde6ff), 0.4); hm.groundColor.setHex(th.hemiGround); hm.intensity = 1.25; }
    const nk = th.night ? 0.16 : 1; vmSun.intensity *= nk; vmSun.userData.base = vmSun.intensity; if (hm) hm.userData.base = hm.intensity = 1.25 * (th.night ? 0.22 : 1); /* night: the gun in your hands is dark too, lit by your weapon light */
    if (typeof vmFill !== 'undefined' && vmFill) { if (vmFill.userData.b0 === undefined) vmFill.userData.b0 = vmFill.userData.base || vmFill.intensity; vmFill.userData.base = vmFill.intensity = vmFill.userData.b0 * (th.night ? 0.2 : 1); } } catch (e) {} }
function makeEnvMap(th) {
  try {
    const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene();
    const skyC = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), skyMat); es.add(skyC);
    const gnd = new THREE.Mesh(new THREE.CircleGeometry(99, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(th.farGround || 0x5a5a4a).multiplyScalar(0.7) })); gnd.position.y = -2; es.add(gnd);
    const veil = HQ ? null : new THREE.Mesh(new THREE.SphereGeometry(97, 24, 12), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.6, side: THREE.BackSide, depthWrite: false })); if (veil) es.add(veil); /* #209: below High the gun's reflections read as chrome — dim the sky it mirrors so it stays matte gunmetal like High */
    if (envRT) envRT.dispose(); envRT = pm.fromScene(es, 0.02); pm.dispose(); skyC.geometry.dispose(); gnd.geometry.dispose(); gnd.material.dispose(); if (veil) { veil.geometry.dispose(); veil.material.dispose(); }
    scene.environment = HQ ? envRT.texture : null; vmScene.environment = envRT.texture; /* Medium keeps its tuned world lighting; the gun always gets reflections */
  } catch (e) { console.warn('env map failed', e); }
}
// keep the sun's shadow map centred on the camera so shadows stay sharp on big maps
function updateSunShadow() {
  if (!shadowsOn || !world || !world.sun) return; const sun = world.sun, Q = QUALITY[settings.quality];
  const near = game.state === 'play' || game.state === 'dying' || game.state === 'paused', ext = near ? Math.min(Q.ext || 48, world.shadowFull) : world.shadowFull;
  const c = near ? camera.position : new V3(0, 0, 0), step = (2 * ext) / Q.sm * 4, cx = Math.round(c.x / step) * step, cz = Math.round(c.z / step) * step;
  if (ext !== world.shadowExt) { world.shadowExt = ext; Object.assign(sun.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext }); sun.shadow.camera.updateProjectionMatrix(); }
  sun.target.position.set(cx, 0, cz); sun.position.set(cx, 0, cz).addScaledVector(world.sunDir, 120); sun.target.updateMatrixWorld();
  if (PCSS_ON) sun.shadow.radius = 100 + 0.03 * (sun.shadow.camera.far - sun.shadow.camera.near) / (2 * ext); /* #310 penumbra: 3 cm per metre of occluder height, in shadow-map uv */
}
function resetRun() {
  try { fieldReset(); } catch (e) {} try { crankReset(); } catch (e) {} try { gunshipReset(); } catch (e) {} try { bdroneReset(); } catch (e) {} try { vtolReset(); } catch (e) {} try { dsilReset(); } catch (e) {} try { shockReset(); } catch (e) {} try { swarmReset(); xbReset(); sturretReset(); wheelReset(); hkReset(); ssReset(); infilReset(); } catch (e) {} try { empReset(); } catch (e) {} try { finEnd(); } catch (e) {} try { decoyReset(); } catch (e) {} try { wpReset(); } catch (e) {} try { droneReset(); } catch (e) {} try { thermalReset(); } catch (e) {} try { vestReset(); } catch (e) {}
  closeBuy(); for (const st of SURV.stations) { if (world) world.group.remove(st.g); const i = world ? world.boxes.indexOf(st.box) : -1; if (i >= 0) world.boxes.splice(i, 1); } SURV.stations = []; SURV.eq = {}; for (const m of SURV.markers) m.style.display = 'none'; SURV.support = []; SURV.tgt = null; if (SURV.mk) SURV.mk.visible = false;
  ng.on = false; ng.cook = -1; ng.throwT = 0; ng.pending = null; if (settings.pendingLO !== undefined && settings.pendingLO !== null) { applyCustom(settings.pendingLO); settings.pendingLO = null; }
  for (const e of enemies) { world.group.remove(e.group); if (e.laser) world.group.remove(e.laser); }
  enemies = []; grenades.forEach(g => fx.remove(g.mesh)); grenades = [];
  for (const p of pickups) if (p.temp) world.group.remove(p.mesh);
  pickups = pickups.filter(p => !p.temp); pickups.forEach(p => { p.active = true; p.mesh.visible = true; });
  barrels.forEach(b => { b.box.dead = false; b.hp = 30; b.fuse = 0; b.mesh.visible = true; });
  const s = world.L.spawn;
  const C = cls();
  const HP0 = Math.round(C.hp * hpMul()); Object.assign(player, { lsUsed: false, downed: false, protT: 0, maxHp: HP0, hp: HP0, regenCap: HP0, abilityCD: 0, stimT: 0, shield: 0, shieldT: 0, pulseT: 0, lastDmgT: 99, alive: true, grenades: C.nades + (hasPerk('shrap') ? 1 : 0), tacticals: 2, gcd: 0, crouch: 0, prone: 0, proneOn: false, sliding: false, slideT: 0, slideCD: 0, h: 1.75, onGround: false, stepSmooth: 0, landKick: 0, yaw: s.yaw, pitch: 0, sprintLock: 0 });
  player.pos.set(s.x, s.y + 0.05, s.z); player.vel.set(0, 0, 0);
  inv = WEAPONS.map(w => ({ mag: w.mag, res: w.res }));
  carry = loadoutIdx(); rebuildViewmodels(); renderSlots(); setGloves();
  Object.assign(wst, { cur: carry[0], last: carry[1], fireCD: 0, reloadT: 0, reloading: false, switchT: 0, ads: 0, bloom: 0, held: false, consec: 0, sinceShot: 9 });
  vmModels.forEach((m, i) => m.g.visible = i === carry[0]);
  game.mode = 'survival';
  Object.assign(game, { statDone: false, wk0: null, acc: null, xpGiven: 0, time: 0, score: 0, kills: 0, heads: 0, shots: 0, hits: 0, wave: 0, queue: [], spawnT: 0, interT: 3, phase: 'inter', streak: 0, lastKill: -9, shake: 0, runTime: 0 });
  recoil.p = recoil.y = 0;
  $('feed').innerHTML = ''; hudCache = {};
  if (settings.intro === false) showMsg('GET READY', world.def.name, 2.5);
}


/* Coping along every exposed wall top: a slightly overhanging stone cap where nothing is built on top of the wall, so rooflines and parapets
   have a finished edge instead of a bare box corner. Visual only (decor list, no collision). */
function wallCoping(L) { if (settings.quality === 'low') return; const WM = /plaster|sandstone|castle|brick|wallP|stonewall|concrete/i, cells = new Map(), key = (x, z) => Math.floor(x / 4) + ',' + Math.floor(z / 4);
  for (const b of L.boxes) for (let x = Math.floor(b.x0 / 4); x <= Math.floor(b.x1 / 4); x++) for (let z = Math.floor(b.z0 / 4); z <= Math.floor(b.z1 / 4); z++) { const k = x + ',' + z; (cells.get(k) || cells.set(k, []).get(k)).push(b); }
  const caps = []; for (const b of L.boxes) { const w = b.x1 - b.x0, d = b.z1 - b.z0, h = b.y1 - b.y0, t = Math.min(w, d); if (b.noRender || !WM.test(b.m) || h < 2.4 || t > 0.8 || Math.max(w, d) < 0.6) continue;
    const near = cells.get(key((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2)) || [], covered = near.some(o => o !== b && Math.abs(o.y0 - b.y1) < 0.06 && o.x0 < b.x1 - 0.05 && o.x1 > b.x0 + 0.05 && o.z0 < b.z1 - 0.05 && o.z1 > b.z0 + 0.05);
    if (covered) continue; const ox = w < d ? 0.06 : 0.01, oz = w < d ? 0.01 : 0.06; caps.push({ x0: b.x0 - ox, x1: b.x1 + ox, y0: b.y1 - 0.01, y1: b.y1 + 0.08, z0: b.z0 - oz, z1: b.z1 + oz, m: 'concrete', tint: 0xd8d2c4 }); }
  for (const c of caps) L.decor.push(c); return caps.length; }

/* Map-design pass (roadmap #87): every route should have cover you can peek from. Wherever open, walkable ground has nothing waist-high or taller
   within 7 m, drop a cover piece (sandbag wall, jersey barrier, crate stack) turned across the line between the two team spawns. Seeded by map
   index, so every online player builds the identical map; never near spawns, water or narrow passages (the 7 m clearance guarantees that). */
function laneCover(L, mapIdx) {
  const ts = L.teamSpawns; if (!ts || !ts[0] || !ts[1] || !ts[0].length) return 0; const R = seeded(9001 + mapIdx * 131), [x0, z0, x1, z1] = L.bounds;
  const cen = t => ts[t].reduce((a, p) => [a[0] + p[0] / ts[t].length, a[1] + p[1] / ts[t].length], [0, 0]), A = cen(0), B = cen(1), ax = Math.atan2(B[0] - A[0], B[1] - A[1]); /* spawn-to-spawn heading */
  const tall = L.boxes.filter(b => b.y1 - b.y0 > 0.7 && b.y0 < 1.2 && Math.max(b.x1 - b.x0, b.z1 - b.z0) > 0.5 && (b.x1 - b.x0) * (b.z1 - b.z0) < 300 && !b.terrain);
  const clear = (x, z, r) => !tall.some(b => x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) && !(L.water || []).some(w => x > w[0] - 3 && x < w[2] + 3 && z > w[1] - 3 && z < w[3] + 3);
  const nearSpawn = (x, z) => ts.some(t => t.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < 10)) || (L.spawn && Math.hypot(L.spawn.x - x, L.spawn.z - z) < 10);
  let n = 0; const step = 8;
  for (let x = x0 + 8; x <= x1 - 8; x += step) for (let z = z0 + 8; z <= z1 - 8; z += step) {
    const px = x + (R() - 0.5) * 4, pz = z + (R() - 0.5) * 4; if (nearSpawn(px, pz) || !clear(px, pz, 5.5) || Math.abs(TH(px, pz)) > 1.5) continue;
    const across = Math.abs(Math.sin(ax)) > Math.abs(Math.cos(ax)) ? 'z' : 'x', kind = R(), y = TH(px, pz); /* a wall across the line of fire between the spawns */
    if (kind < 0.45) { const len = 2.4 + R() * 1.6; const b = across === 'x' ? L.B(px, pz, len, 0.7, 1.05, y, 'sandbag') : L.B(px, pz, 0.7, len, 1.05, y, 'sandbag'); }
    else if (kind < 0.75) { const len = 3; (across === 'x' ? L.B(px, pz, len, 0.55, 0.95, y, 'concrete', { tint: 0xcfc8b8 }) : L.B(px, pz, 0.55, len, 0.95, y, 'concrete', { tint: 0xcfc8b8 })).jersey = true; }
    else { L.B(px, pz, 1.2, 1.2, 1.2, y, 'crate'); if (R() < 0.5) L.B(px + (across === 'x' ? 1.25 : 0), pz + (across === 'x' ? 0 : 1.25), 1.2, 1.2, 1.2, y, 'crate'); }
    n++; }
  return n; }
window.__prestige = () => doPrestige();
/* ---- #150 clan tags: yours from the profile, other players' from the lobby, bots get a squad tag per side (FFA bots: some have one) ---- */
const CLAN_POOL = ['WOLF', 'HAWK', 'VIPR', 'GHST', 'RAVN', 'STRM', 'BLDE', 'IRON', 'KRKN', 'TITN', 'ONYX', 'RAZR', 'APEX', 'FURY', 'NOVA', 'JKAL', 'SPQR', 'MOLE', 'DUKE', 'BRUH'];
function clanOf(p) { if (!p) return ''; if (p.me) return cleanClan(settings.clan); if (p.clan !== undefined) return cleanClan(p.clan);
  if (typeof BD !== 'undefined' && BD.stats && BD.stats.includes(p)) { if (BD._ctFor !== BD.stats) { BD._ctFor = BD.stats; const a = CLAN_POOL.slice().sort(() => Math.random() - 0.5); BD._ct = [a[0], a[1]]; BD._cp = a.slice(2); }
    p.clan = BD.teams && (p.team === 0 || p.team === 1) ? BD._ct[p.team] : Math.random() < 0.6 ? BD._cp[Math.floor(Math.random() * BD._cp.length)] : ''; return p.clan; }
  return ''; }
const clanHtml = p => { const c = clanOf(p); return c ? `<span class="clan">[${c}]</span>` : ''; };
function clanByName(n) { try { if (!n) return ''; if (n === cleanName(settings.name) || n === settings.name) return clanHtml({ me: true });
    if (MP.active) { for (const id in MP.players) if (MP.players[id].name === n) return clanHtml(MP.players[id]); return ''; }
    if (game.mode === 'botdm' && BD.stats) { const s = BD.stats.find(q => q.name === n); if (s) return clanHtml(s); } } catch (e) {} return ''; }
{ const st = document.createElement('style'); st.textContent = '.clan{color:#9fc0dc;font-weight:700;margin-right:4px;opacity:.9;letter-spacing:.5px}.sb .me .clan,.fn .clan{color:inherit;opacity:.8}'; document.head.appendChild(st); }
