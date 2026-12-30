// Takes the pictures a world's pages show out of the world itself: the one behind its title, where the title's data says `picture: { src, from }`
// (and with `tall: { src, from }` the one an upright phone shows in its place), and,
// where it has a `pages.js`, one for each place that tells of (`places/<slug>.webp`) and one for all of them (`places/index.webp`), from the named
// views of those places: the one a row names as its `view`, else the one whose `place` it is. It stands the camera at a view (`eye` and `look`, metres over the ground there, `hour`, `fov`), waits until everybody and everything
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
import { PLACE_PICTURE } from '../runtime/pages/place-page.js';
import { readWorldPlaces } from './place-pages.mjs';

const TITLE_PICTURE = { width: 1920, height: 1080 },
  TALL_PICTURE = { width: 1080, height: 2340 }, // a phone's page that stands upright
  MOST = { title: 260, place: 110 }, // kilobytes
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

/** Draws the world from a view, and gives the picture as WebP of a size and under a limit of kilobytes. */
async function pictureOf(page, { eye, look, level, hour, rain, fov, without = [] }, size, most) {
  await page.setViewportSize(size.height > size.width ? size : TITLE_PICTURE);
  await page.evaluate(
    async ({ eye, look, level, hour, rain, fov, without }) => {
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
      for (const name of without) {
        while (!scene.getObjectByName(name)) await new Promise(comes => setTimeout(comes, 100)); // they may still be on their way
        scene.getObjectByName(name).visible = false;
      }
    },
    { eye, look, level, hour, rain, fov, without },
  );
  await page.waitForTimeout(5400); // the light, the clouds and the far forms settle
  const taken = await page
    .locator('canvas:not([aria-hidden])')
    .first()
    .screenshot({ type: 'png', style: 'body > :not(canvas), body:has(> .wd-canvas) > :not(canvas) { visibility: hidden !important; }' });
  const packed = await page.evaluate(
    async ({ data, size, most }) => {
      const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob()),
        canvas = new OffscreenCanvas(size.width, size.height),
        context = canvas.getContext('2d');
      context.imageSmoothingQuality = 'high';
      context.drawImage(bitmap, 0, 0, size.width, size.height);
      let blob;
      for (let quality = 0.86; !blob || (blob.size > most * 1024 && quality > 0.4); quality -= 0.06)
        blob = await canvas.convertToBlob({ type: 'image/webp', quality });
      return Array.from(new Uint8Array(await blob.arrayBuffer()));
    },
    { data: taken.toString('base64'), size, most },
  );
  return Buffer.from(packed);
}

/** The pictures a world asks for: by name, the file each goes to, where it is taken from, its size and its limit. */
async function picturesOf(world) {
  const load = file => import(pathToFileURL(path.join(root, world, file))),
    { TITLE } = await load('title.js'),
    wanted = [];
  if (TITLE.picture?.from)
    wanted.push({ name: 'title', file: TITLE.picture.src, from: TITLE.picture.from, size: TITLE_PICTURE, most: MOST.title });
  const tall = TITLE.picture?.tall;
  if (tall?.from) wanted.push({ name: 'title-tall', file: tall.src, from: tall.from, size: TALL_PICTURE, most: MOST.title });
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
      wanted.push({ name, file: `places/${name}.webp`, from, size: PLACE_PICTURE, most: MOST.place });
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
  browser = await chromium.launch({ args: ['--mute-audio', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  fewCores.withFewCores(browser);
  const [world, ...names] = process.argv.slice(2),
    wanted = (await picturesOf(world)).filter(({ name }) => !names.length || names.includes(name));
  if (!wanted.length) throw new Error(`${world}: there is no picture to take${names.length ? ` called ${names.join(', ')}` : ''}`);
  const page = await openWorld(browser, `http://127.0.0.1:${line.match(/ port (\d+)/)[1]}/${world}/`);
  for (const { name, file, from, size, most } of wanted) {
    const bytes = await pictureOf(page, from, size, most),
      to = path.join(root, world, file);
    mkdirSync(path.dirname(to), { recursive: true });
    writeFileSync(to, bytes);
    console.log(`${name}: ${(bytes.length / 1024).toFixed(0)} KB`);
  }
} finally {
  await browser.close();
  site.kill();
}
