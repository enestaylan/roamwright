// Stills of one example page: node look.cjs <engine tree> <out dir> <page> <shots.json|-> [WxH] [scale]
// shots: [{ name, query, wait, eval }]  eval runs in the page before the wait
const { spawn } = require('node:child_process'),
  fs = require('node:fs'),
  path = require('node:path');
const [treeAt, out, page, shotsAt, size = '1600x1000', scale = '1'] = process.argv.slice(2);
const tree = path.resolve(treeAt);
const { chromium } = require(path.join(tree, 'node_modules/playwright'));
const shots = JSON.parse(fs.readFileSync(shotsAt, 'utf8'));
const [width, height] = size.split('x').map(Number);
const phone = width < 600;
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const site = spawn('python3', ['-u', 'scripts/serve.py', '0'], {
    cwd: tree,
    stdio: ['ignore', 'pipe', 'inherit'],
    env: { ...process.env, SERVE_CERTIFICATE: '' },
  });
  const port = await new Promise((ok, no) => {
    site.stdout.on('data', c => {
      const m = String(c).match(/port (\d+)/);
      if (m) ok(m[1]);
    });
    site.on('exit', c => no(new Error('serve ' + c)));
  });
  const browser = await chromium.launch({
    args: [
      '--mute-audio',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--use-angle=metal',
      '--enable-gpu-rasterization',
      ...(process.env.UNCAP ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : []),
    ],
  });
  try {
    let tab = null,
      at = null;
    for (const shot of shots) {
      const url = `http://localhost:${port}/${shot.page ?? page}${shot.query ? (shot.query.startsWith('#') ? shot.query : '?' + shot.query) : ''}`;
      if (!shot.stay || !tab) {
        if (tab) await tab.context().close();
        const context = await browser.newContext({
          viewport: { width, height },
          isMobile: phone,
          hasTouch: phone,
          deviceScaleFactor: Number(scale),
        });
        tab = await context.newPage();
        tab.on('pageerror', e => {
          tab
            .evaluate(() => {
              window.__failed = true;
            })
            .catch(() => {});
          console.log('   | ERROR ' + e.stack?.slice(0, 600));
        });
        tab.on('console', m => (m.type() !== 'log' || shot.log) && console.log('   | ' + m.type() + ' ' + m.text().slice(0, 500)));
        tab.on('response', r => r.status() >= 400 && !r.url().includes('favicon') && console.log('   | ' + r.status() + ' ' + r.url()));
        tab.on('requestfailed', r => console.log('   | FAILED ' + r.url() + ' ' + r.failure()?.errorText));
        const began = Date.now();
        await tab.goto(url, { waitUntil: 'load', timeout: 150000 });
        await tab
          .waitForFunction(
            () => window.__failed || document.querySelector('canvas')?.dataset.drawn !== undefined || window.world?.ready === true,
            null,
            { timeout: 150000 },
          )
          .catch(() => console.log('   | never drawn'));
        console.log(shot.name + ': first picture ' + (Date.now() - began) + ' ms');
      }
      if (shot.eval) {
        const said = await tab.evaluate(shot.eval).catch(e => 'EVAL ' + e.message);
        if (said !== undefined) console.log('   = ' + JSON.stringify(said).slice(0, 2000));
      }
      if (await tab.evaluate(() => !!window.__failed || !window.world)) {
        await tab.waitForTimeout(3000);
        if (await tab.evaluate(() => !window.world)) throw new Error('the page failed: no world, no pictures');
      }
      await tab.waitForTimeout(shot.wait ?? 4000);
      const fps = await tab.evaluate(
        () =>
          new Promise(done => {
            let n = 0;
            const t0 = performance.now();
            const tick = () => (
              ++n,
              performance.now() - t0 < 1500 ? requestAnimationFrame(tick) : done((n * 1000) / (performance.now() - t0))
            );
            requestAnimationFrame(tick);
          }),
      );
      const info = await tab.evaluate(() => ({ ...document.querySelector('canvas')?.dataset }));
      await tab.screenshot({ path: path.join(out, shot.name + '.jpg'), type: 'jpeg', quality: 88 });
      console.log(`   ${shot.name}: ${fps.toFixed(0)} fps ${JSON.stringify(info)}`);
      if (shot.after) console.log('   = ' + JSON.stringify(await tab.evaluate(shot.after)).slice(0, 3000));
    }
  } finally {
    await browser.close();
    site.kill();
  }
})().catch(e => {
  console.error(e);
  process.exit(1);
});
