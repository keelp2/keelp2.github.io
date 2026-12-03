// ---- #141 BOOBY-TRAPPED CARE PACKAGES (BO2 Engineer / MW-style): with the Engineer perk, hold F on an enemy care package to rig it;
//      the next enemy to open it is blown up. Enemy bots sometimes rig yours instead of stealing it; Engineer shows the trap and defuses it as you open.
PERKS[1].push({ id: 'eng', name: 'ENGINEER', desc: 'Booby-trap enemy care packages (hold F on them); spot and defuse rigged crates' });
KS_FEED.trap = 'BOOBY TRAP';
KS_ICON.trap = '<svg viewBox="0 0 24 24"><g fill="currentColor"><path d="M4 10h16v10H4z" opacity=".85"/><path d="M3 7h18v3H3zM12 2l1.5 3h-3z"/><circle cx="12" cy="15" r="2" fill="#000"/></g></svg>';
function boobyBoom(crate, own, victim) { const p = crate.position.clone(); p.y += 0.5; scene.remove(crate); const mine = own === 'me';
  game.ksKind = 'trap'; game.ownSupport = mine; try { explosion(p, 4.5, 400, mine ? (MP.active ? MP.myId : 'player') : own); } finally { game.ksKind = null; game.ownSupport = false; }
  try { bigFireball(p, false); } catch (e) {}
  if (mine) showHint('BOOBY TRAP · ' + String((victim && victim.name) || 'ENEMY').toUpperCase(), '#5dff9a'); else showHint('IT WAS BOOBY-TRAPPED!', '#ff6b5a'); }
