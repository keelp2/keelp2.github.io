// ============================================================ ASSISTS (#215): damage an enemy that someone else on your side then kills
// within 8 s and you get an assist like CoD: "+50 ASSIST" for you, an A column on the scoreboard for everyone, career count.
const ASSIST_WIN = 8;
function asTag(victim, st) { if (!victim || !st) return; const L = victim._as || (victim._as = []); const e = L.find(a => a.st === st); if (e) e.t = game.time; else L.push({ st, t: game.time }); }
function asCredit(victim, vTeam, killerSt) { const L = victim && victim._as; if (victim) victim._as = null; if (!L || !(game.mode === 'botdm')) return;
  for (const a of L) { const st = a.st; if (st === killerSt || game.time - a.t > ASSIST_WIN || st.deaths === undefined) continue; if (BD.teams && st.team === vTeam) continue;
    st.assists = (st.assists || 0) + 1; if (st.me || st === BD.stats[0]) { STATS.assists = (STATS.assists || 0) + 1; try { gainXP(50, 'ASSIST'); } catch (e) {} } } }
{ const _dm = Enemy.prototype.damage; Enemy.prototype.damage = function (d, head, impulse, attacker) { const hp0 = this.hp, dead0 = this.dead, r = _dm.apply(this, arguments);
    if ((game.mode === 'botdm') && !dead0 && this.hp < hp0) { const st = attacker === 'player' || attacker === undefined ? BD.stats[0] : attacker instanceof Enemy ? attacker.stat : null; if (st) asTag(this, st); } return r; }; }
{ const _dp = damagePlayer; damagePlayer = function (d, from, attacker, head) { const hp0 = player.hp, r = _dp.apply(this, arguments); if ((game.mode === 'botdm') && attacker instanceof Enemy && attacker.stat && player.hp < hp0) asTag(player, attacker.stat); return r; }; }
{ const _bk = botKilled; botKilled = function (victim, killer, head) { try { asCredit(victim, victim.team, killer === PLAYER_T ? BD.stats[0] : killer && killer.stat); } catch (e) {} return _bk.apply(this, arguments); }; }
{ const _bpd = botPlayerDie; botPlayerDie = function () { try { const k = BD.lastAttacker instanceof Enemy ? BD.lastAttacker : null; asCredit(player, BD.stats[0] ? BD.stats[0].team : 0, k && k.stat); } catch (e) {} return _bpd.apply(this, arguments); }; }
/* online (#216): every client knows whom it hit; when that player dies to someone else within the window, you get the assist */
{ const _rd = Remote.prototype.damage; Remote.prototype.damage = function (d, head, impulse, attacker) { if (!this.dead && !(attacker && attacker.netId) && !(typeof isAlly === 'function' && isAlly(PLAYER_T, this))) this._myHitT = game.time; return _rd.apply(this, arguments); }; }
function mpAssistCheck(victim, killer) { const r = remotes.get(victim); if (!r) return; const t = r._myHitT; r._myHitT = 0;
  if (!t || game.time - t > ASSIST_WIN || killer === MP.myId || killer === victim || victim === MP.myId || MP.mode === 'surv') return;
  STATS.assists = (STATS.assists || 0) + 1; const me = MP.players[MP.myId]; if (me) me.assists = (me.assists || 0) + 1; try { gainXP(50, 'ASSIST'); } catch (e) {} }
