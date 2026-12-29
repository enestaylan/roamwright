import assert from 'node:assert/strict';
import test from 'node:test';
import { furnishRows } from '../geometry/rooms/furnish.js';
import { startRoom } from '../geometry/rooms/room-frame.js';
import { aroundGlows } from '../geometry/premises/around-glows.js';

test('the lamps outside a house light the ground under them, where the house stands', () => {
  const things = [
      { thing: 'doorCanopy', wide: 4, deep: 2, lamps: 2, lights: true, places: [[6, 0, Math.PI]] },
      { thing: 'doorCanopy', lamps: 2, places: [[9, 0, 0]] },
      { thing: 'shadeLamp', y: 3, lights: true, places: [[2, 3], { x: 4, z: 3 }] },
      { thing: 'bench', places: [[1, 1, 0]] },
    ],
    glows = aroundGlows({ at: [10, 20], turn: Math.PI / 2, around: { things } }),
    near = ({ x, z }, wanted) => assert.ok(Math.hypot(x - wanted[0], z - wanted[1]) < 1e-9, `${x}, ${z}`);
  assert.equal(glows.length, 4);
  near(glows[0], [10 - 1, 20 - 7]);
  near(glows[1], [10 - 1, 20 - 5]);
  near(glows[2], [10 + 3, 20 - 2]);
  for (const { strength, reach } of glows) assert.ok(strength > 0 && strength <= 1 && reach > 0);
  assert.deepEqual(aroundGlows({}), []);
});

test('a row that says it lights the ground is set down like any other', () => {
  const room = startRoom('terrace', { x: 0, z: 0 });
  furnishRows(room, [{ thing: 'shadeLamp', y: 3, lights: true, places: [[0, 0]] }]);
  assert.ok(Object.values(room.B).some(builder => builder.count > 0));
});
