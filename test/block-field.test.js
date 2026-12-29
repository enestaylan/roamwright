import assert from 'node:assert/strict';
import test from 'node:test';
import { createSpaces } from '../motion/solids/spaces.js';
import { blockField } from '../motion/solids/block-field.js';
import { standingGround } from '../geometry/ground/standing-ground.js';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { oldTownHouse } from '../geometry/towns/overhung-houses.js';
import { townWall } from '../geometry/towns/town-wall.js';

test('a field of blocks is as far as its nearest block, turned and round ones too, and hides nothing from a walker', () => {
  const { distance, bounds } = blockField([
      { x: 0, y: 0, z: 0, halfWide: 3, halfDeep: 1, turn: Math.PI / 2, high: 5 },
      { x: 30, y: 2, z: 0, halfWide: 4, round: true, high: 20 },
      { x: 60, y: 0, z: 0, halfWide: 4, halfDeep: 4 }, // does not say how high: a thing one walks round
    ]),
    near = (value, wanted) => assert.ok(Math.abs(value - wanted) < 1e-9, `${value} is not ${wanted}`);
  near(distance(3, 1, 0), 2);
  near(distance(0, 1, 5), 2);
  near(distance(0, 8, 0), 3);
  assert.ok(distance(0, 1, 0) < 0);
  near(distance(30, 10, 6), 2);
  assert.ok(distance(60, 1, 0) >= 5, 'nothing stands there');
  assert.ok(distance(15, 1, 0) <= 12);
  assert.ok(Math.hypot(bounds.x - 34, bounds.z) <= bounds.r);
  assert.throws(() => blockField([]), RangeError);
});

test('a house and a wall say how high they stand, and an eye behind them sees neither over nor through', () => {
  const houses = createHouseKit({ shapes: createUnitShapes() }),
    into = houses.site(houses.kitNew(), { seed: 2 }),
    { solids } = standingGround([
      oldTownHouse(into, { wide: 7, deep: 8 }),
      townWall(into, { line: [[-30, 20], [30, 20]], high: 8, towers: [{ at: 30, form: 'round', wide: 8 }] }), // prettier-ignore
    ]),
    spaces = createSpaces({ id: 'town' });
  spaces.solids.add(blockField(solids));
  assert.ok(spaces.solids.distance(0, 4.5, 0, 24) < 0, 'its upper floor');
  assert.ok(spaces.solids.distance(20, 7, 20, 24) < 0, 'the wall under its walk');
  assert.ok(spaces.solids.distance(20, 12, 20, 24) > 1.5, 'the air over it');
  assert.ok(spaces.solids.distance(0, 9, 20, 24) < 0, 'its tower stands higher');
});
