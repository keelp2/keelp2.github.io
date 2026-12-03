// ---- E.O.D. and TUNE UP (MW2019 tier-2 perks). E.O.D.: half damage from non-killstreak explosives, and you can hack enemy
//      claymores, proximity mines and C4 by holding F (X on a pad) next to them — they become yours. TUNE UP: field upgrades charge 40% faster.
PERKS[1].push({ id: 'eod', name: 'E.O.D.', desc: 'Half damage from non-killstreak explosives; hold F at enemy claymores, mines and C4 to hack them' }, { id: 'tune', name: 'TUNE UP', desc: 'Field upgrades charge 40% faster' });
const EOD = { g: null, t: 0 };
function eodTick(dt) { if (game.state !== 'play' || !player.alive || !hasPerk('eod')) { EOD.g = null; EOD.t = 0; return; }
  let best = null, bd = 1.7; for (const g of grenades) { if (!(g.kind === 'claymore' || g.kind === 'prox' || g.kind === 'c4') || !g.stuck || g.trig || g.att || !spotFoeOwner(g.owner)) continue; const d = Math.hypot(g.pos.x - player.pos.x, g.pos.z - player.pos.z); if (d < bd && Math.abs(g.pos.y - player.pos.y) < 1.6) { bd = d; best = g; } }
  if (best !== EOD.g) { EOD.g = best; EOD.t = 0; } if (!best) return;
  const hold = keys.KeyF || (gp.held && gp.held[2]); if (!hold) { EOD.t = 0; showHint('HOLD ' + (gp.on ? 'X' : 'F') + ' · HACK ENEMY ' + EQUIP[best.kind].short, '#ffcf6b'); return; }
  EOD.t += dt; showHint('HACKING ' + EQUIP[best.kind].short + ' ' + '▮'.repeat(Math.round(EOD.t / 1.2 * 10)) + '▯'.repeat(10 - Math.min(10, Math.round(EOD.t / 1.2 * 10))), '#5dff9a');
  if (EOD.t >= 1.2) { best.owner = MP.active ? MP.myId : 'player'; best.armT = 1.2; best.t = Math.max(best.t, 60); if (best.kind === 'claymore') best.yaw = (best.yaw || 0) + Math.PI; /* turned to face where they come from */
    EOD.g = null; EOD.t = 0; sfx.play('pickup'); sfx.play('beep'); showHint(EQUIP[best.kind].short + ' HACKED · IT\'S YOURS', '#5dff9a'); } }
