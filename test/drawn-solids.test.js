/** Great buildings, landing stages and sheds as they stop who flies: by the faces they are drawn of. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4 } from 'three';
import { createHouseKit, createUnitShapes } from '../index.js';
import { facesSince } from '../geometry/builder/faces-since.js';
import { domedHall } from '../geometry/towns/domed-hall.js';
import { gabledHall } from '../geometry/towns/gabled-hall.js';
import { houseYard } from '../geometry/towns/house-yard.js';
import { landingStage } from '../geometry/towns/landing-stage.js';
import { mulberry32 } from '../math/numbers/random.js';
import { insidePolygon } from '../math/plane/polygon.js';
import { planeThrough } from '../math/plane/slopes.js';
import { addDrawn } from '../motion/solids/drawn-solids.js';
import { addHouses } from '../motion/solids/house-solids.js';
import { createSpaces } from '../motion/solids/spaces.js';

const houses = createHouseKit({ shapes: createUnitShapes() }),
  at = new Matrix4().makeRotationY(0.6).setPosition(20, 11, -30),
  over = () => createSpaces({ id: 'town', flyable: true, ground: () => 0, bound: 200 });

// The height of a list of faces at a place, straight down from the sky.
const drawnOf = lists => (x, z) => {
  let top = -Infinity;
  for (const { position } of lists)
    for (let i = 0; i < position.length; i += 9) {
      const three = [0, 3, 6].map(k => [...position.subarray(i + k, i + k + 3)]),
        slope = planeThrough(...three),
        isSmall = three.every((from, k) => Math.hypot(...from.map((n, axis) => n - three[(k + 1) % 3][axis])) < 0.12); // stops nobody
      if (slope && !isSmall && insidePolygon(three.map(([px, , pz]) => [px, pz]), x, z)) top = Math.max(top, slope[0] * x + slope[1] * z + slope[2]); // prettier-ignore
    }
  return top;
};

for (const [name, build] of [
  ['a mosque with its porch and its tower', into => domedHall(into, { at, wide: 9, porch: 3, tower: 16 })],
  ['baths under one low dome', into => domedHall(into, { at, wide: 12, high: 4.2, drumHigh: 0, lights: 36, ends: 'none' })],
  ['a church with a bell and a round end', into => gabledHall(into, { at, wide: 8.5, deep: 17, bells: 1, apse: true })],
  ['a landing stage', into => landingStage(into, { at, long: 16, wide: 4, water: 0, down: 4, ashore: 3 })],
])
  test(`from above every point of ${name} stops a flyer within 5 cm`, () => {
    const kit = houses.kitNew();
    domedHall(houses.site(kit), { at: new Matrix4().setPosition(-60, 0, 0) }); // another stands in the same kit
    const since = facesSince(kit);
    build(houses.site(kit, { seed: 5 }));
    const drawn = drawnOf(since()),
      spaces = over(),
      chance = mulberry32(4),
      away = addDrawn(spaces, since());
    let seen = 0;
    for (let i = 0; i < 260; i++) {
      const [x, z] = [20, -30].map(middle => middle + (chance() - 0.5) * 16),
        top = drawn(x, z);
      // the outermost centimetre of an edge is left out: a solid keeps its corners in whole steps
      if (top === -Infinity || [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dz]) => Math.abs(drawn(x + dx / 100, z + dz / 100) - top) > 0.05)) continue; // prettier-ignore
      seen++;
      const stops = spaces.overhead.ground(x, z, 200);
      assert.ok(
        Math.abs(stops - top) < 0.05,
        `at ${x.toFixed(2)}, ${z.toFixed(2)}: drawn at ${top.toFixed(2)}, stopped at ${stops.toFixed(2)}`,
      );
      assert.ok(spaces.solids.distance(x, top + 0.02, z, 5) < 0.1);
    }
    assert.ok(seen > 30, `${seen} places on it`);
    assert.equal(spaces.overhead.ground(-60, 0, 200), -Infinity, 'the other one was not asked for');
    away();
    assert.equal(spaces.overhead.ground(20, -30, 200), -Infinity);
  });

test('a porch stays open under its domes', () => {
  const kit = houses.kitNew(),
    since = facesSince(kit),
    { door } = domedHall(houses.site(kit), { wide: 9, porch: 3 }),
    spaces = over();
  addDrawn(spaces, since());
  const [x, , z] = door.at.elements.slice(12, 15);
  assert.ok(spaces.solids.distance(x, 1.5, z - 1.5, 5) > 0.6, 'one may stand and fly in it');
  assert.ok(spaces.overhead.ground(x, z - 1.5, 200) > 3.5, 'and lands on its roof from above');
});

test("a yard's shed stops who flies at its tiles, however the yard lies", () => {
  const kit = houses.kitNew(),
    { roofs } = houseYard(houses.site(kit, { seed: 3 }), {
      at,
      wide: 9,
      deep: 8,
      seed: 5,
      holds: ['shed', 'shed'],
      bound: 'none',
      path: 0,
    }),
    drawn = drawnOf([{ position: kit.roof.p }]),
    spaces = over(),
    chance = mulberry32(9);
  addHouses(spaces, roofs);
  assert.equal(roofs.length, 2);
  let seen = 0;
  for (let i = 0; i < 900; i++) {
    const [x, z] = [20, -30].map(middle => middle + (chance() - 0.5) * 12),
      top = drawn(x, z);
    if (top === -Infinity) continue;
    const stops = spaces.overhead.ground(x, z, 200);
    if (stops === -Infinity) continue; // the outermost centimetre of an eave
    seen++;
    assert.ok(Math.abs(stops - top) < 0.05, `${stops.toFixed(2)} for ${top.toFixed(2)}`);
  }
  assert.ok(seen > 30, `${seen} places`);
});
