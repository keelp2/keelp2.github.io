// ---- DECOY GRENADE (CoD tactical): lands, then for 8 s fires fake bursts in the thrower's gun voice and paints fake red pips on
//      the other side's minimap. Bots hear it like real gunfire and go to investigate. Bots carry the odd one too.
EQ_ICON.decoy = '<svg viewBox="0 0 24 24" fill="#eee"><rect x="8" y="6" width="8" height="15" rx="1.5"/><rect x="8" y="10" width="8" height="1.4" fill="#6a9a50"/><rect x="8" y="13" width="8" height="1.4" fill="#6a9a50"/><rect x="8" y="16" width="8" height="1.4" fill="#6a9a50"/><rect x="10" y="3" width="4" height="3"/><path d="M18 9l3-2M18 12h3.5M18 15l3 2" stroke="#eee" stroke-width="1.4" fill="none"/></svg>';
const DECOYS = [];
function decoyOwner(o) { return typeof o === 'string' && o !== 'player' ? remoteList.find(r => r.id === o) || null : o; }
function decoyStart(g) { const own = decoyOwner(g.owner), mine = g.owner === 'player' || (MP.active && g.owner === MP.myId);
  const W = mine ? WEAPONS[carry[0]] : own && own.W ? own.W : WEAPONS[widx('rifle')], foe = !mine && !!own && own !== 'player' && !isAlly(PLAYER_T, own);
  DECOYS.push({ p: g.pos.clone(), t: 8, next: 0.3, shots: 0, gap: 0, snd: (W && W.snd) || 'rifle', rpm: (W && W.rpm) || 600, owner: g.owner, team: mine ? PLAYER_T : own, foe, pips: [] });
  const sp = spatial(g.pos); sfx.play('pin', Object.assign({ vol: 0.5 }, sp)); }
function decoyTick(dt) { for (let i = DECOYS.length - 1; i >= 0; i--) { const d = DECOYS[i]; d.t -= dt; d.pips = d.pips.filter(q => (q.t -= dt) > 0);
    if (d.t <= 0) { DECOYS.splice(i, 1); continue; }
    if (d.shots > 0) { d.gap -= dt; if (d.gap <= 0) { d.shots--; d.gap = 60 / d.rpm * rand(0.9, 1.15); const sp = spatial(d.p);
        try { sfx.gun(d.snd, { dist: sp.dist, pan: sp.pan, pos: sp.pos, occl: !los(camera.position.x, camera.position.y, camera.position.z, d.p.x, d.p.y + 0.3, d.p.z) }); } catch (e) {}
        if (Math.random() < 0.5) try { sparks.emit(d.p.x, d.p.y + 0.05, d.p.z, rand(-1, 1), rand(1, 2.5), rand(-1, 1), 1, 0.8, 0.4, 0.12, 1); } catch (e) {} } }
    else { d.next -= dt; if (d.next <= 0) { d.next = rand(0.9, 2.2); d.shots = Math.random() < 0.3 ? 1 : (rand(3, 7) | 0); d.gap = 0;
        /* a fake contact, a few metres off the can, shows for a moment; and every bot in earshot hears a firefight */
        const a = rand(0, 6.283), r = rand(1.5, 6); d.pips.push({ x: d.p.x + Math.cos(a) * r, z: d.p.z + Math.sin(a) * r, t: 2 });
        if (d.team) try { noise(d.p, 45, d.team); } catch (e) {} } } } }
function decoyPips(cb) { for (const d of DECOYS) if (d.foe) for (const q of d.pips) cb(q.x, q.z); }
function decoyReset() { DECOYS.length = 0; }
const _dcDet = detonate; detonate = function (g) { if ((g.kind || 'frag') === 'decoy') return decoyStart(g); return _dcDet(g); };
