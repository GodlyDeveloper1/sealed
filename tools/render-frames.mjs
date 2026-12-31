// Renders the 3D seal to still frames for slower laptops. First bundle the scene:
// npx esbuild lib/scene.js --bundle --minify --format=iife --global-name=Sealed --outfile=tools/scene.js
// then: node tools/render-frames.mjs wide 1280 720 110 1 0 0 1
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const [, , name, w, h, n, story, head, part, parts] = process.argv, dir = new URL('../public/seal/' + name, import.meta.url).pathname; fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } }); p.setDefaultTimeout(300000); await p.goto('' + new URL('./frames.html', import.meta.url).href + '?hq');
await p.evaluate(([w, h, st, hd]) => { const s = document.getElementById('s'); s.style.width = w + 'px'; s.style.height = h + 'px'; window.q = 0; window.raf = requestAnimationFrame; window.requestAnimationFrame = () => 0; window.S = Sealed.mountScene(s, () => window.q, st, hd); }, [+w, +h, story === '1', head === '1']);
await p.waitForTimeout(800);
for (let i = +part; i < +n; i += +parts) { const d = await p.evaluate((q) => { window.q = q; return window.S.frame(); }, i / (n - 1)); fs.writeFileSync(`${dir}/${i}.webp`, Buffer.from(d.split(',')[1], 'base64')); }
await b.close();
