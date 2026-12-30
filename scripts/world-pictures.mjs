// Takes the pictures a world's pages show out of the world itself: the one behind its title, where the title's data says `picture: { src, from }`
// (with `sharp` the same twice as wide, for a screen that can show it)
// (and with `tall: { src, from }` the one an upright phone shows in its place), and,
// where it has a `pages.js`, one for each place that tells of (`places/<slug>.webp`) and one for all of them (`places/index.webp`), from the named
// views of those places: the one a row names as its `view`, else the one whose `place` it is. It stands the camera at a view (`eye` and `look`, metres over the ground there, `hour`, `fov`; `exposure` 1.2 is a fifth brighter), waits until everybody and everything
// there has come, and writes the picture small enough to be there with the page's first words. `without: ['keeper']` leaves out whoever stands
// there by that name (`standPerson`), and their company with them.
//   node scripts/world-pictures.mjs examples/<world> [title | title-tall | <slug>] [...]     # all of them, or those named
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import fewCores from '../tools/few-cores.cjs';
import { PICTURE_WIDTHS } from '../runtime/loading/title-markup.js';
import { PLACE_PICTURE } from '../runtime/pages/place-page.js';
import { readWorldPlaces } from './place-pages.mjs';

const TITLE_PICTURE = { width: PICTURE_WIDTHS.usual, height: (PICTURE_WIDTHS.usual / 16) * 9 },
  SHARP_PICTURE = { width: PICTURE_WIDTHS.sharp, height: (PICTURE_WIDTHS.sharp / 16) * 9 },
  TALL_PICTURE = { width: 1290, height: 2796 }, // a phone's page that stands upright, in the dots of its screen
  MOST = { title: 420, sharp: 1100, place: 110 }, // kilobytes
  ROOM = 8, // metres before the lens in which nobody is
  STANDS_WITHIN = 240000,
  root = path.resolve(import.meta.dirname, '..');

/** Opens the world, whole and without its title. */
async function openWorld(browser, address) {
  const page = await browser.newPage({ viewport: TITLE_PICTURE });
  await page.goto(`${address}?quality=high`, { waitUntil: 'commit', timeout: STANDS_WITHIN });
  await page.waitForFunction(() => window.world?.title && !window.world.title.isOpen(), null, { timeout: STANDS_WITHIN });
  await page.evaluate(() => {
    const { visitor, views, names } = window.world;
    visitor?.end();
    views?.leave();
    if (!names) return; // the names over the roofs are for who goes about there
    names.update = () => {};
    for (const { sp } of names.names.tags) sp.visible = false;
  });
  return page;
}

/** Draws the world from a view, and gives the picture as WebP in each of the sizes, under its limit of kilobytes. */
async function pictureOf(page, { eye, look, level, hour, rain, fov, exposure = 1, without = [] }, sizes) {
  const [{ size: largest }] = sizes;
  await page.setViewportSize(largest.height > largest.width || largest.width > TITLE_PICTURE.width ? largest : TITLE_PICTURE);
  await page.evaluate(
    async ({ eye, look, level, hour, rain, fov, without, ROOM }) => {
      const { camera, ground, sky, quality, people, scene } = window.world,
        at = ([x, up, z]) => [x, (level ?? ground(x, z)) + up, z];
      quality.chooseQuality('high');
      if (hour !== undefined) sky.setHour(hour);
      camera.fov = fov ?? camera.fov;
      camera.updateProjectionMatrix();
      camera.position.set(...at(eye));
      camera.lookAt(...at(look));
      sky.setRain?.(rain ?? 0);
      await people?.whole;
      // Nobody passes or stands close before the lens: who comes there is under the ground for as long as this page lives.
      const [lens] = [camera.position],
        isNear = ({ x, z }) => Math.hypot(x - lens.x, z - lens.z) < ROOM,
        away = figure => isNear({ x: figure.ax, z: figure.az }) && (figure.ground = -99);
      for (const mover of people?.movers ?? []) {
        if (!mover.figures || !mover.update || mover.isKeptOff) continue;
        const update = mover.update.bind(mover);
        mover.update = (...given) => {
          const told = update(...given);
          mover.figures.forEach(away);
          return told;
        };
        mover.isKeptOff = true;
      }
      for (const person of people?.people ?? []) if (isNear(person)) person.y = person.ground = -99;
      for (const name of without) {
        while (!scene.getObjectByName(name)) await new Promise(comes => setTimeout(comes, 100)); // they may still be on their way
        scene.getObjectByName(name).visible = false;
      }
    },
    { eye, look, level, hour, rain, fov, without, ROOM },
  );
  await page.waitForTimeout(5400); // the light, the clouds and the far forms settle
  const taken = await page
    .locator('canvas:not([aria-hidden])')
    .first()
    .screenshot({ type: 'png', style: 'body > :not(canvas), body:has(> .wd-canvas) > :not(canvas) { visibility: hidden !important; }' });
  const packed = await page.evaluate(
    async ({ data, sizes, exposure }) => {
      const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob()),
        all = [];
      for (const { size, most } of sizes) {
        const canvas = new OffscreenCanvas(size.width, size.height),
          context = canvas.getContext('2d');
        context.imageSmoothingQuality = 'high';
        context.filter = `brightness(${exposure})`;
        context.drawImage(bitmap, 0, 0, size.width, size.height);
        let blob;
        for (let quality = 0.9; !blob || (blob.size > most * 1024 && quality > 0.4); quality -= 0.04)
          blob = await canvas.convertToBlob({ type: 'image/webp', quality });
        all.push(Array.from(new Uint8Array(await blob.arrayBuffer())));
      }
      return all;
    },
    { data: taken.toString('base64'), sizes: sizes.map(({ size, most }) => ({ size, most })), exposure },
  );
  return packed.map(bytes => Buffer.from(bytes));
}

/** The pictures a world asks for: by name, where each is taken from, and its sizes, the largest first, each with its file and its limit. */
async function picturesOf(world) {
  const load = file => import(pathToFileURL(path.join(root, world, file))),
    { TITLE } = await load('title.js'),
    wanted = [];
  const { src, sharp, from: seen, tall } = TITLE.picture ?? {},
    usual = { file: src, size: TITLE_PICTURE, most: MOST.title };
  if (seen)
    wanted.push({ name: 'title', from: seen, sizes: sharp ? [{ file: sharp, size: SHARP_PICTURE, most: MOST.sharp }, usual] : [usual] });
  if (tall?.from) wanted.push({ name: 'title-tall', from: tall.from, sizes: [{ file: tall.src, size: TALL_PICTURE, most: MOST.title }] });
  if (existsSync(path.join(root, world, 'pages.js'))) {
    const [{ PAGES }, { views }, { places }] = await Promise.all([
        load('pages.js'),
        load('place.js'),
        readWorldPlaces(path.join(root, world, 'world.js')),
      ]),
      viewOf = ({ slug, view }) =>
        views.find(({ name }) => name === view) ??
        views.find(({ place }) => place && places.some(each => each.slug === slug && each.name === place));
    for (const page of [{ slug: 'index', view: PAGES.index.picture }, ...PAGES.places]) {
      const name = page.slug,
        from = viewOf(page);
      if (!from) throw new Error(`${world}/place.js has no view of ${name}, which ${world}/pages.js tells of`);
      wanted.push({ name, from, sizes: [{ file: `places/${name}.webp`, size: PLACE_PICTURE, most: MOST.place }] });
    }
  }
  return wanted;
}

// The browser and the server share a machine. A host's certificate may belong to another checkout.
const site = spawn('python3', ['-u', 'scripts/serve.py', '0'], {
    cwd: root,
    env: { ...process.env, SERVE_CERTIFICATE: '', SERVE_HOST: '127.0.0.1' },
    stdio: ['ignore', 'pipe', 'ignore'],
  }),
  [line] = await once(createInterface({ input: site.stdout }), 'line'),
  browser = await chromium.launch({
    args: ['--mute-audio', '--disable-audio-output', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
  });
try {
  fewCores.withFewCores(browser);
  const [world, ...names] = process.argv.slice(2),
    wanted = (await picturesOf(world)).filter(({ name }) => !names.length || names.includes(name));
  if (!wanted.length) throw new Error(`${world}: there is no picture to take${names.length ? ` called ${names.join(', ')}` : ''}`);
  const page = await openWorld(browser, `http://127.0.0.1:${line.match(/ port (\d+)/)[1]}/${world}/`);
  for (const { name, from, sizes } of wanted) {
    const pictures = await pictureOf(page, from, sizes);
    sizes.forEach(({ file, size }, n) => {
      const to = path.join(root, world, file);
      mkdirSync(path.dirname(to), { recursive: true });
      writeFileSync(to, pictures[n]);
      console.log(`${name}: ${size.width} x ${size.height}, ${(pictures[n].length / 1024).toFixed(0)} KB`);
    });
  }
} finally {
  await browser.close();
  site.kill();
}
