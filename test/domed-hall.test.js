/** Halls under a dome: a mosque, a church, a bathhouse and a tomb of one recipe. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { domedHall, sheetDome } from '../geometry/towns/domed-hall.js';
import { createHouseKit } from '../geometry/towns/house-kit.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
function built(part, words) {
  const kit = houses.kitNew(),
    made = part(houses.site(kit, { seed: 5 }), { seed: 5, ...words }),
    out = { ...made, points: 0, top: -Infinity, wide: 0 };
  for (const builder of Object.values(kit))
    for (let i = 0; i < (builder.p?.length ?? 0); i += 3) {
      out.points++;
      assert.ok(Number.isFinite(builder.p[i] + builder.p[i + 1] + builder.p[i + 2]));
      out.top = Math.max(out.top, builder.p[i + 1]);
      out.wide = Math.max(out.wide, Math.abs(builder.p[i]));
    }
  return out;
}

test('a mosque, a church, a bathhouse and a tomb', () => {
  const mosque = built(domedHall, { porch: 3, tower: 18 }),
    church = built(domedHall, { wide: 9, deep: 14, drumHigh: 3.4, ends: 'cross' }),
    bath = built(domedHall, { wide: 13, high: 4, drumHigh: 0, lights: 40, ends: 'none' }),
    tomb = built(domedHall, { wide: 4, high: 3.4, drumHigh: 0.8, drumWindows: 0, courses: null });
  assert.ok(mosque.top > 22 && mosque.top < 30, `the minaret ends at ${mosque.top}`);
  assert.ok(church.top > 13 && church.top < 17, `the cross at ${church.top}`);
  assert.ok(bath.top < 10 && tomb.top < 8);
  assert.equal(mosque.solids.length, 1 + 4 + 1);
  assert.ok(mosque.points > church.points);
});

test('a dome is as wide as what it is told, and its end is one of those there are', () => {
  const dome = built(sheetDome, { wide: 8, eaves: 0, ends: 'none' });
  assert.ok(Math.abs(dome.wide - 4) < 0.05);
  assert.ok(Math.abs(dome.top - 3.52) < 0.05);
  assert.throws(() => built(sheetDome, { ends: 'star' }), /crescent.*star/);
});
