// ---- #175 SEARCH & DESTROY CLARITY: a big coloured ATTACKING / DEFENDING banner every round, a bomb icon on your HUD while you carry it,
//      the bomb strapped to the carrier's back (so you can see who has it), and the dropped bomb marked for both sides (CoD MW).
const SDC = { col: null, back: null, who: null };
{ const _n = sdNextRound; sdNextRound = function () { const r = _n.apply(this, arguments); try { const S = OBJ.sd, att = S.attack === sdMyT(), me = S.carrier === 'me';
      showMsg(att ? 'ATTACKING' : 'DEFENDING', 'ROUND ' + S.round + ' · ' + (att ? (me ? 'YOU HAVE THE BOMB — PLANT IT AT A OR B' : 'ESCORT THE BOMB CARRIER TO A OR B') : 'STOP THE PLANT AT A AND B'), 3.5);
      const h = $('msgh'); if (h) { h.style.color = att ? '#ff9a3c' : '#6ab0ff'; SDC.col = 1; } } catch (e) {} return r; }; }
function sdBackBomb() { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x3b3f2c, roughness: 0.8 }), y = new THREE.MeshStandardMaterial({ color: 0xc8a030, roughness: 0.6 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.12), m); g.add(b); const s = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.04, 0.125), y); s.position.y = 0.05; g.add(s);
  const l = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.01), new THREE.MeshBasicMaterial({ color: 0xff3020 })); l.position.set(0.08, -0.04, -0.065); g.add(l); g.userData.noRec = false; return g; }
KSFX.push(function sdClarityTick() { const S = OBJ.sd;
  if (SDC.col && !(hud.msgT > 0)) { const h = $('msgh'); if (h) h.style.color = ''; SDC.col = null; }
  let el = $('sdbomb'); const carry = !!(S && game.state === 'play' && player.alive && S.carrier === 'me' && !S.bomb && S.endT <= 0);
  if (carry && !el) { el = document.createElement('div'); el.id = 'sdbomb'; el.innerHTML = '<svg viewBox="0 0 32 24" width="34" height="26"><rect x="2" y="6" width="28" height="15" rx="2" fill="#3b3f2c" stroke="#000" stroke-width="1.2"/><rect x="2" y="9" width="28" height="3" fill="#c8a030"/><rect x="18" y="14" width="8" height="4" fill="#ff3020"/><path d="M8 6V2h6v4" fill="none" stroke="#c8a030" stroke-width="1.6"/></svg><span>BOMB · PLANT AT A OR B</span>'; $('hud').appendChild(el); }
  if (el) el.style.display = carry ? 'flex' : 'none';
  /* bomb on the carrier's back */
  const who = S && game.state === 'play' && !S.bomb && S.carrier && S.carrier !== 'me' && !S.carrier.dead ? S.carrier : null;
  if (who !== SDC.who) { if (SDC.back && SDC.back.parent) SDC.back.parent.remove(SDC.back); SDC.who = who; if (who && who.group) { SDC.back = SDC.back || sdBackBomb(); SDC.back.position.set(0, (who.h || 1.8) * 0.66, -0.2); who.group.add(SDC.back); } } });
{ const st = document.createElement('style'); st.textContent = '#sdbomb{position:absolute;left:50%;bottom:118px;transform:translateX(-50%);display:none;align-items:center;gap:8px;padding:4px 12px;border-radius:8px;background:rgba(40,20,0,.55);border:1px solid #ff9a3c;color:#ffcf6b;font:700 13px system-ui,sans-serif;letter-spacing:.12em;text-shadow:0 1px 2px #000;animation:sdbp 1.6s ease-in-out infinite}@keyframes sdbp{50%{border-color:#ffcf6b}}'; document.head.appendChild(st); }
/* #177 a bot that sees an enemy frag or semtex land next to it shouts a warning (recorded voice, from where it stands) */
KSFX.push(function nadeWarnTick() { if (game.state !== 'play') return; for (const g of grenades) { if (g.warned || !(g.kind === 'frag' || g.kind === 'semtex' || g.martyr) || g.brew) continue; const sp = Math.hypot(g.vel.x, g.vel.y, g.vel.z); if (sp > 6) continue;
    let best = null, bd = 7; const own = g.owner === 'player' || g.owner === MP.myId ? PLAYER_T : g.owner && g.owner.team !== undefined ? g.owner : null;
    for (const e of enemies) { if (e.dead || !e.bot || e === g.owner || (own && isAlly(own, e))) continue; const d = Math.hypot(e.pos.x - g.pos.x, e.pos.z - g.pos.z); if (d < bd) { bd = d; best = e; } }
    g.warned = true; if (best) try { callout('nadeWarn', best.pos, best.vpitch || (best.vpitch = rand(95, 155))); } catch (er) {} } });
