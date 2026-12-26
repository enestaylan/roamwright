import assert from 'node:assert/strict';
import test from 'node:test';
import { createHouseKit, createHouseNeglect, createUnitShapes } from '../index.js';
import { KIT_KEYS } from '../geometry/builder/house-kit-palette.js';

const shapes = createUnitShapes(),
  { neglect, ironSpikes } = createHouseNeglect({ shapes }),
  spec = {
    x: 0,
    y: 0,
    z: 0,
    w: 10,
    d: 8,
    h: 9,
    rot: 0,
    form: 'flat',
    col: [0.5, 0.5, 0.5],
    rc: [0.2, 0.2, 0.2],
    seed: 11,
    extra: 'marked',
  };

// A house marked by `extra`, against the same house bare: the vertices each kind gained.
function gained(extra, own = {}) {
  const build = marked => {
    const { kitNew, genHouse } = createHouseKit({ shapes, extras: { marked } }),
      kit = kitNew();
    genHouse(kit, { ...spec, ...own });
    return Object.fromEntries(KIT_KEYS.map(kind => [kind, Array.from(kit[kind].p)]));
  };
  const bare = build(() => {}),
    marked = build(extra);
  return Object.fromEntries(
    KIT_KEYS.map(kind => {
      const rows = [];
      for (let i = bare[kind].length; i < marked[kind].length; i += 3) rows.push(marked[kind].slice(i, i + 3));
      return [kind, rows];
    }),
  );
}
const by = marks => (kit, house, spec) => neglect(kit, house, spec, marks),
  span = (rows, axis) => [Math.min(...rows.map(row => row[axis])), Math.max(...rows.map(row => row[axis]))];

test('a house is left as it was unless a mark is asked for, and each mark is its own', () => {
  const none = gained(by());
  assert.ok(KIT_KEYS.every(kind => none[kind].length === 0));
  assert.ok(gained(by({ mark: true })).cloth.length > 0);
  assert.ok(gained(by({ canopy: true })).cloth.length > 0);
  assert.ok(gained(by({ balcony: true })).wood.length > 0);
  for (const mark of ['stains', 'damp']) assert.ok(gained(by({ [mark]: true })).stain.length > 0, mark);
});

test('a balcony hangs on the front at the first upper floor, and a house of one floor has none', () => {
  const { wood } = gained(by({ balcony: true })),
    [low, high] = span(wood, 1);
  assert.ok(span(wood, 2)[1] > spec.d / 2 + 0.7);
  assert.ok(low > 1 && high < 6);
  assert.equal(gained(by({ balcony: true }), { h: 3 }).wood.length, 0);
});

test('spikes stand out of the face asked, as many and as far as asked', () => {
  const row = options => gained((kit, house, spec) => ironSpikes(kit, house, spec, { face: 0, n: 3, down: 1, ...options })).cloth,
    three = row({}),
    six = row({ n: 6 }),
    far = row({ out: 2 });
  assert.equal(six.length, 2 * three.length);
  assert.ok(span(three, 2)[1] < spec.d / 2 + 1.1);
  assert.ok(span(far, 2)[1] > spec.d / 2 + 1.5);
  assert.ok(span(row({ face: 1 }), 2)[0] < -spec.d / 2 - 0.5);
});

test("neglect wears the world's own colours", () => {
  const { neglect: red } = createHouseNeglect({ shapes, colours: { daub: 0xff0000 } }),
    { kitNew, genHouse } = createHouseKit({ shapes, extras: { marked: (kit, house, spec) => red(kit, house, spec, { mark: true }) } }),
    kit = kitNew();
  genHouse(kit, spec);
  const { color } = kit.cloth.parts(false),
    last = color.slice(-3);
  assert.ok(last[0] > 0.5 && last[1] < 0.1 && last[2] < 0.1);
});
