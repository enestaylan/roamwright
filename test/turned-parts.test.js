/**
 * What is turned to an outline or stands up in splinters, what of a wall and a stair carries a walker, and a thing that leans: each keeps the measures it
 * is told.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { standOnGround } from '../geometry/props/on-ground.js';
import { standingGround } from '../geometry/ground/standing-ground.js';
import { KIT_KEYS } from '../geometry/builder/house-kit-palette.js';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { flagFloor, stairFlight } from '../geometry/towns/masonry-parts.js';
import { wallMass } from '../geometry/towns/stonework-parts.js';
import { shards, turnedMass } from '../geometry/towns/turned-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const near = (a, b, words, by = 1e-3) => assert.ok(Math.abs(a - b) < by, `${words}: ${a}, not ${b}`);
function built(build) {
  const kit = houses.kitNew(),
    joints = build(houses.site(kit, { seed: 5 })),
    all = KIT_KEYS.flatMap(key => [...kit[key].p]);
  return { joints, corners: Array.from({ length: all.length / 3 }, (_, i) => all.slice(i * 3, i * 3 + 3)) };
}
const out = ([x, , z]) => Math.hypot(x, z);

test('a turned mass follows its outline, and is closed at its top', () => {
  const shape = [
      [9, 0],
      [6, 2],
      [5, 12],
      [7, 13],
    ],
    { joints, corners } = built(into => turnedMass(into, { shape, sides: 24, solid: true })),
    widest = up => Math.max(...corners.filter(([, y]) => Math.abs(y - up) < 1e-4).map(out));
  for (const [across, up] of shape) near(widest(up), across / 2, `its half breadth at ${up} m`);
  assert.ok(
    corners.some(corner => corner[1] === 13 && out(corner) < 1e-6),
    'closed',
  );
  near(joints.top.at.elements[13], 13, 'its top');
  assert.equal(joints.top.wide, 7);
  near(joints.front.at.elements[14], 4.5, 'its front stands on the rim of its foot');
  const { solids } = standingGround(joints);
  assert.equal(solids.length, 1);
  assert.ok(solids[0].round);
  near(solids[0].halfWide, 4.5, 'what it stops a walker with');
});

test('each stretch of a turned mass has the colour it is told', () => {
  const tones = wall => {
    const kit = houses.kitNew();
    turnedMass(houses.site(kit, { seed: 5 }), { shape: [[4, 0], [4, 3], [3, 6]], wall }); // prettier-ignore
    return new Set(Array.from({ length: kit.wall.c.length / 3 }, (_, i) => kit.wall.c.slice(i * 3, i * 3 + 3).join()));
  };
  assert.equal(tones(0x808080).size, 1);
  assert.equal(tones([0x808080, 0x402020]).size, 2);
});

test('splinters stand within their ring, lower towards its rim, no two alike', () => {
  const { corners } = built(into =>
      shards(into, { count: 60, wide: 20, inner: 6, high: 8, falls: 0.7, uneven: 0.2, thick: 1.5, leans: 0, sunk: 1 }),
    ),
    tops = near => Math.max(...corners.filter(corner => near(out(corner))).map(([, y]) => y));
  assert.ok(corners.every(corner => out(corner) < 12 && out(corner) > 1.5));
  assert.ok(Math.min(...corners.map(([, y]) => y)) > -2.2, 'no deeper than it is told, but for a broken edge');
  assert.ok(tops(r => r < 5) > tops(r => r > 9) * 1.5, 'the innermost are the highest');
  assert.deepEqual(
    corners,
    built(into => shards(into, { count: 60, wide: 20, inner: 6, high: 8, falls: 0.7, uneven: 0.2, thick: 1.5, leans: 0, sunk: 1 })).corners,
  );
});

test('a wall walk, a floor of flags and a flight carry a walker where they are told so', () => {
  const treadsOf = build => standingGround(built(build).joints).treads;
  assert.equal(treadsOf(into => wallMass(into, {})).length, 0);
  assert.equal(treadsOf(into => flagFloor(into, {})).length, 0);
  assert.equal(treadsOf(into => stairFlight(into, {})).length, 0);
  const [walk] = treadsOf(into => wallMass(into, { wide: 20, deep: 3, high: 7, walked: true }));
  near(walk.y, 7, 'on its top');
  near(walk.halfWide, 10, 'all along it');
  const [flags] = treadsOf(into => flagFloor(into, { up: 0.2, walked: true }));
  near(flags.y, 0.2, 'level with the flags');
  const [flight] = treadsOf(into => stairFlight(into, { wide: 3, long: 8, rise: 4, walked: true }));
  near(flight.y - flight.slope * flight.halfDeep, 0, 'from its foot');
  near(flight.y + flight.slope * flight.halfDeep, 4, 'to its head');
});

test('a thing that leans comes down on the side it looks to', () => {
  const headOf = told => {
    const { M } = houses.kitNew().wood,
      kit = houses.kitNew();
    const joints = standOnGround(kit, 'standingStone', { high: 2, shade: false, ...told });
    assert.equal(M ?? null, kit.wood.M ?? null);
    return joints.stone.top.at.elements.slice(12, 15);
  };
  const [x, y, z] = headOf({ x: 5, yaw: Math.PI / 2, tilt: 0.5 }),
    upright = headOf({ x: 5, yaw: Math.PI / 2 });
  assert.ok(x > upright[0] + 0.8 && y < upright[1] - 0.15);
  near(z, upright[2], 'and to no other', 0.1);
});
