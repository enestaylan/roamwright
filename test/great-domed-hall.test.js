/** Great halls of domes: an emperor's mosque, a cathedral and a parliament of one recipe. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { sheetDome } from '../geometry/towns/domed-hall.js';
import { greatDomedHall } from '../geometry/towns/great-domed-hall.js';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { piercedDrum } from '../geometry/towns/pierced-drum.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
function built(part, words) {
  const kit = houses.kitNew(),
    made = part(houses.site(kit, { seed: 5 }), { seed: 5, ...words }),
    out = { ...made, points: 0, top: -Infinity, x: [Infinity, -Infinity], z: [Infinity, -Infinity] };
  for (const builder of Object.values(kit))
    for (let i = 0; i < (builder.p?.length ?? 0); i += 3) {
      const [x, y, z] = [builder.p[i], builder.p[i + 1], builder.p[i + 2]];
      assert.ok(Number.isFinite(x + y + z));
      out.points++;
      out.top = Math.max(out.top, y);
      out.x = [Math.min(out.x[0], x), Math.max(out.x[1], x)];
      out.z = [Math.min(out.z[0], z), Math.max(out.z[1], z)];
    }
  return out;
}

test('a mosque with its court and four towers, a cathedral on its buttresses, a parliament without a half-dome', () => {
  const towers = [
      { at: 'court', high: 42, balconies: [0.8, 1] },
      { at: 'door', high: 54, balconies: [0.6, 0.8, 1] },
    ],
    mosque = built(greatDomedHall, { dome: 26, high: 53, court: 44, towers }),
    cathedral = built(greatDomedHall, { dome: 31, high: 55, buttresses: {}, turrets: false, ends: 'cross' }),
    parliament = built(greatDomedHall, { dome: 18, high: 40, halves: [], drum: 0.5, windows: 16, ends: 'ball' });
  assert.equal(mosque.galleries.length, 4);
  assert.ok(mosque.top > 70 && mosque.top < 82, `its tallest tower ends at ${mosque.top}`);
  assert.ok(mosque.z[1] - mosque.z[0] > 95, 'the court stands before the hall');
  assert.equal(mosque.solids.length, 1 + 3 + 4);
  for (const hall of [cathedral, parliament]) assert.ok(hall.top > 40 && hall.top < 63 && hall.solids.length === 1);
  assert.ok(Math.abs(cathedral.dome.at.elements[13] - 55) < 4, 'its crown is as high as it is told');
});

test('one across a valley is far lighter, and a side that is none is told', () => {
  const words = { dome: 26, court: 40, towers: [{ at: 'door', high: 50 }] },
    [near, far] = [built(greatDomedHall, words), built(greatDomedHall, { ...words, detail: 1 })];
  assert.ok(far.points < near.points * 0.45, `${far.points} of ${near.points}`);
  assert.throws(() => built(greatDomedHall, { halves: ['north'] }), /no "north".*front/);
  assert.throws(() => built(greatDomedHall, { towers: [{ at: 'gate', high: 30 }] }), /no "gate"/);
});

test('a half-dome and the wall under it stand on one side only', () => {
  const dome = built(sheetDome, { wide: 10, arc: 0.5, eaves: 0, ends: 'none' }),
    wall = built(piercedDrum, { wide: 10, high: 4, arc: 0.5, uneven: 0, openings: [{ up: 1, count: 5, arc: 2.4, wide: 0.8, high: 2 }] });
  for (const { x, z } of [dome, wall]) {
    assert.ok(Math.abs(x[0] + 5) < 0.1 && Math.abs(x[1] - 5) < 0.1 && Math.abs(z[1] - 5) < 0.1);
    assert.ok(z[0] > -0.35, `nothing behind it, but at ${z[0]}`);
  }
});
