// Renders the five throwables side by side.  Usage: OUT=/tmp/n.jpg node fps/tools/nadestudio.js
const { chromium } = require('playwright'); const fs = require('fs');
(async () => { const close = await require('./serve')(8818); const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage();
  await p.goto('http://127.0.0.1:8818/index.html'); await p.waitForFunction(() => window.__bp && __bp.nadeMesh, null, { timeout: 240000 }); await p.waitForTimeout(2000);
  const url = await p.evaluate(() => { const W = 1000, H = 360, r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping;
    const sc = new THREE.Scene(); sc.background = new THREE.Color(0x3a4048); sc.add(new THREE.HemisphereLight(0xdde6f0, 0x4a4038, 0.9)); const d = new THREE.DirectionalLight(0xfff2e0, 2.4); d.position.set(2, 3, 2); sc.add(d);
    const pm = new THREE.PMREMGenerator(r), es = new THREE.Scene(); es.add(new THREE.Mesh(new THREE.SphereGeometry(10, 16, 8), new THREE.MeshBasicMaterial({ color: 0xb0c0d0, side: THREE.BackSide }))); sc.environment = pm.fromScene(es).texture;
    ['frag', 'semtex', 'smoke', 'flash', 'molotov'].forEach((k, i) => { const n = __bp.nadeMesh(k); n.g.position.set(-0.44 + i * 0.22, 0, 0); n.g.rotation.y = 0.5; if (n.em) n.em.emissive.setRGB(1.6, 0, 0); sc.add(n.g); });
    const cam = new THREE.PerspectiveCamera(30, W / H, 0.01, 50); cam.position.set(0, 0.12, 1.05); cam.lookAt(0, 0.0, 0); r.render(sc, cam); return r.domElement.toDataURL('image/jpeg', 0.9); });
  fs.writeFileSync(process.env.OUT || 'nades.jpg', Buffer.from(url.split(',')[1], 'base64')); await b.close(); close(); })();
