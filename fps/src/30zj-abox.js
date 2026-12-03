// ---- #134 ARMOR BOX field upgrade (MW2023): set down an olive crate stacked with armor plates. You and teammates (bots walk over to it
//      too) take a plate carrier from it: +50% health until death. Rides on the Ballistic Vests pickup logic; lasts 60 s.
FIELD.abox = { name: 'ARMOR BOX', short: 'ARMOR BOX', desc: 'Drop a crate of armor plates: you and teammates who walk up to it get a plate carrier (+50% health until death). Lasts 60 s.', charge: 70 };
function aboxMesh() { const g = new THREE.Group(), od = new THREE.MeshStandardMaterial({ color: 0x4f5a3a, roughness: 0.8, metalness: 0.1 }), st = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.5, metalness: 0.6 }), pl = new THREE.MeshStandardMaterial({ color: 0x3b3e36, roughness: 0.6, metalness: 0.2 });
  const B = (w, h, d, x, y, z, m, rz = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.z = rz; o.castShadow = true; g.add(o); return o; };
  B(0.95, 0.4, 0.55, 0, 0.2, 0, od); B(0.97, 0.05, 0.57, 0, 0.4, 0, st); for (const x of [-0.42, 0.42]) B(0.06, 0.38, 0.58, x, 0.2, 0, st); /* crate, rim, corner bands */
  for (let k = 0; k < 4; k++) B(0.3, 0.035, 0.4, -0.2 + (k % 2) * 0.4, 0.45 + Math.floor(k / 2) * 0.04, 0, pl, (k % 2 ? -1 : 1) * 0.04); /* plates stacked on the lid */
  const st2 = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.16), new THREE.MeshBasicMaterial({ color: 0xd8d0a0, transparent: true, opacity: 0.85 })); st2.position.set(0, 0.22, 0.276); g.add(st2); /* stencil plate */
  const lbl = makeNameTag('ARMOR', '#7ac4ff'); lbl.position.y = 1.0; lbl.scale.multiplyScalar(0.55); g.add(lbl); return g; }
function aboxDrop(at) { const g = aboxMesh(), y = TH(at.x, at.z); g.position.set(at.x, y, at.z); g.rotation.y = player.yaw; scene.add(g); const V = { g, x: at.x, z: at.z, y, team: 0, t: 60, used: new Set() }; VESTS.push(V);
  showHint('ARMOR BOX DOWN · WALK UP TO IT FOR PLATES', '#7ac4ff'); sfx.play('slide', { vol: 0.6 });
  (game.ksMarks || (game.ksMarks = [])).push(V.mk = { x: at.x, z: at.z, col: '#7ac4ff', t: 'ARMOR' }); return V; }
{ const _fu = fieldUse; fieldUse = function () { if (fieldOf() === 'abox' && fieldOn()) { if (FU.c < 1) return _fu.apply(this, arguments); FU.c = 0; const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw); return aboxDrop(new V3(player.pos.x + fx * 1.4, player.pos.y, player.pos.z + fz * 1.4)); } return _fu.apply(this, arguments); }; }
