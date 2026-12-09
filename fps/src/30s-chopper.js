// ---- CHOPPER GUNNER (MW2019, 10 kills): the gunship's little brother. A low helicopter circles tight over the map and you work its
//      20 mm chin minigun from the thermal camera: a fast stream of small explosive rounds that overheats if you hold it down.
//      Bots send missiles up at it like they do at the gunship (it rides on 30f-gunship's code with GS.chop set).
KS_DEFS.chopper = { n: 10, name: 'CHOPPER GUNNER', desc: 'Work the 20 mm minigun of a helicopter circling low over the map: thermal view, rapid splash rounds that overheat, 35 s' };
KS_ORDER.splice(KS_ORDER.indexOf('heli') + 1, 0, 'chopper');
KS_ICON.chopper = '<svg viewBox="0 0 24 24"><g fill="currentColor"><rect x="2" y="5" width="20" height="1.6" rx=".8"/><rect x="11.2" y="5.8" width="1.6" height="3"/><path d="M6 10h9a4 4 0 0 1 4 4v1H9l-3-2z"/><rect x="15" y="11.5" width="7" height="1.4"/><path d="M8 16h9l-1 2H9z"/><rect x="5" y="15" width="3" height="1" /></g></svg>';
KS_FEED.chopper = 'CHOPPER GUNNER';
const _chSup = supportStart; supportStart = function () { if (SURV.support[0] === 'chopper' && supOn() && player.alive && game.state === 'play') { if (SURV.open) closeBuy(); SURV.support.shift(); return gunshipStart(true); } return _chSup(); };
function chopRound(p, d) { if (GS.over) return; GS.cd = 0.075; GS.heat = Math.min(1, GS.heat + 0.035); if (GS.heat >= 1) { GS.over = true; sfx.play('magout'); showHint('MINIGUN OVERHEATED', '#ff6b5a'); }
  const q = p.clone().add(new V3(rand(-0.3, 0.3), 0, rand(-0.3, 0.3))); /* rotary-barrel dispersion (#304 tightened: half a metre of spread threw most rounds off a target) */
  try { spawnTracer(GS.pos.clone().addScaledVector(d, 3), q, 0xffe0a0, 640, 0.05); } catch (e) {} sfx.gun('lmg', { vol: 0.55 }); camPunch.v += 0.18;
  setTimeout(() => { if (game.state !== 'play') return; game.ksKind = 'CHOPPER GUNNER'; game.ownSupport = true; try { explosion(q, 2.8, 80, MP.active ? MP.myId : 'player'); } catch (e) {} finally { game.ksKind = null; game.ownSupport = false; } }, 60); }
function chopHeat(dt) { const firing = mouseL || (gp.on && (gp.fire || gp.aBtn)); if (!firing || GS.over) GS.heat = Math.max(0, GS.heat - dt * (GS.over ? 0.45 : 0.6)); if (GS.over && GS.heat <= 0) { GS.over = false; sfx.play('magin'); } }
