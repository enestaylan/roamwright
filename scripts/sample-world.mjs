/**
 * Looks at a few places of a world after something of it was changed: some of those the change is about, some picked at random from the rest, and some spots between
 * them that no view names, near the ground and from above, where what stands far off is seen too. A small sample, once: a full look at a world is work of its own.
 *
 * ```sh
 * node scripts/sample-world.mjs <world> [--since=<commit>] [--seed=<number>] [--new=3] [--old=3] [--spots=2] [--out=<folder>] [--seen=<file>]
 * ```
 *
 * It writes one sheet, `world-<name>.jpg`, for eyes to judge, and says by itself what no eye need look for: an error of the page, whoever walks on the spot, and a
 * door no visitor flies in by. It ends with 1 where it found one. The same seed picks the same places. Drawn blindly, a kind of place can be missed for long: with
 * `--seen`, a file in which it keeps how often each view was looked at, those looked at least come first, and no two of one place while others wait.
 * @module
 */
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { chromium } from 'playwright';
import { mulberry32 } from '../math/numbers/random.js';
import fewCores from '../tools/few-cores.cjs';
import { doorsFlownAt, heldWalkers } from './world-goings.mjs';

const root = path.resolve(import.meta.dirname, '..'),
  STILL = { width: 1280, height: 720 },
  STANDS_WITHIN = 240000, // milliseconds
  SETTLES = 3, // seconds in which the light and the far forms are there
  COLUMNS = 3,
  WORD = /[a-z0-9]{2,}/g,
  told = Object.fromEntries(process.argv.slice(3).map(arg => arg.replace(/^--/, '').split('='))),
  name = process.argv[2],
  many = key => Number(told[key] ?? { new: 3, old: 3, spots: 2 }[key]),
  random = mulberry32(Number(told.seed ?? Date.now()) >>> 0),
  looksAt = told.seen && existsSync(told.seen) ? JSON.parse(readFileSync(told.seen, 'utf8')) : {};

const take = (list, count) =>
  Array.from({ length: Math.min(count, list.length) }, () => list.splice(Math.floor(random() * list.length), 1)[0]);

/** So many of the views, at random among those looked at least, each of another place as long as there is one. */
function takeFairly(views, count) {
  const taken = [],
    waits = take([...views], views.length).sort((one, other) => (looksAt[one.name] ?? 0) - (looksAt[other.name] ?? 0));
  while (taken.length < count && waits.length) {
    const places = new Set(taken.map(({ place }) => place)),
      next = waits.findIndex(({ place }) => !place || !places.has(place));
    taken.push(...waits.splice(Math.max(next, 0), 1));
  }
  return taken;
}

/** The words of the files a change touched in this world, and the names its own lines added: a view of one of them is new. */
function changedWords(since) {
  if (!since) return new Set();
  const git = (...args) =>
      execFileSync('git', ['-C', root, 'diff', ...args, since, 'HEAD', '--', `examples/${name}`], { encoding: 'utf8', maxBuffer: 1 << 28 }),
    files = git('--name-only')
      .split('\n')
      .map(file => file.replace(`examples/${name}/`, '').replace(/\.\w+$/, '')),
    named = [...git('-U0').matchAll(/^\+.*?\bname: ['"]([^'"]+)/gm)].map(([, one]) => one);
  return new Set([...files, ...named].flatMap(one => one.toLowerCase().match(WORD) ?? []));
}

/** The named views and the spots to stand at. */
function pick(views) {
  const words = changedWords(told.since),
    isNew = ({ name: view = '', place = '' }) =>
      `${view} ${place}`
        .toLowerCase()
        .match(WORD)
        ?.some(word => word.length > 2 && words.has(word)),
    fresh = views.filter(isNew),
    rest = views.filter(view => !fresh.includes(view)),
    seen = [
      ...takeFairly(fresh, many('new')).map(view => ({ ...view, kind: 'new' })),
      ...takeFairly(rest, many('old')).map(view => ({ ...view, kind: 'old' })),
    ],
    about = [...views];
  for (let n = 0; n < many('spots') && about.length > 1; n++) {
    const [from, to] = take(about, 2),
      share = 0.25 + random() * 0.5,
      isAbove = n % 2 === 1,
      at = [0, 2].map(i => from.eye[i] + (to.eye[i] - from.eye[i]) * share);
    seen.push({
      name: `spot ${at.map(Math.round)}`,
      kind: isAbove ? 'from above' : 'spot',
      eye: [at[0], isAbove ? 24 : 1.8, at[1]],
      look: [to.look[0], isAbove ? 4 : 2, to.look[2]],
      banks: views
        .map(({ eye }) => [eye[0], eye[2]])
        .sort((a, b) => Math.hypot(a[0] - at[0], a[1] - at[1]) - Math.hypot(b[0] - at[0], b[1] - at[1])),
    });
    about.push(from, to);
  }
  return seen;
}

const site = spawn('python3', ['-u', 'scripts/serve.py', '0'], {
    cwd: root,
    env: { ...process.env, SERVE_CERTIFICATE: '', SERVE_HOST: '127.0.0.1' },
    stdio: ['ignore', 'pipe', 'ignore'],
  }),
  [line] = await once(createInterface({ input: site.stdout }), 'line'),
  browser = await chromium.launch({
    args: ['--mute-audio', '--disable-audio-output', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
  }),
  faults = [];
try {
  fewCores.withFewCores(browser);
  const page = await browser.newPage({ viewport: STILL });
  page.on('pageerror', error => faults.push(`error: ${error.message.slice(0, 200)}`));
  await page.goto(`http://127.0.0.1:${line.match(/ port (\d+)/)[1]}/examples/${name}/?quality=high`, {
    waitUntil: 'commit',
    timeout: STANDS_WITHIN,
  });
  await page.waitForFunction(
    () => window.world?.title && window.world.visitor?.player && !/\d+ of \d+ ·/.test(document.body.innerText),
    null,
    {
      timeout: STANDS_WITHIN,
    },
  );
  const seen = pick(
      await page.evaluate(() =>
        (window.world.views?.views ?? []).map(({ name, place, eye, look, level, hour, fov }) => ({
          name,
          place,
          eye,
          look,
          level,
          hour,
          fov,
        })),
      ),
    ),
    stills = [];
  await page.evaluate(() => {
    window.world.title.leave?.();
    window.world.visitor.end();
    window.world.views?.leave();
  });
  await page.addStyleTag({ content: 'body * { visibility: hidden !important } canvas { visibility: visible !important }' }); // the world alone
  const usual = await page.evaluate(() => window.world.camera.fov);
  for (const view of seen) {
    await page.evaluate(
      async ({ eye, look, level, hour, fov, usual, banks }) => {
        const { camera, ground, sky, views, spaces } = window.world,
          stand = views.standAt({ eye, look, level }), // as the world itself lays its views, over the sea where there is one
          overWater = ([x, y, z]) => {
            // a flat bed well below the nearest view on dry land is a river's or a sea's: the eye stands over the water, as high as that bank
            const bed = ground(x, z),
              isFlat = [-6, 6].every(d => Math.abs(ground(x + d, z) - bed) < 0.01 && Math.abs(ground(x, z + d) - bed) < 0.01),
              bank = isFlat ? banks.map(([bx, bz]) => ground(bx, bz)).find(height => height > bed + 1) : undefined;
            return [x, bank === undefined ? y : y - bed + bank, z];
          },
          outOfHouses = ([x, y, z]) => {
            // a shut house is hollow: the eye goes out of it towards the nearest view, and stands on the ground there
            const [bx, bz] = banks[0],
              away = Math.hypot(bx - x, bz - z),
              over = y - ground(x, z);
            for (let went = 0; went < away; went += 2) {
              const [px, pz] = [x + ((bx - x) * went) / away, z + ((bz - z) * went) / away],
                py = ground(px, pz) + over;
              if (!(spaces?.solids?.distance(px, py, pz) < 1.5)) return [px, py, pz];
            }
            return [bx, ground(bx, bz) + over, bz];
          };
        if (hour !== undefined) sky.setHour(hour);
        Object.assign(camera, { fov: fov ?? usual }); // a view's own zoom is its own
        camera.updateProjectionMatrix();
        const at = banks ? overWater(outOfHouses(stand.eye)) : stand.eye,
          [x, y, z] = at,
          [lx, ly, lz] = stand.look;
        await window.world.readyBefore?.({ x, y, z, look: { x: lx, y: ly, z: lz } }); // as for a visitor who jumps there
        camera.position.set(...at);
        camera.lookAt(...stand.look);
      },
      { ...view, usual },
    );
    const held = await page.evaluate(heldWalkers, { seconds: SETTLES }); // meanwhile the light and the far forms come
    if (held.length) faults.push(`${view.name}: ${held.length} walk on the spot, as at ${held[0]}`);
    stills.push({ says: `${view.kind}: ${view.name}`, data: (await page.screenshot({ type: 'jpeg', quality: 82 })).toString('base64') });
  }
  if (!stills.length)
    stills.push({
      says: 'as it opens: it names no views',
      data: (await page.screenshot({ type: 'jpeg', quality: 82 })).toString('base64'),
    });
  const shut = await page.evaluate(doorsFlownAt, { many: 3, seed: Math.floor(random() * 1e6) });
  for (const door of shut) faults.push(`no visitor flies in at ${door}`);
  const sheet = await page.evaluate(
    async ({ stills, columns }) => {
      const [wide, high, band] = [800, 450, 26],
        canvas = new OffscreenCanvas(wide * columns, Math.ceil(stills.length / columns) * (high + band)),
        context = canvas.getContext('2d');
      context.font = '18px sans-serif';
      for (const [n, { says, data }] of stills.entries()) {
        const picture = await createImageBitmap(await (await fetch(`data:image/jpeg;base64,${data}`)).blob()),
          [x, y] = [(n % columns) * wide, Math.floor(n / columns) * (high + band)];
        context.drawImage(picture, x, y + band, wide, high);
        context.fillStyle = '#fff';
        context.fillText(says, x + 8, y + 19);
      }
      return Array.from(new Uint8Array(await (await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.8 })).arrayBuffer()));
    },
    { stills, columns: COLUMNS },
  );
  const to = path.resolve(told.out ?? path.join(root, 'build', 'samples'));
  mkdirSync(to, { recursive: true });
  writeFileSync(path.join(to, `world-${name}.jpg`), Buffer.from(sheet));
  if (told.seen) {
    for (const { kind, name: view } of seen) if (kind === 'new' || kind === 'old') looksAt[view] = (looksAt[view] ?? 0) + 1;
    writeFileSync(told.seen, JSON.stringify(looksAt, null, 1));
  }
  console.log(
    `${name}: ${seen.map(({ kind, name: view }) => `${view} (${kind})`).join(', ')}; the sheet is ${path.join(to, `world-${name}.jpg`)}`,
  );
} finally {
  await browser.close();
  site.kill();
}
for (const fault of new Set(faults)) console.log(`FAULT: ${fault}`);
process.exitCode = faults.length ? 1 : 0;
