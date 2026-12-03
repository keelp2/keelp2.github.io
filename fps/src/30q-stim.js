// ---- STIM (MW2019 tactical): an auto-injector, not a throwable. Press tactical: a quick jab into the thigh, health straight to full,
//      your tactical sprint recharged, and a few thumping heartbeats. Two per life.
EQUIP.stim = { slot: 'tactical', name: 'STIM', short: 'STIM', desc: 'Auto-injector: instantly heals you to full and recharges tactical sprint. Two per life.', use: true };
UNLOCK.stim = 2;
const STIM = { t: 0, mesh: null };
function stimMesh() { if (STIM.mesh) return STIM.mesh; const g = new THREE.Group(), M = (c, r = 0.5, m = 0.1) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.13, 14), M(0xd8d2c0, 0.35)); g.add(body);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0145, 0.0145, 0.03, 14), M(0x2f9a4a, 0.4)); band.position.y = 0.02; g.add(band);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.02, 14), M(0xd7b23a, 0.4, 0.3)); cap.position.y = 0.075; g.add(cap);
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.013, 0.018, 12), M(0x222222, 0.5)); tip.position.y = -0.073; g.add(tip);
  const fist = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.065, 0.05), M(0x3b3428, 0.95, 0)); fist.position.set(0, 0.035, -0.012); g.add(fist); /* gloved fist round the barrel */
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.16, 10), M(0x5b5a44, 0.95, 0)); sleeve.position.set(-0.04, 0.12, 0.02); sleeve.rotation.z = 0.7; g.add(sleeve);
  g.visible = false; vmScene.add(g); return STIM.mesh = g; }
function stimUse() { const P = player; if (!P.alive || STIM.t > 0) return false; if ((P.tacticals | 0) <= 0) { showHint('NO STIM LEFT', '#ff6b5a'); return false; }
  P.tacticals--; STIM.t = 0.8; STIM.healed = false; wst.reloading = false; sfx.play('switch', { vol: 0.5 }); return true; }
function stimTick(dt) { const m = stimMesh(); if (STIM.t <= 0 || !player.alive) { STIM.t = 0; m.visible = false; return; }
  STIM.t -= dt; const k = 1 - STIM.t / 0.8, P = player; m.visible = true;
  if (k > 0.45 && !STIM.healed) { STIM.healed = true; P.hp = P.maxHp; P.regenCap = P.maxHp; P.tacT = 0; P.tacCD = 0; P.stimT = Math.max(P.stimT || 0, 1.2); P.abFx = { k: 'stim', t: 2.5, t0: 2.5 };
    sfx.play('pad'); sfx.play('pin', { vol: 0.5 }); for (let i = 0; i < 4; i++) setTimeout(() => sfx.play('hit', { vol: 0.32 }), 250 + i * 520); vm.kick = 0.2; showHint('STIM · HEALTH FULL', '#5dff9a'); }
  /* comes up from low left, stabs down into the thigh, pulls away */
  const up = smooth(0, 0.3, k), jab = smooth(0.32, 0.45, k), out = smooth(0.7, 1, k);
  m.position.set(-0.14 + 0.03 * up, -0.34 + 0.2 * up - 0.07 * jab - 0.25 * out, -0.32 + 0.02 * jab); m.rotation.set(0.2 + 0.5 * jab, 0.1, 0.55 - 0.2 * jab); }
