// node .look/look.mjs <page path> <name>... : each .look/<name>.json in a page of its own, side by side; stills into .look/out/<name>/
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
const root = fileURLToPath(new URL('../', import.meta.url)),
  [, , path, ...rest] = process.argv,
  inTurn = rest[0] === '--turn',
  names = rest.filter(n => n !== '--turn');
const site = spawn('python3', ['-u', 'scripts/serve.py', '0'], {
  cwd: root,
  env: { ...process.env, SERVE_CERTIFICATE: '' },
  stdio: ['ignore', 'pipe', 'ignore'],
});
let browser;
async function look(name, base) {
  const {
      shots,
      ready = 'window.world',
      viewport = { width: 1600, height: 900 },
      dpr = 1,
      query = '',
    } = JSON.parse(readFileSync(`${root}.look/${name}.json`, 'utf8')),
    out = `${root}.look/out/${name}/`,
    say = (...words) => console.log(name, ...words);
  mkdirSync(out, { recursive: true });
  const page = await (await browser.newContext({ viewport, deviceScaleFactor: dpr })).newPage();
  page.on('pageerror', e => say('PAGEERROR', e.message, e.stack?.slice(0, 900)));
  page.on('console', m => m.type() !== 'debug' && !m.text().includes('ReadPixels') && say(m.type().toUpperCase(), m.text().slice(0, 1200)));
  page.on('requestfailed', r => say('FAILED', r.url().slice(-80), r.failure()?.errorText));
  page.on('response', r => r.status() >= 400 && say('STATUS', r.status(), r.url().slice(-80)));
  await page.route('**/favicon.ico', r => r.fulfill({ status: 204 }));
  const t0 = Date.now();
  await page.goto(base + path + query, { timeout: 120000 });
  const broke = new Promise((_, no) => page.once('pageerror', e => no(e)));
  await Promise.race([page.waitForFunction(ready, null, { timeout: 170000 }), broke]).catch(e => {
    process.exitCode = 1;
    throw new Error('not ready: ' + e.message.slice(0, 200));
  });
  say('ready ms', Date.now() - t0);
  for (const s of shots) {
    if (s.size) await page.setViewportSize(s.size);
    if (s.js) {
      const r = await page.evaluate(s.js).catch(e => 'ERR ' + e.message.slice(0, 500));
      if (r !== undefined) say(s.name, JSON.stringify(r)?.slice(0, 1500));
    }
    await page.waitForTimeout(s.wait ?? 1500);
    if (s.name) writeFileSync(out + s.name + '.jpg', await page.screenshot({ type: 'jpeg', quality: 85, timeout: 60000 }));
  }
  await page.close();
}
try {
  const [startup] = await once(createInterface({ input: site.stdout }), 'line');
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE || undefined,
    args: ['--mute-audio', '--enable-webgl', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
  });
  const base = 'http://127.0.0.1:' + startup.match(/ port (\d+)/)[1];
  const one = name =>
    look(name, base).catch(e => {
      process.exitCode = 1;
      console.log(name, 'FAILED', e.message.slice(0, 300));
    });
  if (inTurn) for (const name of names) await one(name);
  else await Promise.all(names.map(one));
} finally {
  await browser?.close();
  site.kill();
}
