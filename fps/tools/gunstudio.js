// Renders one gun from two angles to a JPEG.  Usage: G=ak OUT=/tmp/ak.jpg node fps/tools/gunstudio.js
const { chromium } = require('playwright'); const fs = require('fs');
(async () => { const close = await require('./serve')(8791); const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const out = [];
  for (const pg of ['index.html']) { const p = await b.newPage({ viewport: { width: 900, height: 600 } });
    await p.addInitScript(() => { localStorage.setItem('breachpoint', JSON.stringify({ intro: false, fullscreen: false, quality: 'high', qv: 2, hv: 3 })); });
    await p.goto('http://127.0.0.1:8791/' + pg); await p.waitForFunction(() => window.__bp && __bp.gunLab, null, { timeout: 240000 }); await p.waitForFunction(() => !__bp.gunModels || __bp.gunModels().m4 && __bp.gunModels().lever && __bp.gunModels().deagle, null, { timeout: 120000 }).catch(() => {}); await p.waitForTimeout(3000);
    const url = await p.evaluate(([id, HN]) => { const { buildGun } = __bp.gunLab(), W = 900, H = 600, r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping;
      const sc = new THREE.Scene(); sc.background = new THREE.Color(0x3a4048); sc.add(new THREE.HemisphereLight(0xdde6f0, 0x4a4038, 0.8)); const d = new THREE.DirectionalLight(0xfff2e0, 2.2); d.position.set(2, 3, 2); sc.add(d); const d2 = new THREE.DirectionalLight(0xbfd6ff, 1.0); d2.position.set(-2, 1, -2); sc.add(d2);
      const pm = new THREE.PMREMGenerator(r), es = new THREE.Scene(); es.background = new THREE.Color(0x8899aa); const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 16, 8), new THREE.MeshBasicMaterial({ color: 0xb0c0d0, side: THREE.BackSide })); es.add(sky); sc.environment = pm.fromScene(es).texture;
      const views = [[0.0, 0.05, 1.05, 0], [0.55, 0.25, 0.85, 1]]; const vp = []; for (const [cx, cy, cz, k] of views) { const g = buildGun(id, {}, !!HN).g; g.position.set(k ? 0.35 : -0.35, k ? -0.2 : 0.2, 0); g.rotation.y = k ? -0.6 + Math.PI : -Math.PI / 2; sc.add(g); }
      const cam = new THREE.PerspectiveCamera(32, W / H, 0.01, 50); cam.position.set(0, 0.02, 1.25); cam.lookAt(0, 0, 0); r.render(sc, cam); return r.domElement.toDataURL('image/jpeg', 0.9); }, [process.env.G || 'rifle', process.env.HANDS || '']);
    const o = process.env.OUT || ('gun_' + (process.env.G || 'rifle') + '.jpg'); console.log(o); fs.writeFileSync(o, Buffer.from(url.split(',')[1], 'base64')); await p.close(); }
  await b.close(); close(); })();
