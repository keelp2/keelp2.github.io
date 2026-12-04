// ============================================================ RADIO ANNOUNCER (CoD): short radio lines for your killstreaks, the enemy's,
// objectives and match beats. The voice is the browser's speech engine (a steady, lower "command" voice) bracketed by a radio squelch; on by default,
// Settings › Audio › Radio announcer. It listens to the game's own banners and hints, so every mode gets it without hooks in each one.
if (settings.announcer === undefined) settings.announcer = true;
const ANN = { last: 0, q: [], said: {} };
const ANN_HINT = [[/^UAV ONLINE/, 'UAV online.'], [/^COUNTER-UAV ONLINE/, 'Counter-UAV online.'], [/^ENEMY COUNTER-UAV/, 'Enemy counter-UAV. Our radar is jammed.'], [/^ENEMY UAV SPOTTED/, 'Enemy UAV spotted!'], [/^FRIENDLY UAV ONLINE/, 'Friendly UAV online.'], [/^ENEMY AIRSTRIKE/, 'Enemy airstrike inbound!'], [/^JETS INBOUND/, 'Airstrike inbound.'], [/^SENTRY GUN DEPLOYED/, 'Sentry gun deployed.'],
  [/^ATTACK DOGS RELEASED/, 'Attack dogs released.'], [/^CARE PACKAGE INBOUND/, 'Care package inbound.'], [/^PREDATOR MISSILE AWAY/, 'Predator missile away.'], [/^ATTACK HELICOPTER INBOUND/, 'Attack helicopter inbound.'],
  [/^ENEMY ATTACK HELICOPTER/, 'Enemy attack helicopter!'], [/^ATTACK HELICOPTER DESTROYED/, 'Enemy chopper down.'], [/^YOUR ATTACK HELICOPTER WAS SHOT DOWN/, 'Our chopper is down.']];
const ANN_MSG = [[/^WE HAVE ([A-C])$/, m => "We've taken " + ({ A: 'Alpha', B: 'Bravo', C: 'Charlie' })[m[1]] + '.'], [/^FLAG ([A-C]) CAPTURED$/, m => ({ A: 'Alpha', B: 'Bravo', C: 'Charlie' })[m[1]] + ' secured.'],
  [/^WE LOST ([A-C])$/, m => "We've lost " + ({ A: 'Alpha', B: 'Bravo', C: 'Charlie' })[m[1]] + '!'], [/^HARDPOINT MOVING IN 10/, 'Hardpoint moving in ten.'], [/^NEW HARDPOINT ONLINE/, 'New hardpoint online.'],
  [/^HARDPOINT ONLINE/, 'Hardpoint online.'], [/^BOMB PLANTED/, 'Bomb planted.'], [/^HEADQUARTERS ONLINE/, 'Headquarters online.'], [/^HQ CAPTURED/, 'HQ secured. Defend it.'], [/^ENEMY HQ ESTABLISHED/, 'Enemy HQ established. Destroy it!'], [/^HQ DESTROYED/, 'Enemy HQ destroyed.'], [/^OUR HQ WAS DESTROYED/, 'Our HQ is down!'], [/^KILL DENIED/, 'Kill denied.'], [/^YOU ARE INFECTED/, "You're infected."], [/^LAST SURVIVOR/, "You're the last survivor."]];
function annSquelch(on) { try { if (!sfx.ok()) return; const c = sfx.ctx, t = c.currentTime, n = c.createBufferSource(), b = c.createBuffer(1, Math.floor(c.sampleRate * 0.09), c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length); n.buffer = b; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = on ? 1900 : 1400; f.Q.value = 1.4; const g = c.createGain();
    g.gain.value = 0.16 * (settings.volume === undefined ? 1 : settings.volume); n.connect(f).connect(g).connect(c.destination); n.start(t); } catch (e) {} }
function announce(line, key, gap = 2.2) { if (!settings.announcer || !line || !window.speechSynthesis || game.state !== 'play') return; const now = performance.now() / 1000; if (key) { if (ANN.said[key] && now - ANN.said[key] < 20) return; ANN.said[key] = now; }
  if (now - ANN.last < gap && ANN.q.length < 2) { ANN.q.push(line); return; } annSay(line); }
/* ---- recorded voice lines (VoiceBosch's SoundBiter packs, CC BY-SA 4.0 — audio/CREDITS.md): radio announcer, match calls and pain grunts ---- */
const VO_FILES = ['r_air_support_inbound', 'r_artillery_strike_inbound', 'r_care_package_inbound', 'r_enemy_chopper_down', 'r_enemy_helicopter_inbound', 'r_enemy_on_the_move', 'r_enemy_uav_overhead', 'r_entering_hostile_territory', 'r_fire_at_will', 'r_good_work_soldier', 'r_hold_your_position', 'r_hostiles_inbound', 'r_mission_accomplished', 'r_objective_lost', 'r_objective_secured', 'r_secure_the_perimeter', 'r_tango_down', 'r_target_neutralized', 'r_were_losing_ground', 'r_were_under_attack',
  ...Array.from({ length: 22 }, (_, i) => 'p_' + (i + 1))];
const VO = { buf: {}, req: false };
function voLoad() { if (VO.req || !sfx.ok()) return; VO.req = true; for (const n of VO_FILES) fetch('audio/vo/' + n + '.mp3?v=1').then(r => r.ok ? r.arrayBuffer() : null).then(a => a && sfx.ctx.decodeAudioData(a)).then(b => { if (b) VO.buf[n] = b; }).catch(() => {}); }
function voPlay(n, o = {}) { voLoad(); const b = VO.buf[n]; if (!b || !sfx.ok()) return false; const c = sfx.ctx, src = c.createBufferSource(), g = c.createGain(); src.buffer = b; src.playbackRate.value = o.rate || 1; let node = src;
  if (o.radio) { const hp = c.createBiquadFilter(), lp = c.createBiquadFilter(), ws = c.createWaveShaper(), cv = new Float32Array(256); hp.type = 'highpass'; hp.frequency.value = 380; lp.type = 'lowpass'; lp.frequency.value = 3400; for (let i = 0; i < 256; i++) { const x = i / 128 - 1; cv[i] = Math.tanh(x * 2.2) / Math.tanh(2.2); } ws.curve = cv; node.connect(hp); hp.connect(ws); ws.connect(lp); node = lp; }
  let vol = (o.vol === undefined ? 1 : o.vol) * (settings.dlg === undefined ? 1 : +settings.dlg); /* #259 dialogue volume */ if (o.pos) { const sp = spatial(o.pos); vol *= sp.vol; const pn = c.createStereoPanner ? c.createStereoPanner() : null; if (pn) { pn.pan.value = clamp(sp.pan || 0, -1, 1); node.connect(pn); node = pn; } }
  g.gain.value = vol; node.connect(g); g.connect(sfx.sfxBus); src.start(c.currentTime + (o.delay || 0)); return b.duration; }
const VO_LINE = { 'Enemy UAV spotted!': 'r_enemy_uav_overhead', 'Enemy attack helicopter!': 'r_enemy_helicopter_inbound', 'Enemy chopper down.': 'r_enemy_chopper_down', 'Care package inbound.': 'r_care_package_inbound', 'Airstrike inbound.': 'r_air_support_inbound', 'Attack helicopter inbound.': 'r_air_support_inbound', 'Predator missile away.': 'r_air_support_inbound',
  'Enemy airstrike inbound!': 'r_artillery_strike_inbound', "We're losing.": 'r_were_losing_ground', "We're winning.": 'r_good_work_soldier', 'HQ secured. Defend it.': 'r_objective_secured', 'Enemy HQ established. Destroy it!': 'r_were_under_attack', 'Enemy HQ destroyed.': 'r_objective_secured', 'Our HQ is down!': 'r_objective_lost', 'Kill denied.': 'r_objective_lost', 'Sentry gun deployed.': 'r_hold_your_position', 'Attack dogs released.': 'r_fire_at_will', 'Hardpoint online.': 'r_secure_the_perimeter', 'New hardpoint online.': 'r_secure_the_perimeter', 'Headquarters online.': 'r_secure_the_perimeter' };
const voFor = line => VO_LINE[line] || (/^We've taken|secured\.$/.test(line) ? 'r_objective_secured' : /^We've lost/.test(line) ? 'r_objective_lost' : null);
function annSay(line) { const clip = voFor(line); if (clip && VO.buf[clip]) { ANN.last = performance.now() / 1000; annSquelch(true); const d = voPlay(clip, { radio: true, vol: 0.95, delay: 0.08 }); subShow('COMMAND', line, d + 0.6); setTimeout(() => annSquelch(false), (d + 0.15) * 1000); return; }
  return; /* #180 lines without a recorded clip stay silent: no robotic speech engine */ try { ANN.last = performance.now() / 1000; annSquelch(true); const u = new SpeechSynthesisUtterance(line); u.rate = 1.02; u.pitch = 0.72; u.volume = 0.9 * (settings.volume === undefined ? 1 : Math.min(1, settings.volume + 0.2));
    const vs = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)); const pref = vs.find(v => /male|daniel|david|george|guy|uk english male/i.test(v.name)) || vs[0]; if (pref) u.voice = pref; u.onend = () => annSquelch(false); speechSynthesis.speak(u); } catch (e) {} }
function annTick() { if (!ANN.q.length || performance.now() / 1000 - ANN.last < 2.2) return; annSay(ANN.q.shift()); }
{ const _h = showHint; showHint = function (t, c) { _h(t, c); try { for (const [re, line] of ANN_HINT) if (re.test(String(t))) { announce(line, line); break; } } catch (e) {} };
  const _m = showMsg; showMsg = function (h, p, t) { _m(h, p, t); try { for (const [re, f] of ANN_MSG) { const m = String(h).match(re); if (m) { announce(typeof f === 'function' ? f(m) : f, String(h)); break; } } } catch (e) {} }; }
/* match beats: one minute left, and who's ahead (checked every 30 s, said when it changes) */
let annBeat = { min: false, t: 0, lead: 0 };
function annMatchTick(dt) { annTick(); if (game.state !== 'play') return; const bd = game.mode === 'botdm', T = bd ? BD.matchT : MP.matchT; if (!(T < 1e8)) return;
  if (T < 62 && T > 55 && !annBeat.min) { annBeat.min = true; announce('One minute remaining.', 'min'); } if (T > 70) annBeat.min = false;
  annBeat.t -= dt; if (annBeat.t > 0) return; annBeat.t = 30; let a = 0, b = 0;
  if (bd && BD.teams && BD.mode !== 'inf') [a, b] = BD.teamKills; else if (!bd && MP.active && MP.mode === 'tdm' && MP.obj !== 'inf') { const my = mpTeamOf(PLAYER_T); const ts = MP.teamScore || [0, 0]; a = ts[my] || 0; b = ts[1 - my] || 0; } else return;
  const lead = a > b ? 1 : a < b ? -1 : 0; if (lead && lead !== annBeat.lead && a + b >= 4) announce(lead > 0 ? "We're winning." : "We're losing.", 'lead' + lead); annBeat.lead = lead; }

/* match calls (Grenadier pack) and recorded pain grunts replacing the synthesised ones */
/* CoD has no arena announcer shouting medals ("FIRST BLOOD!"): medals and kill-confirms are silent text; only the faction radio operator talks (streaks, match status) */
function voMatch(kind) { try { if (!settings.announcer) return; voLoad(); if (kind === 'start') voPlay(pick(['r_entering_hostile_territory', 'r_fire_at_will', 'r_secure_the_perimeter']), { radio: true, vol: 0.85, delay: 0.6 }); else if (kind === 'win') voPlay(pick(['r_mission_accomplished', 'r_good_work_soldier']), { radio: true, vol: 0.9, delay: 0.5 }); } catch (e) {} } /* a loss is left to the music, like CoD */
/* Soldier voices, CoD-restrained: no grunt on every hit or jump. Only the short, low clips are used; pain at most every ~1.6 s per source and only
   sometimes; deaths are brief and quieter; throws get a quiet exhale. Dogs (high pitch) keep their own synth bark, never a human grunt. */
const VO_SHORT = ['p_15', 'p_16', 'p_7', 'p_9', 'p_11', 'p_13', 'p_2', 'p_14', 'p_19', 'p_20', 'p_6', 'p_1', 'p_17', 'p_3'], VO_PAINT = new Map();
{ const _v = sfx.voice.bind(sfx); sfx.voice = function (kind, o = {}) { if ((o.pitch || 120) >= 180) return _v(kind, o);
  if (kind === 'effort') { if (!o.self || Math.random() < 0.5) { voLoad(); const n = pick(VO_SHORT.slice(0, 7)); if (VO.buf[n]) voPlay(n, { rate: 1.1, vol: (o.vol === undefined ? 1 : o.vol) * 0.2, pos: o.self ? null : o.pos }); } return; }
  if (kind === 'pain' || kind === 'hurt' || kind === 'death') { voLoad(); const key = o.self ? 'me' : o.pos ? Math.round(o.pos.x) + ',' + Math.round(o.pos.z) : '?', now = performance.now();
    if (kind !== 'death') { if (now - (VO_PAINT.get(key) || 0) < 1600 || Math.random() < 0.45) return; VO_PAINT.set(key, now); if (VO_PAINT.size > 64) VO_PAINT.clear(); }
    const n = pick(VO_SHORT); if (VO.buf[n]) { const rate = clamp((o.pitch || 120) / 120, 0.88, 1.15) * (kind === 'death' ? 0.95 : 1); voPlay(n, { rate, vol: (o.vol === undefined ? 1 : o.vol) * (kind === 'death' ? 0.5 : 0.4), pos: o.self ? null : o.pos }); } return; }
  return _v(kind, o); }; }
/* #180 the processed callout clips sounded bad and were removed: bots only speak through recorded grunts/announcer; callouts stay silent unless synth voices are switched on */
function calloutVO() { return false; }
/* #239 subtitles: Settings › Audio › Subtitles shows each spoken radio line as a caption above the HUD's bottom edge */
function subShow(who, line, dur) { if (!settings.subs) return; let el = $('subline'); if (!el) { el = document.createElement('div'); el.id = 'subline'; $('hud').appendChild(el); }
  el.innerHTML = '<b>' + who + '</b>' + String(line).replace(/[<>&]/g, ''); el.classList.add('on'); clearTimeout(subShow.t); subShow.t = setTimeout(() => el.classList.remove('on'), Math.max(1.6, dur || 2) * 1000); }
