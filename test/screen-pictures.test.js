import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { screenHorseJobs } from '../geometry/animals/screen-horse-jobs.js';
import { screenActorJobs } from '../geometry/people/screen-actor-jobs.js';
import { createScreenCast } from '../rendering/light/screen-cast.js';
import { CAST_SHEET } from '../rendering/light/screen-cast-sheet.js';
import { SCREEN_SHOTS, SCREEN_SIDES, screenPictures } from '../rendering/light/screen-pictures.js';
import { createScreens } from '../rendering/light/screens.js';

const take = (name, filmed) => ({
  ...{ object: new THREE.Group(), from: [0, 1, 4], at: [0, 1, 0], high: 2 },
  update: () => filmed.push(name),
});

// A card that draws nothing and keeps what it is told.
function noCard() {
  const told = { target: 'the page', clears: true, alpha: 0.5 };
  return {
    ...{ told, xr: { enabled: true } },
    getRenderTarget: () => told.target,
    setRenderTarget: target => (told.target = target),
    getClearAlpha: () => told.alpha,
    getClearColor: into => into,
    setClearColor: (_colour, alpha) => (told.alpha = alpha),
    clear() {},
    render() {},
    get autoClear() {
      return told.clears;
    },
    set autoClear(to) {
      told.clears = to;
    },
  };
}

test('all are filmed at first, then some by turns, faces half as often as who moves', () => {
  const filmed = [],
    renderer = noCard(),
    cast = createScreenCast(
      { faces: [take('face', filmed)], figures: [take('dancer', filmed)], things: [take('horse', filmed)] },
      { pixels: 8, each: 1 },
    );
  assert.deepEqual(cast.counts, [1, 1, 1]);
  cast.update(renderer, 0);
  assert.deepEqual([...filmed].sort(), ['dancer', 'face', 'horse']);
  filmed.length = 0;
  for (let i = 0; i < 50; i++) cast.update(renderer, i / 60);
  const times = name => filmed.filter(other => other === name).length;
  assert.deepEqual([times('face'), times('dancer'), times('horse')], [10, 20, 20]);
  // the page is drawn on as before
  assert.deepEqual(renderer.told, { target: 'the page', clears: true, alpha: 0.5 });
  assert.equal(renderer.xr.enabled, true);
  cast.dispose();
});

test('who is filmed stays where they were in their own world', () => {
  const home = new THREE.Group(),
    one = take('one', []);
  home.add(one.object);
  const cast = createScreenCast({ figures: [one] }, { pixels: 8 });
  cast.update(noCard(), 0);
  assert.equal(one.object.parent, home);
  cast.dispose();
});

test('a sheet takes no more than it has room for', () => {
  const room = CAST_SHEET.columns * CAST_SHEET.rows,
    many = count => Array.from({ length: count }, () => take('one', []));
  createScreenCast({ things: many(room) }, { pixels: 8 }).dispose();
  assert.throws(() => createScreenCast({ faces: many(1), things: many(room) }, { pixels: 8 }), /There is room for 16/);
});

test('every picture has a name of its own, a place in the table and a branch that draws it', () => {
  assert.equal(new Set(SCREEN_SHOTS).size, SCREEN_SHOTS.length);
  const drawn = new Set([...screenPictures.matchAll(/kind == (\d+)/g)].map(([, kind]) => Number(kind)));
  assert.deepEqual(
    SCREEN_SHOTS.map((_, i) => i).filter(i => !drawn.has(i)).length <= 1, // the last is what is left over
    true,
  );
  assert.ok(screenPictures.includes(`i < ${SCREEN_SIDES}`));
});

test('screens beside or over each other never show the same person', () => {
  // the shader's own words, read as a script
  const [, body] = /float shotWho\(float k, float many\) \{([^}]*)\}/.exec(screenPictures),
    who = new Function('k', 'many', 'shotTurn', 'shotHalf', 'mod', 'floor', body.replace('float own', 'const own')),
    shown = (k, many, turn, half) => who(k, many, turn, half, (a, b) => a - b * Math.floor(a / b), Math.floor);
  for (const many of [2, 3, 5, 6]) {
    const [left, right] = [0, 1].map(half => new Set(Array.from({ length: 12 }, (_, turn) => shown(0, many, turn, half))));
    assert.equal(left.size + right.size, new Set([...left, ...right]).size, `${many}: one is in both halves`);
    assert.equal(left.size + right.size, many, `${many}: somebody is never seen`);
    for (const half of [0, 1]) assert.equal(new Set([0, 1, 2].map(k => shown(k, many, 4, half))).size, Math.min(3, many));
  }
  assert.equal(shown(0, 1, 7, 1), 0);

  withScreenSheet(() => {
    const rows = [{ line: [[0, 0], [20, 0]], up: [4, 12], cells: [3, 2] }, { line: [[20, 0], [40, 0]], up: [4, 12] }], // prettier-ignore
      screens = createScreens(rows, { words: ['Quay'] }),
      { data, width } = screens.uniforms.uScreens.value.image,
      halves = screens.panels.map((_, i) => data[(i * width + 4) * 4 + 3]);
    assert.deepEqual(halves, [0, 1, 0, 1, 0, 1, 0]);
    screens.dispose();
  });
});

function withScreenSheet(check) {
  const pen = new Proxy({}, { get: (_, name) => (name === 'measureText' ? () => ({ width: 300 }) : () => {}), set: () => true }),
    before = globalThis.document;
  globalThis.document = { createElement: () => ({ getContext: () => pen }) };
  try {
    check();
  } finally {
    globalThis.document = before;
  }
}

test('neighbouring panels keep different pictures through staggered cuts', () => {
  withScreenSheet(() => {
    for (const [columns, high, choices, hold] of [
      [2, 1, 2, 7],
      [3, 4, 3, 5],
      [2, 3, 3, 8],
      [1, 4, 5, 9],
      [8, 1, 9, 6],
      [2, 2, 4, 0],
      [4, 2, 9, 8],
    ]) {
      const shots = SCREEN_SHOTS.slice(0, choices);
      const rows = [
        {
          line: [
            [0, 0],
            [40, 0],
          ],
          up: [1, 20],
          cells: [columns, high],
          show: { shots: [...shots, shots[0]], hold },
        },
      ];
      const screens = createScreens(rows, { words: ['Quay'] });
      const { data, width } = screens.uniforms.uScreens.value.image;
      const cuts = screens.panels.map((_, i) => data.subarray(i * width * 4 + 4, i * width * 4 + 8));
      const changes = cuts.map(([period, start]) => period - start);
      if (choices > 2 && hold) assert.ok(new Set(changes).size > 1);
      for (const moment of changes.flatMap(t => [t - 0.001, t + 0.001])) {
        const shown = cuts.map(([period, start, , first]) => (first + (period ? Math.floor((moment + start) / period) : 0)) % choices);
        for (const [i, kind] of shown.entries()) {
          if (i % columns) assert.notEqual(kind, shown[i - 1], 'same picture beside it');
          if (i >= columns) assert.notEqual(kind, shown[i - columns], 'same picture below it');
        }
        if (choices >= shown.length) assert.equal(new Set(shown).size, shown.length);
      }
      screens.dispose();
    }
  });
});

test('workers build a person and a horse for a screen, each near by and from afar', () => {
  const corners = body => {
    const found = [];
    JSON.stringify(body, (key, value) => {
      if (ArrayBuffer.isView(value)) found.push(value.length);
      return ArrayBuffer.isView(value) ? null : value;
    });
    return found.reduce((sum, length) => sum + length, 0);
  };
  const [far, near] = screenActorJobs()['screen person']({ look: { person: {}, wears: [] }, seed: 3 }),
    [close, away] = screenHorseJobs()['screen horse']({ hex: 0x5a3420 });
  assert.ok(corners(near) > corners(far) && corners(far) > 0);
  assert.ok(corners(close) > corners(away) && corners(away) > 0);
});

test('a panel can read each distinct shot directly in the order of the picture catalogue', () => {
  withScreenSheet(() => {
    for (const shots of [SCREEN_SHOTS, ['roll', 'land', 'sparks', 'land', 'sea', 'city'], ['eye']]) {
      const rows = [
        {
          line: [
            [0, 0],
            [20, 0],
          ],
          up: [4, 12],
          show: { shots },
        },
      ];
      const screens = createScreens(rows, { words: ['Quay'] });
      const { data } = screens.uniforms.uScreens.value.image;
      const expected = SCREEN_SHOTS.flatMap((name, index) => (shots.includes(name) ? [index] : []));
      const first = (5 + SCREEN_SIDES) * 4;
      assert.equal(data[3], expected.length);
      assert.deepEqual(Array.from(data.subarray(first, first + expected.length)), expected);
      screens.dispose();
    }
  });
});
