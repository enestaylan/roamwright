// What a town on a title's picture is drawn of: every kind and form at both shapes of a page, and the titles of the example worlds.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { openTitle } from '../rendering/pages/open-title.js';
import { createTitleBackdrop } from '../rendering/pages/title-backdrop.js';
import { TITLE_BUILDINGS } from '../rendering/pages/title-buildings.js';
import { TITLE_CITY_LAYERS } from '../rendering/pages/title-city-layers.js';
import { createWorldTitle } from '../rendering/world/world-title.js';
import { titleText } from '../runtime/loading/lay-title.js';
import { landingCards } from '../scripts/public-pages.mjs';
import { fakePage } from '../tools/fake-page.mjs';

const SHAPES = [
  [1280, 720],
  [430, 932],
];

/** Paints a picture once and gives every stroke that was made for it, `call(arguments)` after `call(arguments)`. */
function strokesOf(options, [width, height] = SHAPES[0]) {
  const host = fakePage(),
    strokes = [],
    make = host.document.createElement;
  const pen = () =>
    new Proxy(
      {},
      {
        get: (kept, name) =>
          kept[name] ??
          ((...given) => {
            for (const value of given)
              if (typeof value === 'number')
                assert.ok(Number.isFinite(value), `${String(name)}(${given.join(', ')}) in ${options.layers?.at(-1).kind}`);
            strokes.push(`${String(name)}(${given.map(value => (typeof value === 'object' ? 'one' : value)).join()})`);
            return name.startsWith('create') ? pen() : { width: 10 };
          }),
      },
    );
  host.document.createElement = tag => {
    const element = make(tag),
      own = pen();
    if (tag === 'canvas') element.getContext = () => own;
    return element;
  };
  const canvas = host.document.createElement('canvas');
  Object.assign(canvas, { clientWidth: width, clientHeight: height });
  createTitleBackdrop(canvas, { host, held: true, atOnce: true, shade: null, veil: null, ...options });
  return strokes;
}

test('each kind of layer is drawn with nothing told, wide and upright, and the same seed draws it the same', () => {
  for (const kind of Object.keys(TITLE_CITY_LAYERS))
    for (const shape of SHAPES) {
      const strokes = strokesOf({ layers: [{ kind }] }, shape);
      assert.ok(strokes.length > 3, `${kind} at ${shape}: ${strokes}`);
      assert.deepEqual(strokesOf({ layers: [{ kind }] }, shape), strokes, kind);
    }
  const birds = seed => strokesOf({ layers: [{ kind: 'gulls' }], seed });
  assert.notDeepEqual(birds(1), birds(2));
});

test('each form of a skyline is drawn with nothing told, on ground that rises', () => {
  const skyline = (of, more) => strokesOf({ layers: [{ kind: 'skyline', climb: [[0, 0], [1, 0.1]], of, ...more }] }), // prettier-ignore
    bare = skyline([]).length;
  for (const form of Object.keys(TITLE_BUILDINGS)) assert.ok(skyline([{ form }]).length > bare, form);
  assert.throws(() => skyline([{ form: 'castle' }]), /no form "castle", only: houses, /);
  assert.ok(skyline([{ form: 'houses', count: 3 }], { mirror: 0.4 }).length > skyline([{ form: 'houses', count: 3 }]).length);
});

test('a form of the world’s own stands on the same ground and at the same measure', () => {
  const stood = [],
    mill = { row: { x: 0.5, high: 0.2 }, paint: ({ size, width, groundAt }, { x, high }) => stood.push([size, groundAt(x * width), high]) };
  for (const shape of SHAPES)
    strokesOf({ layers: [{ kind: 'skyline', base: 0.8, tall: 0.5, forms: { mill }, of: [{ form: 'mill', high: 0.3 }] }] }, shape);
  assert.equal(stood.length, 2);
  assert.ok(stood[1][0] / SHAPES[1][0] > stood[0][0] / SHAPES[0][0], 'larger on an upright page than its width alone would make it');
  for (const [size, ground, high] of stood) assert.deepEqual([ground, high], [size * 0.5, 0.3]);
});

test('a title is there with its picture when the call returns, and the picture ends with it', () => {
  const host = fakePage(),
    title = openTitle({ name: 'Haven', light: 'night', backdrop: { held: true, layers: [{ kind: 'hills' }] } }, host),
    canvas = title.querySelector('canvas');
  assert.equal(title.parentNode, host.document.body);
  assert.equal(canvas.style.visibility, '');
  assert.equal(openTitle({ name: 'Haven', backdrop: false }, host), title, 'one title for a page');
  let drawnAgain = 0;
  openTitle({ name: 'Haven', backdrop: () => void drawnAgain++ }, host);
  createWorldTitle({ name: 'Haven', enter: 'Enter', go: () => new Promise(() => {}), backdrop: () => void drawnAgain++, host });
  assert.equal(drawnAgain, 0, 'the world that takes the title over leaves its picture');
  assert.throws(() => titleText({ name: 'Haven', light: 'noon' }), /no light "noon", only: day, night/);
});

test('every world that the landing page opens has a title of its own, told as data, ahead of its script', async () => {
  const read = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'),
    worlds = [...landingCards(read('index.html')).keys()].filter(page => /^examples\/[^/]+\/index\.html$/.test(page));
  assert.ok(worlds.length > 3, `${worlds}`);
  const pictures = new Set();
  for (const page of worlds) {
    const html = read(page),
      name = html.match(/<script type="module" data-title="\.\/([^"]+)">/)?.[1],
      file = new URL(`../${page.replace('index.html', name)}`, import.meta.url);
    assert.ok(name && existsSync(file), `${page} opens on no title`);
    assert.ok(html.indexOf('data-title') < html.indexOf('src="./world.js"'), page);
    assert.doesNotMatch(readFileSync(file, 'utf8'), /^import /m, `${page}: a title is data`);
    const { TITLE } = await import(file);
    for (const shape of SHAPES) pictures.add(strokesOf(TITLE.backdrop, shape).join());
    assert.ok(titleText(TITLE).html.includes(TITLE.name) && TITLE.sub, page);
  }
  assert.equal(pictures.size, worlds.length * 2, 'no two have one picture');
});
