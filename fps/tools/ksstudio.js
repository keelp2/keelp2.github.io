// Renders the killstreak aircraft: fighter, bomber, gunship, UAV.  Usage: OUT=/tmp/k.jpg node fps/tools/ksstudio.js
const { chromium } = require('playwright'); const fs = require('fs');
(async () => { const close = await require('./serve')(8823); const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage();
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://127.0.0.1:8823/index.html'); await p.waitForFunction(() => window.__bp && __bp.ksLab && (!__bp.air || __bp.air().length >= 3), null, { timeout: 240000 }); await p.waitForTimeout(1500);
  const url = await p.evaluate(() => { const W = 1400, H = 800, r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping;
    const sc = new THREE.Scene(); sc.background = new THREE.Color(0x9fb4c8); sc.add(new THREE.HemisphereLight(0xdde6f0, 0x6a5a48, 0.9)); const d = new THREE.DirectionalLight(0xfff2e0, 2.6); d.position.set(4, 8, 5); sc.add(d);
    const pm = new THREE.PMREMGenerator(r), es = new THREE.Scene(); es.add(new THREE.Mesh(new THREE.SphereGeometry(10, 16, 8), new THREE.MeshBasicMaterial({ color: 0xb0c0d0, side: THREE.BackSide }))); sc.environment = pm.fromScene(es).texture;
    const K = __bp.ksLab(), views = [[K.makeJet(false), 18, [0.5, 0.45]], [K.makeJet(true), 46, [0.6, 0.4]], [K.makeHeli(), 14, [0.7, 0.3]], [K.makeUAV(), 13, [0.6, 0.5]]];
    r.setScissorTest(true); views.forEach(([o, dist, [yaw, pit]], i) => { const s2 = new THREE.Scene(); s2.background = sc.background; s2.environment = sc.environment; sc.children.slice().forEach(c => s2.add(c.clone())); s2.add(o);
      const cam = new THREE.PerspectiveCamera(35, (W / 2) / (H / 2), 0.1, 500); cam.position.set(Math.sin(yaw) * Math.cos(pit) * dist, Math.sin(pit) * dist, Math.cos(yaw) * Math.cos(pit) * dist); cam.lookAt(0, 0, 0);
      const x = (i % 2) * W / 2, y = (1 - Math.floor(i / 2)) * H / 2; r.setViewport(x, y, W / 2, H / 2); r.setScissor(x, y, W / 2, H / 2); r.render(s2, cam); });
    return r.domElement.toDataURL('image/jpeg', 0.9); });
  fs.writeFileSync(process.env.OUT || 'ks.jpg', Buffer.from(url.split(',')[1], 'base64')); await b.close(); close(); })();
