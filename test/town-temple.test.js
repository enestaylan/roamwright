import assert from 'node:assert/strict';
import test from 'node:test';
import { createTownTemple, templeFacing } from '../geometry/towns/town-temple.js';
import { townFrame } from '../geometry/towns/land-town-ground.js';
import { mulberry32, pickR } from '../math/numbers/random.js';
import { deckTop } from '../motion/solids/spaces.js';

function record() {
  const houses = [];
  const kit = createTownTemple({
    placeHouse: (K, R, u, v, o) => houses.push({ u, v, ...o }),
    palette: { fired: [0xb08050, 0xa07048], domes: [0x5080a0, 0x40a090] },
    pick: pickR,
    color: hex => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255],
  });
  return { kit, houses };
}

function townKit(ground = () => 2, yaw = 0.3) {
  const parts = [];
  return {
    f: townFrame({ id: 't', plan: { yaw }, x: 40, z: -20 }),
    Y: ground,
    town: { add: (type, ...rest) => parts.push([type, ...rest]) && [type, parts.length - 1] },
    sp: { decks: [] },
    parts,
  };
}

test('a turned building faces along its front, the way across it a quarter turn round', () => {
  const { front, across } = templeFacing(0);
  assert.deepEqual(front.map(Math.round), [0, -1]);
  assert.deepEqual(across.map(Math.round), [1, 0]);
  const turned = templeFacing(Math.PI / 2);
  assert.ok(Math.abs(turned.front[0] - 1) < 1e-9 && Math.abs(turned.front[1]) < 1e-9);
});

test('a dais rises in broad steps from the highest ground under it, a deck on every step', () => {
  const { kit } = record();
  const K = townKit((u, v) => 1 + u * 0.01);
  const dais = kit.stepDais(K, { u: 10, v: 30, w: 20, d: 16, steps: 3, rise: 0.5, tread: 2, col: 0xd8ccb0 });
  assert.equal(K.parts.length, 3);
  assert.equal(K.sp.decks.length, 3);
  assert.ok(Math.abs(dais.ground - (1 + (10 + 10 + 4) * 0.01)) < 1e-9, 'the lowest step stands on the highest corner');
  assert.ok(Math.abs(dais.top - (dais.ground + 1.5)) < 1e-9);
  const [bottom, , top] = K.parts;
  assert.equal(bottom[4], 28, 'the lowest step reaches two treads out on each side');
  assert.equal(top[4], 20);
  // The top's middle stands at the top; a point on the lowest step's tread, outside the top, one rise up.
  const [x, z] = K.f.world(10, 30);
  assert.ok(Math.abs(deckTop(K.sp.decks, x, z) - dais.top) < 1e-9);
  const [ex, ez] = K.f.world(10 + 13, 30);
  assert.ok(Math.abs(deckTop(K.sp.decks, ex, ez) - (dais.ground + 0.5)) < 1e-9);
});

test('a stepped hall stands lifted on its dais, its door and steps toward the square, the same on every build', () => {
  const build = () => {
    const { kit, houses } = record();
    const K = townKit();
    const out = kit.steppedHall(K, mulberry32(5), { u: 0, v: 50, turn: Math.PI / 2, steps: 3 });
    return { out, houses, parts: K.parts };
  };
  const first = build();
  assert.deepEqual(build(), first);
  const { out, houses, parts } = first;
  assert.equal(parts.length, 3);
  assert.equal(houses.length, 1);
  const [hall] = houses;
  assert.equal(hall.y, out.top, 'the hall stands on the dais');
  assert.equal(out.top, 2 + 3 * 0.45);
  assert.ok(hall.dome, 'the hall is domed');
  assert.ok(Math.abs(hall.rot - (0.3 + Math.PI / 2)) < 1e-9);
  assert.ok(hall.u < 0, 'turned a quarter, the hall stands back from its front (+u)');
  assert.ok(out.front[0] > out.door[0] && out.door[0] > hall.u, 'the steps lie before the door');
});

test('a dome cluster rings its great hall with domed halls and slender spires on a rise', () => {
  const { kit, houses } = record();
  const K = townKit();
  const out = kit.domeCluster(K, mulberry32(9), { u: 0, v: 0, r: 24, lift: 2.4, tiers: 2, domes: 5, spires: 3 });
  assert.equal(out.top, 2 + 2.4);
  assert.equal(houses.length, 1 + 5 + 3);
  assert.ok(houses.every(h => h.y === out.top && h.dome));
  const spires = houses.filter(h => h.watchTower);
  assert.equal(spires.length, 3);
  assert.ok(
    spires.every(s => s.n >= 7 && s.w < 6),
    'spires are slender and tall',
  );
  for (const [su, sv] of out.spires) assert.ok(Math.max(Math.abs(su), Math.abs(sv)) + 2.3 <= 24, 'every spire stands on the plinth');
  for (const h of houses) assert.ok(Math.max(Math.abs(h.u), Math.abs(h.v)) + h.w / 2 <= 24 + 1e-9, 'every hall stands on the plinth');
});
