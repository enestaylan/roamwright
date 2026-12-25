import assert from 'node:assert/strict';
import test from 'node:test';
import { GB } from '../geometry/builder/builder.js';
import { RIVERSIDE_PALETTE, createRiversideKit } from '../geometry/towns/riverside-kit.js';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { mulberry32 } from '../math/numbers/random.js';

const shapes = createUnitShapes();

// A small river front: one of each piece, on a bank that falls toward the water at +u.
const PLAN = {
  riverside: [
    ['hut', -10, -20, 0],
    ['nets', -10, -8, 0.1],
    ['smoke', -11, 4, 0],
  ],
  stilts: [
    [10, -18, 2.4, 0.29],
    [11, -9, 2.6, 0],
  ],
  landings: [[0, -1, -18]],
  trench: [
    [
      [20, -20, 0],
      [20, -10, 0],
    ],
  ],
  platforms: [[-3, 9, 14, 30, 1.7]],
  causeway: [
    [-30, 22, 3.2],
    [-8, 22, 2.8],
    [-3, 22, 1.72],
  ],
  ramp: -8,
  track: [
    [-8, 32],
    [-9, 44],
  ],
  tether: [-12, 34, 42],
  mud: [[16, -30, 0.6, 8, 3, 0.4]],
  reeds: [
    [5, -26, 0],
    [6, -4, 0],
  ],
};

// A town pass over a plain bank: its two builders, its ground, the solids and walk floors it is given.
function pass() {
  const solids = [];
  return {
    wood: new GB(),
    stone: new GB(),
    Y: u => (u < 2 ? 1 - u * 0.04 : -0.15 * (u - 2)),
    solid: (...args) => solids.push(args),
    solids,
    sp: { decks: [] },
    f: { world: (u, v) => [u, -v], yaw: 0 },
  };
}

function build(palette, seed = 7) {
  const K = pass();
  createRiversideKit({ shapes, palette }).buildRiverside(K, mulberry32(seed), PLAN);
  return K;
}

test('a river front fills the near wood and the far stone, with a solid for each hut and floors to walk', () => {
  const K = build();
  assert.ok(K.wood.count > 0 && K.stone.count > 0);
  assert.equal(K.solids.length, 2, 'the hut and the smokeshack stand solid; the net frame does not');
  // stilt decks, the walkway between them and a landing, the platform and its steps, the causeway's three stretches
  assert.ok(K.sp.decks.length >= 2 + 1 + 1 + 2 + 2, `walk floors ${K.sp.decks.length}`);
});

test('the same plan and stream make the same bytes; another stream another front', () => {
  const a = build(),
    b = build(),
    c = build({}, 8);
  assert.deepEqual(a.wood.build().attributes.position.array, b.wood.build().attributes.position.array);
  assert.notDeepEqual(a.wood.build().attributes.position.array, c.wood.build().attributes.position.array);
});

test('a palette given recolours the front without moving a piece', () => {
  const plain = build(),
    green = build({ silver: 0x2e7d32, thatch: 0x2e7d32 }),
    pos = K => K.wood.build().attributes.position.array,
    col = K => K.wood.build().attributes.color.array;
  assert.deepEqual(pos(plain), pos(green));
  assert.notDeepEqual(col(plain), col(green));
  assert.equal(Object.isFrozen(RIVERSIDE_PALETTE), true);
});
