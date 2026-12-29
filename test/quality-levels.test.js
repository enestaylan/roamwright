// The one table of a world's levels, what puts it to use on a card, and the pacing of a phone's frames.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLevelFit } from '../rendering/picture/level-fit.js';
import { createLevelPace } from '../rendering/picture/level-pace.js';
import { createQualityLevels } from '../runtime/device/quality-levels.js';

const PHONE = { kind: 'phone', handheld: true, aim: 'performance' },
  DESK = { kind: 'desktop', handheld: false, aim: 'quality' },
  desk = {
    steps: [
      {
        name: 'boats',
        words: 'boats',
        settings: [{ boats: 40 }, { boats: 25 }, { boats: 12 }],
        down: [
          { card: 1, script: 0.2, loss: 2 },
          { card: 1, script: 0.2, loss: 3 },
        ],
      },
      { name: 'passes', words: 'glow', settings: [{ post: true }, { post: false }], down: [{ card: 1, script: 0.2, loss: 9, last: true }] },
    ],
    medium: { passes: 0 },
    frame: { card: 8, script: 3 },
  },
  phone = {
    ...desk,
    steps: [
      { name: 'size', words: 'size', settings: [{ drawScale: 1 }, { drawScale: 0.75 }], down: [{ card: 1, loss: 3 }] },
      desk.steps[1],
    ],
  },
  whole = { ultra: { boats: 200, post: true, drawScale: 1 } };

/** The browser's two stores, empty or with what a former visit left. */
function storing(t, kept = {}) {
  for (const name of ['localStorage', 'sessionStorage']) {
    const box = new Map(Object.entries(name === 'localStorage' ? kept : {})),
      own = Object.getOwnPropertyDescriptor(globalThis, name),
      value = { getItem: key => box.get(key) ?? null, setItem: (key, to) => box.set(key, to), removeItem: key => box.delete(key) };
    Object.defineProperty(globalThis, name, { value, configurable: true });
    t.after(() => (own ? Object.defineProperty(globalThis, name, own) : delete globalThis[name]));
  }
}
const tableOf = more => createQualityLevels({ name: 'w', desk, phone, whole, device: DESK, ...more });

test('a level is its parts, with what all have under them and what the world gives it over them', t => {
  storing(t);
  const at = tableOf({ all: { fish: 3, boats: 1 }, levels: { high: { gulls: 9 }, ultra: { gulls: 99 } } });
  assert.deepEqual(at.figuresOf('medium'), { fish: 3, boats: 12, post: true });
  assert.deepEqual(at.figuresOf('high'), { fish: 3, boats: 40, post: true, gulls: 9 });
  assert.deepEqual(at.figuresOf('ultra'), { ...whole.ultra, gulls: 99 }, 'and a level taken by hand is whole as it stands');
  assert.deepEqual(at.reduced('medium'), ['boats']);
  assert.deepEqual(at.figuresAt({ boats: 2, passes: 0 }, 'high'), { fish: 3, boats: 12, post: true, gulls: 9 });
});

test("a phone's parts lie over the desk's, and what is told of a phone over them", t => {
  storing(t);
  const at = tableOf({ device: PHONE, onPhone: { medium: { boats: 5 } } });
  assert.deepEqual(at.figuresOf('medium'), { boats: 5, post: true, drawScale: 0.75 });
  assert.deepEqual(at.start, { size: 1, passes: 0 });
  assert.deepEqual(at.full, { size: 0, passes: 0 });
});

test('a page lost while the world was raised opens the next one a level lower, on a phone or where the whole was picked', t => {
  storing(t, { 'w:quality': 'ultra' });
  let told = 0;
  const lost = { lostPages: () => 1, onLost: n => (told += n) };
  assert.equal(tableOf(lost).store.keptOnce(), 'high');
  storing(t, { 'w:quality': 'high' });
  assert.equal(tableOf(lost).store.keptOnce(), null, 'a desk that lost a page at High has another reason');
  assert.equal(tableOf({ ...lost, device: PHONE }).store.keptOnce(), 'medium');
  assert.equal(told, 2);
});

test('the canvas has to be smooth itself only where the page may open without passes', t => {
  storing(t);
  assert.ok(tableOf().opensDirect(), 'nothing is known of a first visit');
  for (const [kept, direct] of [
    ['low', true],
    ['medium', false],
    ['ultra', false],
  ]) {
    storing(t, { 'w:quality': kept });
    assert.equal(tableOf().opensDirect(), direct, kept);
  }
  storing(t, { 'w:quality-fit': 'medium+card1' });
  assert.equal(tableOf().opensDirect(), false, 'a level between two presets is drawn as the lower');
});

const renderer = { getContext: () => ({ getExtension: () => null, getParameter: () => 'Apple M5' }) };
function fitOf(levels, more) {
  const drawn = [],
    state = { quality: 'medium' },
    post = { on: true, scale: 1, drawn: [800, 600] };
  const fit = createLevelFit({
    ...{ levels, renderer, state, post },
    draw: (figures, told) => drawn.push({ figures, ...told }),
    card: { cardBlocks: () => false, cardDone: async () => ({ at: 0, prompt: true }) },
    ...more,
  });
  return { fit, state, post, drawn };
}

test('a level is drawn with its figures, is told of by its preset, and is built as the one above', t => {
  storing(t);
  const { fit, state, drawn } = fitOf(tableOf());
  fit.start();
  assert.equal(drawn.at(-1).name, 'high', 'the guess for the device');
  fit.applyQuality('medium+card1', { byItself: true });
  assert.deepEqual([state.quality, state.builds], ['medium', 'high']);
  const { was, byItself } = drawn.at(-1);
  assert.deepEqual([was, byItself], ['high', true]);
  fit.chooseQuality('low');
  assert.equal(drawn.at(-1).figures.post, false);
  assert.equal(fit.chosenQuality(), 'low');
});

test('a held level is drawn whatever the device is, and no frame is timed for it', t => {
  storing(t);
  const { fit, drawn } = fitOf(tableOf(), { held: 'low' });
  fit.start();
  assert.equal(drawn[0].name, 'low');
  assert.equal(fit.timing, undefined);
});

test('a tool draws with any place on the parts, at a share of the size of the picture', t => {
  storing(t);
  const { fit, drawn } = fitOf(tableOf({ device: PHONE }));
  fit.byHand.use({ size: 1, passes: 0 }, 0.5);
  assert.equal(drawn[0].figures.drawScale, 0.375);
});

test('a phone short of sixty draws its world smaller, then says so', t => {
  storing(t);
  const levels = tableOf({ device: PHONE }),
    { fit, state, post } = fitOf(levels),
    lines = [],
    figures = { worldScale: 1, worldLeast: 0.7 };
  let sized = 0;
  const pace = createLevelPace({
    ...{ levels, fit, post, state, figures },
    resize: () => sized++,
    noteLog: (_, text) => lines.push(text),
  });
  t.mock.method(performance, 'now', () => 0);
  for (let now = 0; now < 30000; now += 1000 / 50) pace.frame(now);
  assert.ok(post.scale < 1 && post.scale >= 0.7);
  assert.ok(sized > 0);
  assert.match(lines[0], /^world drawn at 0\.\d\d of each side, 800 x 600 \(\d+ frames shown before, the card's frame .* ms\) at medium$/);
});
