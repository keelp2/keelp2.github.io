// ============================================================ WEAPONS
const WEAPONS = [
  { id: 'pistol', cat: 'PISTOL', slot: 'secondary', vkick: 0.9, desc: 'Accurate semi-auto 9mm. Infinite reserve ammo.', short: 'PISTOL', name: '9MM SERVICE PISTOL', dmg: 30, head: 1.5, rpm: 420, auto: false, mag: 12, res: Infinity, reload: 1.15, spread: 0.006, bloom: 0.012, maxBloom: 0.045, move: 0.022, air: 0.05, ads: 0.45, zoom: 1.2, kick: 0.016, kickYaw: 0.006, range: [20, 45, 0.6], snd: 'pistol', hip: [0.12, -0.12, -0.38], adsPos: [0, -0.05, -0.34], adsSpeed: 13, swap: 0.25 },
  { id: 'revolver', cat: 'PISTOL', slot: 'secondary', vkick: 1.9, desc: '.357 hand cannon. Two-tap kills, heavy kick. Infinite reserve.', short: 'REVOLVER', name: '.357 REVOLVER', dmg: 55, head: 1.5, rpm: 150, auto: false, mag: 6, res: Infinity, reload: 2.0, spread: 0.004, bloom: 0.03, maxBloom: 0.06, move: 0.03, air: 0.06, ads: 0.4, zoom: 1.25, kick: 0.05, kickYaw: 0.012, range: [25, 50, 0.65], snd: 'revolver', hip: [0.12, -0.12, -0.38], adsPos: [0, -0.05, -0.34], adsSpeed: 11, swap: 0.3 },
  { id: 'rifle', cat: 'AR', slot: 'primary', vkick: 0.6, pattern: [0.15, 0.35, 0.55, 0.3, -0.15, -0.55, -0.8, -0.45, 0.2, 0.6, 0.85, 0.4, -0.3, -0.6], desc: 'AR-15 pattern all-rounder. Controllable full-auto.', short: 'CARBINE', name: '5.56 CARBINE', dmg: 22, head: 1.4, rpm: 640, auto: true, mag: 30, res: 180, maxRes: 270, pickup: 60, reload: 1.9, spread: 0.005, bloom: 0.006, maxBloom: 0.05, move: 0.035, air: 0.07, ads: 0.3, zoom: 1.45, kick: 0.0105, kickYaw: 0.007, range: [25, 60, 0.65], snd: 'rifle', hip: [0.13, -0.135, -0.44], adsPos: [0, -0.09, -0.26], adsSpeed: 9, swap: 0.35 },
  { id: 'ak', cat: 'AR', slot: 'primary', vkick: 0.95, pattern: [0.1, 0.3, 0.6, 0.8, 0.5, 0.1, -0.4, -0.8, -1, -0.6, -0.1, 0.4, 0.8, 1, 0.6], desc: 'Hard-hitting 7.62. Strong but learnable recoil.', short: 'AK', name: '7.62 ASSAULT RIFLE', dmg: 30, head: 1.4, rpm: 600, auto: true, mag: 30, res: 150, maxRes: 240, pickup: 60, reload: 2.3, spread: 0.006, bloom: 0.008, maxBloom: 0.06, move: 0.04, air: 0.08, ads: 0.32, zoom: 1.4, kick: 0.0145, kickYaw: 0.009, range: [30, 70, 0.7], snd: 'ak', hip: [0.13, -0.135, -0.44], adsPos: [0, -0.06, -0.27], adsSpeed: 8.5, swap: 0.38 },
  { id: 'smg', cat: 'SMG', sfScale: 0.74, sfShift: 0.1, slot: 'primary', vkick: 0.45, pattern: [0.5, -0.3, 0.6, -0.45, 0.7, -0.6, 0.4, -0.7, 0.55, -0.4], desc: 'Very fast fire, accurate on the move. Weak at range.', short: 'SMG', name: '9MM SMG', dmg: 21, head: 1.4, rpm: 900, auto: true, mag: 32, res: 192, maxRes: 288, pickup: 64, reload: 1.6, spread: 0.009, bloom: 0.005, maxBloom: 0.055, move: 0.012, air: 0.04, ads: 0.5, zoom: 1.3, kick: 0.007, kickYaw: 0.009, range: [12, 35, 0.5], snd: 'smg', hip: [0.13, -0.13, -0.4], adsPos: [0, -0.06, -0.28], adsSpeed: 13, swap: 0.28, speedMul: 1.04 },
  { id: 'lmg', cat: 'LMG', slot: 'primary', vkick: 0.65, pattern: [0.3, -0.2, 0.5, -0.4, 0.2, -0.6, 0.6, -0.3], desc: '100-round belt. Suppress everything. Slow to aim and reload.', short: 'LMG', name: '5.56 LIGHT MACHINE GUN', dmg: 21, head: 1.4, rpm: 780, auto: true, mag: 100, res: 200, maxRes: 300, pickup: 100, reload: 4.4, spread: 0.009, bloom: 0.004, maxBloom: 0.07, move: 0.06, air: 0.1, ads: 0.4, zoom: 1.35, kick: 0.0085, kickYaw: 0.01, range: [25, 60, 0.65], snd: 'lmg', hip: [0.14, -0.15, -0.46], adsPos: [0, -0.1, -0.3], adsSpeed: 5.5, swap: 0.6, speedMul: 0.88 },
  { id: 'shotgun', cat: 'SHOTGUN', slot: 'primary', vkick: 2.3, desc: '12-gauge pump, nine pellets. Devastating up close.', short: 'SHOTGUN', name: '12GA PUMP SHOTGUN', dmg: 12, head: 1.5, pellets: 9, rpm: 75, auto: true, mag: 6, res: 30, maxRes: 42, pickup: 12, reload: 0.5, shell: true, spread: 0.075, bloom: 0.01, maxBloom: 0.02, move: 0.012, air: 0.02, ads: 0.92, zoom: 1.15, kick: 0.05, kickYaw: 0.012, range: [8, 24, 0.3], snd: 'shotgun', hip: [0.13, -0.13, -0.44], adsPos: [0, -0.04, -0.32], adsSpeed: 10, swap: 0.4 },
  { id: 'dmr', cat: 'MARKSMAN', slot: 'primary', vkick: 1.4, desc: '7.62 marksman rifle, 4× scope. Rounds pierce one enemy.', short: 'MARKSMAN', name: '7.62 MARKSMAN RIFLE', dmg: 68, head: 1.5, rpm: 105, auto: false, mag: 10, res: 30, maxRes: 50, pickup: 10, reload: 2.2, spread: 0.05, bloom: 0.02, maxBloom: 0.05, move: 0.06, air: 0.1, ads: 0.035, zoom: 3.6, scope: true, pierce: true, kick: 0.045, kickYaw: 0.01, range: [70, 140, 0.8], snd: 'dmr', hip: [0.13, -0.135, -0.44], adsPos: [0, -0.075, -0.24], adsSpeed: 7, swap: 0.45 },
  { id: 'sniper', cat: 'SNIPER', slot: 'primary', vkick: 2.8, desc: '.338 bolt action, 6× scope. One-shot headshots.', short: 'SNIPER', name: '.338 SNIPER RIFLE', dmg: 115, head: 2.5, rpm: 46, auto: false, mag: 5, res: 20, maxRes: 30, pickup: 5, reload: 3.0, spread: 0.07, bloom: 0.02, maxBloom: 0.07, move: 0.08, air: 0.12, ads: 0.02, zoom: 6, scope: true, pierce: true, bolt: true, kick: 0.07, kickYaw: 0.012, range: [120, 250, 0.85], snd: 'sniper', hip: [0.14, -0.15, -0.46], adsPos: [0, -0.1, -0.22], adsSpeed: 5.5, swap: 0.5, speedMul: 0.95 },
  { id: 'scar', cat: 'AR', geo: 'rifle', finish: 'fde', gscale: 1.08, slot: 'primary', vkick: 1.05, pattern: [0.2, 0.5, 0.8, 0.5, 0, -0.5, -0.8, -0.4, 0.3, 0.7], desc: 'Battle rifle, 7.62. Slow, brutal, three-shot kills.', short: 'BATTLE RIFLE', name: '7.62 BATTLE RIFLE', dmg: 36, head: 1.4, rpm: 500, auto: true, mag: 20, res: 120, maxRes: 180, pickup: 40, reload: 2.2, spread: 0.005, bloom: 0.009, maxBloom: 0.06, move: 0.04, air: 0.08, ads: 0.3, zoom: 1.45, kick: 0.017, kickYaw: 0.009, range: [30, 75, 0.75], snd: 'battle', hip: [0.13, -0.135, -0.44], adsPos: [0, -0.09, -0.26], adsSpeed: 8, swap: 0.4, speedMul: 0.97 },
  { id: 'bullpup', cat: 'AR', geo: 'rifle', finish: 'od', gscale: 0.86, slot: 'primary', vkick: 0.5, pattern: [0.3, -0.2, 0.4, -0.35, 0.5, -0.4, 0.3, -0.5], desc: 'Compact 5.56 bullpup. Very fast fire, tight recoil, quick handling.', short: 'BULLPUP', name: '5.56 BULLPUP RIFLE', dmg: 19, head: 1.4, rpm: 800, auto: true, mag: 30, res: 180, maxRes: 270, pickup: 60, reload: 2.0, spread: 0.006, bloom: 0.006, maxBloom: 0.05, move: 0.03, air: 0.07, ads: 0.32, zoom: 1.4, kick: 0.0085, kickYaw: 0.008, range: [22, 50, 0.65], snd: 'bullpup', hip: [0.13, -0.135, -0.42], adsPos: [0, -0.09, -0.24], adsSpeed: 10.5, swap: 0.32 },
  { id: 'vector', cat: 'SMG', geo: 'smg', finish: 'poly', gscale: 0.92, slot: 'primary', vkick: 0.4, pattern: [0.2, -0.1, 0.25, -0.2, 0.3, -0.25], desc: '.45 hyper-SMG. 1100 RPM — melts at close range, empties fast.', short: 'HYPER SMG', name: '.45 HYPER SMG', dmg: 14, head: 1.4, rpm: 1100, auto: true, mag: 25, res: 175, maxRes: 250, pickup: 50, reload: 1.7, spread: 0.01, bloom: 0.005, maxBloom: 0.06, move: 0.012, air: 0.04, ads: 0.5, zoom: 1.3, kick: 0.006, kickYaw: 0.008, range: [9, 26, 0.5], snd: 'hyper', hip: [0.13, -0.13, -0.4], adsPos: [0, -0.06, -0.28], adsSpeed: 13, swap: 0.26, speedMul: 1.05 },
  { id: 'ump', cat: 'SMG', geo: 'smg', finish: 'black', gscale: 1.1, slot: 'primary', vkick: 0.6, pattern: [0.4, -0.2, 0.5, -0.4, 0.5, -0.5], desc: '.45 compact SMG. Hard-hitting, effective further out than other SMGs.', short: '.45 SMG', name: '.45 COMPACT SMG', dmg: 21, head: 1.4, rpm: 650, auto: true, mag: 25, res: 175, maxRes: 250, pickup: 50, reload: 1.9, spread: 0.008, bloom: 0.006, maxBloom: 0.05, move: 0.016, air: 0.05, ads: 0.45, zoom: 1.3, kick: 0.009, kickYaw: 0.008, range: [15, 40, 0.55], snd: 'ump45', hip: [0.13, -0.13, -0.4], adsPos: [0, -0.06, -0.28], adsSpeed: 12, swap: 0.3, speedMul: 1.02 },
  { id: 'autoshotgun', cat: 'SHOTGUN', geo: 'shotgun', finish: 'black', slot: 'primary', vkick: 1.9, desc: 'Semi-auto 12-gauge, 8 shells. Fires as fast as you can pull the trigger.', short: 'AUTO SHOTGUN', name: '12GA AUTO SHOTGUN', dmg: 10, head: 1.5, pellets: 8, rpm: 220, auto: false, mag: 8, res: 32, maxRes: 48, pickup: 16, reload: 0.45, shell: true, spread: 0.082, bloom: 0.012, maxBloom: 0.025, move: 0.014, air: 0.02, ads: 0.92, zoom: 1.15, kick: 0.042, kickYaw: 0.012, range: [7, 20, 0.3], snd: 'autosg', hip: [0.13, -0.13, -0.44], adsPos: [0, -0.04, -0.32], adsSpeed: 10, swap: 0.42 },
  { id: 'fifty', cat: 'SNIPER', geo: 'sniper', finish: 'od', gscale: 1.12, slot: 'primary', vkick: 3.4, desc: '.50 anti-materiel rifle, semi-auto. Body-shot kills, punches through cover. Heavy.', short: '.50 CAL', name: '.50 ANTI-MATERIEL RIFLE', dmg: 150, head: 2.0, rpm: 80, auto: false, mag: 5, res: 15, maxRes: 25, pickup: 5, reload: 3.6, spread: 0.08, bloom: 0.03, maxBloom: 0.08, move: 0.09, air: 0.14, ads: 0.025, zoom: 7, scope: true, pierce: true, kick: 0.09, kickYaw: 0.016, range: [140, 300, 0.9], snd: 'fifty', hip: [0.14, -0.15, -0.46], adsPos: [0, -0.1, -0.22], adsSpeed: 4.5, swap: 0.6, speedMul: 0.9 },
  { id: 'mpistol', cat: 'PISTOL', geo: 'pistol', finish: 'black', slot: 'secondary', vkick: 0.55, pattern: [0.5, -0.4, 0.6, -0.5, 0.4, -0.6], desc: 'Full-auto 9mm machine pistol. A close-range panic button.', short: 'MACHINE PISTOL', name: '9MM MACHINE PISTOL', dmg: 16, head: 1.5, rpm: 950, auto: true, mag: 20, res: 120, maxRes: 160, pickup: 40, reload: 1.4, spread: 0.012, bloom: 0.008, maxBloom: 0.07, move: 0.018, air: 0.05, ads: 0.5, zoom: 1.2, kick: 0.008, kickYaw: 0.01, range: [8, 22, 0.5], snd: 'mpistol', hip: [0.12, -0.12, -0.38], adsPos: [0, -0.05, -0.34], adsSpeed: 13, swap: 0.24 },
  { id: 'rpg', cat: 'LAUNCHER', slot: 'secondary', launcher: true, vkick: 2.6, desc: 'Shoulder-fired rocket launcher. Blast radius kills squads and blows open cover. 3 rockets.', short: 'RPG', name: 'RPG LAUNCHER', dmg: 220, head: 1, rpm: 30, auto: false, mag: 1, res: 2, maxRes: 3, pickup: 1, reload: 3.2, spread: 0.004, bloom: 0, maxBloom: 0.01, move: 0.03, air: 0.06, ads: 0.6, zoom: 1.35, kick: 0.05, kickYaw: 0.01, range: [80, 160, 1], snd: 'shotgun', hip: [0.15, -0.12, -0.4], adsPos: [0, -0.085, -0.3], adsSpeed: 6, swap: 0.6, speedMul: 0.92 },
  { id: 'knife', slot: 'melee', melee: true, desc: 'Fast slashes. Every hit is a kill.', short: 'KNIFE', name: 'COMBAT KNIFE', dmg: 55, backstab: 250, reach: 2.1, swing: 0.32, hitAt: 0.09, snd: 'stab', speedMul: 1.08, rpm: 143, auto: true, mag: 1, res: Infinity, reload: 1, spread: 0, bloom: 0, maxBloom: 0, move: 0, air: 0, ads: 1, zoom: 1, kick: 0, kickYaw: 0, range: [3, 3, 1], hip: [0.17, -0.17, -0.36], adsPos: [0, 0, -0.36], adsSpeed: 10, swap: 0.22, head: 1.4 },
  { id: 'bknife', geo: 'bknife', ballistic: true, slot: 'melee', melee: true, desc: 'A combat knife with a spring-loaded blade: RMB fires it (silent, slight drop, one-hit kill). Walk over a fired blade to pick it back up.', short: 'B.KNIFE', name: 'BALLISTIC KNIFE', dmg: 55, backstab: 250, reach: 2.1, swing: 0.32, hitAt: 0.09, snd: 'stab', speedMul: 1.08, rpm: 143, auto: true, mag: 1, res: 2, reload: 1, spread: 0, bloom: 0, maxBloom: 0, move: 0, air: 0, ads: 1, zoom: 1, kick: 0, kickYaw: 0, range: [3, 3, 1], hip: [0.17, -0.17, -0.36], adsPos: [0, 0, -0.36], adsSpeed: 10, swap: 0.22, head: 1.4 },
  { id: 'sword', slot: 'melee', melee: true, desc: 'Heavy blade, long reach; one hit kills, a cleave can drop two.', short: 'MACHETE', name: 'COMBAT MACHETE', dmg: 85, backstab: 150, reach: 2.7, swing: 0.5, hitAt: 0.14, cleave: 2, snd: 'stab', rpm: 86, auto: true, mag: 1, res: Infinity, reload: 1, spread: 0, bloom: 0, maxBloom: 0, move: 0, air: 0, ads: 1, zoom: 1, kick: 0, kickYaw: 0, range: [3, 3, 1], hip: [0.17, -0.17, -0.36], adsPos: [0, 0, -0.36], adsSpeed: 10, swap: 0.22, head: 1.4 },
  { id: 'shield', slot: 'melee', melee: true, shield: true, desc: 'Ballistic riot shield: stops bullets and knives from the front while you hold it, and covers your back when stowed. Two bashes kill.', short: 'RIOT SHIELD', name: 'RIOT SHIELD', dmg: 55, backstab: 110, reach: 2.2, swing: 0.55, hitAt: 0.2, snd: 'stab', speedMul: 0.9, rpm: 100, auto: true, mag: 1, res: Infinity, reload: 1, spread: 0, bloom: 0, maxBloom: 0, move: 0, air: 0, ads: 1, zoom: 1, kick: 0, kickYaw: 0, range: [3, 3, 1], hip: [0.0, -0.13, -0.44], adsPos: [0, -0.13, -0.44], adsSpeed: 10, swap: 0.5, head: 1 },
];
// more guns: variants of the base models with their own handling, finish and voice
for (const [id, base, o] of [
  ['grau', 'rifle', { finish: 'od', name: '5.56 TACTICAL RIFLE', short: 'TAC RIFLE', desc: 'Long-barrel 5.56. Laser-flat recoil, great at range, lower damage.', dmg: 20, rpm: 720, kick: 0.008, kickYaw: 0.005, range: [32, 70, 0.7], vkick: 0.5, snd: 'rifle', gscale: 1.06 }],
  ['krig', 'ak', { finish: 'black', name: '6.8 HEAVY RIFLE', short: 'HEAVY RIFLE', desc: 'Hard-hitting 6.8 with a punchy, vertical climb.', dmg: 31, rpm: 560, mag: 30, kick: 0.016, kickYaw: 0.006, vkick: 1.0, snd: 'battle' }],
  ['mp5', 'smg', { sfScale: 1, sfShift: 0, finish: 'black', name: '9MM CLASSIC SMG', short: 'CLASSIC SMG', desc: 'Roller-delayed 9mm. Smooth, accurate, a little slower firing.', dmg: 17, rpm: 800, mag: 30, kick: 0.006, kickYaw: 0.006, spread: 0.007, snd: 'smg' }],
  ['p90', 'smg', { finish: 'fde', name: '5.7 PDW', short: 'PDW', desc: 'Top-loaded 50-round PDW. Bullet hose with a light punch.', dmg: 14, rpm: 920, mag: 50, res: 200, maxRes: 300, reload: 2.3, kick: 0.0065, snd: 'hyper' }],
  ['mg', 'lmg', { finish: 'black', name: '7.62 GPMG', short: 'GPMG', desc: 'General-purpose 7.62 belt-fed. Devastating, slow to move and reload.', dmg: 31, rpm: 620, mag: 75, reload: 5.0, kick: 0.016, speedMul: 0.86, snd: 'battle', gscale: 1.05 }],
  ['db', 'shotgun', { finish: 'wood', name: 'DOUBLE BARREL', short: 'DOUBLE BARREL', desc: 'Two shells, both barrels fast. Unmatched up close, then reload.', dmg: 13, pellets: 10, rpm: 260, mag: 2, res: 24, reload: 1.9, shell: false, snd: 'shotgun' }],
  ['semi', 'dmr', { finish: 'fde', name: '7.62 MARKSMAN', short: 'MARKSMAN', desc: 'Semi-auto 7.62 with a fast follow-up. Two to the chest, one to the head.', dmg: 58, rpm: 160, mag: 15, kick: 0.03, snd: 'dmr' }],
  ['bolt', 'sniper', { finish: 'od', name: 'LIGHT SNIPER', short: 'LIGHT SNIPER', desc: 'Fast-cycling bolt gun. One-shot to the head, quick to aim.', dmg: 92, rpm: 70, ads: 0.36, speedMul: 1.0, snd: 'sniper' }],
  ['deagle', 'pistol', { finish: 'steel', name: '.50 HAND CANNON', short: 'HAND CANNON', desc: 'Huge .50 semi-auto. Two hits kill, if you can hold it down.', dmg: 62, rpm: 200, mag: 7, kick: 0.06, kickYaw: 0.016, vkick: 2.0, reload: 1.7, snd: 'revolver' }],
  ['burst', 'rifle', { finish: 'fde', name: '5.56 BURST RIFLE', short: 'BURST', desc: '3-round burst. Land two bursts and they drop — miss and you are slow.', dmg: 28, burst: 3, burstRpm: 900, rpm: 260, auto: false, range: [35, 75, 0.75], kick: 0.011, vkick: 0.7, snd: 'rifle', gscale: 1.02 }],
  ['blackout', 'rifle', { finish: 'black', name: '.300 SHORT CARBINE', short: 'SHORT CARBINE', desc: 'Short-barrel .300 carbine. SMG pace up close, falls off fast at range.', dmg: 26, rpm: 640, mag: 30, range: [15, 40, 0.55], speedMul: 1.02, kick: 0.012, gscale: 0.9, snd: 'battle' }],
  ['mini', 'smg', { sfScale: 1, sfShift: 0, finish: 'black', name: '9MM MINI SMG', short: 'MINI SMG', desc: 'Tiny 9mm bullet hose. Fastest handling in the game, little range.', dmg: 17, rpm: 1000, mag: 32, range: [8, 22, 0.45], speedMul: 1.08, kick: 0.0075, gscale: 0.82, snd: 'hyper' }],
  ['rpk', 'lmg', { finish: 'wood', name: '7.62 LIGHT SUPPORT GUN', short: 'SUPPORT GUN', desc: 'Rifle-handling 60-round LMG. Moves and aims faster than the belt-feds.', dmg: 24, rpm: 680, mag: 60, reload: 3.4, speedMul: 0.93, kick: 0.012, snd: 'battle' }],
  ['lever', 'dmr', { finish: 'wood', name: '.45-70 LEVER ACTION', short: 'LEVER ACTION', desc: 'Two-shot body kills inside 40 m, one to the head. Every round counts.', dmg: 80, head: 2.0, rpm: 90, mag: 6, reload: 2.6, range: [40, 90, 0.75], pierce: false, kick: 0.04, snd: 'revolver', gscale: 0.95, geo: 'rifle', scope: false, zoom: 1.6, ads: 0.12, adsPos: [0, -0.09, -0.26], adsSpeed: 8 }],
  ['xbow', 'dmr', { geo: 'xbow', finish: 'black', name: 'CROSSBOW', short: 'CROSSBOW', desc: 'Near-silent bolts with real drop. One bolt to the body kills inside 35 m; bolts stick where they land.', dmg: 105, head: 1.5, rpm: 55, mag: 1, res: 10, maxRes: 14, pickup: 3, reload: 1.25, spread: 0.012, range: [35, 70, 0.75], pierce: false, scope: false, zoom: 1.7, kick: 0.03, kickYaw: 0.006, vkick: 1.1, bowBolt: true }],
  ['xbowx', 'dmr', { geo: 'xbow', finish: 'od', name: 'CROSSBOW · EXPLOSIVE', short: 'EXPLOSIVE BOW', desc: 'Explosive bolts: they stick, beep, and blow 1 s later. Six in the quiver.', dmg: 60, head: 1.5, rpm: 50, mag: 1, res: 5, maxRes: 6, pickup: 2, reload: 1.4, spread: 0.012, range: [35, 70, 0.75], pierce: false, scope: false, zoom: 1.7, kick: 0.03, kickYaw: 0.006, vkick: 1.1, bowBolt: true, boltBoom: true }],
  ['aa', 'rpg', { geo: 'aa', name: 'SKYLANCE AA LAUNCHER', short: 'SKYLANCE', desc: 'Heat-seeking anti-air launcher. Aim at an air killstreak to lock on (solid tone), then fire. Weak dumb-fire on the ground. 2 missiles.', dmg: 90, res: 1, maxRes: 2, reload: 3.6, zoom: 1.5, lockAir: true }],
  ['slug', 'shotgun', { finish: 'od', name: '12GA SLUG SHOTGUN', short: 'SLUG', desc: 'Pump gun loaded with slugs: one heavy round, two-shot kills out to 25 m.', dmg: 85, head: 1.8, pellets: 0, rpm: 70, spread: 0.006, range: [25, 55, 0.6], snd: 'shotgun' }],
]) { const b = WEAPONS.find(w => w.id === base); if (b) WEAPONS.splice(WEAPONS.indexOf(WEAPONS.find(w => w.id === 'rpg')), 0, Object.assign({}, b, { id, geo: b.geo || base }, o)); }
// ---- balance pass (MW3-style Core: 100 HP, body shots). Close-range shots-to-kill: ARs 4 (SCAR 3), SMGs 4–6 at 650–1100 rpm, LMGs 4–5 → ~0.25–0.35 s TTK;
// shotguns one-shot inside ~8 m, marksman 3-shot (one-shot heads on the DMR), .338 sniper one-shot body; everything falls off at its range.
for (const [id, o] of Object.entries({
  rifle: { dmg: 25, range: [25, 60, 0.75] }, bullpup: { dmg: 21 }, grau: { range: [32, 70, 0.75] }, ak: { dmg: 29, rpm: 560 }, krig: { dmg: 26, rpm: 600 }, bolt: { rpm: 80, dmg: 100 }, scar: { rpm: 450 },
  smg: { dmg: 21, range: [12, 35, 0.6] }, vector: { dmg: 17, range: [9, 26, 0.6] }, ump: { dmg: 25, range: [15, 40, 0.62] }, mp5: { dmg: 21, rpm: 850, range: [12, 35, 0.6] }, p90: { dmg: 20, range: [12, 35, 0.6] }, mini: { range: [8, 22, 0.55] },
  mg: { dmg: 27 }, shotgun: { dmg: 19 }, db: { dmg: 16 }, dmr: { rpm: 120 }, revolver: { rpm: 175 },
  sniper: { dmg: 155, desc: '.338 bolt action, 6× scope. One shot to the body kills — slow bolt, slow aim.' },
  fifty: { dmg: 100, rpm: 75, desc: 'Semi-auto .50, no damage drop-off. Two to the body, one to the head. Heavy.' },
})) { const w = WEAPONS.find(q => q.id === id); if (w) Object.assign(w, o); }
// ---- CoD-style unlock ladder (level each item becomes available)
const UNLOCK = { aa: 6, bknife: 13, xbow: 11, xbowx: 15, prox: 7, c4: 8, decoy: 4, shield: 9, rifle: 1, smg: 1, shotgun: 1, lmg: 1, dmr: 1, pistol: 1, knife: 1, frag: 1, smoke: 1, flash: 1, ak: 2, revolver: 3, sword: 3, sniper: 4, ump: 5, semtex: 5, claymore: 4, tknife: 6, stun: 3, grau: 6, mp5: 7, pan: 7, autoshotgun: 8, molotov: 8,
  scar: 9, mpistol: 10, bullpup: 11, p90: 12, krig: 13, semi: 14, vector: 15, mg: 16, db: 17, bolt: 18, deagle: 19, fifty: 20, rpg: 22,
  blackout: 4, mini: 6, slug: 9, burst: 10, lever: 12, rpk: 14 };
const unlockLvl = id => UNLOCK[id] || 1, isUnlocked = id => { try { return settings.unlockAll === true || (STATS.prestige | 0) > 0 || lvlOf(STATS.xp).l >= unlockLvl(id); } catch (e) { return unlockLvl(id) <= 1; } };
const unlocksAt = l => Object.keys(UNLOCK).filter(k => UNLOCK[k] === l);
let inv = [];
let carry = [2, 0, 9];
const widx = id => WEAPONS.findIndex(w => w.id === id);
const EQUIP = {
  frag: { slot: 'lethal', name: 'FRAG GRENADE', short: 'FRAG', desc: 'Bounces and rolls. Hold to cook — 3.5 s fuse.', fuse: 3.5, cook: true },
  prox: { slot: 'lethal', name: 'PROXIMITY MINE', short: 'PROX', desc: 'Plant it on the ground: when an enemy steps within 2.5 m it beeps, jumps to waist height and detonates. Can be shot.', fuse: 90, plant: true, prox: true },
  c4: { slot: 'lethal', name: 'C4', short: 'C4', desc: 'A sticky demolition charge. Throw it, then press lethal again to set it off remotely. It can be shot to destroy it.', fuse: 600, stick: true, c4: true },
  semtex: { slot: 'lethal', name: 'SEMTEX', short: 'SEMTEX', desc: 'Sticks to walls, floors and people. 2.2 s fuse after it lands.', fuse: 2.2, stick: true },
  claymore: { slot: 'lethal', name: 'CLAYMORE', short: 'CLAYMORE', desc: 'Plant it at your feet: its tripwire lasers set it off when an enemy walks in front, blasting forward. Max 2 out.', fuse: 120, plant: true },
  tknife: { slot: 'lethal', name: 'THROWING KNIFE', short: 'KNIFE', desc: 'A fast, flat throw that kills in one hit. Sticks where it lands: walk over it to pick it back up.', fuse: 25, knife: true },
  molotov: { slot: 'lethal', name: 'MOLOTOV', short: 'MOLOTOV', desc: 'Shatters on impact and sets the area ablaze for 6 s.', fuse: 6, impact: true },
  smoke: { slot: 'tactical', name: 'SMOKE GRENADE', short: 'SMOKE', desc: 'A thick smoke screen for 15 s. Blocks line of sight — bots can\'t see through it.', fuse: 1.6 },
  stun: { slot: 'tactical', name: 'STUN GRENADE', short: 'STUN', desc: 'Concussion blast: anyone caught in it moves, turns and aims slowly for up to 4 s, bots too.', fuse: 1.4 },
  decoy: { slot: 'tactical', name: 'DECOY GRENADE', short: 'DECOY', desc: 'Lands and fakes gunfire for 8 s: your gun\'s sound, fake red blips on the enemy minimap. Bots go to check it out.', fuse: 1.2 },
  flash: { slot: 'tactical', name: 'FLASHBANG', short: 'FLASH', desc: 'Blinds and deafens anyone looking toward it, including bots.', fuse: 1.4 },
};
const DEFAULT_EQ = { assault: ['frag', 'flash'], scout: ['semtex', 'smoke'], heavy: ['frag', 'smoke'], recon: ['semtex', 'smoke'], wolf: ['frag', 'flash'], witch: ['molotov', 'flash'] };
const DEFAULT_LO = { assault: ['rifle', 'pistol', 'knife'], scout: ['smg', 'pistol', 'knife'], heavy: ['lmg', 'pistol', 'knife'], recon: ['dmr', 'pistol', 'knife'], wolf: ['shotgun', 'pistol', 'knife'], witch: ['rifle', 'pistol', 'knife'] }; // every default is level-1 gear
if (!settings.loadouts || typeof settings.loadouts !== 'object') settings.loadouts = {};
if (!settings.att || typeof settings.att !== 'object') settings.att = {};
function getLO(c = settings.cls) { // per-class loadout, validated
  const d = DEFAULT_LO[c] || DEFAULT_LO.assault, lo = Object.assign({ primary: d[0], secondary: d[1], melee: d[2] }, settings.loadouts[c] || {});
  const ovk = Array.isArray(lo.perks) && lo.perks[1] === 'overkill'; /* OVERKILL: the secondary slot may hold a (different) primary */
  for (const slot of ['primary', 'secondary', 'melee']) { const k = widx(lo[slot]); if (k < 0 || (WEAPONS[k].slot !== slot && !(slot === 'secondary' && ovk && WEAPONS[k].slot === 'primary' && lo.secondary !== lo.primary)) || !isUnlocked(lo[slot])) lo[slot] = d[['primary', 'secondary', 'melee'].indexOf(slot)]; }
  const de = DEFAULT_EQ[c] || DEFAULT_EQ.assault; if (!EQUIP[lo.lethal] || EQUIP[lo.lethal].slot !== 'lethal' || !isUnlocked(lo.lethal)) lo.lethal = isUnlocked(de[0]) ? de[0] : 'frag'; if (!EQUIP[lo.tactical] || EQUIP[lo.tactical].slot !== 'tactical' || !isUnlocked(lo.tactical)) lo.tactical = isUnlocked(de[1]) ? de[1] : 'flash';
  if (KS_DEFS) lo.streaks = ksPicked(lo);
  return lo;
}
function setLO(slot, id) { const lo = getLO(); lo[slot] = id; settings.loadouts[settings.cls] = lo; const C = customs()[settings.activeLO]; if (C) C[slot] = id; saveSettings(); }
function customs() {
  if (!Array.isArray(settings.custom) || settings.custom.length !== 5) {
    const order = ['assault', 'scout', 'heavy', 'recon', 'wolf']; settings.custom = order.map((c, i) => { const lo = getLO(c); return { name: 'LOADOUT ' + (i + 1), cls: c, primary: lo.primary, secondary: lo.secondary, melee: lo.melee, lethal: lo.lethal, tactical: lo.tactical }; });
    settings.activeLO = Math.max(0, order.indexOf(settings.cls)); }
  return settings.custom;
}
function applyCustom(i) { const L = customs()[i]; if (!L) return; settings.activeLO = i; if (CLASSES[L.cls]) settings.cls = L.cls; settings.loadouts[settings.cls] = { primary: L.primary, secondary: L.secondary, melee: L.melee, lethal: L.lethal, tactical: L.tactical, streaks: L.streaks, perks: L.perks }; const v = getLO(); Object.assign(L, v); saveSettings(); }
function loName(i) { const L = customs()[i]; return `${esc(L.name)}<small>${CLASSES[L.cls] ? CLASSES[L.cls].name : ''} · ${WEAPONS[widx(L.primary)] ? WEAPONS[widx(L.primary)].short : ''} + ${WEAPONS[widx(L.secondary)] ? WEAPONS[widx(L.secondary)].short : ''}</small>`; }
const loadoutIdx = () => { const lo = getLO(); return [widx(lo.primary), widx(lo.secondary), widx(lo.melee)]; };
const wst = { swingT: 0, swingHit: true, quick: false, quickFrom: -1, boltT: 0, cur: 2, last: 0, fireCD: 0, reloadT: 0, reloading: false, switchT: 0, ads: 0, bloom: 0, held: false, consec: 0, sinceShot: 9, pumpT: 0 };
// ---- viewmodels
const vmRoot = new THREE.Group(); vmScene.add(vmRoot); vmScene.add(vmCam);
const vmModels = [];
/* Gun materials: physically based on every tier (the viewmodel is small, so it can afford it), each with a generated micro-surface:
   a fine normal map (machining / stipple grain) and a roughness map (handling wear), so finishes catch the light like real parts */
const GTEX = (() => { const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), h = new Float32Array(N * N);
  for (let o = 0; o < 4; o++) { const f = 4 << o, amp = 1 / (o + 1); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * f, v = y / N * f; h[y * N + x] += amp * (Math.sin(u * 6.283 + Math.sin(v * 3.1 + o) * 2) * Math.cos(v * 6.283 + Math.cos(u * 2.7 - o) * 2)); } }
  for (let i = 0; i < N * N; i++) h[i] += (Math.random() - 0.5) * 0.9; /* stipple */
  const nd = g.createImageData(N, N), rd = g.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, dx = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N], dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x], l = Math.hypot(dx, dy, 2.2);
    nd.data[i * 4] = (0.5 - dx / l * 0.5) * 255; nd.data[i * 4 + 1] = (0.5 - dy / l * 0.5) * 255; nd.data[i * 4 + 2] = (2.2 / l * 0.5 + 0.5) * 255; nd.data[i * 4 + 3] = 255;
    const r = clamp(0.82 + h[i] * 0.09, 0.55, 1) * 255; rd.data[i * 4] = rd.data[i * 4 + 1] = rd.data[i * 4 + 2] = r; rd.data[i * 4 + 3] = 255; }
  g.putImageData(nd, 0, 0); const nor = new THREE.CanvasTexture(c); const c2 = document.createElement('canvas'); c2.width = c2.height = N; c2.getContext('2d').putImageData(rd, 0, 0); const rough = new THREE.CanvasTexture(c2);
  for (const t of [nor, rough]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(11, 11); t.anisotropy = 8; } /* fine grain: a few millimetres, like real finishes */ return { nor, rough }; })();
const GM = (color, metalness, roughness, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, metalness, roughness, normalMap: GTEX.nor, normalScale: new THREE.Vector2(0.18, 0.18), roughnessMap: GTEX.rough, envMapIntensity: 1.35 }, o));
const GMAT = {
  steel: GM(0x3c3f45, 0.9, 0.42), black: GM(0x1b1c1f, 0.55, 0.5), park: GM(0x363830, 0.6, 0.62), poly: GM(0x202124, 0.0, 0.62, { normalScale: new THREE.Vector2(0.32, 0.32) }),
  fde: GM(0x9c8a68, 0.0, 0.7, { normalScale: new THREE.Vector2(0.32, 0.32) }), od: GM(0x4a5038, 0.0, 0.72, { normalScale: new THREE.Vector2(0.32, 0.32) }),
  wood: GM(0x7a4a24, 0.0, 0.5), bakelite: GM(0x5c2412, 0.0, 0.38), brass: GM(0xc9a245, 1.0, 0.3), blued: GM(0x262a31, 0.95, 0.26),
  blade: GM(0xc2c8d0, 1.0, 0.16, { normalScale: new THREE.Vector2(0.15, 0.15) }), leather: GM(0x4a2c18, 0.0, 0.72), gold: GM(0xc9a227, 1.0, 0.24), iron: GM(0x2c2c2f, 0.85, 0.4),
  anod: GM(0x16171a, 0.3, 0.62, { envMapIntensity: 0.7 }), /* #268 optic bodies: matte hard-anodised, not the chrome the gun-metal black read as */
  lens: new THREE.MeshBasicMaterial({ color: 0x4f9adf, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }),
  dot: new THREE.MeshBasicMaterial({ color: 0xff2a2a }), trit: new THREE.MeshBasicMaterial({ color: 0x9cff6a }), red: new THREE.MeshBasicMaterial({ color: 0xff4020 }),
};
/* #192 optic glass and finishes */
const OPT = { clear: new THREE.MeshBasicMaterial({ color: 0x9fc8e0, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }),
  amber: new THREE.MeshBasicMaterial({ color: 0xd8a050, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide }),
  coat: new THREE.MeshStandardMaterial({ color: 0x0c1a24, metalness: 0.95, roughness: 0.06, transparent: true, opacity: 0.22, depthWrite: false, emissive: 0x081a30, emissiveIntensity: 0.35 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x06090c, metalness: 0.8, roughness: 0.1 }), germ: new THREE.MeshStandardMaterial({ color: 0x24202a, metalness: 1, roughness: 0.04, emissive: 0x1a0c22, emissiveIntensity: 0.5 }),
  fibre: new THREE.MeshBasicMaterial({ color: 0xff3a1a }), cera: GM(0x2a2b2a, 0.0, 0.78) };
const KNURL = {}; function knurlGeo(r, h) { const k = r.toFixed(4) + h.toFixed(4); if (KNURL[k]) return KNURL[k]; const n = Math.max(24, Math.round(r * 2600)), geo = new THREE.CylinderGeometry(r, r, h, n, 1);
  const P = geo.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), d = Math.hypot(x, z); if (d < r * 0.99) continue; const a = Math.atan2(z, x), j = Math.round((a + Math.PI) / (2 * Math.PI) * n); if (j % 2) { P.setX(i, x * 0.92); P.setZ(i, z * 0.92); } }
  geo.computeVertexNormals(); return (KNURL[k] = geo); }
/* Edge wear: where the surface normal turns quickly on screen (the softened edges of every machined/moulded part) the finish is rubbed
   through to bare, polished metal (or lighter, scuffed polymer). Screen-space curvature from fwidth(vNormal), so it needs no extra maps. */
function gunWear(m, col, amt, metal) { m.onBeforeCompile = sh => { sh.uniforms.wCol = { value: new THREE.Color(col) }; sh.uniforms.wAmt = { value: amt };
    sh.fragmentShader = 'uniform vec3 wCol; uniform float wAmt;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n  float wEdge = smoothstep(0.2, 0.7, length(fwidth(normalize(vNormal))) * 3.0) * wAmt; diffuseColor.rgb = mix(diffuseColor.rgb, wCol, wEdge);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, 0.24, wEdge);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  metalnessFactor = mix(metalnessFactor, 1.0, wEdge * ' + (metal ? '1.0' : '0.0') + ');'); };
  m.customProgramCacheKey = () => 'gunwear' + col + amt + metal; return m; }
for (const [k, col, amt, metal] of [['black', 0x8a8c90, 0.75, 1], ['park', 0x8e8e86, 0.7, 1], ['blued', 0x9a9ea6, 0.6, 1], ['steel', 0xb8bcc2, 0.5, 1], ['iron', 0x8c8c90, 0.6, 1], ['poly', 0x4a4b50, 0.55, 0], ['fde', 0xc2b494, 0.5, 0], ['od', 0x707858, 0.5, 0]]) gunWear(GMAT[k], col, amt, metal);
/* unit box with softened normals: highlights roll over the edges like machined / moulded parts instead of hard facets */
const _gBox = (() => { const g = new THREE.BoxGeometry(1, 1, 1, 2, 2, 2), p = g.attributes.position, n = g.attributes.normal, v = new V3(), f = new V3();
  for (let i = 0; i < p.count; i++) { v.set(p.getX(i), p.getY(i), p.getZ(i)); f.set(n.getX(i), n.getY(i), n.getZ(i)); const e = Math.min(1, (Math.abs(v.x) + Math.abs(v.y) + Math.abs(v.z) - 0.5) / 1.0); f.addScaledVector(v.normalize(), 0.55 * e).normalize(); n.setXYZ(i, f.x, f.y, f.z); }
  return g; })();
/* Sleeve fabric at real scale: the texture spans ~25 cm of cloth (one turn round the forearm), so the 1991 desert pattern's blotches
   are a few centimetres across, with dark 'chocolate chip' rocks, a woven grain and soft creases running round the arm. */
function sleeveFabric() { const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), R = seeded(2211);
  const wrap = (fn, x, y, r) => { for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) if (x + dx > -r && x + dx < N + r && y + dy > -r && y + dy < N + r) fn(x + dx, y + dy); };
  g.fillStyle = '#cdb98f'; g.fillRect(0, 0, N, N);
  for (const [col, n, r0, r1] of [['#b29a6e', 26, 30, 60], ['#9a7f58', 22, 22, 46], ['#d9c9a2', 16, 18, 36]]) for (let i = 0; i < n; i++) { const x = R() * N, y = R() * N, r = r0 + R() * (r1 - r0), rot = R() * 3;
    wrap((X, Y) => { g.fillStyle = col; g.beginPath(); for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283, rr = r * (0.6 + R() * 0.5); g.lineTo(X + Math.cos(a + rot) * rr * 1.4, Y + Math.sin(a + rot) * rr * 0.8); } g.fill(); }, x, y, r1 * 1.5); }
  for (let i = 0; i < 70; i++) { const x = R() * N, y = R() * N; wrap((X, Y) => { g.fillStyle = 'rgba(52,40,30,0.92)'; for (let k = 0; k < 3; k++) { g.beginPath(); g.ellipse(X + (R() - 0.5) * 10, Y + (R() - 0.5) * 8, 2 + R() * 3, 1.5 + R() * 2.5, R() * 3, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(238,230,210,0.95)'; g.beginPath(); g.ellipse(X + 4, Y - 3, 1.5 + R() * 2, 1.2 + R() * 1.6, R() * 3, 0, 7); g.fill(); }, x, y, 14); }
  const id = g.getImageData(0, 0, N, N), d = id.data; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4, w = 1 + ((((x >> 1) + (y >> 1)) & 1) ? 0.05 : -0.05), crease = 1 - 0.13 * Math.pow(Math.max(0, Math.sin(y / N * 6.283 * 4 + Math.sin(x / N * 6.283) * 1.2)), 6), n = (Math.random() - 0.5) * 12;
    for (let k = 0; k < 3; k++) d[i + k] = Math.max(0, Math.min(255, d[i + k] * w * crease + n)); }
  g.putImageData(id, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 1.8); t.anisotropy = 8; return t; }
const gloveMat = new THREE.MeshStandardMaterial({ color: 0x2b2b2a, roughness: 0.78, metalness: 0, normalMap: GTEX.nor, normalScale: new THREE.Vector2(0.9, 0.9) }), sleeveMat = new THREE.MeshStandardMaterial({ map: sleeveFabric(), color: 0xa89a7c, roughness: 0.92, metalness: 0, normalMap: GTEX.nor, normalScale: new THREE.Vector2(1.2, 1.2) }), cuffMat = new THREE.MeshStandardMaterial({ color: 0x6f6650, roughness: 0.95 });

/* First-person hands: a palm, four three-jointed fingers and a thumb that really wrap around a grip axis, merged into one mesh per hand. */
const _hSph = new THREE.SphereGeometry(1, 14, 10).toNonIndexed(), _hCyl = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).toNonIndexed(), _hBox = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
function mergeParts(list) { let n = 0; for (const [geo] of list) n += geo.attributes.position.count; const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0; const nm = new THREE.Matrix3(), v = new V3();
  for (const [geo, m] of list) { nm.getNormalMatrix(m); const P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv;
    for (let i = 0; i < P.count; i++, o++) { v.fromBufferAttribute(P, i).applyMatrix4(m); pos.set([v.x, v.y, v.z], o * 3); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor.set([v.x, v.y, v.z], o * 3); uv.set([U.getX(i), U.getY(i)], o * 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.computeBoundingSphere(); return g; }
const _hQ = new THREE.Quaternion(), _hY = new V3(0, 1, 0), _padMat = new THREE.MeshStandardMaterial({ color: 0x18191b, roughness: 0.55, metalness: 0 }); /* moulded rubber knuckle armour */
function handMesh(C, A, P, r, sgn, opt = {}) { // C grip centre, A grip axis, P palm side (from the axis), r grip radius, sgn which way the fingers curl
  A = A.clone().normalize(); P = P.clone().addScaledVector(A, -P.dot(A)).normalize(); const Q = new V3().crossVectors(P, A).normalize().multiplyScalar(sgn), L = [], pad = [];
  const at = (th, al, rr) => C.clone().addScaledVector(A, al).addScaledVector(P, Math.cos(th) * rr).addScaledVector(Q, Math.sin(th) * rr);
  const sph = (p, rad, out = L) => out.push([_hSph, new THREE.Matrix4().compose(p, _hQ.identity(), new V3(rad, rad, rad))]);
  const seg = (a, b, ra, rb, out = L) => { const d = new V3().subVectors(b, a), len = d.length(); out.push([_hCyl, new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(_hY, d.normalize()), new V3((ra + rb) / 2, len, (ra + rb) / 2))]); };
  const box = (c, sx, sy, sz, out = L) => { const m = new THREE.Matrix4().makeBasis(Q, A, P); m.scale(new V3(sx, sy, sz)); m.setPosition(c); out.push([_hBox, m]); };
  const ell = (c, sx, sy, sz, out = L) => { const m = new THREE.Matrix4().makeBasis(Q, A, P); m.scale(new V3(sx / 2, sy / 2, sz / 2)); m.setPosition(c); out.push([_hSph, m]); }; /* rounded: a box palm read as a hard slab from the eye */
  const fr = 0.0085; /* finger radius at the knuckle */
  ell(at(0, 0, r + 0.012).addScaledVector(Q, -0.012), 0.066, 0.09, 0.03); ell(at(0.4, 0.02, r + 0.008), 0.04, 0.05, 0.022); /* palm + heel of the hand, rounded */
  ell(at(0, 0, r + 0.024).addScaledVector(Q, -0.012), 0.048, 0.066, 0.01, pad); /* back-of-hand armour, moulded */
  const fingers = [[-0.029, 1.0, 1.0], [-0.0095, 1.06, 1.08], [0.0095, 1.02, 1.04], [0.028, 0.86, 0.9]]; /* [along axis, length, curl] index → little */
  fingers.forEach(([al, ln, cu], i) => { const trig = i === 0 && opt.trigger; const rr = r + fr * 0.9, a0 = 0.48, steps = trig ? [0.62, 0.42, 0.3] : [0.95, 0.72, 0.55].map(x => x * cu);
    let th = a0, p = at(th, al, rr), rad = fr; sph(p, rad); sph(p.clone().addScaledVector(P, 0.003), rad * 0.85, pad); /* knuckle */
    for (let k = 0; k < 3; k++) { th += steps[k] * ln; const q = trig && k > 0 ? at(th, al - 0.006, rr + 0.004) : at(th, al, rr); /* the trigger finger rests straighter, lifted off the grip */ const r2 = rad * 0.9; seg(p, q, rad, r2); sph(q, r2); p = q; rad = r2; } });
  { let th = -0.35, al = opt.thumbAl !== undefined ? opt.thumbAl : -0.036, rr = r + fr, p = at(th, al, rr + 0.004), rad = fr * 1.12; sph(p, rad * 1.25); /* thumb base: the fleshy pad */
    for (const st of [-0.75, -0.6, -0.5]) { th += st * (opt.thumbCurl || 1); const q = at(th, al - 0.004, rr); seg(p, q, rad, rad * 0.9); rad *= 0.9; sph(q, rad); p = q; } }
  const m = new THREE.Mesh(mergeParts(L), gloveMat), pm = new THREE.Mesh(mergeParts(pad), _padMat); m.castShadow = pm.castShadow = false; return [m, pm]; }

/* real gun models (CC0, models/guns/): loaded in the background; until one arrives that gun is built procedurally, then the viewmodels are rebuilt */
const GUNMDL = {}, GUNMDL_FILES = { m4: 'models/guns/m4a1.glb', lever: 'models/guns/lever.glb', deagle: 'models/guns/deagle.glb', lee: 'models/guns/lee.glb', akm: 'models/guns/akm.glb', pistol: 'models/guns/pistol.glb', revolver: 'models/guns/revolver.glb', db: 'models/guns/doublebarrel.glb' };
function gunModelsLoad() { if (!window.BP_GLTF || gunModelsLoad.on) return; gunModelsLoad.on = true;
  for (const [k, f] of Object.entries(GUNMDL_FILES)) window.BP_GLTF.load(f + '?v=3', gl => { gl.scene.traverse(o => { if (o.isMesh && o.material) { const m = o.material; m.envMapIntensity = 1.35;
      /* the scanned/hand-made models arrive matte and flat: give dark finishes a real gun-metal response, the shared machining micro-surface
         and the same curvature edge wear as the procedural guns, so rails, receivers and furniture separate under light */
      if (m.isMeshStandardMaterial && !m.transparent) { const hsl = {}; m.color.getHSL(hsl); const lum = m.map ? 0.3 : hsl.l, metalLike = (m.metalness || 0) > 0.3 || lum < 0.18;
        if (!m.normalMap) { m.normalMap = GTEX.nor; m.normalScale = new THREE.Vector2(0.14, 0.14); }
        if (metalLike) { m.metalness = Math.max(m.metalness || 0, 0.55); m.roughness = clamp(m.roughness !== undefined ? m.roughness : 0.5, 0.32, 0.6); if (!m.roughnessMap) m.roughnessMap = GTEX.rough; }
        if (!m.onBeforeCompile || m.onBeforeCompile === THREE.Material.prototype.onBeforeCompile) gunWear(m, metalLike ? 0x9a9ea4 : 0x8a7a60, metalLike ? 0.55 : 0.35, metalLike ? 1 : 0); } } }); if (k === 'lee') { gl.scene.updateMatrixWorld(true); const v = new THREE.Vector3(); gl.scene.traverse(o => { if (!o.isMesh) return; const G = o.geometry, P = G.attributes.position, I = G.index ? G.index.array : Array.from({ length: P.count }, (_, i) => i), keep = []; /* drop the stray cartridge floating under the fore-end (measured in model space) */
      for (let t = 0; t < I.length; t += 3) { let cx = 0, cy = 0; for (let j = 0; j < 3; j++) { v.fromBufferAttribute(P, I[t + j]).applyMatrix4(o.matrixWorld); cx += v.x; cy += v.y; } cx /= 3; cy /= 3; if (!(cx > -60 && cx < 20 && cy < 2 && cy > -16)) keep.push(I[t], I[t + 1], I[t + 2]); } G.setIndex(keep); }); }
    if (k === 'pistol') { gl.scene.updateMatrixWorld(true); const drop = []; gl.scene.traverse(o => { if (o.isMesh && /Magazine/.test(o.name)) { const c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()); if (Math.abs(c.z) > 0.05) drop.push(o); } }); for (const o of drop) o.parent.remove(o); } /* the spare magazine lying beside the gun */
    if (k === 'pistol' || k === 'revolver') { const seen = new Set(), mul = k === 'pistol' ? 0.05 : 0.14; /* #227 the revolver's chrome read as glowing white in first person too: darker stainless */ gl.scene.traverse(o => { if (!o.isMesh) return; for (const m of [].concat(o.material)) { if (!m || seen.has(m) || !m.color) continue; seen.add(m); const hsl = {}; m.color.getHSL(hsl); if (hsl.s < 0.2 && hsl.l > 0.3) { m.color.multiplyScalar(mul); /* linear space: 0.05 reads ~25% grey on screen */ m.roughness = Math.max(m.roughness || 0, 0.45); } } }); } /* #214 the service pistol's stainless slide/frame read as chrome: give it a black nitride finish like a CoD sidearm */
    if (k === 'akm') { gl.scene.updateMatrixWorld(true); const meshes = []; gl.scene.traverse(o => { if (o.isMesh) meshes.push(o); }); const v = new THREE.Vector3(); /* split the magazine (the only geometry below the receiver ahead of the trigger guard) into its own mesh */
      for (const o of meshes) { const G = o.geometry, P = G.attributes.position, I = G.index ? G.index.array : Array.from({ length: P.count }, (_, i) => i), body = [], mag = [];
        for (let t = 0; t < I.length; t += 3) { let cy = 0, cz = 0; for (let j = 0; j < 3; j++) { v.fromBufferAttribute(P, I[t + j]).applyMatrix4(o.matrixWorld); cy += v.y; cz += v.z; } cy /= 3; cz /= 3; (cy < -0.035 && cz < 0.04 && cz > -0.16 ? mag : body).push(I[t], I[t + 1], I[t + 2]); }
        if (!mag.length) continue; const mg = G.clone(); mg.setIndex(mag); G.setIndex(body); const mm = new THREE.Mesh(mg, o.material); mm.name = 'Magazine'; mm.position.copy(o.position); mm.quaternion.copy(o.quaternion); mm.scale.copy(o.scale); o.parent.add(mm); } }
    if (k === 'revolver') { gl.scene.updateMatrixWorld(true); const by = n => { let r = null; gl.scene.traverse(o => { if (o.name === n) r = o; }); return r; }, fr = by('REV_Frame'), cy = by('REV_Cylinder');
      if (fr && cy) { const fz = new THREE.Box3().setFromObject(fr).getCenter(new V3()).z, cz = new THREE.Box3().setFromObject(cy).getCenter(new V3()).z, dz = fz - cz; /* the model ships with the cylinder swung out: close it into the frame window */
        for (const n of ['REV_Cylinder', 'LOW_CHamberLock', 'LOW_CHamberRotate']) { const o = by(n); if (!o) continue; const wp = o.getWorldPosition(new V3()); wp.z += n === 'LOW_CHamberRotate' ? dz * 0.55 : dz; o.position.copy(o.parent.worldToLocal(wp)); } gl.scene.updateMatrixWorld(true); } }
    GUNMDL[k] = gl.scene;
    try { if (typeof rebuildViewmodels === 'function' && vmModels && vmModels.length) rebuildViewmodels(); refreshCharGuns(); } catch (e) { console.warn('gun model rebuild', e); } }, undefined, e => console.warn('gun model failed', f, e)); }
/* Sketchfab gun models (CC-BY, credited in models/guns/CREDITS.md): normalised once at load — barrel along z with the muzzle at -z, up = +y,
   length 1, bore at y = 0 — so buildGun can drop any of them over the procedural layout (which still supplies hands, sights and muzzle point). */
const SFGUN = {}, SFGUN_IDS = ['smg', 'mp5', 'ump', 'vector', 'p90', 'mini', 'lmg', 'mg', 'rpk', 'shotgun', 'autoshotgun', 'slug', 'sniper', 'fifty', 'dmr', 'semi', 'scar', 'grau', 'burst', 'blackout', 'bullpup', 'krig', 'mpistol', 'rpg'];
const SF_OWN_OPTIC = {}, SF_OPTIC_NAMES = { krig: /^Cube_Material0/ }; /* sight parts the geometric test can't separate */ /* models that come with their own scope: the procedural one stays hidden */
function sfNormalise(root, sfid) { root.userData.sfid = sfid;
  root.updateMatrixWorld(true); const pts = [], v = new V3(); root.traverse(o => { if (!o.isMesh) return; const P = o.geometry.attributes.position, st = Math.max(1, Math.floor(P.count / 4000)); for (let i = 0; i < P.count; i += st) pts.push(v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld).clone()); });
  const bb = new THREE.Box3().setFromPoints(pts), sz = bb.getSize(new V3()), ax = [0, 1, 2].sort((a, b) => sz.getComponent(b) - sz.getComponent(a)), unit = i => new V3(i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0);
  let eL = unit(ax[0]), eV = unit(ax[1]), eS = new V3().crossVectors(eV, eL); /* right-handed: side × ... */
  const toLocal = new THREE.Matrix4().makeBasis(eS, eV, eL).invert(), c = bb.getCenter(new V3());
  let P2 = pts.map(p => p.clone().sub(c).applyMatrix4(toLocal)); const ends = sgn => { const zs = P2.map(p => p.z), zmin = Math.min(...zs), zmax = Math.max(...zs), L = zmax - zmin, sel = P2.filter(p => sgn < 0 ? p.z < zmin + L * 0.07 : p.z > zmax - L * 0.07), ys = sel.map(p => p.y); return { h: Math.max(...ys) - Math.min(...ys), y: ys.reduce((a, b) => a + b, 0) / Math.max(1, ys.length) }; };
  let flipZ = ends(1).h < ends(-1).h; /* the muzzle end is the thin one */ if (flipZ) P2 = P2.map(p => new V3(-p.x, p.y, -p.z));
  const ys = P2.map(p => p.y), yc = (Math.max(...ys) + Math.min(...ys)) / 2, flipY = ends(-1).y < yc; if (flipY) P2 = P2.map(p => new V3(-p.x, -p.y, p.z)); /* barrel sits high, grip and magazine hang low */
  const zs = P2.map(p => p.z), zmin = Math.min(...zs), zmax = Math.max(...zs), L = zmax - zmin, bore = ends(-1).y, fr = P2.filter(p => p.z < zmin + L * 0.06), xc = fr.reduce((a, p) => a + p.x, 0) / Math.max(1, fr.length); /* centre on the barrel, not the bounding box: belts, bipods and charging handles stick out sideways */
  const top = Math.max(...P2.filter(p => p.z > zmin + L * 0.25 && p.z < zmin + L * 0.75).map(p => p.y)); /* highest point over the middle of the gun: the sight line */
  const T = new THREE.Matrix4().makeScale(1 / L, 1 / L, 1 / L).multiply(new THREE.Matrix4().makeTranslation(-xc, -bore, -(zmin + zmax) / 2)).multiply(new THREE.Matrix4().makeScale(flipZ !== flipY ? -1 : 1, flipY ? -1 : 1, flipZ ? -1 : 1)).multiply(toLocal).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z));
  const g = new THREE.Group(), inner = new THREE.Group(); inner.matrixAutoUpdate = false; inner.matrix.copy(T); inner.add(root); g.add(inner); g.updateMatrixWorld(true);
  /* strip built-in optics (red dots, scopes): separate parts sitting wholly above the receiver and short along the gun. Our own see-through
     attachments take their place, so every gun works the same with the optic add-ons and ADS is never blocked by an opaque scope body */
  const topProfile = () => { const vp = [], w = new V3(); g.updateMatrixWorld(true); g.traverse(o => { if (!o.isMesh) return; const Pa = o.geometry.attributes.position, st = Math.max(1, Math.floor(Pa.count / 3000)); for (let i = 0; i < Pa.count; i += st) vp.push(w.fromBufferAttribute(Pa, i).applyMatrix4(o.matrixWorld).clone()); });
    const sl = {}; for (const q of vp) { const k = Math.round(q.z * 50); if (Math.abs(q.x) < 0.03) sl[k] = Math.max(sl[k] === undefined ? -9 : sl[k], q.y); } return (z0, z1) => Object.keys(sl).filter(k => k / 50 >= z0 && k / 50 <= z1).map(k => sl[k]).sort((a, b) => a - b); };
  const pre = topProfile()(-0.15, 0.25), rail0 = pre.length ? pre[Math.floor(pre.length * 0.3)] : 0.04; /* receiver top, before stripping: low percentile so optics don't lift it */
  let hasOptic = false; const kill = [], zone = new THREE.Box3(), extra = SF_OPTIC_NAMES[root.userData.sfid];
  g.traverse(o => { if (!o.isMesh) return; const b = new THREE.Box3().setFromObject(o), zx = b.max.z - b.min.z, xx = b.max.x - b.min.x, yy = b.max.y - b.min.y;
    if ((zx < 0.35 && xx > 0.022 && yy > 0.02 && b.max.y > rail0 + 0.028 && b.min.y > rail0 - 0.02) || (extra && extra.test(o.name))) { kill.push(o); zone.union(b); } }); /* bulky sight bodies; thin iron-sight posts stay */
  if (kill.length) { zone.expandByScalar(0.006); g.traverse(o => { if (o.isMesh && !kill.includes(o)) { const b = new THREE.Box3().setFromObject(o); if (zone.containsBox(b)) kill.push(o); } }); } /* bits of the same sight (lens rings, knobs) */
  for (const o of kill) { o.parent.remove(o); hasOptic = true; }
  const vp = [], w = new V3(); g.updateMatrixWorld(true); g.traverse(o => { if (!o.isMesh) return; const Pa = o.geometry.attributes.position, st = Math.max(1, Math.floor(Pa.count / 3000)); for (let i = 0; i < Pa.count; i += st) vp.push(w.fromBufferAttribute(Pa, i).applyMatrix4(o.matrixWorld).clone()); });
  const slices = {}; for (const q of vp) { const k = Math.round(q.z * 50); if (Math.abs(q.x) < 0.03) slices[k] = Math.max(slices[k] === undefined ? -9 : slices[k], q.y); } /* top profile along the centreline */
  const prof = (z0, z1) => Object.keys(slices).filter(k => k / 50 >= z0 && k / 50 <= z1).map(k => slices[k]).sort((a, b) => a - b);
  const rp = prof(-0.12, 0.22), fp = prof(-0.45, -0.12);
  g.userData.rail = rp.length ? rp[Math.floor(rp.length * 0.5)] : 0.05; /* median top of receiver/rail: ignores narrow sight posts */
  const sp = prof(-0.45, 0.3); g.userData.front = Math.max(fp.length ? fp[fp.length - 1] : g.userData.rail, sp.length ? sp[sp.length - 1] : 0); /* top of the sights, front post or rear aperture, whichever stands taller: the eye sits on it, never inside a sight */
  g.userData.hasOptic = hasOptic; g.userData.sightTop = Math.max(g.userData.front, g.userData.rail); return g; }
function gunMatTreat(scene) { scene.traverse(o => { if (o.isMesh && o.material) { const m = o.material; m.envMapIntensity = 1.35; o.castShadow = true;
    if (m.isMeshStandardMaterial && !m.transparent) { const hsl = {}; m.color.getHSL(hsl); const lum = m.map ? 0.3 : hsl.l, metalLike = (m.metalness || 0) > 0.3 || lum < 0.18;
      if (!m.normalMap) { m.normalMap = GTEX.nor; m.normalScale = new THREE.Vector2(0.14, 0.14); } if (metalLike) { m.metalness = Math.max(m.metalness || 0, 0.55); m.roughness = clamp(m.roughness !== undefined ? m.roughness : 0.5, 0.32, 0.6); if (!m.roughnessMap) m.roughnessMap = GTEX.rough; }
      if (!m.onBeforeCompile || m.onBeforeCompile === THREE.Material.prototype.onBeforeCompile) gunWear(m, metalLike ? 0x9a9ea4 : 0x8a7a60, metalLike ? 0.55 : 0.35, metalLike ? 1 : 0); } } }); }
/* #173 characters (bots, online players, your third-person body, menu models) built before a real gun model streamed in were stuck with
   the procedural stand-in for the whole match: swap their guns for the real thing as soon as it arrives */
function refreshCharGuns() { try { const list = [...(typeof enemies !== 'undefined' ? enemies : []), ...(typeof remoteList !== 'undefined' ? remoteList : [])]; if (typeof avatar !== 'undefined' && avatar) list.push(avatar);
    for (const o of list) if (o && o.gunHolder && o.weaponId && !o.dead) { const id = o.weaponId; o.weaponId = null; try { setCharWeapon(o, id); } catch (e) { o.weaponId = id; } } } catch (e) {} }
function sfGunsLoad() { if (!window.BP_GLTF || sfGunsLoad.on) return; sfGunsLoad.on = true; let pending = 0, t = null;
  for (const id of SFGUN_IDS) window.BP_GLTF.load('models/guns/sf/' + id + '.glb?v=1', gl => { try { gunMatTreat(gl.scene); if (id === 'smg') gl.scene.traverse(o => { if (o.isMesh && o.material && o.material.name === 'Material.008') o.material.color.setHex(0x2c2c2d); }); /* #271 the compact SMG's upper receiver was a light grey that read silver: black like the rest */ if (id === 'dmr') gl.scene.traverse(o => { const m = o.isMesh && o.material; if (!m || m.map || !m.color) return; if (m.name === 'Material') { m.color.setHex(0x26272a); m.roughness = 0.7; } m.metalness = Math.min(m.metalness, 0.25); }); /* #269 the EBR is all untextured parts: the gun-metal treatment read silver and the light-grey chassis white — black anodised and polymer like the real one */ SFGUN[id] = sfNormalise(gl.scene, id); } catch (e) { console.warn('sf gun', id, e); }
    clearTimeout(t); t = setTimeout(() => { try { if (typeof rebuildViewmodels === 'function' && vmModels && vmModels.length) rebuildViewmodels(); refreshCharGuns(); } catch (e) {} }, 300); }, undefined, e => console.warn('sf gun failed', id, e)); }
addEventListener('bp-gltf', gunModelsLoad); setTimeout(gunModelsLoad, 0); addEventListener('bp-gltf', sfGunsLoad); setTimeout(sfGunsLoad, 0);
// Build a weapon. Coordinates: x = forward along the bore (metres), y = up. Converted to three.js (-z forward).
/* every AR-family rifle built to its own pattern, so no two look alike: handguard, stock, magazine, barrel length, sights */
const RIFLEV = { semi: { hgE: 0.5, bE: 0.76, hg: 'round', stock: 'a2', mag: 'straight', finish: 'wood' }, scar: { hgE: 0.47, bE: 0.62, hg: 'quad', stock: 'fold', mag: 'straight' }, grau: { hgE: 0.53, bE: 0.68 }, burst: { hgE: 0.36, bE: 0.6, hg: 'round', carry: 1, stock: 'a2' },
  blackout: { hgE: 0.3, bE: 0.36, can: 1, stock: 'pdw' }, bullpup: { hgE: 0.34, bE: 0.46, hg: 'quad', stock: 'pdw', mag: 'drum' } };
/* Sketchfab guns are one solid mesh: cut the magazine out (the triangles below the receiver in the procedural magazine's zone)
   so reloads really drop and seat it. Cached per gun + magazine attachment; tube/top/belt-fed guns keep their mesh. */
const SF_NOMAG = { p90: 1, shotgun: 1, slug: 1, rpg: 1, mg: 1, lmg: 1 }, SFSPLIT = {};
function sfSplitMag(id, att, parts, g, m, my) {
  if (SF_NOMAG[id] || !parts.mag) return; const mb = new THREE.Box3().setFromObject(parts.mag); if (mb.isEmpty()) return;
  const key = id + '|' + (att && att.mag || '') + '|' + m.scale.x.toFixed(4) + '|' + m.position.z.toFixed(4); g.updateMatrixWorld(true); m.updateMatrixWorld(true);
  let C = SFSPLIT[key];
  if (!C) { C = SFSPLIT[key] = []; const gi = new THREE.Matrix4().copy(g.matrixWorld).invert(), hz = (mb.min.z + mb.max.z) / 2, L = m.scale.x, v = new V3();
    /* 1. every triangle in gun space, welded into islands (a magazine is its own piece of geometry even inside one mesh) */
    const T = [], par = [], find = a => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; }, weld = new Map(); let idx = 0;
    m.traverse(o => { const k = idx++; if (!o.isMesh || !o.geometry.attributes.position || Object.values(o.geometry.attributes).some(A => A.isInterleavedBufferAttribute)) return;
      const rel = new THREE.Matrix4().multiplyMatrices(gi, o.matrixWorld), geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, P = geo.attributes.position;
      for (let t = 0; t < P.count / 3; t++) { const ti = T.length, vs = []; par.push(ti);
        for (let q = 0; q < 3; q++) { v.fromBufferAttribute(P, 3 * t + q).applyMatrix4(rel); vs.push(v.x, v.y, v.z); const wk = Math.round(v.x * 4000) + ',' + Math.round(v.y * 4000) + ',' + Math.round(v.z * 4000), w = weld.get(wk); if (w === undefined) weld.set(wk, ti); else { const a = find(w), b = find(ti); if (a !== b) par[a] = b; } }
        T.push({ k, t, geo, rel, vs }); } });
    /* 2. islands: bounding boxes */
    const isl = new Map(); T.forEach((tr, ti) => { const r = find(ti); let I = isl.get(r); if (!I) isl.set(r, I = { b: new THREE.Box3(), n: 0, tris: [] }); for (let q = 0; q < 9; q += 3) I.b.expandByPoint(v.set(tr.vs[q], tr.vs[q + 1], tr.vs[q + 2])); I.n++; I.tris.push(ti); });
    /* 3. the magazine: a tall island hanging below the bore, nearest to where the procedural magazine sits */
    let best = null, bs = 1e9; for (const I of isl.values()) { const b = I.b, h = b.max.y - b.min.y, zc = (b.min.z + b.max.z) / 2, xc = (b.min.x + b.max.x) / 2, dz = b.max.z - b.min.z;
      if (b.max.y > my - 0.004 || h < 0.045 || Math.abs(xc) > 0.03 || dz > 0.22 * L / 0.75 || b.min.y > my - 0.06 || I.n < 8) continue; const sc = Math.abs(zc - hz); if (sc < bs && sc < 0.2) { bs = sc; best = I; } }
    if (best) { const box = best.b.clone().expandByScalar(0.006), pick = new Set(); for (const I of isl.values()) if (I === best || (box.containsBox(I.b))) I.tris.forEach(t => pick.add(t));
      const per = new Map(); T.forEach((tr, ti) => { let e = per.get(tr.k); if (!e) per.set(tr.k, e = { k: tr.k, geo: tr.geo, rel: tr.rel, keepT: [], magT: [] }); (pick.has(ti) ? e.magT : e.keepT).push(tr.t); });
      const sub = (geo, ts) => { const G2 = new THREE.BufferGeometry(); for (const n in geo.attributes) { const A = geo.attributes[n], sz = A.itemSize, arr = new A.array.constructor(ts.length * 3 * sz); ts.forEach((t, i) => arr.set(A.array.subarray(t * 3 * sz, t * 3 * sz + 3 * sz), i * 3 * sz)); G2.setAttribute(n, new THREE.BufferAttribute(arr, sz, A.normalized)); } G2.computeBoundingSphere(); return G2; };
      for (const e of per.values()) if (e.magT.length) C.push({ k: e.k, keep: sub(e.geo, e.keepT), mag: sub(e.geo, e.magT), rel: e.rel }); } }
  if (!C.length) return; const MG = new THREE.Group(), byK = {}; for (const e of C) byK[e.k] = e; let idx = 0;
  m.traverse(o => { const e = byK[idx++]; if (!e) return; o.geometry = e.keep; const mm = new THREE.Mesh(e.mag, o.material); e.rel.decompose(mm.position, mm.quaternion, mm.scale); mm.castShadow = o.castShadow; mm.receiveShadow = o.receiveShadow; MG.add(mm); });
  g.add(MG); parts.mag = MG; parts.sfMag = true;
}
/* LMG ammo belt: brass rounds on dark links hanging from the feed tray into the box; it tugs forward every shot and the last rounds run out of it at the end of the box */
/* #185 the licensed pump guns are one solid mesh: cut the forend (every triangle inside the procedural pump's box) into its own piece so it
   racks back and forward after each shot. Cached per gun + scale. */
const SFPUMP = {};
function sfSplitPump(id, parts, g, m) { if (!(id === 'shotgun' || id === 'slug') || !parts.pump) return; g.updateMatrixWorld(true); m.updateMatrixWorld(true);
  const gi = new THREE.Matrix4().copy(g.matrixWorld).invert(), pb = new THREE.Box3().setFromObject(parts.pump).applyMatrix4(gi); if (pb.isEmpty()) return; pb.min.x -= 0.012; pb.max.x += 0.012; pb.min.y -= 0.012; pb.max.y += 0.004; pb.min.z -= 0.01; pb.max.z += 0.01;
  const key = id + '|' + m.scale.x.toFixed(4) + '|' + m.position.z.toFixed(4); let C = SFPUMP[key];
  if (!C) { C = SFPUMP[key] = []; let idx = 0; const v = new V3();
    m.traverse(o => { const k = idx++; if (!o.isMesh || !o.geometry.attributes.position || Object.values(o.geometry.attributes).some(A => A.isInterleavedBufferAttribute)) return;
      const rel = new THREE.Matrix4().multiplyMatrices(gi, o.matrixWorld), geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, P = geo.attributes.position, keepT = [], pumpT = [];
      for (let t = 0; t < P.count / 3; t++) { let inside = true; for (let q = 0; q < 3 && inside; q++) { v.fromBufferAttribute(P, 3 * t + q).applyMatrix4(rel); if (!pb.containsPoint(v)) inside = false; } (inside ? pumpT : keepT).push(t); }
      if (!pumpT.length || pumpT.length > P.count / 3 * 0.6) return;
      const sub = ts => { const G2 = new THREE.BufferGeometry(); for (const n in geo.attributes) { const A = geo.attributes[n], sz = A.itemSize, arr = new A.array.constructor(ts.length * 3 * sz); ts.forEach((t, i) => arr.set(A.array.subarray(t * 3 * sz, t * 3 * sz + 3 * sz), i * 3 * sz)); G2.setAttribute(n, new THREE.BufferAttribute(arr, sz, A.normalized)); } G2.computeBoundingSphere(); return G2; };
      C.push({ k, keep: sub(keepT), pump: sub(pumpT), rel }); }); }
  if (!C.length) return; const PG = new THREE.Group(), byK = {}; for (const e of C) byK[e.k] = e; let idx = 0;
  m.traverse(o => { const e = byK[idx++]; if (!e) return; o.geometry = e.keep; const mm = new THREE.Mesh(e.pump, o.material); e.rel.decompose(mm.position, mm.quaternion, mm.scale); mm.castShadow = o.castShadow; mm.receiveShadow = o.receiveShadow; PG.add(mm); });
  PG.name = 'pumpSF'; g.add(PG); parts.pump = PG; }
function lmgBelt(parts, g) { if (!parts.mag) return; const mb = new THREE.Box3().setFromObject(parts.mag); if (mb.isEmpty()) return; g.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(g.matrixWorld).invert(); mb.applyMatrix4(inv);
  { const sz = mb.getSize(new V3()); if (sz.x < 0.035 || sz.y > sz.z * 1.9) return; } /* box-fed only: curved stick and drum mags get no belt */
  const N = 9, brass = new THREE.MeshStandardMaterial({ color: 0xc89a48, metalness: 0.85, roughness: 0.32 }), link = new THREE.MeshStandardMaterial({ color: 0x1c1c1c, metalness: 0.6, roughness: 0.5 }), len = Math.min(0.055, (mb.max.z - mb.min.z) * 0.6);
  const rg = new THREE.CylinderGeometry(0.0055, 0.0062, len, 8); rg.rotateX(Math.PI / 2); const tg = new THREE.ConeGeometry(0.0055, 0.014, 8); tg.rotateX(-Math.PI / 2); tg.translate(0, 0, -len / 2 - 0.007); const lg = new THREE.BoxGeometry(0.004, 0.012, len * 0.5);
  const B = new THREE.Group(), rounds = []; for (let i = 0; i < N; i++) { const r = new THREE.Group(); r.add(new THREE.Mesh(rg, brass), new THREE.Mesh(tg, brass)); const l = new THREE.Mesh(lg, link); l.position.x = 0.0065; r.add(l); r.traverse(o => { if (o.isMesh) o.renderOrder = 1; }); B.add(r); rounds.push(r); }
  const zc = (mb.min.z + mb.max.z) / 2, p0 = new V3(-0.004, mb.max.y + 0.026, zc), p2 = new V3(mb.min.x - 0.012, mb.max.y - 0.004, zc), p1 = new V3(p2.x - 0.004, p0.y + 0.004, zc); /* feed tray → curls out left → down into the box */
  B.userData = { rounds, curve: new THREE.QuadraticBezierCurve3(p0, p1, p2), step: 0.0125, tug: 0, last: -1 }; g.add(B); parts.belt = B; }
function beltTick(m, dt, mag) { const B = m.belt, U = B.userData; if (U.last >= 0 && mag < U.last) U.tug = 1; U.last = mag; U.tug = Math.max(0, U.tug - dt * 14);
  const L = U.curve.getLength(), sway = Math.sin(performance.now() / 260) * 0.002;
  U.rounds.forEach((r, i) => { const vis = i < mag; r.visible = vis; if (!vis) return; const t = clamp(((i + U.tug) * U.step) / L, 0, 1), p = U.curve.getPointAt(t); r.position.copy(p); r.position.x += sway * i * 0.4; r.rotation.z = -t * 1.2; }); }
const CLEARSY = {};
function clearSight(g, y0, key, arm) { if (CLEARSY[key] !== undefined) return y0 + CLEARSY[key]; g.updateMatrixWorld(true); const list = [];
  g.traverse(o => { if (!o.isMesh || o.isSkinnedMesh || !o.material || arm.has(o.material) || (o.parent && o.parent.userData.hand)) return; for (let q = o; q; q = q.parent) if (!q.visible) return;
    const m = o.material; if (m.transparent && (m.opacity === undefined || m.opacity < 0.9) || m.blending === THREE.AdditiveBlending || (m.map && m.map.isRenderTargetTexture)) return; list.push(o); });
  const rc = new THREE.Raycaster(), o = new V3(), d = new V3(0, 0, -1); rc.far = 4;
  const blocked = y => { for (const [dx, dy] of [[0, 0], [-0.0007, 0], [0.0007, 0], [0, 0.0007]]) { o.set(dx, y + dy, 1.5); rc.set(o, d); if (rc.intersectObjects(list, false).length) return true; } return false; };
  let add = 0; if (blocked(y0)) { add = null; for (let k = 1; k <= 60; k++) if (!blocked(y0 + k * 0.0006)) { add = k * 0.0006 + 0.0004; break; } if (add === null) add = 0; }
  CLEARSY[key] = add; return y0 + add; }
function buildGun(id, att = {}, withHands = true) {
  const g = new THREE.Group(), parts = {}, M = GMAT, W0 = WEAPONS.find(x => x.id === id) || {}, gid = W0.geo || id;
  let keepD = 0, optD = 0; const add = (m, par = g) => { if (keepD) m.userData.keep = 1; if (optD) { m.userData.optic = 1; if (m.material === GMAT.black) m.material = GMAT.anod; } par.add(m); return m; }; /* hands / optics / attachments survive when a real model replaces the body */
  const P = (pts, w, mat, par = g, holes, s = 0) => {
    const sh = new THREE.Shape(); sh.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]); sh.closePath();
    if (holes) for (const hp of holes) { const h = new THREE.Path(); h.moveTo(hp[0][0], hp[0][1]); for (let i = 1; i < hp.length; i++) h.lineTo(hp[i][0], hp[i][1]); h.closePath(); sh.holes.push(h); }
    const bev = Math.min(0.0022, w * 0.18), geo = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.0005, w - bev * 2), bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 1, curveSegments: 4 });
    geo.translate(0, 0, -(w - bev * 2) / 2); geo.rotateY(Math.PI / 2); const m = new THREE.Mesh(geo, mat); m.position.x = s; return add(m, par);
  };
  const X = (x0, x1, y0, y1, w, mat, s = 0, par = g) => { const m = new THREE.Mesh(_gBox, mat); m.scale.set(w, y1 - y0, x1 - x0); m.position.set(s, (y0 + y1) / 2, -(x0 + x1) / 2); return add(m, par); };
  const Cz = (r, x0, x1, y, mat, seg = 14, rFront, par = g, s = 0, open = false) => { const geo = new THREE.CylinderGeometry(rFront !== undefined ? rFront : r, r, 1, seg, 1, open); const m = new THREE.Mesh(geo, mat); m.scale.y = x1 - x0; m.rotation.x = -Math.PI / 2; m.position.set(s, y, -(x0 + x1) / 2); return add(m, par); };
  const sub = () => { const s = new THREE.Group(); g.add(s); return s; };
  const prism = (sec, x0, x1, mat, par = g, y = 0) => { const sh = new THREE.Shape(); sh.moveTo(sec[0][0], sec[0][1] + y); for (let i = 1; i < sec.length; i++) sh.lineTo(sec[i][0], sec[i][1] + y); sh.closePath();
    const bev = 0.0012, geo = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.001, x1 - x0 - bev * 2), bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.8, bevelSegments: 2, curveSegments: 6 });
    geo.translate(0, 0, -x1 + bev); return add(new THREE.Mesh(geo, mat), par); }; /* cross-section [side, up] run along the bore */
  const oct = (hw, hh, ch, cy = 0) => [[-hw + ch, cy - hh], [hw - ch, cy - hh], [hw, cy - hh + ch], [hw, cy + hh - ch], [hw - ch, cy + hh], [-hw + ch, cy + hh], [-hw, cy + hh - ch], [-hw, cy - hh + ch]];
  const mark = (x, y, s = 0) => { const o = new THREE.Object3D(); o.position.set(s, y, -x); g.add(o); return o; };
  const limb = (a, b, r, mat, par = g) => { const d = new V3().subVectors(b, a), len = d.length(); const geo = new THREE.CylinderGeometry(r * 1.05, r * 1.32, 1, 16, 14, true); { const P = geo.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i), x = P.getX(i), z = P.getZ(i), an = Math.atan2(z, x), t = y + 0.5, k = 1 + 0.075 * Math.max(0, Math.sin(t * len * 70 + Math.sin(an * 2) * 1.4)) * (t > 0.05 && t < 0.7 ? 1 : 0); P.setXYZ(i, x * k, y, z * k); } geo.computeVertexNormals(); } /* bunched fabric folds near the wrist */ /* open ends: caps smeared the camo into streaks */ { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2.2, uv.getY(i) * len * 6); } /* camo at true scale, not stretched */
    { const cuff = new THREE.Mesh(new THREE.TorusGeometry(r * 1.1, r * 0.28, 8, 16), cuffMat); cuff.position.copy(a).addScaledVector(d, 0.06 / len); cuff.quaternion.setFromUnitVectors(new V3(0, 0, 1), d.clone().normalize()); add(cuff, par); } /* rolled sleeve cuff at the wrist */
    const m = new THREE.Mesh(geo, mat); m.position.addVectors(a, b).multiplyScalar(0.5); m.scale.y = len; m.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.normalize()); par.add(m);
    { const cap = new THREE.Mesh(new THREE.CircleGeometry(r * 1.06, 16), cuffMat); cap.position.copy(b); cap.quaternion.setFromUnitVectors(new V3(0, 0, 1), d); m.parent.add(cap); const c2 = cap.clone(); c2.scale.setScalar(1.25); c2.position.copy(a).addScaledVector(d, 0.002); c2.quaternion.setFromUnitVectors(new V3(0, 0, -1), d); m.parent.add(c2); } /* plain caps: looking into an open sleeve smeared the camo into streaks */
    return m; };
  const sleeveFolds = () => {}; /* folds are sculpted into the sleeve itself (limb) */
  const hands = (...a) => { keepD++; try { return handsRaw(...a); } finally { keepD--; } };
  const handsRaw = (rg, lf) => { // [forward, up, side]
    parts.gripPt = mark(rg[0], rg[1], rg[2] || 0); parts.forePt = lf ? mark(lf[0], lf[1], lf[2] || 0) : null;
    if (!withHands) return;
    const R = new V3(rg[2] || 0.002, rg[1], -rg[0]);
    if (armsReady()) { const L = lf ? new V3(lf[2] || 0, lf[1], -lf[0]) : null; if (L) { parts.lhand = sub(); parts.lrest = L.clone(); } parts.armsWant = [R, L]; return; } /* rigged arms: attached after the gun is finished */
    /* shooting hand: palm on the back-right of the pistol grip, fingers round the front, index on the trigger, thumb over the left side */
    for (const m of handMesh(R, new V3(0, -1, 0.32), new V3(0.55, 0, 1), 0.017, 1, { trigger: true })) add(m);
    const ra = limb(new V3(R.x + 0.012, R.y - 0.035, R.z + 0.045), new V3(R.x + 0.08, R.y - 0.22, R.z + 0.38), 0.036, sleeveMat); sleeveFolds(ra);
    if (lf) { const L = new V3(lf[2] || 0, lf[1], -lf[0]), support = lf[0] < rg[0] + 0.06, LH = parts.lhand = sub(); /* pistols: the support hand wraps the shooting hand. Its own group: it leaves the gun to reload */
      for (const m of support ? handMesh(L, new V3(0, -1, 0.3), new V3(-1, 0, 0.6), 0.03, -1, { thumbAl: -0.03 }) : handMesh(L, new V3(0, 0, -1), new V3(-0.25, -1, 0), 0.025, 1, { thumbCurl: 0.8 })) add(m, LH);
      const la = limb(new V3(L.x - 0.012, L.y - 0.03, L.z + 0.035), new V3(L.x - 0.17, L.y - 0.26, L.z + 0.44), 0.036, sleeveMat, LH); sleeveFolds(la); parts.lrest = L.clone();
      { const d = new V3(L.x - 0.17, L.y - 0.26, L.z + 0.44).sub(new V3(L.x - 0.012, L.y - 0.03, L.z + 0.035)).normalize(), w = new V3(L.x - 0.012, L.y - 0.03, L.z + 0.035).addScaledVector(d, 0.045);
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.0045, 6, 18), M.poly); band.position.copy(w); band.quaternion.setFromUnitVectors(new V3(0, 0, 1), d); add(band, LH);
        const face = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.008, 14), M.black); face.quaternion.setFromUnitVectors(_hY, new V3(-0.2, -1, 0.05).normalize()); face.position.copy(w).add(new V3(-0.006, -0.037, 0)); add(face, LH); } } /* wristwatch */
  };
  const rail = (x0, x1, y, w = 0.021) => { X(x0, x1, y - 0.006, y, w, M.black); for (let x = x0 + 0.003; x < x1 - 0.004; x += 0.011) X(x, x + 0.005, y, y + 0.0035, w, M.black); return y + 0.0035; };
  const optic = (...a) => { if (SFGUN[id] && SF_OWN_OPTIC[id]) return opticRaw(...a); /* the model's own scope is used instead */ keepD++; optD++; try { return opticRaw(...a); } finally { keepD--; optD--; } };
  /* #192 optics rebuilt as machined parts: lathe-turned tubes and bells, chamfered forged housings, knurled caps, cross-bolt mounts, coated glass */
  const LZ = (pts, mat, y, s = 0, seg = 32) => { const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, x]) => new THREE.Vector2(r, x)), seg), mat); m.rotation.x = -Math.PI / 2; m.position.set(s, y, 0); return add(m); };
  const KN = (r, h, mat, x, y, s, axis) => { const m = new THREE.Mesh(knurlGeo(r, h), mat); if (axis === 'x') m.rotation.z = Math.PI / 2; else if (axis === 'z') m.rotation.x = Math.PI / 2; m.position.set(s, y, -x); return add(m); };
  const CY = (r, h, mat, x, y, s, axis, seg = 18) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat); if (axis === 'x') m.rotation.z = Math.PI / 2; else if (axis === 'z') m.rotation.x = Math.PI / 2; m.position.set(s, y, -x); return add(m); };
  const RR = (w, h, r, cy = 0, n = 4) => { const p = [], q = [[w / 2 - r, cy + h / 2 - r, 0], [-w / 2 + r, cy + h / 2 - r, 1], [-w / 2 + r, cy - h / 2 + r, 2], [w / 2 - r, cy - h / 2 + r, 3]]; for (const [x, y, k] of q) for (let i = 0; i <= n; i++) { const a = (k + i / n) * Math.PI / 2; p.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); } return p; };
  const prismH = (sec, hole, x0, x1, mat, y = 0) => { const sh = new THREE.Shape(); sh.moveTo(sec[0][0], sec[0][1] + y); for (let i = 1; i < sec.length; i++) sh.lineTo(sec[i][0], sec[i][1] + y); sh.closePath();
    if (hole) { const h = new THREE.Path(); h.moveTo(hole[0][0], hole[0][1] + y); for (let i = 1; i < hole.length; i++) h.lineTo(hole[i][0], hole[i][1] + y); h.closePath(); sh.holes.push(h); }
    const bev = 0.0009, geo = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.001, x1 - x0 - bev * 2), bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.8, bevelSegments: 2, curveSegments: 6 }); geo.translate(0, 0, -x1 + bev); return add(new THREE.Mesh(geo, mat)); };
  const glass = (r, x, y, mat = OPT.clear) => { const l = add(new THREE.Mesh(new THREE.CircleGeometry(r, 28), mat)); l.position.set(0, y, -x); return l; };
  /* a picatinny clamp: chamfered base on the rail, cross-bolt through it, nut on the far side */
  const clamp = (x0, x1, y0, y1, w) => { prism([[-w / 2, y0], [w / 2, y0], [w / 2, y1 - 0.003], [w / 2 - 0.003, y1], [-w / 2 + 0.003, y1], [-w / 2, y1 - 0.003]], x0, x1, M.black);
    for (const sd of [-1, 1]) prism([[sd * w / 2, y0 - 0.004], [sd * (w / 2 - 0.0035), y0 - 0.0075], [sd * (w / 2 - 0.0035), y0], [sd * w / 2, y0]], x0, x1, M.black);
    const bx = (x0 + x1) / 2; CY(0.0028, w + 0.006, M.steel, bx, y0 + 0.004, 0, 'x', 10); CY(0.0045, 0.004, M.black, bx, y0 + 0.004, w / 2 + 0.002, 'x', 6); };
  const opticRaw = (kind, cx, ry) => { // returns sight line height
    if (kind === 'reddot') { const y = ry + 0.04; /* micro dot: forged housing, hooded tube, elevation / windage / brightness caps on a cantilever-free low mount */
      clamp(cx - 0.024, cx + 0.02, ry, ry + 0.011, 0.025);
      prism([[-0.0105, ry + 0.011], [0.0105, ry + 0.011], [0.0125, y - 0.012], [-0.0125, y - 0.012]], cx - 0.022, cx + 0.018, M.black); /* riser web */
      LZ([[0.0146, -0.024], [0.0168, -0.024], [0.0178, -0.021], [0.0178, 0.018], [0.0186, 0.021], [0.0192, 0.029], [0.0168, 0.03], [0.0158, 0.027], [0.0146, 0.026], [0.0146, -0.024]].map(([r, x]) => [r, x + cx]), M.black, y);
      prism([[-0.0105, y + 0.0138], [0.0105, y + 0.0138], [0.0105, y + 0.0215], [-0.0105, y + 0.0215]], cx - 0.012, cx + 0.008, M.black); /* turret housing block: sits on top of the tube, never across the sight line (#197) */
      KN(0.0072, 0.0065, M.black, cx - 0.002, y + 0.025, 0); KN(0.0072, 0.0065, M.black, cx - 0.002, y, 0.0215, 'x'); KN(0.0092, 0.009, M.black, cx - 0.002, y, -0.022, 'x');
      CY(0.0022, 0.001, M.steel, cx - 0.002, y + 0.0285, 0, null, 10); /* coin slot */
      glass(0.0152, cx + 0.0268, y, OPT.amber); glass(0.0146, cx - 0.0235, y, OPT.clear);
      X(cx + 0.024, cx + 0.025, y - 0.00055, y + 0.00055, 0.0011, M.dot); return y; } /* a small, crisp dot */
    if (kind === 'holo') { const y = ry + 0.036; /* holographic: battery-deck body, transverse battery tube up front, a square hood with a slanted window, rear buttons */
      clamp(cx - 0.045, cx + 0.04, ry, ry + 0.008, 0.03);
      prism(RR(0.04, 0.012, 0.003, ry + 0.014), cx - 0.048, cx + 0.042, M.black);
      CY(0.0095, 0.046, M.black, cx + 0.036, ry + 0.022, 0, 'x', 20); CY(0.0098, 0.004, M.poly, cx + 0.036, ry + 0.022, 0.024, 'x', 20);
      prismH(RR(0.044, 0.05, 0.006, y + 0.002), RR(0.034, 0.038, 0.003, y + 0.001), cx - 0.03, cx + 0.028, M.black);
      prism([[-0.022, y + 0.026], [0.022, y + 0.026], [0.02, y + 0.03], [-0.02, y + 0.03]], cx - 0.026, cx + 0.022, M.black); /* hood crown */
      for (const sd of [-1, 1]) X(cx - 0.051, cx - 0.048, ry + 0.012, ry + 0.017, 0.007, M.poly, sd * 0.009); /* buttons */
      X(cx - 0.02, cx + 0.01, ry + 0.005, ry + 0.011, 0.004, M.steel, -0.019); /* QD lever */
      const l = add(new THREE.Mesh(new THREE.PlaneGeometry(0.034, 0.038), OPT.clear)); l.position.set(0, y + 0.001, -(cx + 0.024)); l.rotation.x = -0.12;
      const ring = add(new THREE.Mesh(new THREE.TorusGeometry(0.0052, 0.00038, 4, 28), M.dot)); ring.position.set(0, y, -(cx + 0.023)); X(cx + 0.023, cx + 0.024, y - 0.00025, y + 0.00025, 0.0005, M.dot); return y; }
    if (kind === 'acog') { const y = ry + 0.036; /* 3x prism: forged housing with flats, ocular and objective bells, fibre optic on top, flat-top mount with thumb nuts */
      clamp(cx - 0.04, cx + 0.035, ry, ry + 0.01, 0.028);
      prism([[-0.012, ry + 0.01], [0.012, ry + 0.01], [0.0135, y - 0.012], [-0.0135, y - 0.012]], cx - 0.04, cx + 0.035, M.black);
      for (const sd of [-1, 1]) { CY(0.006, 0.006, M.black, cx - 0.022 + (sd + 1) * 0.022, ry + 0.005, -0.017, 'x', 8); }
      prismH(oct(0.0168, 0.0175, 0.006), Array.from({ length: 20 }, (_, i) => [Math.cos(-i / 20 * Math.PI * 2) * 0.0145, Math.sin(-i / 20 * Math.PI * 2) * 0.0145]), cx - 0.05, cx + 0.04, M.black, y); /* housing, bored through so you can see down it (#197) */
      LZ([[0.0168, -0.096], [0.0192, -0.095], [0.0196, -0.088], [0.0185, -0.07], [0.0148, -0.06], [0.0148, -0.045], [0.0145, -0.045]].map(([r, x]) => [r, x + cx]), M.black, y); /* ocular bell (open) */
      LZ([[0.0145, 0.03], [0.0148, 0.03], [0.0148, 0.045], [0.0198, 0.07], [0.0205, 0.097], [0.0195, 0.101], [0.0172, 0.101], [0.0172, 0.096]].map(([r, x]) => [r, x + cx]), M.black, y); /* objective bell */
      KN(0.0068, 0.006, M.black, cx - 0.005, y + 0.02, 0); KN(0.0068, 0.006, M.black, cx - 0.005, y, 0.0198, 'x');
      CY(0.0027, 0.075, M.black, cx + 0.005, y + 0.0195, 0, 'z', 10); CY(0.0022, 0.07, OPT.fibre, cx + 0.005, y + 0.0205, 0, 'z', 10); /* fibre optic */
      glass(0.0172, cx + 0.098, y, OPT.coat); glass(0.0168, cx - 0.094, y, OPT.clear); /* ocular glass under the live lens */
      const e = add(new THREE.Mesh(new THREE.CircleGeometry(0.0165, 24), pipLensMat())); e.position.set(0, y, -(cx - 0.0962)); e.renderOrder = 2; const rt = add(new THREE.Mesh(new THREE.CircleGeometry(0.0165, 24), pipReticleMat())); rt.position.set(0, y, -(cx - 0.0966)); rt.renderOrder = 3; parts.pip = [e, rt]; parts.pipEye = cx - 0.0962; e.visible = rt.visible = false; /* the eyepiece: live magnified picture-in-picture */
      return y; }
    if (kind === 'scope' || kind === 'thermal') { const y = ry + 0.042;
      for (const rx of [cx - 0.04, cx + 0.045]) { clamp(rx - 0.008, rx + 0.008, ry, ry + 0.01, 0.026); prism([[-0.008, ry + 0.01], [0.008, ry + 0.01], [0.012, y - 0.012], [-0.012, y - 0.012]], rx - 0.007, rx + 0.007, M.black);
        LZ([[0.0162, -0.007], [0.0205, -0.007], [0.021, -0.005], [0.021, 0.005], [0.0205, 0.007], [0.0162, 0.007]].map(([r, x]) => [r, x + rx]), M.black, y); for (const sd of [-1, 1]) CY(0.0022, 0.004, M.steel, rx + sd * 0.004, y + 0.0205, 0, null, 6); }
      if (kind === 'thermal') { /* thermal: a squared electronics housing, a big germanium objective and a rubber eyecup */
        prism(RR(0.04, 0.04, 0.006, y), cx - 0.07, cx + 0.06, M.black); LZ([[0, 0.06], [0.019, 0.06], [0.024, 0.075], [0.0255, 0.11], [0.023, 0.112], [0.02, 0.112], [0.02, 0.106]].map(([r, x]) => [r, x + cx]), M.black, y);
        LZ([[0.016, -0.115], [0.019, -0.115], [0.0185, -0.09], [0.015, -0.07], [0, -0.07]].map(([r, x]) => [r, x + cx]), M.poly, y);
        for (const i of [0, 1, 2]) X(cx - 0.05 + i * 0.016, cx - 0.04 + i * 0.016, y + 0.02, y + 0.023, 0.01, M.poly); KN(0.008, 0.01, M.black, cx - 0.02, y, -0.024, 'x'); CY(0.0035, 0.002, OPT.fibre, cx - 0.06, y + 0.0205, 0.012, null, 10);
        glass(0.02, cx + 0.108, y, OPT.germ); return y; }
      /* rifle scope: ocular with diopter ring, power ring, 30 mm tube, saddle and three turrets, objective bell and sunshade */
      LZ([[0.017, -0.118], [0.0185, -0.118], [0.0215, -0.116], [0.0218, -0.1], [0.0205, -0.095], [0.0185, -0.09], [0.0172, -0.08], [0.0172, -0.062], [0.016, -0.058], [0.016, 0.065], [0.0185, 0.07], [0.0262, 0.098], [0.0268, 0.104], [0.0262, 0.106], [0.0262, 0.13], [0.0268, 0.132], [0.0244, 0.132], [0.0236, 0.122]].map(([r, x]) => [r, x + cx]), M.black, y);
      KN(0.0222, 0.012, M.black, cx - 0.108, y, 0, 'z'); KN(0.0178, 0.014, M.black, cx - 0.072, y, 0, 'z'); X(cx - 0.072, cx - 0.064, y + 0.017, y + 0.021, 0.004, M.black); /* diopter, power ring + throw lever */
      prism(RR(0.036, 0.036, 0.009, y), cx - 0.02, cx + 0.02, M.black); /* turret saddle */
      KN(0.0115, 0.018, M.black, cx, y + 0.026, 0); CY(0.0118, 0.002, M.steel, cx, y + 0.0355, 0, null, 24); KN(0.0105, 0.015, M.black, cx, y, 0.0255, 'x'); KN(0.0125, 0.012, M.black, cx, y, -0.025, 'x');
      glass(0.0236, cx + 0.123, y, OPT.coat); glass(0.0185, cx - 0.117, y, OPT.clear); return y; }
    return 0;
  };
  const muzzle = (kind, ...a) => { if (kind) keepD++; try { return muzzleRaw(kind, ...a); } finally { if (kind) keepD--; } };
  const muzzleRaw = (kind, mx, my, r, def) => {
    if (kind === 'supp') { const R = r * 2.4, L = 0.17; /* a can: mount collar on the muzzle, knurled grip band, cerakoted body, chamfered end cap with a bore */
      LZ([[r * 0.9, 0], [R * 0.82, 0], [R * 0.86, 0.006], [R * 0.86, 0.028], [R, 0.034], [R, L - 0.01], [R * 0.93, L], [r * 1.15, L], [r * 1.05, L - 0.004], [r * 0.9, L - 0.006]].map(([q, x]) => [q, x + mx]), OPT.cera, my, 0, 28);
      KN(R * 0.87, 0.016, M.black, mx + 0.016, my, 0, 'z'); for (const k of [0.06, 0.1]) LZ([[R + 0.0004, k - 0.0015], [R + 0.0006, k], [R + 0.0004, k + 0.0015]].map(([q, x]) => [q, x + mx]), M.black, my, 0, 28);
      return mx + L; }
    if (kind === 'comp') { const R = r * 1.6, L = 0.055; /* muzzle brake: square-ish body with three side ports each way and a top port pair */
      const sec = RR(R * 2, R * 2, R * 0.45, 0), holes = []; prism(sec, mx, mx + L, M.steel, g, my);
      for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) X(mx + 0.008 + i * 0.015, mx + 0.016 + i * 0.015, my - R * 0.6, my + R * 0.6, 0.0015, M.black, sd * (R + 0.0002));
      for (let i = 0; i < 2; i++) X(mx + 0.012 + i * 0.02, mx + 0.019 + i * 0.02, my + R + 0.0002, my + R + 0.0008, R * 0.9, M.black);
      LZ([[r * 0.85, L], [r * 1.2, L], [r * 1.2, L + 0.0005]].map(([q, x]) => [q, x + mx]), M.black, my, 0, 20); return mx + L; }
    if (def) def(); return mx + (def ? 0.05 : 0);
  };
  const extMag = (grp, topY) => { if (att.mag === 'ext') { grp.scale.y = 1.42; grp.position.y = topY - topY * 1.42; } };
  let mz = 0.6, my = 0.02, sightY = 0.05, eject = null, casing = 'brass';
  const O = att.optic || 'iron';
  switch (gid) {
    case 'pistol': { // polymer-frame 9mm service pistol
      if (id === 'pistol' && GUNMDL.pistol) { /* the real 9mm service pistol model (CC0): metres, muzzle toward +x → quarter turn; slide recoils, mag drops */
        const mg = GUNMDL.pistol.clone(true); mg.rotation.y = Math.PI / 2; mg.position.set(0, -0.108, -0.04); g.add(mg); mg.updateMatrixWorld(true);
        const S = parts.slide = sub(), MG = parts.mag = sub(), mv = []; mg.traverse(o => { if (!o.isMesh) return; o.castShadow = true; if (/Slide/.test(o.name)) mv.push([o, S]); else if (/Magazine/.test(o.name)) mv.push([o, MG]); });
        for (const [o, grp] of mv) grp.attach(o); extMag(MG, 0.0);
        hands([-0.03, -0.058], [-0.035, -0.072, -0.02]); mz = muzzle(att.muzzle, 0.189, 0.029, 0.007, null); my = 0.029; sightY = 0.055; eject = [0.05, 0.04, 0.016]; parts.model = 'pistol'; break; }
      if (id === 'deagle' && GUNMDL.deagle) { /* the real Desert Eagle model (CC0): long axis z, muzzle toward +z → turned round, scaled to 27 cm, fitted to bore, grip and sights */
        const k = 0.000587, mg = GUNMDL.deagle.clone(true); mg.scale.setScalar(k); mg.rotation.y = Math.PI; mg.position.set(0, -0.0297, -0.052); g.add(mg); mg.updateMatrixWorld(true);
        const S = parts.slide = sub(), MG = parts.mag = sub(), mv = []; mg.traverse(o => { if (!o.isMesh) return; o.castShadow = true; if (/^(Slide|Ironsights_Back|Safety|Safety_Screw|Hammer)$/.test(o.name)) mv.push([o, S]); else if (/^(Magazine|Bullets)$/.test(o.name)) mv.push([o, MG]); });
        for (const [o, grp] of mv) grp.attach(o); extMag(MG, 0.0);
        hands([-0.03, -0.05], [-0.035, -0.065, -0.02]); mz = muzzle(att.muzzle, 0.187, 0.029, 0.009, null); my = 0.029; sightY = 0.0484; eject = [0.06, 0.045, 0.016]; parts.model = 'deagle'; break; }
      const S = parts.slide = sub();
      P([[-0.035, 0.013], [0.15, 0.013], [0.158, 0.021], [0.158, 0.036], [0.15, 0.045], [-0.03, 0.045], [-0.035, 0.04]], 0.026, M.steel, S);
      for (let i = 0; i < 7; i++) X(-0.03 + i * 0.006, -0.027 + i * 0.006, 0.017, 0.042, 0.0266, M.black, 0, S);
      X(0.03, 0.07, 0.0445, 0.0462, 0.016, M.black, 0, S);
      for (const sd of [-1, 1]) { X(-0.026, -0.014, 0.045, 0.053, 0.007, M.black, sd * 0.0075, S); X(-0.0145, -0.0135, 0.0495, 0.0515, 0.002, M.trit, sd * 0.0075, S); }
      X(0.136, 0.145, 0.045, 0.0535, 0.0042, M.black, 0, S); X(0.1355, 0.1365, 0.0505, 0.0525, 0.0024, M.trit, 0, S);
      Cz(0.0066, 0.152, 0.1585, 0.029, M.black, 12, undefined, S);
      X(0.04, 0.09, 0.03, 0.045, 0.0012, M.black, 0.0134, S); X(0.045, 0.085, 0.032, 0.044, 0.003, M.brass, 0.0118, S); /* ejection port + chamber */
      X(0.02, 0.04, 0.033, 0.038, 0.0014, M.steel, 0.0137, S); /* extractor */
      for (let i = 0; i < 5; i++) X(0.12 + i * 0.006, 0.123 + i * 0.006, 0.02, 0.042, 0.0266, M.black, 0, S); /* front serrations */
      P([[-0.035, 0.015], [0.15, 0.015], [0.15, 0.003], [0.07, 0.0], [0.068, -0.026], [0.06, -0.031], [0.02, -0.032], [0.006, -0.015], [0.0, -0.011], [-0.022, -0.108], [-0.056, -0.112], [-0.052, -0.09], [-0.044, -0.03], [-0.038, 0.004]], 0.024, M.poly, g,
        [[[0.058, -0.004], [0.058, -0.025], [0.024, -0.027], [0.012, -0.009]]]);
      X(0.09, 0.145, -0.005, 0.003, 0.02, M.poly); X(0.03, 0.036, -0.021, -0.006, 0.0045, M.black);
      for (const x of [0.1, 0.115, 0.13]) X(x, x + 0.007, -0.006, -0.004, 0.021, M.black); /* accessory-rail slots */
      X(0.0325, 0.0335, -0.018, -0.008, 0.0012, M.steel); /* trigger safety blade */
      X(0.05, 0.068, 0.008, 0.013, 0.0018, M.steel, 0.0128); X(0.07, 0.08, 0.004, 0.012, 0.002, M.black, 0.0128); /* slide stop + takedown lever */
      X(-0.002, 0.008, -0.016, -0.006, 0.002, M.black, 0.0128); /* mag release */
      { const st = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0011, 4, 3), M.poly, 80); let n = 0; const mt = new THREE.Matrix4();
        for (let i = 0; i < 40; i++) { const t = (i % 8) / 7, u = Math.floor(i / 8) / 4, y = -0.025 - u * 0.07, xf = (y + 0.011) / 0.097 * 0.022, xb = -0.038 + (y - 0.004) / 0.116 * 0.018, x = xb + 0.006 + t * (xf - xb - 0.012); /* inside the grip's slanted outline */ for (const sd of [-1, 1]) mt.setPosition(sd * 0.0124, y, -x), st.setMatrixAt(n++, mt); }
        st.count = n; add(st); } /* grip stippling */
      const MG = parts.mag = sub(); X(-0.06, -0.021, -0.121, -0.111, 0.026, M.poly, 0, MG); extMag(MG, -0.0);
      if (att.mag === 'ext') { MG.scale.y = 1; X(-0.062, -0.022, -0.16, -0.111, 0.022, M.poly, 0, MG); }
      hands([-0.03, -0.06], [-0.035, -0.072, -0.02]);
      mz = muzzle(att.muzzle, 0.159, 0.029, 0.007); my = 0.029; sightY = 0.0515; eject = [0.05, 0.04, 0.016]; break;
    }
    case 'revolver': {
      if (id === 'revolver' && GUNMDL.revolver) { /* the real .357 revolver model (CC0): muzzle toward +x → quarter turn; the cylinder turns a chamber per shot */
        const mg = GUNMDL.revolver.clone(true); mg.rotation.y = Math.PI / 2; mg.position.set(0, -0.06, -0.01); g.add(mg); mg.updateMatrixWorld(true); let cyl = null;
        mg.traverse(o => { if (!o.isMesh) return; o.castShadow = true; if (o.name === 'REV_Cylinder') cyl = o; });
        if (cyl) { const c = new THREE.Box3().setFromObject(cyl).getCenter(new V3()), C = parts.cyl = sub(); C.position.copy(c); C.updateMatrixWorld(true); C.attach(cyl); }
        hands([-0.025, -0.075], [-0.03, -0.062, -0.022]); mz = 0.312; my = 0.034; sightY = 0.053; eject = null; parts.model = 'revolver'; break; }
      P([[-0.028, 0.002], [0.075, 0.002], [0.075, 0.05], [0.05, 0.054], [-0.005, 0.054], [-0.02, 0.048], [-0.028, 0.03]], 0.028, M.blued);
      const C = parts.cyl = sub(); C.position.set(0, 0.027, -0.035);
      const cm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.046, 18), M.blued); cm.rotation.x = Math.PI / 2; C.add(cm);
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, f = new THREE.Mesh(_gBox, M.black); f.scale.set(0.006, 0.006, 0.04); f.position.set(Math.cos(a) * 0.024, Math.sin(a) * 0.024, 0); f.rotation.z = a; C.add(f);
        const b = a + Math.PI / 6, ch = new THREE.Mesh(new THREE.CircleGeometry(0.0055, 10), M.poly); ch.position.set(Math.cos(b) * 0.0145, Math.sin(b) * 0.0145, -0.0232); ch.rotation.y = Math.PI; C.add(ch); /* chamber mouths */
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.0058, 0.0058, 0.002, 10), M.brass); rim.rotation.x = Math.PI / 2; rim.position.set(Math.cos(b) * 0.0145, Math.sin(b) * 0.0145, 0.0232); C.add(rim); /* cartridge rims */
        const nt = new THREE.Mesh(_gBox, M.poly); nt.scale.set(0.003, 0.002, 0.006); nt.position.set(Math.cos(b) * 0.025, Math.sin(b) * 0.025, 0.006); nt.rotation.z = b + Math.PI / 2; C.add(nt); } /* cylinder-stop notches */
      Cz(0.0105, 0.075, 0.205, 0.034, M.blued, 16); P([[0.075, 0.006], [0.205, 0.009], [0.205, 0.026], [0.075, 0.028]], 0.019, M.blued);
      X(0.075, 0.205, 0.042, 0.048, 0.012, M.blued); for (let x = 0.09; x < 0.19; x += 0.02) X(x, x + 0.012, 0.0465, 0.0485, 0.0125, M.poly); /* ventilated rib */
      Cz(0.0042, 0.06, 0.16, 0.0105, M.steel, 10); Cz(0.0055, 0.16, 0.17, 0.0105, M.steel, 10); /* ejector rod + lug */
      X(-0.012, 0.002, 0.028, 0.036, 0.0025, M.steel, 0.0145); /* cylinder release */
      for (const [x, y] of [[-0.016, 0.012], [0.03, 0.04], [0.062, 0.012]]) Cz(0.0024, x, x + 0.0015, y, M.steel, 8, undefined, g, 0.0142); /* side-plate screws */
      P([[0.183, 0.048], [0.2, 0.048], [0.2, 0.061], [0.193, 0.061]], 0.004, M.blued); Cz(0.0048, 0.2052, 0.2058, 0.034, M.black, 10);
      for (const sd of [-1, 1]) X(-0.008, 0.0, 0.054, 0.0615, 0.004, M.blued, sd * 0.0045);
      P([[-0.025, 0.04], [-0.012, 0.05], [-0.016, 0.066], [-0.03, 0.062]], 0.008, M.steel); for (let k = 0; k < 4; k++) X(-0.029 + k * 0.003, -0.0275 + k * 0.003, 0.0615 + k * 0.0012, 0.0645 + k * 0.0012, 0.0085, M.black); /* checkered hammer spur */
      P([[0.032, 0.002], [0.036, -0.012], [0.02, -0.03], [-0.005, -0.028], [-0.012, -0.012], [-0.008, 0.002]], 0.008, M.blued, g, [[[0.028, 0.0], [0.03, -0.01], [0.018, -0.025], [0.0, -0.023], [-0.005, -0.011], [-0.003, -0.001]]]);
      X(0.012, 0.017, -0.019, 0.0, 0.004, M.steel);
      P([[-0.028, 0.004], [0.002, 0.0], [-0.004, -0.03], [-0.012, -0.092], [-0.03, -0.104], [-0.052, -0.098], [-0.05, -0.06], [-0.04, -0.01]], 0.032, M.wood);
      hands([-0.025, -0.05], [-0.03, -0.062, -0.022]);
      mz = 0.207; my = 0.034; sightY = 0.061; eject = null; break;
    }
    case 'rifle': case 'dmr': { // AR-15 carbine / SR-25 style marksman
      if (id === 'lever' && GUNMDL.lever) { /* the real lever-action model (CC0): muzzle toward -x, long axis x; rotated, scaled to 0.95 m and fitted to the bore, wrist and fore-end */
        const k = 0.0052, mg = GUNMDL.lever.clone(true); mg.scale.setScalar(k); mg.rotation.y = -Math.PI / 2; mg.position.set(0, 0.022 - 13.2 * k, 0.03 - 40 * k); g.add(mg); mg.traverse(o => { if (o.isMesh) o.castShadow = true; });
        sightY = O === 'iron' ? 0.0366 : optic(O, 0.03, 0.03); hands([-0.03, -0.052], [0.334, -0.002]);
        mz = muzzle(att.muzzle, 0.656, 0.022, 0.008, null); my = 0.022; eject = [0.06, 0.03, 0.02]; parts.model = 'lever'; break; }
      if (id === 'rifle' && GUNMDL.m4) { /* only the 5.56 Carbine wears the M4 model: every other rifle is built to its own pattern below */ /* the real M4A1 model (CC0): cm units, muzzle toward -z; fitted so its bore, grip and handguard sit where the hands and sights expect */
        const mg = GUNMDL.m4.clone(true); mg.scale.setScalar(0.01); mg.position.set(0, -0.044, -0.16); g.add(mg); mg.updateMatrixWorld(true); let magM = null; const hideRear = O !== 'iron';
        mg.traverse(o => { if (!o.isMesh) return; o.castShadow = true; if (o.name === 'Magazine') magM = o; if (hideRear && /^(Sight|Sight_2|Switch1|Switch2)$/.test(o.name)) o.visible = false; });
        if (magM) { const MG = parts.mag = sub(); MG.attach(magM); extMag(MG, 0.0); }
        { const P = {}; mg.traverse(o => { if (/^(Charging_Handle|Ejector|Ejector_Lid|Trigger)$/.test(o.name) && !P[o.name]) P[o.name] = o; }); /* moving parts: the bolt face cycles in the port, the dust cover flips open, the trigger moves, the charging handle racks */
          const rec = o => o && { o, p: o.position.clone(), r: o.rotation.clone() }; parts.act = { ch: rec(P.Charging_Handle), bolt: rec(P.Ejector), dust: rec(P.Ejector_Lid), trig: rec(P.Trigger), open: false }; }
        sightY = O === 'iron' ? 0.0725 : optic(O, 0.03, 0.052);
        hands([-0.03, -0.084], [0.3, 0.0215]);
        mz = muzzle(att.muzzle, 0.589, 0.022, 0.009, null); my = 0.022; eject = [0.1, 0.01, 0.03]; parts.model = 'm4a1'; break; }
      const RV = RIFLEV[id] || {}, dmr = gid === 'dmr', hgE = RV.hgE || (dmr ? 0.5 : 0.42), bE = RV.bE || (dmr ? 0.7 : 0.56), rec = RV.finish ? M[RV.finish] : W0.finish ? M[W0.finish] : dmr ? M.fde : M.park;
      prism([[-0.022, 0], [0.022, 0], [0.022, 0.036], [0.0165, 0.047], [-0.0165, 0.047], [-0.022, 0.036]], -0.085, 0.175, rec); /* flat-top upper */
      X(0.012, 0.07, 0.009, 0.031, 0.0016, M.poly, 0.0236); X(0.012, 0.07, 0.029, 0.0315, 0.002, M.steel, 0.0242); /* ejection port + dust cover hinge */
      { const fa = Cz(0.0075, -0.045, -0.012, 0.031, M.black, 12, 0.0068, g, 0.024); Cz(0.009, -0.05, -0.044, 0.031, M.black, 12, undefined, g, 0.0245); } /* forward assist */
      P([[-0.012, 0.03], [0.006, 0.03], [0.002, 0.044], [-0.012, 0.044]], 0.006, rec, g, null, 0.024); /* brass deflector */
      X(-0.1, -0.084, 0.04, 0.05, 0.05, M.black); X(-0.103, -0.097, 0.04, 0.05, 0.062, M.black); /* charging handle */
      const ry = rail(-0.085, 0.175, 0.054);
      if (RV.hg === 'round') { Cz(0.03, 0.175, hgE, 0.022, M.poly, 16, 0.027); for (let x = 0.19; x < hgE - 0.012; x += 0.016) Cz(0.0306 - (x - 0.175) * 0.012, x, x + 0.005, 0.022, M.black, 16); X(hgE - 0.01, hgE + 0.004, -0.012, 0.056, 0.05, M.black); } /* A2 round ribbed handguard + delta ring */
      else if (RV.hg === 'quad') { prism(oct(0.031, 0.031, 0.006), 0.175, hgE, rec, g, 0.022); rail(0.175, hgE, 0.054, 0.019); for (const sd of [-1, 1]) X(0.18, hgE - 0.01, 0.014, 0.03, 0.006, M.black, sd * 0.032); X(0.18, hgE - 0.01, -0.014, -0.008, 0.026, M.black); } /* quad-rail with side and bottom rails */
      else { prism(oct(0.0285, 0.027, 0.009), 0.175, hgE, M.black, g, 0.022); rail(0.175, hgE, 0.054, 0.019); /* free-float M-LOK handguard */
      for (let x = 0.2; x < hgE - 0.03; x += 0.042) { for (const sd of [-1, 1]) X(x, x + 0.026, 0.016, 0.028, 0.0012, M.poly, sd * 0.0301); X(x, x + 0.026, -0.0072, -0.006, 0.009, M.poly); } } /* M-LOK slot rows */
      if (RV.carry) { for (const x of [-0.07, 0.11]) X(x, x + 0.03, 0.054, 0.084, 0.012, rec); X(-0.075, 0.145, 0.078, 0.092, 0.016, rec); X(-0.07, -0.05, 0.092, 0.104, 0.012, M.black); } /* A2 carry handle with rear aperture */
      if (RV.can) Cz(0.019, bE - 0.02, bE + 0.16, 0.022, M.black, 16); /* integral suppressor of the short .300 */
      X(0.175, 0.18, -0.008, 0.05, 0.06, M.black); /* barrel nut collar */
      Cz(0.0085, hgE, bE, 0.022, M.steel, 14);
      P([[-0.085, 0.0], [0.165, 0.0], [0.165, -0.012], [0.13, -0.018], [0.125, -0.034], [0.055, -0.034], [0.05, -0.022], [-0.03, -0.022], [-0.085, -0.008]], 0.042, rec);
      X(-0.005, 0.05, -0.045, -0.041, 0.012, rec); X(0.046, 0.05, -0.045, -0.022, 0.012, rec); X(0.02, 0.025, -0.037, -0.022, 0.006, M.steel);
      X(-0.014, 0.003, -0.013, -0.004, 0.0024, M.black, 0.0242); Cz(0.0042, 0.0, 0.0065, -0.0085, M.steel, 10, undefined, g, 0.0244); /* selector lever + pivot */
      Cz(0.0052, 0.052, 0.058, -0.018, M.black, 10, undefined, g, 0.0242); /* magazine release */
      X(0.06, 0.07, 0.01, 0.026, 0.002, M.black, -0.0238); /* bolt catch (left) */
      P([[-0.012, -0.02], [0.01, -0.02], [-0.02, -0.11], [-0.024, -0.114], [-0.054, -0.114], [-0.052, -0.098], [-0.03, -0.03], [-0.03, -0.02]], 0.03, M.black);
      const MG = parts.mag = sub();
      if (dmr && !RV.mag) P([[0.06, -0.034], [0.125, -0.034], [0.13, -0.12], [0.065, -0.12]], 0.03, M.black, MG);
      else if (RV.mag === 'straight') { P([[0.058, -0.034], [0.122, -0.034], [0.126, -0.15], [0.062, -0.15]], 0.028, M.steel, MG); X(0.058, 0.128, -0.158, -0.15, 0.032, M.black, 0, MG); } /* 20-round steel box of the 7.62 battle rifle */
      else if (RV.mag === 'drum') { P([[0.058, -0.034], [0.12, -0.034], [0.12, -0.07], [0.062, -0.07]], 0.028, M.black, MG); Cz(0.075, 0.03, 0.15, -0.12, M.black, 20); } 
      else { P([[0.058, -0.034], [0.12, -0.034], [0.13, -0.1], [0.145, -0.17], [0.152, -0.2], [0.092, -0.212], [0.083, -0.17], [0.072, -0.1]], 0.026, M.fde, MG);
        for (let k = 0; k < 4; k++) { const t = k / 3, y0 = -0.06 - t * 0.12, xa = 0.064 + t * 0.03; for (const sd of [-1, 1]) X(xa, xa + 0.05, y0 - 0.004, y0, 0.0016, M.fde, sd * 0.0146, MG); } /* grip ribs */
        P([[0.09, -0.204], [0.154, -0.192], [0.156, -0.2], [0.093, -0.216]], 0.03, M.black, MG); } /* floorplate */
      extMag(MG, -0.034);
      X(-0.1, -0.085, 0.036, 0.046, 0.03, M.black);
      if (dmr && !RV.stock) { P([[-0.085, 0.04], [-0.33, 0.05], [-0.34, 0.04], [-0.34, -0.085], [-0.32, -0.09], [-0.2, -0.035], [-0.085, -0.01]], 0.044, M.black); X(-0.3, -0.15, 0.05, 0.068, 0.03, M.black); }
      else if (RV.stock === 'a2') P([[-0.085, 0.04], [-0.35, 0.03], [-0.355, 0.024], [-0.355, -0.08], [-0.34, -0.086], [-0.2, -0.03], [-0.085, -0.012]], 0.042, M.poly); /* fixed A2 stock */
      else if (RV.stock === 'fold') { P([[-0.085, 0.04], [-0.32, 0.036], [-0.33, 0.028], [-0.33, -0.07], [-0.31, -0.076], [-0.2, -0.02], [-0.085, 0.0]], 0.04, rec, g, [[[-0.13, 0.024], [-0.29, 0.022], [-0.29, -0.04], [-0.2, -0.008], [-0.13, 0.006]]]); X(-0.1, -0.085, -0.004, 0.036, 0.044, M.black); } /* skeletonised folding stock + hinge */
      else if (RV.stock === 'pdw') { Cz(0.0145, -0.17, -0.085, 0.02, M.black, 12); P([[-0.15, 0.03], [-0.22, 0.03], [-0.225, -0.06], [-0.205, -0.064], [-0.16, -0.01]], 0.036, M.black); } /* short PDW stock */
      else { Cz(0.0145, -0.25, -0.085, 0.02, M.black, 12); P([[-0.17, 0.036], [-0.3, 0.036], [-0.31, 0.03], [-0.31, -0.072], [-0.298, -0.078], [-0.26, -0.02], [-0.18, 0.0], [-0.17, 0.01]], 0.04, M.black); }
      if (O === 'iron' && !dmr) { X(-0.075, -0.052, ry, ry + 0.03, 0.022, M.black); X(-0.066, -0.06, ry + 0.022, ry + 0.03, 0.023, M.dot ? M.black : M.black);
        X(hgE - 0.035, hgE - 0.015, ry, ry + 0.02, 0.016, M.black); X(hgE - 0.028, hgE - 0.024, ry + 0.02, ry + 0.031, 0.003, M.black); sightY = ry + 0.029; }
      else sightY = optic(dmr ? 'scope' : O, 0.03, ry);
      hands([-0.03, -0.062], [hgE - 0.13, -0.012]);
      mz = muzzle(att.muzzle, bE, 0.022, 0.009, () => { Cz(0.0112, bE, bE + 0.052, 0.022, M.black, 12); for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2 + 0.4; X(bE + 0.016, bE + 0.044, 0.022 + Math.sin(a) * 0.0105 - 0.0015, 0.022 + Math.sin(a) * 0.0105 + 0.0015, 0.003, M.poly, Math.cos(a) * 0.0105); } }); my = 0.022; eject = [0.025, 0.022, 0.024]; break; /* A2 birdcage with ports */
    }
    case 'ak': {
      if (id === 'ak' && GUNMDL.akm) { /* the real AKM model (CC0): metres, muzzle toward -z; magazine split out at load so reloads still drop it */
        const mg = GUNMDL.akm.clone(true); mg.position.set(0, 0.026, -0.17); g.add(mg); mg.updateMatrixWorld(true); let magM = null; mg.traverse(o => { if (o.isMesh) { o.castShadow = true; if (o.name === 'Magazine') magM = o; } });
        if (magM) { const MG = parts.mag = sub(); MG.attach(magM); extMag(MG, 0.0); }
        sightY = O === 'iron' ? 0.076 : optic(O, 0.05, 0.072); hands([-0.03, -0.064], [0.41, 0.038]);
        mz = muzzle(att.muzzle, 0.67, 0.026, 0.009, null); my = 0.026; eject = [0.03, 0.03, 0.022]; parts.model = 'akm'; break; }
      P([[-0.09, 0.0], [0.2, 0.0], [0.2, 0.038], [0.17, 0.042], [-0.06, 0.046], [-0.085, 0.04], [-0.09, 0.03]], 0.042, M.blued);
      prism([[-0.0175, 0], [0.0175, 0], [0.0175, 0.006], [0.012, 0.012], [-0.012, 0.012], [-0.0175, 0.006]], -0.075, 0.165, M.blued, g, 0.04); /* domed dust cover */
      for (let x = -0.05; x < 0.15; x += 0.022) X(x, x + 0.008, 0.052, 0.0535, 0.018, M.steel); /* stiffening ribs */
      X(0.165, 0.175, 0.04, 0.052, 0.03, M.blued); /* rear trunnion lip */
      P([[0.17, 0.038], [0.235, 0.038], [0.235, 0.05], [0.205, 0.057], [0.17, 0.052]], 0.03, M.blued);
      P([[0.17, 0.05], [0.215, 0.055], [0.215, 0.06], [0.175, 0.06]], 0.012, M.blued); /* rear sight leaf */
      /* right side: the long sheet-metal selector, bolt carrier + charging handle, ejection port, rivets */
      P([[-0.07, 0.03], [0.08, 0.034], [0.085, 0.026], [0.02, 0.022], [-0.06, 0.018], [-0.075, 0.022]], 0.0018, M.steel, g, null, 0.0222);
      X(-0.08, -0.06, 0.012, 0.034, 0.003, M.steel, 0.0226);
      X(0.04, 0.12, 0.02, 0.04, 0.0015, M.poly, 0.0215); X(0.1, 0.13, 0.03, 0.04, 0.006, M.steel, 0.0224); Cz(0.0045, 0.125, 0.135, 0.035, M.steel, 10, undefined, g, 0.03); /* port, carrier, handle */
      for (const [x, y] of [[-0.075, 0.008], [0.14, 0.008], [0.19, 0.012], [-0.03, -0.004], [0.06, -0.004]]) Cz(0.002, x, x + 0.002, y, M.steel, 8, undefined, g, 0.0222); /* rivets */
      P([[0.2, -0.008], [0.39, -0.004], [0.39, 0.03], [0.2, 0.036]], 0.046, M.wood); Cz(0.014, 0.235, 0.37, 0.05, M.wood, 12);
      for (let x = 0.225; x < 0.37; x += 0.028) for (const sd of [-1, 1]) X(x, x + 0.01, 0.0, 0.004, 0.0016, M.leather, sd * 0.0236); /* finger grooves */
      P([[0.37, 0.02], [0.4, 0.02], [0.4, 0.064], [0.37, 0.064]], 0.022, M.blued); Cz(0.0085, 0.39, 0.62, 0.026, M.blued, 12);
      P([[0.57, 0.014], [0.6, 0.014], [0.6, 0.068], [0.585, 0.068], [0.57, 0.04]], 0.02, M.blued); X(0.583, 0.587, 0.05, 0.059, 0.003, M.black);
      const MG = parts.mag = sub(); P([[0.06, 0.0], [0.125, 0.0], [0.15, -0.08], [0.19, -0.17], [0.205, -0.19], [0.15, -0.215], [0.125, -0.18], [0.09, -0.1], [0.065, -0.04]], 0.028, M.bakelite, MG);
      for (let k = 0; k < 4; k++) { const t = (k + 1) / 5, y0 = -t * 0.18, xa = 0.07 + t * 0.075; for (const sd of [-1, 1]) X(xa, xa + 0.045, y0 - 0.003, y0, 0.0015, M.bakelite, sd * 0.0152, MG); } P([[0.148, -0.212], [0.205, -0.188], [0.209, -0.196], [0.152, -0.221]], 0.032, M.blued, MG); extMag(MG, 0.0); /* ribs + floorplate */
      P([[-0.015, 0.0], [0.012, 0.0], [-0.012, -0.096], [-0.046, -0.1], [-0.04, -0.02]], 0.03, M.bakelite);
      X(-0.005, 0.06, -0.027, -0.023, 0.012, M.blued); X(0.056, 0.06, -0.027, 0.0, 0.012, M.blued); X(0.025, 0.03, -0.018, 0.0, 0.006, M.steel);
      X(0.08, 0.1, 0.02, 0.032, 0.012, M.blued, 0.027);
      P([[-0.09, 0.038], [-0.09, -0.012], [-0.15, -0.038], [-0.33, -0.1], [-0.345, -0.095], [-0.345, 0.008], [-0.33, 0.022], [-0.16, 0.034]], 0.042, M.wood); X(-0.352, -0.345, -0.1, 0.012, 0.044, M.blued);
      if (O === 'iron') sightY = 0.057; else { X(-0.03, 0.09, 0.046, 0.058, 0.03, M.black); sightY = optic(O, 0.03, 0.058); }
      hands([-0.03, -0.055], [0.29, 0.008]);
      mz = muzzle(att.muzzle, 0.62, 0.026, 0.009, () => { Cz(0.0118, 0.62, 0.665, 0.026, M.blued, 14); X(0.628, 0.648, 0.03, 0.04, 0.026, M.blued); for (const sd of [-1, 1]) X(0.632, 0.642, 0.02, 0.03, 0.002, M.poly, sd * 0.0118); }); my = 0.026; eject = [0.03, 0.03, 0.022]; break; /* slant brake with side ports */
    }
    case 'smg': {
      if (id === 'ump') { /* boxy polymer .45: square receiver, wide straight mag, skeleton folding stock */
        X(-0.075, 0.2, -0.002, 0.056, 0.05, M.poly); X(-0.05, 0.18, 0.056, 0.063, 0.02, M.black); X(0.12, 0.2, -0.018, 0.0, 0.046, M.poly); for (let x = 0.13; x < 0.19; x += 0.016) X(x, x + 0.008, -0.016, -0.004, 0.047, M.black);
        Cz(0.009, 0.2, 0.275, 0.026, M.steel); X(0.0, 0.05, 0.02, 0.04, 0.0014, M.black, 0.0256); P([[-0.03, -0.002], [-0.005, -0.002], [-0.03, -0.1], [-0.062, -0.104], [-0.055, -0.02]], 0.034, M.poly);
        const MG = parts.mag = sub(); P([[0.05, -0.002], [0.105, -0.002], [0.11, -0.16], [0.056, -0.16]], 0.032, M.poly, MG); X(0.054, 0.112, -0.168, -0.16, 0.036, M.black, 0, MG); extMag(MG, 0.0);
        P([[-0.075, 0.05], [-0.3, 0.044], [-0.31, 0.034], [-0.31, -0.06], [-0.29, -0.066], [-0.17, -0.016], [-0.075, -0.0]], 0.03, M.poly, g, [[[-0.12, 0.032], [-0.28, 0.03], [-0.28, -0.03], [-0.18, -0.005], [-0.12, 0.012]]]);
        sightY = O === 'iron' ? 0.072 : optic(O, 0.05, 0.063); if (O === 'iron') { X(-0.06, -0.04, 0.063, 0.074, 0.014, M.black); X(0.17, 0.18, 0.063, 0.074, 0.006, M.black); }
        hands([-0.04, -0.062], [0.16, -0.01]); mz = muzzle(att.muzzle, 0.275, 0.026, 0.009, null); my = 0.026; eject = [0.02, 0.03, 0.026]; break; }
      if (id === 'vector') { /* angular hyper-SMG: tall slanted housing, mag in front of the grip, folding tube stock */
        P([[-0.085, 0.0], [0.15, 0.0], [0.185, 0.028], [0.175, 0.064], [-0.06, 0.064], [-0.085, 0.044]], 0.046, M.poly); P([[0.0, 0.0], [0.16, 0.0], [0.12, -0.07], [0.06, -0.075], [0.03, -0.03]], 0.044, M.black);
        X(-0.05, 0.16, 0.064, 0.071, 0.02, M.black); Cz(0.008, 0.18, 0.26, 0.04, M.steel);
        P([[-0.06, -0.0], [-0.035, -0.0], [-0.06, -0.1], [-0.09, -0.104], [-0.085, -0.02]], 0.032, M.poly);
        const MG = parts.mag = sub(); P([[-0.03, -0.0], [0.005, -0.0], [0.002, -0.18], [-0.032, -0.18]], 0.026, M.black, MG); extMag(MG, 0.0);
        Cz(0.011, -0.25, -0.085, 0.03, M.black, 12); P([[-0.2, 0.04], [-0.27, 0.04], [-0.275, -0.05], [-0.255, -0.055], [-0.21, 0.0]], 0.036, M.poly);
        sightY = O === 'iron' ? 0.08 : optic(O, 0.05, 0.071); if (O === 'iron') { X(-0.05, -0.03, 0.071, 0.083, 0.014, M.black); X(0.14, 0.15, 0.071, 0.083, 0.006, M.black); }
        hands([-0.07, -0.062], [0.1, -0.06]); mz = muzzle(att.muzzle, 0.26, 0.04, 0.008, null); my = 0.04; eject = [0.03, 0.04, 0.024]; break; }
      if (id === 'p90') { /* bullpup PDW: one rounded shell with a thumbhole grip and the magazine lying on top */
        P([[-0.15, -0.055], [-0.15, 0.03], [-0.1, 0.058], [0.14, 0.058], [0.2, 0.03], [0.2, 0.0], [0.11, -0.012], [0.07, -0.075], [0.03, -0.075], [0.01, -0.02], [-0.06, -0.02], [-0.09, -0.07], [-0.13, -0.07]], 0.052, M.black, g, [[[-0.075, -0.058], [-0.06, -0.026], [-0.02, -0.026], [-0.035, -0.058]]]);
        Cz(0.008, 0.2, 0.25, 0.022, M.steel); const MG = parts.mag = sub(); X(-0.1, 0.14, 0.058, 0.08, 0.044, M.lens, 0, MG); X(-0.1, 0.14, 0.058, 0.062, 0.046, M.poly, 0, MG); extMag(MG, 0.0);
        sightY = O === 'iron' ? 0.094 : optic(O, 0.05, 0.08); if (O === 'iron') { X(-0.02, 0.08, 0.08, 0.1, 0.022, M.black); }
        hands([-0.045, -0.05], [0.09, -0.04]); mz = muzzle(att.muzzle, 0.25, 0.022, 0.008, null); my = 0.022; eject = [-0.08, -0.06, 0.0]; break; }
      if (id === 'mini') { /* compact open-bolt 9mm: square stamped receiver, magazine through the grip, wire stock */
        X(-0.09, 0.15, 0.0, 0.05, 0.048, M.park); X(-0.08, 0.14, 0.05, 0.054, 0.02, M.park); Cz(0.009, 0.15, 0.215, 0.026, M.steel); Cz(0.013, 0.15, 0.17, 0.026, M.black, 12);
        P([[-0.02, 0.0], [0.03, 0.0], [0.03, -0.1], [-0.02, -0.1]], 0.036, M.poly); const MG = parts.mag = sub(); P([[-0.012, -0.1], [0.022, -0.1], [0.024, -0.2], [-0.012, -0.2]], 0.026, M.steel, MG); extMag(MG, 0.0);
        for (const sd of [-1, 1]) Cz(0.003, -0.26, -0.09, 0.02, M.steel, 6, undefined, g, sd * 0.02); X(-0.27, -0.26, -0.03, 0.04, 0.044, M.steel);
        sightY = O === 'iron' ? 0.064 : optic(O, 0.05, 0.054); if (O === 'iron') { X(-0.07, -0.06, 0.054, 0.066, 0.01, M.black); X(0.12, 0.13, 0.054, 0.066, 0.006, M.black); }
        hands([0.005, -0.06], [0.11, -0.005]); mz = muzzle(att.muzzle, 0.215, 0.026, 0.009, null); my = 0.026; eject = [0.04, 0.03, 0.024]; break; }
      Cz(0.023, -0.06, 0.2, 0.024, M.black, 16); X(-0.04, 0.18, 0.044, 0.05, 0.016, M.black);
      for (const sd of [-1, 1]) { X(-0.05, 0.1, 0.03, 0.034, 0.0014, M.steel, sd * 0.0226); X(-0.05, 0.1, 0.012, 0.0145, 0.0014, M.steel, sd * 0.0226); } /* pressed receiver flutes */
      X(0.0, 0.06, 0.018, 0.034, 0.0012, M.poly, 0.0238); X(0.005, 0.055, 0.02, 0.032, 0.004, M.steel, 0.0232); /* ejection port + bolt face */
      X(0.13, 0.19, 0.052, 0.058, 0.006, M.steel, -0.012); X(0.17, 0.176, 0.044, 0.068, 0.006, M.black, -0.016); /* cocking tube slot + folded handle */
      for (const [x, y] of [[-0.045, 0.0], [0.08, 0.0], [-0.045, 0.045], [0.08, 0.046]]) Cz(0.0022, x, x + 0.002, y, M.steel, 8, undefined, g, 0.0232); /* weld spots */
      X(0.18, 0.2, 0.044, 0.05, 0.02, M.black); const hood = add(new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.0025, 6, 16), M.black)); hood.position.set(0, 0.062, -0.19);
      X(0.188, 0.192, 0.047, 0.059, 0.003, M.black);
      Cz(0.012, -0.05, -0.03, 0.061, M.black, 14); X(-0.055, -0.025, 0.044, 0.05, 0.024, M.black);
      Cz(0.008, 0.1, 0.235, 0.048, M.steel); X(0.2, 0.215, 0.045, 0.06, 0.005, M.black, -0.02);
      P([[0.1, -0.01], [0.25, -0.005], [0.26, 0.012], [0.25, 0.04], [0.1, 0.04]], 0.05, M.black); Cz(0.008, 0.25, 0.29, 0.024, M.steel);
      for (let x = 0.115; x < 0.245; x += 0.018) for (const sd of [-1, 1]) X(x, x + 0.009, -0.004, 0.034, 0.0014, M.poly, sd * 0.0256); /* grooved handguard */
      Cz(0.0125, 0.258, 0.27, 0.024, M.black, 14); /* barrel collar with the tri-lug */
      P([[-0.07, 0.002], [0.06, 0.002], [0.06, -0.02], [0.04, -0.03], [0.0, -0.03], [-0.04, -0.022], [-0.07, -0.012]], 0.036, M.black);
      Cz(0.007, -0.03, -0.026, -0.008, M.steel, 12, undefined, g, 0.019); X(-0.034, -0.012, -0.0105, -0.0055, 0.003, M.steel, 0.0215); /* ambi selector drum + lever */
      for (const [x, y] of [[-0.06, -0.006], [0.045, -0.006]]) Cz(0.003, x, x + 0.003, y, M.steel, 8, undefined, g, 0.019); /* trigger-group pins */
      P([[-0.028, -0.022], [-0.005, -0.022], [-0.03, -0.105], [-0.062, -0.108], [-0.055, -0.03]], 0.032, M.black);
      const MG = parts.mag = sub(); P([[0.06, 0.0], [0.09, 0.0], [0.105, -0.07], [0.135, -0.15], [0.11, -0.16], [0.082, -0.08], [0.062, -0.03]], 0.022, M.steel, MG);
      for (const sd of [-1, 1]) P([[0.07, -0.02], [0.08, -0.02], [0.112, -0.13], [0.102, -0.13]], 0.0014, M.black, MG, null, sd * 0.0115); /* stiffening rib */
      P([[0.108, -0.152], [0.137, -0.146], [0.139, -0.153], [0.111, -0.165]], 0.026, M.black, MG); extMag(MG, 0.0); /* floorplate */
      if (id === 'mp5') P([[-0.055, 0.045], [-0.3, 0.036], [-0.305, 0.026], [-0.305, -0.06], [-0.29, -0.066], [-0.16, -0.012], [-0.055, 0.0]], 0.04, M.poly); /* the classic: fixed polymer stock */
      else { for (const sd of [-1, 1]) Cz(0.004, -0.24, -0.06, 0.03, M.steel, 8, undefined, g, sd * 0.014); P([[-0.25, 0.045], [-0.235, 0.045], [-0.235, -0.04], [-0.25, -0.045]], 0.045, M.black); }
      if (O === 'iron') sightY = 0.06; else sightY = optic(O, 0.05, 0.05);
      hands([-0.04, -0.062], [0.18, 0.0]);
      mz = muzzle(att.muzzle, 0.29, 0.024, 0.008, () => Cz(0.011, 0.27, 0.29, 0.024, M.black, 6)); my = 0.024; eject = [0.02, 0.03, 0.024]; break;
    }
    case 'shotgun': {
      if (id === 'db' && GUNMDL.db) { /* the real sawn-off double-barrel model (CC0): muzzle toward +x → quarter turn, scaled to 0.6 m, fitted to bore, grip and barrels */
        const k = 0.132, mg = GUNMDL.db.clone(true); mg.scale.setScalar(k); mg.rotation.y = Math.PI / 2; mg.position.set(0, -0.0017, -0.194); g.add(mg); mg.traverse(o => { if (o.isMesh) o.castShadow = true; });
        sightY = 0.05; hands([-0.07, -0.036], [0.22, 0.0]); mz = 0.436; my = 0.026; eject = [0.06, 0.02, 0.024]; casing = 'shell'; parts.model = 'db'; break; }
      P([[-0.05, -0.012], [0.17, -0.012], [0.17, 0.046], [0.0, 0.048], [-0.03, 0.042], [-0.05, 0.03]], 0.046, M.blued);
      X(0.02, 0.1, 0.005, 0.034, 0.002, M.black, 0.0235);
      X(0.03, 0.09, 0.009, 0.03, 0.003, M.steel, 0.0222); { const sh = add(new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 0.05, 12), M.red)); sh.rotation.x = Math.PI / 2; sh.position.set(0.0165, 0.02, -0.06); } /* bolt face + a shell in the port */
      X(0.0, 0.12, -0.013, -0.011, 0.034, M.black); X(0.02, 0.11, -0.0115, -0.008, 0.028, M.steel); /* loading port + shell lifter */
      for (const [x, y] of [[-0.03, 0.0], [0.14, 0.0], [0.14, 0.034]]) for (const sd of [-1, 1]) Cz(0.0028, x, x + 0.002, y, M.steel, 8, undefined, g, sd * 0.0232); /* trigger-group pins */
      Cz(0.005, -0.04, -0.03, 0.05, M.red, 10, undefined, g, 0); /* tang safety */
      for (const sd of [-1, 1]) X(0.17, 0.27, -0.018, -0.012, 0.0025, M.steel, sd * 0.0128); /* action bars from the pump */
      Cz(0.0135, 0.17, 0.66, 0.026, M.blued, 16); X(0.17, 0.66, 0.039, 0.044, 0.008, M.blued); X(0.645, 0.65, 0.044, 0.049, 0.004, M.brass);
      Cz(0.0125, 0.17, 0.56, -0.006, M.blued, 14); Cz(0.014, 0.56, 0.58, -0.006, M.blued, 14);
      Cz(0.009, 0.58, 0.592, -0.006, M.steel, 12); X(0.583, 0.59, -0.024, -0.017, 0.006, M.steel); /* cap + sling swivel */
      X(0.5, 0.515, -0.012, 0.03, 0.03, M.black); /* barrel clamp */
      { const bd = add(new THREE.Mesh(new THREE.SphereGeometry(0.0032, 8, 6), M.brass)); bd.position.set(0, 0.0478, -0.648); } /* bead sight */
      const SGF = id === 'autoshotgun' ? M.poly : id === 'slug' ? M.od : M.wood; /* each 12-gauge its own furniture */
      if (id === 'autoshotgun') { const SM = sub(); P([[0.03, -0.012], [0.12, -0.012], [0.13, -0.11], [0.04, -0.11]], 0.036, M.black, SM); X(0.03, 0.135, -0.118, -0.11, 0.04, M.steel, 0, SM); rail(-0.03, 0.16, 0.048); } /* detachable box mag + top rail */
      if (id === 'slug') { Cz(0.017, 0.17, 0.5, 0.026, M.od, 16); X(0.1, 0.36, 0.044, 0.054, 0.02, M.black); X(-0.04, -0.02, 0.046, 0.062, 0.02, M.black); X(0.6, 0.612, 0.044, 0.06, 0.012, M.black); } /* rifled shroud, cantilever rail, ghost-ring sights */
      const PP = parts.pump = sub(); Cz(0.023, 0.25, 0.42, -0.006, SGF, 16, undefined, PP); for (let x = 0.27; x < 0.41; x += 0.018) Cz(0.0235, x, x + 0.004, -0.006, M.black, 16, undefined, PP); Cz(0.0245, 0.25, 0.258, -0.006, M.wood, 16, undefined, PP); Cz(0.0245, 0.412, 0.42, -0.006, M.wood, 16, undefined, PP); /* flared ends */
      P([[-0.05, 0.032], [-0.08, 0.03], [-0.38, 0.01], [-0.39, 0.012], [-0.395, -0.12], [-0.375, -0.128], [-0.14, -0.06], [-0.1, -0.07], [-0.08, -0.05], [-0.05, -0.01]], 0.044, SGF); X(-0.408, -0.394, -0.126, 0.012, 0.044, M.black); for (let y = -0.115; y < 0.005; y += 0.016) X(-0.41, -0.407, y, y + 0.006, 0.046, M.poly); /* ribbed recoil pad */
      Cz(0.004, -0.3, -0.29, -0.11, M.steel, 8, undefined, g, 0.0225); /* stock sling stud */
      X(-0.02, 0.05, -0.036, -0.032, 0.012, M.blued); X(0.046, 0.05, -0.036, -0.012, 0.012, M.blued); X(0.015, 0.02, -0.03, -0.012, 0.005, M.steel);
      if (O === 'iron') sightY = 0.047; else sightY = optic(O, 0.06, 0.048);
      hands([-0.07, -0.042], [0.33, -0.022]);
      mz = 0.66; my = 0.026; eject = [0.06, 0.02, 0.024]; casing = 'shell'; break;
    }
    case 'lmg': {
      P([[-0.12, -0.01], [0.2, -0.01], [0.2, 0.058], [-0.1, 0.062], [-0.12, 0.05]], 0.06, M.park);
      P([[-0.08, 0.058], [0.16, 0.058], [0.16, 0.078], [-0.06, 0.082], [-0.08, 0.075]], 0.058, M.park); const ry = rail(-0.06, 0.15, 0.084);
      Cz(0.006, -0.085, -0.07, 0.07, M.steel, 10, undefined, g, 0); X(0.13, 0.16, 0.06, 0.066, 0.064, M.steel); /* feed-cover hinge pin + latch */
      for (const sd of [-1, 1]) X(-0.07, 0.14, 0.056, 0.059, 0.0016, M.black, sd * 0.0302); /* cover seam */
      X(0.02, 0.12, 0.018, 0.044, 0.0012, M.poly, 0.0306); X(0.025, 0.115, 0.022, 0.04, 0.004, M.steel, 0.0296); /* ejection port + bolt */
      X(0.1, 0.18, 0.004, 0.012, 0.0014, M.black, 0.0306); X(0.1, 0.112, -0.002, 0.018, 0.012, M.steel, 0.034); /* charging-handle slot + handle */
      for (const [x, y] of [[-0.1, 0.0], [-0.1, 0.045], [0.18, 0.0], [0.18, 0.045], [0.05, -0.002], [-0.03, 0.05]]) Cz(0.0024, x, x + 0.002, y, M.steel, 8, undefined, g, 0.0302); /* rivets */
      for (let i = 0; i < 6; i++) { const t = i / 5, x = 0.005 + t * 0.04, y = 0.02 - t * 0.03; const rd = add(new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.026, 8), M.brass)); rd.rotation.z = Math.PI / 2; rd.position.set(-0.04 - t * 0.012, y, -x); X(x - 0.002, x + 0.002, y - 0.005, y + 0.005, 0.03, M.black, -0.04 - t * 0.012); } /* the belt: linked rounds feeding in from the box */
      X(0.2, 0.36, 0.03, 0.05, 0.032, M.black); Cz(0.011, 0.2, 0.66, 0.03, M.steel, 12); Cz(0.009, 0.2, 0.48, 0.008, M.steel);
      Cz(0.0145, 0.36, 0.5, 0.03, M.black, 16, undefined, g, 0, true); for (let x = 0.372; x < 0.49; x += 0.016) for (const sd of [-1, 1]) Cz(0.003, x, x + 0.002, 0.03, M.poly, 8, undefined, g, sd * 0.0146); /* perforated heat shield */
      X(0.47, 0.5, 0.0, 0.03, 0.03, M.black); Cz(0.0035, 0.48, 0.49, 0.04, M.steel, 8, undefined, g, 0.016); /* gas block + regulator */
      P([[0.2, -0.01], [0.34, -0.006], [0.34, 0.028], [0.2, 0.03]], 0.06, M.black);
      for (const sd of [-1, 1]) Cz(0.005, 0.38, 0.62, 0.0, M.black, 8, undefined, g, sd * 0.012); X(0.48, 0.5, -0.008, 0.02, 0.04, M.black);
      for (const x of [0.25, 0.33]) X(x, x + 0.012, 0.05, 0.1, 0.01, M.black); X(0.25, 0.345, 0.095, 0.106, 0.014, M.black);
      const MG = parts.mag = sub(); if (id === 'rpk') { P([[0.02, -0.01], [0.1, -0.01], [0.13, -0.1], [0.17, -0.2], [0.18, -0.24], [0.11, -0.26], [0.09, -0.2], [0.06, -0.1]], 0.03, M.bakelite, MG); } else { P([[0.0, -0.01], [0.14, -0.01], [0.145, -0.14], [0.0, -0.14]], 0.1, M.od, MG, null, -0.02); X(0.02, 0.12, -0.06, -0.05, 0.102, M.black, -0.02, MG);
      for (const y of [-0.035, -0.115]) X(0.0, 0.145, y - 0.003, y, 0.103, M.leather, -0.02, MG); X(0.03, 0.11, -0.14, -0.13, 0.06, M.leather, -0.02, MG); Cz(0.004, 0.06, 0.08, -0.025, M.steel, 8, undefined, MG, 0.032); } /* pouch straps, sling, snap */
      P([[-0.025, -0.01], [0.0, -0.01], [-0.03, -0.1], [-0.064, -0.104], [-0.06, -0.03]], 0.032, M.black);
      if (id === 'rpk') P([[-0.12, 0.04], [-0.38, 0.02], [-0.39, 0.012], [-0.39, -0.1], [-0.37, -0.11], [-0.24, -0.05], [-0.12, -0.012]], 0.044, M.wood); /* club-foot wooden stock */
      else if (id === 'mg') { P([[-0.12, 0.05], [-0.38, 0.046], [-0.39, 0.036], [-0.39, -0.08], [-0.37, -0.086], [-0.2, -0.02], [-0.12, -0.005]], 0.05, M.black); Cz(0.011, 0.66, 0.8, 0.03, M.steel, 12); X(0.4, 0.52, 0.06, 0.07, 0.012, M.black); for (const x of [0.42, 0.5]) X(x, x + 0.01, 0.044, 0.064, 0.01, M.black); } /* GPMG: solid butt, long barrel, carry handle */
      else P([[-0.12, 0.04], [-0.36, 0.04], [-0.37, 0.03], [-0.37, -0.09], [-0.35, -0.095], [-0.2, -0.03], [-0.12, -0.01]], 0.044, M.black, g, [[[-0.33, 0.015], [-0.22, 0.015], [-0.2, -0.008], [-0.335, -0.06]]]);
      if (O === 'iron') { X(-0.045, -0.025, ry, ry + 0.022, 0.02, M.black); X(0.6, 0.606, 0.041, ry + 0.02, 0.004, M.black); sightY = ry + 0.019; }
      else sightY = optic(O, 0.02, ry);
      hands([-0.045, -0.06], [0.27, 0.0]);
      mz = muzzle(att.muzzle, id === 'mg' ? 0.8 : 0.66, 0.03, 0.011, () => { Cz(0.0135, 0.66, 0.71, 0.03, M.black, 12); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.785; X(0.675, 0.71, 0.03 + Math.sin(a) * 0.0115 - 0.0025, 0.03 + Math.sin(a) * 0.0115 + 0.0025, 0.004, M.poly, Math.cos(a) * 0.0115); } }); my = 0.03; eject = [0.05, -0.01, 0.0]; break; /* slotted flash hider */
    }
    case 'sniper': {
      if (id === 'bolt' && GUNMDL.lee) { /* the real Lee-Enfield model (CC0): muzzle toward -x; rotated, scaled to 1.1 m, fitted to bore, wrist and fore-end, scope on the receiver */
        const k = 0.00117, mg = GUNMDL.lee.clone(true); mg.scale.setScalar(k); mg.rotation.y = -Math.PI / 2; mg.position.set(0, 0.03 - 58 * k, -0.214); g.add(mg); mg.traverse(o => { if (o.isMesh) o.castShadow = true; });
        sightY = optic('scope', 0.08, 0.045); hands([-0.055, -0.025], [0.448, 0.017]);
        mz = muzzle(att.muzzle, 0.764, 0.03, 0.012, null); my = 0.03; eject = [0.08, 0.06, 0.02]; parts.model = 'lee'; break; }
      P([[0.08, -0.035], [0.47, -0.03], [0.48, -0.01], [0.47, 0.02], [0.08, 0.022]], 0.052, M.fde);
      Cz(0.019, -0.1, 0.13, 0.03, M.steel, 16);
      const B = parts.bolt = sub(); Cz(0.009, -0.13, -0.05, 0.03, M.steel, 12, undefined, B); X(-0.082, -0.072, 0.012, 0.032, 0.04, M.steel, 0.03, B);
      const kn = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 8), M.black); kn.position.set(0.052, 0.012, 0.077); B.add(kn);
      Cz(0.014, 0.13, 0.82, 0.03, M.steel, 14, 0.012);
      for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; X(0.25, 0.74, 0.03 + Math.sin(a) * 0.0128 - 0.0016, 0.03 + Math.sin(a) * 0.0128 + 0.0016, 0.0032, M.poly, Math.cos(a) * 0.0128); } /* fluted barrel */
      for (const sd of [-1, 1]) X(-0.09, 0.12, 0.02, 0.022, 0.0014, M.black, sd * 0.019); X(0.1, 0.13, 0.008, 0.03, 0.04, M.steel); /* receiver seams, recoil lug */
      X(-0.03, 0.05, 0.022, 0.04, 0.0014, M.poly, 0.0192); /* ejection port */
      for (let x = 0.2; x < 0.46; x += 0.03) for (const sd of [-1, 1]) X(x, x + 0.016, -0.018, 0.008, 0.0016, M.poly, sd * 0.0262); /* forend vents */
      X(0.32, 0.46, -0.04, -0.032, 0.022, M.black); for (let x = 0.325; x < 0.455; x += 0.012) X(x, x + 0.005, -0.043, -0.04, 0.022, M.black); /* bipod rail */
      P([[0.82, 0.014], [0.88, 0.014], [0.88, 0.046], [0.82, 0.046]], 0.03, M.black); for (const x of [0.835, 0.85, 0.865]) X(x, x + 0.005, 0.018, 0.042, 0.032, M.steel);
      const MG = parts.mag = sub(); X(0.0, 0.09, -0.07, -0.015, 0.036, M.black, 0, MG); for (const sd of [-1, 1]) X(0.01, 0.08, -0.05, -0.046, 0.0014, M.steel, sd * 0.0185, MG); X(-0.004, 0.094, -0.076, -0.068, 0.04, M.steel, 0, MG); /* rib + floorplate */
      X(-0.02, 0.05, -0.045, -0.041, 0.012, M.black); X(0.046, 0.05, -0.045, -0.02, 0.012, M.black); X(0.02, 0.025, -0.037, -0.02, 0.005, M.steel);
      P([[-0.04, -0.01], [-0.015, -0.01], [-0.04, -0.1], [-0.072, -0.104], [-0.066, -0.03]], 0.034, M.fde);
      P([[-0.1, 0.03], [-0.15, 0.035], [-0.42, 0.042], [-0.43, 0.03], [-0.43, -0.12], [-0.41, -0.13], [-0.3, -0.09], [-0.22, -0.05], [-0.12, -0.035], [-0.1, -0.02]], 0.05, M.fde, g, [[[-0.36, 0.0], [-0.26, 0.0], [-0.24, -0.03], [-0.34, -0.07]]]);
      X(-0.38, -0.2, 0.042, 0.07, 0.03, M.black); X(-0.442, -0.43, -0.13, 0.042, 0.05, M.black);
      for (const x of [-0.34, -0.24]) X(x, x + 0.007, 0.036, 0.044, 0.007, M.steel); /* cheek-riser posts */
      Cz(0.009, -0.29, -0.28, 0.056, M.steel, 14, undefined, g, 0.024); /* cheek-riser knob */
      X(-0.32, -0.3, -0.14, -0.105, 0.02, M.black); /* rear monopod */
      for (let y = -0.12; y < 0.035; y += 0.016) X(-0.446, -0.442, y, y + 0.007, 0.052, M.poly); /* butt pad ribs */
      if (id === 'fifty') { X(0.86, 0.96, 0.008, 0.052, 0.05, M.black); for (const x of [0.875, 0.905, 0.935]) for (const sd of [-1, 1]) X(x, x + 0.016, 0.016, 0.044, 0.004, M.poly, sd * 0.0252); X(-0.01, 0.12, -0.12, -0.015, 0.048, M.black); for (const sd of [-1, 1]) { Cz(0.006, 0.42, 0.7, -0.035, M.black, 8, undefined, g, sd * 0.018); X(0.69, 0.72, -0.045, -0.025, 0.012, M.black, sd * 0.018); } } /* .50: three-port brake, big box, folded bipod */
      sightY = optic('scope', 0.0, 0.06);
      hands([-0.055, -0.062], [0.3, -0.04]);
      mz = muzzle(att.muzzle, id === 'fifty' ? 0.96 : 0.88, 0.03, 0.014, att.muzzle ? null : () => {}); my = 0.03; eject = [-0.05, 0.035, 0.02]; break;
    }
    case 'knife': {
      P([[0.0, 0.0], [0.15, 0.003], [0.185, 0.012], [0.16, 0.022], [0.0, 0.022]], 0.0045, M.blade); X(0.005, 0.14, 0.017, 0.019, 0.005, M.steel);
      X(-0.01, 0.0, -0.012, 0.034, 0.03, M.black); Cz(0.013, -0.115, -0.01, 0.011, M.black, 10); for (let x = -0.1; x < -0.02; x += 0.012) Cz(0.0136, x, x + 0.003, 0.011, M.poly, 10);
      parts.gripPt = mark(-0.06, 0.011); if (withHands) { X(-0.095, -0.025, -0.02, 0.04, 0.05, gloveMat); limb(new V3(0.0, -0.01, 0.06), new V3(0.08, -0.22, 0.4), 0.036, sleeveMat); }
      mz = 0.18; my = 0.01; sightY = 0; break;
    }
    case 'bknife': { // ballistic knife: a fat tube handle holding the spring, release lever, and the blade (fired off when the mag is empty)
      const BL = parts.warhead = sub(); P([[0.0, 0.0], [0.15, 0.003], [0.185, 0.012], [0.16, 0.022], [0.0, 0.022]], 0.0045, M.blade, BL); X(0.005, 0.14, 0.017, 0.019, 0.005, M.steel, 0, BL);
      X(-0.012, 0.0, -0.014, 0.036, 0.034, M.steel); Cz(0.017, -0.13, -0.008, 0.011, M.black, 12); for (let x = -0.12; x < -0.02; x += 0.014) Cz(0.0178, x, x + 0.004, 0.011, M.poly, 12);
      X(-0.09, -0.05, 0.028, 0.034, 0.008, M.steel); Cz(0.012, -0.142, -0.13, 0.011, M.steel, 10); /* release lever + end cap */
      parts.gripPt = mark(-0.07, 0.011); if (withHands) { X(-0.105, -0.025, -0.022, 0.042, 0.054, gloveMat); limb(new V3(0.0, -0.01, 0.06), new V3(0.08, -0.22, 0.4), 0.036, sleeveMat); }
      mz = 0.18; my = 0.01; sightY = 0; break;
    }
    case 'sword': {
      P([[0.0, -0.022], [0.38, -0.03], [0.47, -0.012], [0.5, 0.012], [0.46, 0.03], [0.0, 0.02]], 0.004, M.black); P([[0.01, -0.03], [0.38, -0.038], [0.47, -0.02], [0.47, -0.012], [0.38, -0.03], [0.01, -0.022]], 0.0045, M.blade);
      X(-0.012, 0.0, -0.03, 0.03, 0.02, M.poly); Cz(0.016, -0.14, -0.012, 0.0, M.poly, 10); X(-0.145, -0.125, -0.02, 0.02, 0.026, M.poly);
      parts.gripPt = mark(-0.07, 0.0); if (withHands) { X(-0.11, -0.03, -0.03, 0.03, 0.05, gloveMat); limb(new V3(0.0, -0.02, 0.07), new V3(0.08, -0.22, 0.4), 0.036, sleeveMat); }
      mz = 0.5; my = 0; sightY = 0; break;
    }
    case 'xbow': { // crossbow: skeleton stock, pistol grip, flight rail, riser, swept limbs with cams, string drawn back to the latch, bolt on the rail
      P([[-0.36, -0.015], [-0.06, 0.005], [-0.05, -0.03], [-0.1, -0.035], [-0.15, -0.075], [-0.36, -0.1]], 0.032, M.poly, g, [[[-0.32, -0.035], [-0.17, -0.025], [-0.2, -0.065], [-0.32, -0.08]]]); /* skeleton stock */
      P([[-0.07, -0.005], [-0.025, -0.005], [-0.04, -0.115], [-0.078, -0.112]], 0.028, M.poly); X(-0.02, 0.01, -0.03, -0.012, 0.005, M.steel); /* grip + trigger */
      X(-0.08, 0.46, -0.006, 0.026, 0.042, M.black); X(-0.06, 0.44, 0.026, 0.031, 0.01, M.steel); /* receiver + flight rail */
      X(0.1, 0.32, -0.04, -0.006, 0.036, M.poly); for (let k = 0; k < 6; k++) X(0.12 + k * 0.03, 0.135 + k * 0.03, -0.042, -0.038, 0.038, M.black); /* fore-grip with ribs */
      X(0.42, 0.5, -0.028, 0.05, 0.07, M.steel); X(0.5, 0.52, -0.06, 0.012, 0.03, M.black); /* riser + stirrup */
      const LM = sub(); for (const s of [-1, 1]) { const l = new THREE.Mesh(_gBox, M.black); l.scale.set(0.3, 0.018, 0.034); l.position.set(s * 0.17, 0.02, -0.455); l.rotation.y = s * 0.32; LM.add(l);
        const cam = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 14), M.steel); cam.position.set(s * 0.31, 0.02, -0.41); LM.add(cam);
        const str = new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.0016, 1, 4), M.black), a = new V3(s * 0.31, 0.02, -0.41), b = new V3(0, 0.03, -0.12), mid = a.clone().add(b).multiplyScalar(0.5); str.position.copy(mid); str.scale.y = a.distanceTo(b); str.quaternion.setFromUnitVectors(new V3(0, 1, 0), b.clone().sub(a).normalize()); LM.add(str); }
      X(0.1, 0.13, 0.02, 0.04, 0.03, M.steel); /* string latch */
      const BL = parts.warhead = sub(); Cz(0.0045, 0.12, 0.6, 0.038, M.steel, 8, undefined, BL); Cz(0.011, 0.6, 0.64, 0.038, M.steel, 6, 0.001, BL); for (const r of [0, 2.1, 4.2]) X(0.13, 0.18, 0.038 + Math.sin(r) * 0.009, 0.038 + Math.sin(r) * 0.009 + 0.002, 0.003, M.red, Math.cos(r) * 0.009, BL); /* bolt + broadhead + vanes */
      sightY = O === 'iron' ? 0.062 : optic(O, 0.0, 0.05); if (O === 'iron') { X(-0.02, 0.0, 0.031, 0.062, 0.012, M.black); X(0.4, 0.415, 0.05, 0.062, 0.006, M.black); }
      hands([-0.05, -0.06], [0.22, -0.04]); mz = 0.6; my = 0.038; eject = null; break; }
    case 'rpg': { // shoulder-fired launcher: tube, warhead, grips, iron sight
      Cz(0.036, -0.48, 0.5, 0.03, M.od, 16); Cz(0.042, -0.5, -0.42, 0.03, M.black, 16); Cz(0.041, 0.44, 0.52, 0.03, M.black, 16);
      const WH = parts.warhead = sub(); Cz(0.034, 0.52, 0.6, 0.03, M.od, 14, 0.044, WH); Cz(0.044, 0.6, 0.72, 0.03, M.od, 14, 0.044, WH); Cz(0.044, 0.72, 0.84, 0.03, M.od, 14, 0.008, WH);
      Cz(0.052, -0.56, -0.5, 0.03, M.black, 18, 0.042, g, 0, true); /* flared venturi */
      for (const x of [-0.25, 0.25]) Cz(0.038, x, x + 0.014, 0.03, M.steel, 16); /* tube bands */
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.785; X(0.53, 0.59, 0.03 + Math.sin(a) * 0.04 - 0.002, 0.03 + Math.sin(a) * 0.04 + 0.002, 0.004, M.od, Math.cos(a) * 0.04, WH); } /* warhead fins */
      Cz(0.009, 0.84, 0.88, 0.03, M.steel, 10, 0.004, WH); /* fuze tip */
      X(0.0, 0.24, -0.004, 0.006, 0.075, M.wood); /* wooden heat guard */
      X(0.03, 0.036, -0.03, -0.012, 0.005, M.steel); P([[0.01, -0.012], [0.06, -0.012], [0.06, -0.016], [0.045, -0.035], [0.012, -0.035]], 0.008, M.black, g, [[[0.02, -0.016], [0.054, -0.016], [0.042, -0.031], [0.018, -0.031]]]); /* trigger + guard */
      for (const x of [-0.3, 0.3]) X(x, x + 0.008, -0.012, -0.004, 0.012, M.steel); /* sling swivels */
      X(0.02, 0.2, -0.06, 0.0, 0.03, M.wood); P([[0.0, -0.005], [0.03, -0.005], [0.0, -0.12], [-0.03, -0.12]], 0.03, M.black); P([[0.22, -0.005], [0.25, -0.005], [0.24, -0.1], [0.21, -0.1]], 0.03, M.black);
      X(0.1, 0.13, 0.066, 0.1, 0.012, M.black, -0.022); X(0.1, 0.104, 0.1, 0.112, 0.004, M.black, -0.022); sightY = 0.106;
      hands([0.0, -0.06], [0.22, -0.055]); mz = 0.85; my = 0.03; eject = null; break;
    }
    case 'aa': { // shoulder-fired anti-air launcher: long slim launch tube, grip/battery unit, folding IFF antenna, open sight frame, seeker dome
      Cz(0.033, -0.66, 0.62, 0.03, M.od, 18); Cz(0.039, 0.58, 0.66, 0.03, M.black, 18); Cz(0.04, -0.7, -0.6, 0.03, M.black, 18, 0.036);
      for (const x of [-0.42, -0.12, 0.2, 0.44]) Cz(0.035, x, x + 0.012, 0.03, M.steel, 16); /* tube bands */
      const WH = parts.warhead = sub(); Cz(0.03, 0.64, 0.68, 0.03, M.steel, 14, 0.02, WH); Cz(0.02, 0.68, 0.695, 0.03, M.glass || M.steel, 12, 0.006, WH); /* seeker dome behind the front cap */
      X(-0.02, 0.2, -0.045, -0.002, 0.05, M.black); /* grip / gripstock unit */
      P([[0.0, -0.04], [0.03, -0.04], [0.0, -0.15], [-0.03, -0.15]], 0.03, M.black); X(0.03, 0.036, -0.06, -0.044, 0.005, M.steel); /* pistol grip + trigger */
      Cz(0.022, 0.08, 0.22, -0.075, M.black, 12); Cz(0.023, 0.21, 0.225, -0.075, M.steel, 12); /* battery/coolant unit under the tube */
      X(0.27, 0.28, 0.05, 0.17, 0.075, M.black); X(0.272, 0.278, 0.06, 0.16, 0.08, M.steel); /* folding IFF antenna */
      X(-0.04, -0.03, 0.062, 0.13, 0.05, M.black, -0.055); X(-0.04, 0.1, 0.122, 0.13, 0.006, M.black, -0.055); X(0.09, 0.1, 0.062, 0.13, 0.05, M.black, -0.055); /* open sight frame, offset left like the real one */
      X(-0.33, -0.31, 0.05, 0.07, 0.03, M.black); sightY = 0.1;
      hands([0.0, -0.1], [0.24, -0.06]); mz = 0.7; my = 0.03; eject = null; break;
    }
    case 'shield': { /* ballistic shield: dark composite slab, smoked viewport near the top, armoured rim; held left of centre */
      const sh = new THREE.Group(), comp = new THREE.MeshStandardMaterial({ color: 0x23262a, roughness: 0.55, metalness: 0.25 }), rim = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.4, metalness: 0.6 });
      const slab = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.86, 0.03), comp); sh.add(slab);
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.11, 0.034), new THREE.MeshStandardMaterial({ color: 0x5a7080, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.45 })); win.position.set(0, 0.29, 0); sh.add(win);
      for (const [w, h, x, y] of [[0.6, 0.03, 0, 0.44], [0.6, 0.03, 0, -0.44], [0.03, 0.9, 0.29, 0], [0.03, 0.9, -0.29, 0], [0.36, 0.015, 0, 0.36], [0.36, 0.015, 0, 0.22]]) { const r = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.045), rim); r.position.set(x, y, 0); sh.add(r); }
      for (let k = -2; k <= 2; k++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.01, 8), rim); b.rotation.x = Math.PI / 2; b.position.set(k * 0.12, -0.41, -0.02); sh.add(b); }
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.05), new THREE.MeshStandardMaterial({ color: 0xc9b25a, roughness: 0.7 })); stripe.position.set(0, -0.08, -0.0165); stripe.rotation.y = Math.PI; sh.add(stripe);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.14, 0.05), rim); grip.position.set(0.06, -0.02, 0.05); sh.add(grip);
      sh.scale.setScalar(0.5); sh.position.set(-0.13, -0.09, 0.0); sh.rotation.set(0.04, 0.42, 0.03); add(sh); sh.traverse(o => { if (o.isMesh) o.castShadow = false; }); parts.shieldMesh = sh;
      parts.gripPt = mark(0, 0); mz = 0.1; my = 0; sightY = 0; break;
    }
    case 'pan': {
      Cz(0.011, -0.12, 0.1, 0.0, M.iron, 10); const pan = add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.105, 0.035, 22), M.iron)); pan.rotation.z = Math.PI / 2; pan.position.set(0, 0, -0.2);
      const inside = add(new THREE.Mesh(new THREE.CircleGeometry(0.103, 22), GMAT.steel)); inside.rotation.y = -Math.PI / 2; inside.position.set(-0.0182, 0, -0.2);
      parts.gripPt = mark(-0.07, 0.0); if (withHands) { X(-0.11, -0.03, -0.03, 0.03, 0.05, gloveMat); limb(new V3(0.0, -0.02, 0.07), new V3(0.08, -0.22, 0.4), 0.036, sleeveMat); }
      mz = 0.32; my = 0; sightY = 0; break;
    }
  }
  parts.muzzlePt = mark(mz, my);
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.flash, color: 0xffe0a0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  flash.position.set(0, my, -(mz + 0.04)); flash.visible = false; g.add(flash);
  /* the forward flame: two crossed ragged tongues along the bore, re-rolled every shot */
  const flame = new THREE.Group(), fm = new THREE.MeshBasicMaterial({ map: flameTex(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, color: 0xffd9a0 });
  if (SFGUN[id] && !parts.model) { /* real model over the procedural layout: hide the procedural body, fit the model to its length, front and bore */
    g.updateMatrixWorld(true); const pb = new THREE.Box3(), hide = [], arm = new Set([sleeveMat, gloveMat, cuffMat]); g.traverse(o => { if (o.isMesh && !o.userData.keep && !arm.has(o.material) && !(o.parent && o.parent.userData.hand)) { hide.push(o); pb.expandByObject(o); } });
    if (!pb.isEmpty()) { const L = pb.max.z - pb.min.z, m = SFGUN[id].clone(true), sc = L * (W0.sfScale || 1); m.scale.setScalar(sc); m.position.set(0, my, pb.min.z + sc / 2 + (W0.sfShift || 0) * L); g.add(m); sfSplitMag(id, att, parts, g, m, my); sfSplitPump(id, parts, g, m); if (W0.cat === 'LMG') try { lmgBelt(parts, g); } catch (e) {} hide.forEach(o => { o.visible = false; });
      const U = SFGUN[id].userData, rail = my + U.rail * sc; let om = null; g.traverse(o => { if (o.isMesh && o.userData.optic && o.visible) { const b = new THREE.Box3().setFromObject(o); om = om ? om.union(b) : b; } });
      if (om) { const d = rail - om.min.y; g.traverse(o => { if (o.userData.optic) o.position.y += d; }); sightY += d; } /* seat the attachment optic on the model's real rail */
      else if (U.hasOptic && gid !== 'pistol' && gid !== 'launcher' && id !== 'rpg') sightY = optic('reddot', 0.04, rail); /* the model came with a dot sight: give it our see-through one */
      else sightY = my + U.front * sc + 0.0015; /* iron sights: eye on the tip of the model's front post */
      parts.model = 'sf-' + id; } }
  const fg = new THREE.PlaneGeometry(1, 0.32); fg.translate(0.5, 0, 0); for (const r of [0, Math.PI / 2]) { const q = new THREE.Mesh(fg, fm); q.rotation.set(r, 0, 0); flame.add(q); }
  flame.rotation.y = Math.PI / 2; const fp = new THREE.Group(); fp.add(flame); fp.position.set(0, my, -(mz + 0.01)); fp.visible = false; g.add(fp); parts.flame = fp;
  if (W0.gscale) { g.scale.z = W0.gscale; mz *= W0.gscale; }
  if (W0.finish && gid !== 'rifle' && gid !== 'dmr') { const F = M[W0.finish], swap = new Set([M.park, M.blued, M.fde, M.od, M.wood, M.poly]); g.traverse(o => { if (o.isMesh && swap.has(o.material) && o.material !== F) o.material = F; }); }
  /* reload choreography points (three.js space): where the support hand grabs the magazine, and where it racks the action on an empty reload */
  if (parts.mag) { parts.mag.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(parts.mag); if (!bb.isEmpty()) { const c = bb.getCenter(new V3()); parts.magPt = new V3(c.x - 0.03, bb.min.y + 0.035, c.z); parts.magTop = new V3(c.x, bb.max.y, bb.min.z).sub(parts.mag.position); } }
  { const R = { rifle: [-0.06, 0.062, 0.0], dmr: [-0.06, 0.062, 0.0], ak: [0.13, 0.035, 0.034], smg: [0.173, 0.06, -0.016], lmg: [0.106, 0.008, 0.04], sniper: [-0.09, 0.035, 0.035], pistol: [-0.02, 0.032, 0.0] }[gid];
    parts.rackPt = R ? new V3(R[2], R[1], -R[0]) : null; parts.portPt = gid === 'shotgun' ? new V3(0.0, -0.02, -0.07) : null; }
  /* #188 the iron sights never cover what you aim at: cast the eye's line along the bore through the gun's own opaque parts; if anything sits on
     the aim point (a boxy rear sight, a hammer, a receiver hump), raise the sight line just until the point is clear. Cached per gun + attachments */
  if (withHands && sightY > 0 && (!att.optic || att.optic === 'iron' || att.optic === 'akimbo') && !W0.scope && gid !== 'shield' && W0.cat !== 'MELEE') try { sightY = clearSight(g, sightY, id + '|' + JSON.stringify(att) + '|' + (parts.model || ''), new Set([sleeveMat, gloveMat, cuffMat])); } catch (e) {}
  if (parts.armsWant) { try { armsAttach(parts, g, parts.armsWant[0], parts.armsWant[1], W0.cat === 'PISTOL' ? 'pistol' : gid); } catch (e) { console.warn('arms failed', e); } }
  return Object.assign(parts, { g, flash, muzzle: -mz, sightY, eject: eject ? new V3(eject[2], eject[1], -eject[0]) : null, casing, slideT: 0, cylRot: 0 });
}
function makeGun(w) {
  const m = buildGun(w.id, settings.att[w.id] || {}, true); try { applyCamo(m.g, w.id); } catch (e) {}
  if (!w.melee) w.adsPos[1] = -m.sightY; // align the actual sights with the screen centre
  m.g.traverse(o => { if (o.isMesh) o.renderOrder = 1; });
  if (w.akimbo) { const t = buildGun(w.id, settings.att[w.id] || {}, true); try { applyCamo(t.g, w.id); } catch (e) {} t.g.traverse(o => { if (o.isMesh) o.renderOrder = 1; });
    t.g.scale.x = -1; t.g.position.set(-2 * w.hip[0], 0.01, 0.02); m.g.add(t.g); m.twin = t; /* the mirrored copy is the left-hand gun; each rig lets its spare arm hang out of shot */
    for (const q of [m, t]) if (q.arms) q.arms.cfg = Object.assign({}, q.arms.cfg || {}, { wL: [-0.05, -0.75, 0.35], sL: [-0.3, -0.7, 0.35] }); }
  m.g.visible = false; vmRoot.add(m.g); return m;
}
// spent casings in view-model space
const casings = [];
function initCasings() {
  const bg = new THREE.CylinderGeometry(0.0045, 0.0045, 0.02, 8), sg = new THREE.CylinderGeometry(0.009, 0.009, 0.032, 10), sm = PHONG({ color: 0xb02a2a, shininess: 30 });
  for (let i = 0; i < 18; i++) { const m = new THREE.Mesh(bg, GMAT.brass); m.visible = false; vmScene.add(m); casings.push({ m, v: new V3(), s: new V3(), t: 0, bg, sg, sm }); }
}
let casingI = 0;
function ejectCasing(model) {
  if (!model.eject) return;
  const c = casings[casingI]; casingI = (casingI + 1) % casings.length;
  vmRoot.updateMatrixWorld(); c.m.position.copy(model.eject).applyMatrix4(model.g.matrixWorld);
  const shell = model.casing === 'shell'; c.m.geometry = shell ? c.sg : c.bg; c.m.material = shell ? c.sm : GMAT.brass;
  c.v.set(rand(0.9, 1.4), rand(0.9, 1.4), rand(0.1, 0.5)); c.s.set(rand(-20, 20), rand(-20, 20), rand(-20, 20)); c.t = 0.55; c.m.visible = true;
}
function updateCasings(dt) {
  for (const c of casings) { if (c.t <= 0) continue; c.t -= dt; c.v.y -= 6 * dt; c.m.position.addScaledVector(c.v, dt); c.m.rotation.x += c.s.x * dt; c.m.rotation.y += c.s.y * dt; c.m.rotation.z += c.s.z * dt; if (c.t <= 0) c.m.visible = false; }
}
function setGloves() { const C = cls(); gloveMat.color.setHex(C.glove); sleeveMat.color.setHex(C.sleeve).multiplyScalar(0.82); }
// ---- attachments
const ATT_OPTS = {
  optic: { rifle: ['iron', 'reddot', 'holo', 'acog'], ak: ['iron', 'reddot', 'holo', 'acog'], scar: ['iron', 'reddot', 'holo', 'acog'], bullpup: ['iron', 'reddot', 'holo', 'acog'], smg: ['iron', 'reddot', 'holo'], vector: ['iron', 'reddot', 'holo'], ump: ['iron', 'reddot', 'holo'], lmg: ['iron', 'reddot', 'holo', 'acog'], shotgun: ['iron', 'reddot', 'holo'], autoshotgun: ['iron', 'reddot', 'holo'] },
  muzzle: { rifle: 1, ak: 1, scar: 1, bullpup: 1, smg: 1, vector: 1, ump: 1, lmg: 1, dmr: 1, sniper: 1, fifty: 1, pistol: 1, mpistol: 1 },
  mag: { rifle: 1, ak: 1, scar: 1, bullpup: 1, smg: 1, vector: 1, ump: 1, pistol: 1, mpistol: 1, dmr: 1, autoshotgun: 1 },
  ammo: { shotgun: 1, autoshotgun: 1, db: 1 }, /* DRAGON'S BREATH: incendiary shells for the pellet shotguns */
};
/* weapon progression (CoD-style): every gun levels up from its own kills and unlocks attachments; camos come from challenges */
const WLV = [0, 5, 15, 30, 50, 80, 120], ATT_REQ = { reddot: 2, comp: 2, holo: 3, ext: 3, supp: 4, acog: 5, dragon: 4 };
const CAMOS = [{ id: 'none', name: 'FACTORY' }, { id: 'desert', name: 'DESERT', kills: 25, tint: 0xc8b48a }, { id: 'woodland', name: 'WOODLAND', kills: 50, tint: 0x7a8456 }, { id: 'arctic', name: 'ARCTIC', heads: 25, tint: 0xd8dde2 }, { id: 'gold', name: 'GOLD', kills: 100, heads: 50, gold: true }];
function wLevel(id) { const k = (typeof STATS !== 'undefined' && STATS.weapons[id] ? STATS.weapons[id].kills : 0); let l = 1; for (let i = 1; i < WLV.length; i++) if (k >= WLV[i]) l = i + 1; return { l, k, next: WLV[l] || null }; }
const attUnlocked = (id, opt) => settings.unlockAll === true || wLevel(id).l >= (ATT_REQ[opt] || 1);
function camoUnlocked(id, c) { if (c.lvl) return settings.unlockAll === true || wLevel(id).l >= c.lvl; /* blueprint camos come with the weapon's max level */ if (settings.unlockAll === true || !c.kills && !c.heads) return true; const S = typeof STATS !== 'undefined' && STATS.weapons[id] || {}; return (S.kills || 0) >= (c.kills || 0) && (S.heads || 0) >= (c.heads || 0); }
function applyCamo(g, id) { const cid = (settings.camo || {})[id], C = CAMOS.find(c => c.id === cid); if (!C || C.id === 'none' || !camoUnlocked(id, C)) return; const arm = new Set([sleeveMat, gloveMat, cuffMat]), done = new Map();
  g.traverse(o => { if (!o.isMesh || o.isSkinnedMesh || !o.material || arm.has(o.material) || (o.material.transparent && o.material.opacity < 0.9) || o.material.blending === THREE.AdditiveBlending || o.userData.optic || (o.parent && o.parent.userData.hand)) return;
    let m = done.get(o.material); if (!m) { m = o.material.clone(); const lum = m.color ? (m.color.r + m.color.g + m.color.b) / 3 : 0.5; m.map = null; /* the camo coats the gun: drop the colour texture, keep its normal/roughness detail */
      if (C.anim) nebMat(m); else if (C.gold) { m.color = new THREE.Color(0xd4a634); m.metalness = 0.95; m.roughness = 0.28; } else { m.color = new THREE.Color(C.tint).multiplyScalar(0.55 + Math.min(0.45, lum)); if (m.metalness > 0.6) m.metalness = 0.35; } m.needsUpdate = true; done.set(o.material, m); } o.material = m; }); }
ATT_OPTS.optic.sniper = ['scope', 'thermal']; ATT_OPTS.optic.dmr = ['scope', 'thermal']; ATT_OPTS.optic.fifty = ['scope', 'thermal']; ATT_OPTS.optic.lmg.push('thermal'); /* white-hot thermal sight */
ATT_OPTS.optic.pistol = ['iron', 'akimbo']; ATT_OPTS.optic.revolver = ['iron', 'akimbo']; /* pistols: a second gun instead of a sight */
// newer guns share a base model, so they share its attachment options (minus what makes no sense, e.g. a double barrel's mag)
for (const [id, base, noMag] of [['grau', 'rifle'], ['krig', 'ak'], ['burst', 'rifle'], ['blackout', 'rifle'], ['mp5', 'smg'], ['p90', 'smg'], ['mini', 'smg'], ['mg', 'lmg'], ['rpk', 'lmg'], ['db', 'shotgun', 1], ['slug', 'shotgun', 1], ['semi', 'dmr'], ['bolt', 'sniper'], ['deagle', 'pistol'], ['lever', 'shotgun', 1]]) {
  if (ATT_OPTS.optic[base]) ATT_OPTS.optic[id] = ATT_OPTS.optic[base].slice(); if (ATT_OPTS.muzzle[base] || id === 'lever' || id === 'slug') ATT_OPTS.muzzle[id] = 1; if (ATT_OPTS.mag[base] && !noMag) ATT_OPTS.mag[id] = 1; }
const attCode = a => a ? [a.optic, a.muzzle, a.mag, a.ammo].map(x => x || '').join('|') : '';
const attDecode = c => { const [optic, muzzle, mag, ammo] = String(c).slice(0, 48).split('|'), o = {}; if (ATT_NAMES[optic]) o.optic = optic; if (ATT_NAMES[muzzle]) o.muzzle = muzzle; if (ATT_NAMES[mag]) o.mag = mag; if (ATT_NAMES[ammo]) o.ammo = ammo; return o; };
const ATT_NAMES = { scope: 'Sniper scope', thermal: 'Thermal scope', akimbo: 'Akimbo', iron: 'Iron sights', reddot: 'Red dot', holo: 'Holographic', acog: '3× optic', none: 'Standard', supp: 'Suppressor', comp: 'Compensator', std: 'Standard mag', ext: 'Extended mag', stdammo: 'Buckshot', dragon: "Dragon's Breath" };
function applyAttachments(w) {
  if (!w.base) w.base = { rpm: w.rpm, mag: w.mag, reload: w.reload, zoom: w.zoom, adsSpeed: w.adsSpeed, kick: w.kick, kickYaw: w.kickYaw, range: w.range.slice(), scope: !!w.scope, vkick: w.vkick || 1 };
  const B = w.base, a = settings.att[w.id] || {};
  Object.assign(w, { rpm: B.rpm, akimbo: false, mag: B.mag, reload: B.reload, zoom: B.zoom, adsSpeed: B.adsSpeed, kick: B.kick, kickYaw: B.kickYaw, range: B.range.slice(), scope: B.scope, vkick: B.vkick, supp: false, comp: false, dragon: false, scopeStyle: B.scope ? 'scope' : '' });
  if (w.melee) return;
  if (a.optic === 'reddot') w.zoom *= 1.05; else if (a.optic === 'holo') w.zoom *= 1.03; else if (a.optic === 'acog') { w.zoom = 3; w.scope = true; w.scopeStyle = 'acog'; w.adsSpeed *= 0.8; } else if (!B.scope) w.adsSpeed *= 1.1;
  if (a.muzzle === 'supp') { w.supp = true; w.range[0] *= 0.9; w.range[1] *= 0.9; w.kick *= 0.95; }
  if (a.muzzle === 'comp') { w.comp = true; w.kick *= 0.78; w.kickYaw *= 0.82; w.vkick *= 0.85; }
  if (a.ammo === 'dragon' && w.pellets) { w.dragon = true; w.range[0] *= 0.7; w.range[1] *= 0.7; } /* incendiary: burns, but the pellets lose steam sooner */
  if (a.mag === 'ext') { w.mag = Math.round(B.mag * 1.5); w.reload *= 1.15; w.adsSpeed *= 0.92; }
  if (a.optic === 'thermal') { w.scope = true; w.scopeStyle = 'thermal'; w.zoom = 3.4; w.adsSpeed = B.adsSpeed * 0.82; } /* THERMAL: a 3.4x white-hot scope */
  if (a.optic === 'akimbo' && w.cat === 'PISTOL') { w.akimbo = true; w.mag *= 2; w.rpm = Math.round(B.rpm * 1.6); w.reload *= 1.4; } /* AKIMBO: two guns, alternate fire, no aiming down sights */
}


let muzzleLight;

/* #185 shotguns kick like 12-gauges: a big muzzle climb (most of it recovers), a hard shove back into the shoulder, a little sideways jump */
for (const w of WEAPONS) if (w.cat === 'SHOTGUN') { w.kick = w.id === 'db' ? 0.13 : w.id === 'autoshotgun' ? 0.075 : 0.11; w.vkick = Math.max(w.vkick || 1, w.id === 'autoshotgun' ? 2.8 : 3.6); w.kickYaw = 0.022; }
