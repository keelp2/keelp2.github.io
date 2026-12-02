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
function annSay(line) { try { ANN.last = performance.now() / 1000; annSquelch(true); const u = new SpeechSynthesisUtterance(line); u.rate = 1.02; u.pitch = 0.72; u.volume = 0.9 * (settings.volume === undefined ? 1 : Math.min(1, settings.volume + 0.2));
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
