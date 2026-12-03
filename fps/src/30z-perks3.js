// ---- KILL CHAIN (MW2019 tier 3): your killstreaks' own kills count toward the next streak.
//      SLEIGHT OF HAND (MW2019 tier 2): reloads about 40% faster; the reload animation is driven by reloadT/reloadTotal so it speeds up to match.
PERKS[2].push({ id: 'chain', name: 'KILL CHAIN', desc: 'Kills from your killstreaks count toward your next killstreak' });
PERKS[1].push({ id: 'soh', name: 'SLEIGHT OF HAND', desc: 'Reload about 40% faster' });
PERKS[1].push({ id: 'fhands', name: 'FAST HANDS', desc: 'Swap weapons about 40% faster and bring up lethals and tacticals almost instantly' }); /* #143 */
PERKS[2].push({ id: 'beye', name: 'BIRDS-EYE', desc: 'Your minimap zooms out and your UAVs also show which way enemies face' }); /* #145 */
const sohK = () => (hasPerk('soh') ? 0.6 : 1);
