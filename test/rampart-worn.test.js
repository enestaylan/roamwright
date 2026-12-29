// What years do to a wall: bands of brick that are gone in places, patches of another stone, a coat of plaster over a bare foot, tufts in the joints.
import assert from 'node:assert/strict';
import test from 'node:test';
import { mulberry32 } from '../math/numbers/random.js';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { mixedTownHouse } from '../geometry/towns/old-town-mix.js';
import { rampart } from '../geometry/towns/rampart.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
// a wall forty metres long: its kit, and what was planted on it
function wallOf(own) {
  const kit = houses.kitNew(),
    planted = [];
  rampart(houses.site({ ...kit, plant: (name, _, matrix) => planted.push([name, ...matrix.elements.slice(12, 15)]) }, { seed: 3 }), {
    ...{ line: [[-20, 0], [20, 0]], high: 6, thick: 1.6, parapet: 'none', seed: 5, ...own }, // prettier-ignore
  });
  return { ...kit, planted };
}

test('a band of brick is whole, or gone in stretches, and the wall is closed where it is gone', () => {
  const courses = { from: 1.5, every: 2 },
    whole = wallOf({ courses }),
    broken = wallOf({ courses: { ...courses, whole: 0.5 } });
  assert.ok(broken.brick.count > 0 && broken.brick.count < whole.brick.count, 'some of it is left');
  assert.equal(broken.brick.count + broken.rubble.count, whole.brick.count + whole.rubble.count, 'stone where the brick was');
});

test('plaster lies on the stone from its foot up, and tufts root in the joints of both faces', () => {
  const bare = wallOf(),
    { rubble, wall, planted } = wallOf({ coat: { from: 1 }, joints: { grows: ['shieldFern'], every: 8 } });
  assert.equal(bare.wall.count, 0);
  assert.ok(wall.count > 0 && rubble.count > 0 && rubble.count < bare.rubble.count);
  assert.equal(planted.length, 60);
  assert.ok(planted.every(([name, , y, z]) => name === 'shieldFern' && y >= 0 && y < 6 && Math.abs(z) > 0.7 && Math.abs(z) < 1.2));
  assert.deepEqual(new Set(planted.map(([, , , z]) => Math.sign(z))).size, 2);
});

test('of an old town as many houses are plastered below as told, over a foot of bare rubble, and none unless told', () => {
  const coats = coated => {
    const chance = mulberry32(4);
    return Array.from({ length: 60 }, () => mixedTownHouse(chance, { dye: mulberry32(9), share: { coated } }).parts.ground.coat).filter(
      Boolean,
    );
  };
  assert.equal(coats(0).length, 0);
  const every = coats(1);
  assert.equal(every.length, 60);
  assert.ok(every.every(({ from }) => from >= 0.5 && from <= 1.2));
});
