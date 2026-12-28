// node .look/look.mjs <page path> <shots.json> : stills into .look/out/
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
const root = fileURLToPath(new URL('../', import.meta.url)),
  out = root + '.look/out/';
mkdirSync(out, { recursive: true });
const [, , path, shotsFile] = process.argv;
const {
  shots,
  ready = 'window.world',
  viewport = { width: 1600, height: 900 },
  dpr = 1,
  query = '',
} = JSON.parse(readFileSync(root + shotsFile, 'utf8'));
const site = spawn('python3', ['-u', 'scripts/serve.py', '0'], { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] });
let browser;
try {
  const [startup] = await once(createInterface({ input: site.stdout }), 'line');
  const base = 'http://127.0.0.1:' + startup.match(/ port (\d+)/)[1];
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE || undefined,
    args: ['--mute-audio', '--enable-webgl', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
  });
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: dpr });
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGEERROR', e.stack?.slice(0, 900)));
  page.on('console', m => {
    const t = m.type();
    if (t !== 'debug' && !m.text().includes('ReadPixels')) console.log(t.toUpperCase(), m.text().slice(0, 600));
  });
  await page.route('**/favicon.ico', r => r.fulfill({ status: 204 }));
  const t0 = Date.now();
  await page.goto(base + path + query, { timeout: 60000 });
  await page.waitForFunction(ready, null, { timeout: 90000 }).catch(e => console.log('NOTREADY', e.message.slice(0, 200)));
  console.log('ready ms', Date.now() - t0);
  for (const s of shots) {
    if (s.size) await page.setViewportSize(s.size);
    if (s.js) {
      const r = await page.evaluate(s.js).catch(e => 'ERR ' + e.message.slice(0, 500));
      if (r !== undefined) console.log(s.name, JSON.stringify(r)?.slice(0, 1500));
    }
    await page.waitForTimeout(s.wait ?? 1500);
    if (s.name) writeFileSync(out + s.name + '.jpg', await page.screenshot({ type: 'jpeg', quality: 85, timeout: 60000 }));
  }
} finally {
  await browser?.close();
  site.kill();
}
