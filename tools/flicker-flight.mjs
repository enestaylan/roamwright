/**
 * Finds what flickers in the picture of a world's page: at each look it holds the page still, moves the eye by a millimetre a frame and counts the dots that change back
 * and forth, as two faces in one plane do, a shadow that shimmers, or a grating that crawls. What only slides past with the eye comes and goes over several frames and is not counted.
 *
 *   node tools/flicker-flight.mjs <page> [look ...] [--views] [--rooms] [--sun] [--planes] [--lines] [--most=40] [--shows=<names>] [--out=flickers] [--root=<engine>] [--size=1280x720] [--level=high] [--steps=14] [--step=0.001] [--wait=5]
 *
 * A look is `name:x,y,z>x,y,z@hour`, where `y` counts from the ground, or `#view=name`, or `?hour=12#view=name` where the page is opened anew; `--views` takes every
 * view the world names, `--rooms` every room of the houses one walks into, where the page tells them as `window.premises`. `--root` serves another copy of the engine, for a before and an after. For each look it saves the
 * still, the same with the dots that flicker in red, and tells the largest places with what lies there; twice, `still` for a camera that rests and `moving` for one that moves.
 * With `--sun` a third time, `sun`: the camera rests and the hour goes on, for the edges of shadows that crawl or jump.
 * The page is held at `--level` and does not fit itself to the machine: two flights are alike only where the line of each look names the same level and size.
 * A page that does not tell its world as `window.world` says with `--shows='renderer, scene, camera, ground: groundAt'` what its own script calls these.
 * `--planes` also lists the faces about the eye, 90 metres round, that lie over each other in one plane (geometry/meshes/one-plane.js), those a picture of one moment may not show;
 * with `--lines` these are told by the lines of code that built them, where the page itself did so with a `GB` and no worker.
 */
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import fewCores from './few-cores.cjs';

const words = process.argv.slice(2),
  flags = Object.fromEntries(words.filter(word => word.startsWith('--')).map(word => word.slice(2).split(/=(.*)/s))),
  [address, ...looks] = words.filter(word => word && !word.startsWith('--')),
  root = flags.root ? resolve(flags.root) : fileURLToPath(new URL('../', import.meta.url)),
  out = flags.out ?? 'flickers',
  [width, height] = (flags.size ?? '1280x720').split('x').map(Number),
  LOAD = 240000, // milliseconds a page may take to stand
  STANDS = 60000; // and what lies about a look, once one is there
if (!address) throw new Error('flicker-flight: name a page, as examples/small-world.html');
mkdirSync(out, { recursive: true });

// In the page before its own scripts: its frames can be held.
function holdFrames() {
  const ask = window.requestAnimationFrame.bind(window),
    held = [];
  let isHeld = false;
  window.requestAnimationFrame = told => ask(now => (isHeld ? held.push(told) : told(now)));
  window.holdFrames = hold => {
    isHeld = hold;
    if (!hold) for (const told of held.splice(0)) window.requestAnimationFrame(told);
  };
}

// In the page: where one can look from.
function looksOfWorld({ ofViews, ofRooms }) {
  const { views, ground } = window.world,
    found = [];
  if (ofViews)
    for (const { name, eye, look, hour, level } of views?.views ?? [])
      found.push({
        ...{ name: String(name).replace(/[^\w-]+/g, '-'), hour },
        eye: [eye[0], (level ?? ground(eye[0], eye[2])) + eye[1], eye[2]],
        aim: [look[0], (level ?? ground(eye[0], eye[2])) + look[1], look[2]],
      });
  if (ofRooms)
    for (const { building } of window.premises?.buildings ?? []) {
      const { name, at, turn = 0, y, rooms } = building,
        stood = ([px, pz], up) => [
          at[0] + px * Math.cos(turn) + pz * Math.sin(turn),
          up,
          at[1] - px * Math.sin(turn) + pz * Math.cos(turn),
        ];
      for (const { name: called, parts, over, y: floor, isSky } of rooms) {
        // its largest part, as [least x, least z, metres wide, metres deep]
        const [[x0, z0, wide, deep]] = parts
          .map(part => [0, 1].map(axis => part.map(point => point[axis])))
          .map(([xs, zs]) => [Math.min(...xs), Math.min(...zs), Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)])
          .sort((a, b) => b[2] * b[3] - a[2] * a[3]);
        if (isSky || over || wide * deep < 6) continue;
        // from near one end of its middle line down to the other
        const from = [x0 + wide * (wide > deep ? 0.25 : 0.5), z0 + deep * (wide > deep ? 0.5 : 0.25)],
          to = [x0 + wide * (wide > deep ? 0.9 : 0.5), z0 + deep * (wide > deep ? 0.5 : 0.9)];
        found.push({
          name: `${name}-${called}-${found.length}`.replace(/[^\w-]+/g, '-'),
          eye: stood(from, y + floor + 1.65),
          aim: stood(to, y + floor + 1.1),
        });
      }
    }
  return found;
}

// In the page: sets the eye down.
function standAt({ eye, aim, hour, isOverGround }) {
  const { visitor, camera, ground, sky, views } = window.world,
    up = ([x, y, z]) => [x, isOverGround ? ground(x, z) + y : y, z];
  visitor?.end?.();
  views?.leave?.();
  if (hour !== undefined && hour !== null) sky.setHour(Number(hour));
  camera.position.set(...up(eye));
  camera.lookAt(...up(aim));
  camera.updateMatrixWorld();
}

// In the page: draws a few frames and measures how much each dot goes back and forth.
function measure({ steps, step, isPassing = false }) {
  const { camera, picture, renderer, scene, sky } = window.world,
    gl = renderer.getContext(),
    [wide, high] = [gl.drawingBufferWidth, gl.drawingBufferHeight],
    size = wide * high,
    draw = () => (picture ? picture.draw(1 / 60) : renderer.render(scene, camera)),
    pixels = new Uint8Array(size * 4),
    [last, came, sum] = [new Float32Array(size), new Float32Array(size), new Float32Array(size)], // `came`: by how much a dot changed in the frame before
    { x, y, z } = camera.position,
    side = [camera.matrixWorld.elements[0], camera.matrixWorld.elements[2]],
    ahead = [camera.matrixWorld.elements[8], camera.matrixWorld.elements[10]];
  for (let i = 0; i < 24; i++) draw(); // what a picture remembers of the frames before
  let still = null;
  for (let i = 0; i <= steps; i++) {
    const far = i * step;
    camera.position.set(x + side[0] * far - ahead[0] * far * 0.7, y + far * 0.4, z + side[1] * far - ahead[1] * far * 0.7);
    camera.updateMatrixWorld();
    if (isPassing) sky.update(1 / 60);
    draw();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.readPixels(0, 0, wide, high, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    for (let p = 0; p < size; p++) {
      const light = pixels[p * 4] * 0.3 + pixels[p * 4 + 1] * 0.59 + pixels[p * 4 + 2] * 0.11;
      const goes = i === 0 ? 0 : light - last[p];
      // what turns round from one frame to the next flickers; print or a joint that slides past the dot comes and goes over several
      if (goes * came[p] < 0) sum[p] += Math.min(Math.abs(goes), Math.abs(came[p]));
      came[p] = goes;
      last[p] = light;
    }
    if (i === 0) still = pixels.slice();
  }
  camera.position.set(x, y, z);
  camera.updateMatrixWorld();
  // blocks of 16 dots a side in which many go back and forth, those next to each other as one place
  const SIDE = 16,
    LOUD = (60 / 14) * steps, // of 255, all its turns taken together: what the smoothing of a picture leaves is under it
    MANY = 14,
    [columns, rows] = [Math.ceil(wide / SIDE), Math.ceil(high / SIDE)],
    [dots, loud] = [new Uint16Array(columns * rows), new Float32Array(columns * rows)];
  let all = 0;
  for (let p = 0; p < size; p++) {
    if (sum[p] < LOUD) continue;
    const block = Math.floor(Math.floor(p / wide) / SIDE) * columns + Math.floor((p % wide) / SIDE);
    dots[block]++;
    loud[block] += sum[p];
    all++;
    still[p * 4] = 255;
    still[p * 4 + 1] = still[p * 4 + 2] = 0;
  }
  const seen = new Uint8Array(columns * rows),
    places = [];
  for (let b = 0; b < dots.length; b++) {
    if (seen[b] || dots[b] < MANY) continue;
    const place = { dots: 0, loud: 0, x: 0, y: 0, best: 0 },
      open = [b];
    seen[b] = 1;
    while (open.length) {
      const at = open.pop(),
        [column, row] = [at % columns, Math.floor(at / columns)];
      place.dots += dots[at];
      place.loud += loud[at];
      if (loud[at] > place.best)
        Object.assign(place, { best: loud[at], x: ((column + 0.5) * SIDE) / wide, y: ((row + 0.5) * SIDE) / high });
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        // prettier-ignore
        const next = (row + dy) * columns + column + dx;
        if (column + dx < 0 || column + dx >= columns || row + dy < 0 || row + dy >= rows || seen[next] || dots[next] < MANY) continue;
        seen[next] = 1;
        open.push(next);
      }
    }
    places.push(place);
  }
  places.sort((a, b) => b.loud - a.loud);
  const canvas = Object.assign(document.createElement('canvas'), { width: wide, height: high }),
    context = canvas.getContext('2d'),
    sheet = context.createImageData(wide, high);
  for (let row = 0; row < high; row++) sheet.data.set(still.subarray((high - 1 - row) * wide * 4, (high - row) * wide * 4), row * wide * 4);
  for (let p = 3; p < sheet.data.length; p += 4) sheet.data[p] = 255;
  context.putImageData(sheet, 0, 0);
  return { share: all / size, places: places.slice(0, 6), marked: canvas.toDataURL('image/jpeg', 0.85) };
}

// In the page: what lies at a share of the picture, the nearest bodies first.
async function bodiesAt(places) {
  const { Raycaster, Vector2 } = await import('three'),
    { camera, scene } = window.world,
    ray = new Raycaster();
  return places.map(({ x, y }) => {
    ray.setFromCamera(new Vector2(x * 2 - 1, y * 2 - 1), camera);
    let hits = [];
    const each = [];
    scene.traverseVisible(body => body.isMesh && !body.isSkinnedMesh && each.push(body));
    for (const body of each)
      try {
        ray.intersectObject(body, false, hits);
      } catch {
        // a body whose shape only its shader knows
      }
    hits = hits.sort((a, b) => a.distance - b.distance).slice(0, 4);
    return hits.map(({ distance, object, point }) => {
      const names = [];
      for (let at = object; at && names.length < 3; at = at.parent) if (at.name) names.push(at.name);
      return `${names.join(' < ') || object.material?.name || object.material?.type} ${distance.toFixed(3)} m at ${point.toArray().map(value => value.toFixed(2)).join(' ')}`; // prettier-ignore
    });
  });
}

// In the page: the faces of its solid bodies near the eye that lie over each other in one plane.
// Runs in the page: has a builder note for each corner that it lays the two lines of code that asked for it, in `window.lineAt(position, corner)`.
function noteLines({ prototype }) {
  const lines = new Map(),
    numbers = new Float32Array(3),
    bits = new Uint32Array(numbers.buffer),
    keyOf = () => Math.imul(bits[0], 73856093) ^ Math.imul(bits[1], 19349663) ^ Math.imul(bits[2], 83492791),
    lay = prototype.addShape;
  prototype.addShape = function (...told) {
    const first = this.count;
    lay.apply(this, told);
    const callers = new Error().stack.split('\n').filter(line => !/^Error|\/builder\.js|primitives\.js/.test(line)),
      line = callers.slice(0, 2).map(each => each.match(/([\w-]+\.js:\d+)/)?.[1] ?? '').join(' < '); // prettier-ignore
    for (let i = first; i < this.count; i += 3) {
      numbers.set(this.positions.subarray(i, i + 3));
      lines.set(keyOf(), line);
    }
    return this;
  };
  globalThis.lineAt = (position, corner) => {
    numbers.set([position.getX(corner), position.getY(corner), position.getZ(corner)]);
    return lines.get(keyOf());
  };
}

async function planesNear({ round, least }) {
  const [{ createPlaneFinder }, { BufferAttribute, BufferGeometry, Matrix4, Vector3 }] = await Promise.all([
      import('/geometry/meshes/one-plane.js'),
      import('three'),
    ]),
    { camera, renderer, scene } = window.world,
    gl = renderer.getContext(),
    finder = createPlaneFinder({ reach: round, least }),
    eye = camera.position,
    [corner, whole, own] = [new Vector3(), new Matrix4(), new Matrix4()];
  let [bodies, unread] = [0, 0];
  scene.updateMatrixWorld();
  // The pieces of a batch (rendering/batches/piece-batch.js) that are shown near by, a town's houses above all: they lie on the card alone and are read back from it.
  function* piecesOf(batch) {
    for (const piece of batch.pieces) {
      if (!piece?.shown || (piece.view && !camera.layers.test(piece.view.layers))) continue;
      if (piece.sphere.center.distanceTo(eye) - piece.sphere.radius > round) continue;
      const geometry = new BufferGeometry();
      for (const [name, Type, size, normalized] of batch.layout) {
        if (!['position', 'color', 'aPaint', 'aKind'].includes(name)) continue;
        const array = new Type(piece.vertexCount * size);
        gl.bindBuffer(gl.COPY_READ_BUFFER, batch.geometry.attributes[name].buffer);
        gl.getBufferSubData(gl.COPY_READ_BUFFER, piece.vertexStart * size * Type.BYTES_PER_ELEMENT, array);
        geometry.setAttribute(name, new BufferAttribute(array, size, normalized));
      }
      if (batch.geometry.index) {
        const index = new Uint32Array(piece.count);
        if (!batch.quadFaces) {
          gl.bindBuffer(gl.COPY_READ_BUFFER, batch.geometry.index.buffer);
          gl.getBufferSubData(gl.COPY_READ_BUFFER, piece.start * 4, index);
        }
        const whole = [0, 1, 2, 1, 3, 2];
        geometry.setIndex(
          new BufferAttribute(
            index.map((at, i) => (batch.quadFaces ? Math.floor(i / 6) * 4 + whole[i % 6] : at - piece.vertexStart)),
            1,
          ),
        );
      }
      gl.bindBuffer(gl.COPY_READ_BUFFER, null);
      yield geometry;
    }
  }
  scene.traverseVisible(body => {
    if (!body.isMesh || body.isSkinnedMesh || !camera.layers.test(body.layers)) return;
    if (body.parent?.isPieceBatch) return; // the same pieces in another material
    if (body.isPieceBatch) for (const geometry of piecesOf(body)) take(body, geometry);
    else take(body, body.geometry);
  });
  function take(body, geometry) {
    const { position, color, aKind: kind = geometry.attributes.kind, aPaint: paint = geometry.attributes.paint } = geometry.attributes,
      materials = [body.material].flat(),
      [material] = materials;
    if (position && !(position.array ?? position.data?.array)) return void unread++;
    if (
      !position ||
      geometry.isInstancedBufferGeometry ||
      material.transparent ||
      material.alphaTest ||
      !material.depthWrite ||
      !material.colorWrite ||
      / shadow$/.test(body.name) // drawn into the shadow map alone (crowd-skinning.js)
    )
      return;
    const { index, drawRange } = geometry,
      ofQuads = [0, 1, 2, 1, 3, 2], // where the index lies on the card alone, it is the one that all faces of four corners share (rendering/gpu/quad-index.js)
      cornerAt = !index ? at => at : index.array ? at => index.array[at] : at => Math.floor(at / 6) * 4 + ofQuads[at % 6],
      from = drawRange.start,
      to = Math.min(index?.count ?? position.count, drawRange.start + drawRange.count),
      names = [];
    for (let at = body; at && names.length < 2; at = at.parent) if (at.name) names.push(at.name);
    const name = names.join(' < ') || material.name || material.type;
    for (let i = 0; i < (body.isInstancedMesh ? body.count : 1); i++) {
      whole.copy(body.matrixWorld);
      if (body.isInstancedMesh) whole.multiply((body.getMatrixAt(i, own), own));
      const corners = [],
        firsts = [];
      for (let t = from; t + 2 < to; t += 3) {
        const three = [0, 1, 2].map(k =>
            corner
              .fromBufferAttribute(position, cornerAt(t + k))
              .applyMatrix4(whole)
              .toArray(),
          ),
          isNear = [0, 1, 2].every(
            axis =>
              Math.min(...three.map(at => at[axis])) < eye.getComponent(axis) + round &&
              Math.max(...three.map(at => at[axis])) > eye.getComponent(axis) - round,
          );
        if (!isNear) continue;
        corners.push(...three.flat());
        firsts.push(cornerAt(t));
      }
      if (!corners.length) continue;
      const tone = color ?? paint,
        base = material.color?.getHex() ?? 0xffffff,
        shades = new Map(); // the stuffs of one body, as its corners say, and by whom each was built
      firsts.forEach((first, k) => {
        const from = window.lineAt?.(position, first) ?? name,
          key = `${kind?.getX(first)} ${from}`;
        if (!shades.has(key)) shades.set(key, { name: from, stuff: `${material.uuid} ${kind?.getX(first)}`, list: [] });
        shades.get(key).list.push(k);
      });
      const byte = value => Math.max(0, Math.min(255, Math.round(value * 255)));
      for (const { name: from, stuff, list } of shades.values()) {
        const index32 = new Uint32Array(list.flatMap(k => [k * 3, k * 3 + 1, k * 3 + 2]));
        finder.add({
          ...{
            name: from,
            stuff,
            position: corners,
            index: index32,
            isDouble: material.side === 2,
          },
          lift: material.polygonOffset ? -material.polygonOffsetUnits - material.polygonOffsetFactor : 0,
          lookAt: tone
            ? at => {
                const first = firsts[Math.floor(at / 3)];
                return (byte(tone.getX(first)) << 16) | (byte(tone.getY(first)) << 8) | byte(tone.getZ(first));
              }
            : () => base,
        });
        bodies++;
      }
    }
  }
  // what lies under the ground is not seen
  const { ground } = window.world,
    pairs = finder.find().filter(({ at: [x, y, z] }) => !ground || y > ground(x, z) - 0.02);
  return { triangles: finder.triangles, bodies, unread, pairs };
}

const site = spawn('python3', ['-u', 'scripts/serve.py', '0'], {
  cwd: root,
  env: { ...process.env, SERVE_CERTIFICATE: '' },
  stdio: ['ignore', 'pipe', 'ignore'],
});
let browser;
try {
  const [startup] = await once(createInterface({ input: site.stdout }), 'line'),
    base = `http://localhost:${startup.match(/ port (\d+)/)[1]}/`;
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE || undefined,
    args: ['--mute-audio', '--disable-audio-output', '--enable-webgl', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
  });
  fewCores.withFewCores(browser);
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(LOAD);
  page.on('pageerror', error => console.log(`error: ${error.message}`));
  await page.addInitScript(holdFrames);
  if (flags.shows)
    await page.route(`**/${address.replace(/\.html$/, '.js')}`, async route => {
      const answer = await route.fetch();
      await route.fulfill({ response: answer, body: `${await answer.text()}\nwindow.world = { ${flags.shows}, loop: true };\n` });
    });
  // a page lets go of what it has handed to the card; here its shapes are still to be read
  if ('planes' in flags)
    await page.route('**/geometry/meshes/geometry-view.js', async route => {
      const answer = await route.fetch();
      await route.fulfill({ response: answer, body: `${await answer.text()}\nretainUploadedArrays();\n` });
    });
  if ('lines' in flags)
    await page.route('**/geometry/builder/builder.js', async route => {
      const answer = await route.fetch();
      await route.fulfill({ response: answer, body: `${await answer.text()}\n(${noteLines})(GeometryBuilder);\n` });
    });
  const open = async to => {
      await page.goto('about:blank');
      const asked = new URL(address + to, base);
      asked.searchParams.set('quality', level);
      await page.goto(asked.href, { timeout: LOAD });
      await page.waitForFunction(() => window.world?.loop && document.querySelector('canvas')?.width > 300, null, { timeout: LOAD });
      await page.waitForFunction(() => !window.world.title?.isOpen(), null, { timeout: LOAD }); // while it loads a title lies over it
      await page.evaluate(() => window.world.quality?.hold?.('flight', true)); // on a busy machine it would draw smaller, and two flights could not be compared
      await page.waitForTimeout(3000);
    },
    level = flags.level ?? 'high',
    settle = Number(flags.wait ?? 5) * 1000,
    [steps, step] = [Number(flags.steps ?? 14), Number(flags.step ?? 0.001)];
  const toldPairs = new Set();
  let isOpen = false;
  const lookAt = async ({ name, place, to }) => {
    if (!isOpen || to !== undefined) await open(to ?? '');
    isOpen = true;
    if (place) await page.evaluate(standAt, place);
    await page.waitForTimeout(settle);
    // what the world raises by its frames stands, near things as near ones, before a dot is counted
    await page
      .waitForFunction(() => document.querySelector('canvas').dataset.settled !== 'false', null, { timeout: STANDS })
      .catch(() => console.log(`${name}: not all of it stands after ${STANDS / 1000} s`));
    const drawn = await page.evaluate(() => {
      const { width, height } = document.querySelector('canvas');
      return `${window.world.quality?.levelNow?.() ?? 'its own level'}, ${width} x ${height}`;
    });
    if (!place) await page.evaluate(() => (window.world.visitor?.end?.(), window.world.views?.leave?.()));
    await page.evaluate(() => window.holdFrames(true));
    if (place) await page.evaluate(standAt, place); // the page's own walker may have moved the eye since
    writeFileSync(`${out}/${name}.jpg`, await page.screenshot({ type: 'jpeg', quality: 88 }));
    const kinds = [
      { kind: 'still', step: 0 },
      { kind: 'moving', step },
      ...('sun' in flags && (await page.evaluate(() => !!window.world.sky?.update)) ? [{ kind: 'sun', step: 0, isPassing: true }] : []),
    ];
    console.log(`${name}: ${drawn}`);
    for (const { kind, ...asked } of kinds) {
      const { share, places, marked } = await page.evaluate(measure, { steps, ...asked });
      writeFileSync(`${out}/${name}-${kind}.jpg`, Buffer.from(marked.split(',')[1], 'base64'));
      console.log(`${name}, ${kind}: ${(share * 100).toFixed(3)} % of the picture goes back and forth, in ${places.length} places`);
      if (!places.length) continue;
      const bodies = await page.evaluate(bodiesAt, places);
      for (const [i, { x, y, dots, loud }] of places.entries())
        console.log(
          `  ${dots} dots, ${(loud / dots).toFixed(0)} loud, at ${x.toFixed(2)}, ${(1 - y).toFixed(2)}: ${bodies[i].join(' | ')}`,
        );
    }
    if ('planes' in flags) {
      const { triangles, bodies, unread, pairs } = await page.evaluate(planesNear, {
          round: Number(flags.round ?? 90),
          least: Number(flags.least ?? 0.01),
        }),
        fresh = pairs.filter(({ at, bodies: names }) => {
          const key = `${names.toSorted().join()} ${at.map(value => value.toFixed(1)).join()}`;
          return !toldPairs.has(key) && toldPairs.add(key);
        });
      console.log(
        `${name}, planes: ${pairs.length} pairs, ${fresh.length} of them new (${bodies} bodies, ${unread} that cannot be read, ${triangles} triangles)`,
      );
      for (const { bodies: names, colours, at, area, gap, normal, places } of fresh.slice(0, Number(flags.most ?? 40)))
        console.log(
          `  ${area.toFixed(3)} m2 ${(gap * 1000).toFixed(2)} mm at ${at.map(value => value.toFixed(2)).join(' ')} looks ${normal.map(value => value.toFixed(1)).join(' ')}: ${names.map((each, i) => `${each} ${colours[i].toString(16)}`).join(' | ')} (${places})`,
        );
    }
    await page.evaluate(() => window.holdFrames(false));
  };
  for (const look of looks) {
    const told = look.match(/^([\w-]+):([-\d.,]+)>([-\d.,]+)(?:@([\d.]+))?$/);
    if (told) {
      const [, name, eye, aim, hour] = told;
      await lookAt({ name, place: { eye: eye.split(',').map(Number), aim: aim.split(',').map(Number), hour, isOverGround: true } });
    } else await lookAt({ name: look.replace(/^[#?]/, '').replace(/[^\w.-]+/g, '-'), to: look });
  }
  if ('views' in flags || 'rooms' in flags) {
    if (!isOpen) await open('');
    isOpen = true;
    for (const place of await page.evaluate(looksOfWorld, { ofViews: 'views' in flags, ofRooms: 'rooms' in flags }))
      await lookAt({ name: place.name, place });
  }
} finally {
  await browser?.close();
  site.kill();
}
