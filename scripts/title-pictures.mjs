// Takes the picture behind a world's title out of the world itself: where the title's data says `picture: { src, from }`, it stands the
// camera at `from` (`eye` and `look`, metres over the ground there, `hour`, `fov`), waits until everybody and everything there has come, and
// writes the picture beside the page, small enough to be there with its first words.
//   node scripts/title-pictures.mjs examples/<world> [...]
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const SIZE = { width: 1920, height: 1080 }, // a phone's page lies on its side too
  MOST = 260, // kilobytes
  STANDS_WITHIN = 90000,
  root = path.resolve(import.meta.dirname, '..');

/** Draws the world from where its title is taken, and gives the picture as WebP under its limit. */
async function pictureOf(browser, address, from) {
  const page = await browser.newPage({ viewport: SIZE });
  await page.goto(`${address}?q=high`);
  await page.waitForFunction(() => window.world?.people && !window.world.title.isOpen(), null, { timeout: STANDS_WITHIN });
  await page.evaluate(({ eye, look, hour, fov }) => {
    const { visitor, views, camera, ground, sky, quality } = window.world,
      at = ([x, up, z]) => [x, ground(x, z) + up, z];
    visitor?.end();
    views?.leave();
    quality.chooseQuality('high');
    if (hour !== undefined) sky.setHour(hour);
    camera.fov = fov ?? camera.fov;
    camera.updateProjectionMatrix();
    camera.position.set(...at(eye));
    camera.lookAt(...at(look));
  }, from);
  await page.evaluate(() => window.world.people.whole);
  await page.waitForTimeout(5000); // the light, the clouds and the far forms settle
  await page.evaluate(() => {
    const { names } = window.world; // the names over the roofs are for who goes about there
    if (names) {
      names.update = () => {};
      for (const { sp } of names.names.tags) sp.visible = false;
    }
  });
  await page.waitForTimeout(400);
  const taken = await page
    .locator('canvas:not([aria-hidden])')
    .first()
    .screenshot({ type: 'png', style: 'body > :not(canvas), body:has(> .wd-canvas) > :not(canvas) { visibility: hidden !important; }' });
  const packed = await page.evaluate(
    async ({ data, most }) => {
      const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob()),
        canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      canvas.getContext('2d').drawImage(bitmap, 0, 0);
      let blob;
      for (let quality = 0.86; !blob || (blob.size > most * 1024 && quality > 0.4); quality -= 0.06)
        blob = await canvas.convertToBlob({ type: 'image/webp', quality });
      return Array.from(new Uint8Array(await blob.arrayBuffer()));
    },
    { data: taken.toString('base64'), most: MOST },
  );
  await page.close();
  return Buffer.from(packed);
}

const site = spawn('python3', ['-u', 'scripts/serve.py', '0'], { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }),
  [line] = await once(createInterface({ input: site.stdout }), 'line'),
  browser = await chromium.launch({ args: ['--mute-audio', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  await Promise.all(
    process.argv.slice(2).map(async world => {
      const { TITLE } = await import(pathToFileURL(path.join(root, world, 'title.js'))),
        { src, from } = TITLE.picture ?? {};
      if (!from) throw new Error(`${world}/title.js: its picture does not say where it is taken from`);
      const bytes = await pictureOf(browser, `http://127.0.0.1:${line.match(/ port (\d+)/)[1]}/${world}/`, from);
      writeFileSync(path.join(root, world, src), bytes);
      console.log(`${world}/${path.basename(src)}: ${(bytes.length / 1024).toFixed(0)} KB`);
    }),
  );
} finally {
  await browser.close();
  site.kill();
}
