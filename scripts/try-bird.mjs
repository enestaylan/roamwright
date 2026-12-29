// a probe: flies a page's visitor by legs, step by step, and lays the frames out on sheets
//   node scripts/try-bird.mjs <page> <legs.json|inline json> --out=dir [--cell=480x300] [--cols=5] [--phone]
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
const root = fileURLToPath(new URL('../', import.meta.url)),
  words = process.argv.slice(2),
  flags = Object.fromEntries(words.filter(w => w.startsWith('--')).map(w => w.slice(2).split('='))),
  [address, legsAt] = words.filter(w => !w.startsWith('--')),
  legs = JSON.parse(existsSync(legsAt) ? readFileSync(legsAt, 'utf8') : legsAt),
  isPhone = 'phone' in flags,
  [w, h] = (flags.cell ?? (isPhone ? '300x650' : '480x300')).split('x').map(Number),
  cols = Number(flags.cols ?? 5),
  out = flags.out ?? 'stills';
mkdirSync(out, { recursive: true });
const site = spawn('python3', ['-u', 'scripts/serve.py', '0'], {
  cwd: root,
  env: { ...process.env, SERVE_CERTIFICATE: '' },
  stdio: ['ignore', 'pipe', 'ignore'],
});
let browser;
const told = new Set();
try {
  const [startup] = await once(createInterface({ input: site.stdout }), 'line'),
    base = 'http://localhost:' + startup.match(/ port (\d+)/)[1] + '/';
  browser = await chromium.launch({
    args: ['--mute-audio', '--enable-webgl', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
  });
  const scale = Number(flags.scale ?? 2),
    context = await browser.newContext({
      viewport: { width: w * scale, height: h * scale },
      ...(isPhone && { isMobile: true, hasTouch: true }),
    }),
    page = await context.newPage();
  page.on('pageerror', e => told.add('error: ' + e.message + (e.stack ?? '').split('\n').slice(0, 4).join(' | ')));
  page.on('console', m => m.type() === 'error' && told.add(m.text()));
  await page.goto(base + address, { timeout: 120000 });
  await page.waitForFunction(() => window.world && document.querySelector('canvas')?.dataset.drawn !== undefined, null, {
    timeout: 240000,
  });
  await page.evaluate(() => document.querySelector('.tt-way')?.click());
  await page.waitForTimeout(Number(flags.wait ?? 4) * 1000);
  let n = 0;
  for (const leg of legs) {
    const { shots, says } = await page.evaluate(
      async ({ leg, w, h, cols }) => {
        const R = window.ROAMWRIGHT,
          { visitor, camera } = window.world,
          p = visitor.player;
        R.state.measuring = true;
        const send = (type, code) => window.dispatchEvent(Object.assign(new KeyboardEvent(type, { code, bubbles: true }), {}));
        if (leg.hour !== undefined) window.world.sky.setHour(leg.hour);
        if (leg.put) {
          window.world.views?.leave();
          if (visitor.going() !== 'fly') visitor.begin(true);
          const [x, up, z, turn = 0, pitch = 0] = leg.put,
            yaw = leg.at ? Math.atan2(x - leg.at[0], z - leg.at[1]) : turn;
          Object.assign(p, { x, y: (leg.abs ? 0 : window.world.ground(x, z)) + up, z, yaw, pitch, vx: 0, vy: 0, vz: 0 });
          visitor.bird?.settle();
        }
        if (leg.foot) {
          window.world.views?.leave();
          visitor.begin(false);
          const [x, z] = leg.foot;
          Object.assign(p, {
            x,
            z,
            y: window.world.ground(x, z) + 1.7,
            yaw: Math.atan2(x - leg.at[0], z - leg.at[1]),
            pitch: 0,
            vx: 0,
            vy: 0,
            vz: 0,
          });
        }
        for (const code of leg.press ?? []) {
          send('keydown', code);
          send('keyup', code);
        }
        for (const code of leg.keys ?? []) send('keydown', code);
        const total = Math.round(leg.s * 60),
          every = leg.every ?? 6,
          shots = [],
          says = [];
        for (let i = 0; i < total; i++) {
          p.yaw += (leg.yaw ?? 0) / 60;
          if (leg.pitch !== undefined) p.pitch += (leg.pitch - p.pitch) * 0.08;
          if (leg.free) visitor.bird.look(leg.free / 60, 0);
          R.step(1 / 60);
          if (i % 30 === 0) await new Promise(r => setTimeout(r));
          if (leg.big ? i === total - 1 : i % every === 0 || i === total - 1) {
            if (leg.cam) {
              // back, up, right of the bird, metres, looking at it
              const [back, high, right] = leg.cam,
                g = visitor.bird.group,
                way = visitor.bird.bird.yaw;
              camera.position.set(
                g.position.x + Math.sin(way) * back + Math.cos(way) * right,
                g.position.y + high,
                g.position.z + Math.cos(way) * back - Math.sin(way) * right,
              );
              camera.lookAt(g.position.x, g.position.y + (leg.lift ?? 0), g.position.z);
              visitor.bird.group.visible = true;
            }
            R.draw();
            if (leg.big) return { shots: R.renderer.domElement.toDataURL('image/jpeg', 0.92), says };
            const c = document.createElement('canvas');
            c.width = w;
            c.height = h;
            c.getContext('2d').drawImage(R.renderer.domElement, 0, 0, w, h);
            shots.push(c);
            const b = visitor.bird?.bird;
            if (b)
              says.push(
                `${(i / 60).toFixed(2)} beat ${b.beating.toFixed(2)} hov ${b.hovering.toFixed(2)} stoop ${b.stooping.toFixed(2)} brk ${b.braking.toFixed(2)} roll ${b.roll.toFixed(2)} v ${b.speed.toFixed(0)} y ${p.y.toFixed(1)} away ${Math.hypot(camera.position.x - p.x, camera.position.y - p.y, camera.position.z - p.z).toFixed(2)} ${visitor.bird.isShown() ? '' : 'hidden'}`,
              );
          }
        }
        for (const code of leg.keys ?? []) send('keyup', code);
        const rows = Math.ceil(shots.length / cols),
          sheet = document.createElement('canvas');
        sheet.width = w * Math.min(cols, shots.length);
        sheet.height = h * rows;
        const g = sheet.getContext('2d');
        shots.forEach((s, i) => {
          g.drawImage(s, (i % cols) * w, Math.floor(i / cols) * h);
          g.fillStyle = '#fff';
          g.font = '14px sans-serif';
          g.fillText(String(i), (i % cols) * w + 6, Math.floor(i / cols) * h + 18);
        });
        return { shots: leg.hide ? null : sheet.toDataURL('image/jpeg', 0.88), says };
      },
      { leg, w, h, cols },
    );
    n++;
    if (shots) writeFileSync(`${out}/${String(n).padStart(2, '0')}-${leg.name ?? 'leg'}.jpg`, Buffer.from(shots.split(',')[1], 'base64'));
    console.log(`== ${leg.name}\n` + says.map((s, i) => `${i}: ${s}`).join('\n'));
  }
} finally {
  for (const line of told) console.log(line);
  await browser?.close();
  site.kill();
}
