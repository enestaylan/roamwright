// node .look/open.mjs [page] [times] [profile]: stages the site and opens a page of it cold, times over; what it waited for, what the workers did and where the page's own time went
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
const root = fileURLToPath(new URL('../', import.meta.url)),
  site = root + '.look/site',
  [, , page = 'examples/istanbul-1580/index.html', times = '3', profile = ''] = process.argv;
rmSync(site, { recursive: true, force: true });
mkdirSync(site, { recursive: true });
mkdirSync(root + '.look/out/open', { recursive: true });
// the site with its names kept, so that the profile can be read: copies of the two scripts, unminified
for (const f of ['make-pages.mjs', 'stage-pages.mjs']) {
  let t = readFileSync(root + 'scripts/' + f, 'utf8')
    .replaceAll("'./", "'../scripts/")
    .replace("'../scripts/make-pages.mjs'", "'./named-make-pages.mjs'");
  if (profile) t = t.replace('minify: true', 'minifySyntax: true, minifyWhitespace: false, minifyIdentifiers: false');
  writeFileSync(root + '.look/named-' + f, t);
}
const { stagePages } = await import('./named-stage-pages.mjs');
await stagePages(root, site);
const server = spawn('python3', ['-u', root + 'scripts/serve.py', '0'], {
  cwd: site,
  env: { ...process.env, SERVE_CERTIFICATE: '' },
  stdio: ['ignore', 'pipe', 'ignore'],
});
const [startup] = await once(createInterface({ input: server.stdout }), 'line'),
  base = 'http://127.0.0.1:' + startup.match(/ port (\d+)/)[1] + '/';
const args = ['--mute-audio', '--enable-webgl', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'];
try {
  for (let k = 0; k < +times; k++) {
    const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE || undefined, args }), // a new one each time: nothing kept of programs or files
      tab = await (await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })).newPage();
    tab.on('pageerror', e => console.log('PAGEERROR', e.message));
    tab.on(
      'console',
      m => ['warning', 'error'].includes(m.type()) && !m.text().includes('ReadPixels') && console.log(m.type(), m.text().slice(0, 300)),
    );
    await tab.addInitScript(() => {
      const looking = setInterval(() => {
        if (window.world?.took?.shown !== undefined || window.world?.views) {
          clearInterval(looking);
          console.log('THE WORLD IS READY');
        }
      }, 30);
      const W = Worker,
        jobs = (window.__jobs = []);
      let n = 0;
      window.__long = [];
      new PerformanceObserver(l => {
        for (const e of l.getEntries()) window.__long.push([Math.round(e.startTime), Math.round(e.duration)]);
      }).observe({ entryTypes: ['longtask'] });
      window.Worker = class extends W {
        constructor(...a) {
          super(...a);
          const id = n++,
            q = [],
            t0 = performance.now();
          let free = t0;
          this.addEventListener('message', () => {
            const j = q.shift(),
              t = performance.now();
            if (j) jobs.push({ w: id, job: j.job, asked: Math.round(j.t), done: Math.round(t), took: Math.round(t - Math.max(free, j.t)) });
            free = t;
          });
          const post = this.postMessage;
          this.postMessage = function (m, ...r) {
            if (m?.job) q.push({ job: m.job + (m.input?.name ? ' ' + m.input.name : ''), t: performance.now() });
            return post.call(this, m, ...r);
          };
        }
      };
    });
    const cdp = profile && k === +times - 1 ? await tab.context().newCDPSession(tab) : null;
    if (cdp) {
      await cdp.send('Profiler.enable');
      await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
      await cdp.send('Profiler.start');
    }
    const isReady = tab.waitForEvent('console', { predicate: m => m.text() === 'THE WORLD IS READY', timeout: 120000 });
    await tab.goto(base + page);
    await isReady; // (nothing is evaluated in the page before: that counts as a touch, and starts the sound)
    const r = await tab.evaluate(() => ({
      at: Math.round(performance.now()),
      took: world.took,
      cores: navigator.hardwareConcurrency,
      paint: performance.getEntriesByType('paint').map(e => [e.name, Math.round(e.startTime)]),
      net: performance
        .getEntriesByType('resource')
        .map(e => [e.name.split('/').pop(), Math.round(e.startTime), Math.round(e.responseEnd), e.decodedBodySize])
        .filter(e => e[3] > 50000),
      long: window.__long,
      jobs: window.__jobs,
    }));
    if (cdp) {
      const { profile: p } = await cdp.send('Profiler.stop');
      writeFileSync(root + '.look/out/open/page.cpuprofile', JSON.stringify(p));
      const self = new Map(),
        by = new Map(p.nodes.map(n => [n.id, n])),
        par = new Map();
      for (const n of p.nodes) for (const c of n.children ?? []) par.set(c, n.id);
      const all = new Map();
      p.samples.forEach((id, i) => {
        const d = p.timeDeltas[i] / 1000;
        const seen = new Set();
        for (let at = id, first = true; at; at = par.get(at), first = false) {
          const f = by.get(at).callFrame,
            name = f.functionName + ' ' + f.url.split('/').pop().slice(0, 24) + ':' + f.lineNumber;
          if (first) self.set(name, (self.get(name) ?? 0) + d);
          if (!seen.has(name)) {
            seen.add(name);
            all.set(name, (all.get(name) ?? 0) + d);
          }
        }
      });
      const top = (m, n) =>
        [...m]
          .sort((a, b) => b[1] - a[1])
          .slice(0, n)
          .map(([a, b]) => Math.round(b) + ' ' + a)
          .join('\n  ');
      console.log('SELF\n  ' + top(self, 30));
      console.log('ALL\n  ' + top(all, 60));
      // each long task as a tree by time
      let at = 0,
        seg = null;
      const segs = [],
        name = id => {
          const f = by.get(id).callFrame;
          return f.functionName || '(anon ' + f.lineNumber + ')';
        },
        stackOf = id => {
          const o = [];
          for (let a = id; a; a = par.get(a)) o.unshift(a);
          return o.slice(1);
        };
      p.samples.forEach((id, i) => {
        const d = p.timeDeltas[i] / 1000;
        at += d;
        if (name(id) === '(idle)') {
          seg = null;
          return;
        }
        if (!seg) segs.push((seg = { from: at, ms: 0, kids: new Map() }));
        seg.ms += d;
        let t = seg;
        for (const a of stackOf(id)) {
          const n = name(a);
          let c = t.kids.get(n);
          if (!c) t.kids.set(n, (c = { ms: 0, kids: new Map() }));
          c.ms += d;
          t = c;
        }
      });
      const show = (t, depth) =>
        [...t.kids]
          .sort((a, b) => b[1].ms - a[1].ms)
          .filter(([, c]) => c.ms > 25)
          .forEach(([n, c]) => {
            console.log('  '.repeat(depth) + Math.round(c.ms) + ' ' + n);
            if (depth < 14) show(c, depth + 1);
          });
      for (const s of segs.filter(s => s.ms > 80)) {
        console.log('TASK at', Math.round(s.from), 'ms', Math.round(s.ms));
        show(s, 1);
      }
    }
    const sum = {};
    for (const { job, took, done, asked } of r.jobs) {
      const s = (sum[job] ??= { n: 0, ms: 0, first: 1e9, last: 0 });
      s.n++;
      s.ms += took;
      s.first = Math.min(s.first, asked);
      s.last = Math.max(s.last, done);
    }
    console.log('run', k, 'ready', r.at, 'cores', r.cores, JSON.stringify(r.took), JSON.stringify(r.paint));
    console.log(' jobs', JSON.stringify(sum));
    console.log(
      ' long',
      r.long
        .filter(l => l[1] > 80)
        .map(l => l.join('+'))
        .join(' '),
    );
    if (!k) console.log(' net', JSON.stringify(r.net));
    writeFileSync(root + '.look/out/open/' + k + '.json', JSON.stringify(r));
    await tab.screenshot({ path: root + '.look/out/open/' + k + '.jpg', type: 'jpeg' });
    await browser.close();
  }
} finally {
  server.kill();
  rmSync(site, { recursive: true, force: true });
}
