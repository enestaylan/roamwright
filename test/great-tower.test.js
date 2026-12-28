/** The parts of a great round tower: a pierced wall, what stands on it, and the whole. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { greatTower } from '../geometry/towns/great-tower.js';
import { piercedDrum } from '../geometry/towns/pierced-drum.js';
import { rampart } from '../geometry/towns/rampart.js';
import { townWall } from '../geometry/towns/town-wall.js';
import { galleryRing, seamedCone, stairAround } from '../geometry/towns/tower-head-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
function built(build) {
  const kit = houses.kitNew(),
    joints = build(houses.site(kit, { seed: 5 }));
  return { kit, joints };
}
// How many triangles of a builder run against the way they are lit.
function turnedOver(builder) {
  const { p, n } = builder.build ? { p: builder.p, n: builder.n } : builder;
  let wrong = 0;
  for (let i = 0; i < p.length; i += 9) {
    const [ux, uy, uz, vx, vy, vz] = [
        p[i + 3] - p[i],
        p[i + 4] - p[i + 1],
        p[i + 5] - p[i + 2],
        p[i + 6] - p[i],
        p[i + 7] - p[i + 1],
        p[i + 8] - p[i + 2],
      ],
      face = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    if (face[0] * n[i] + face[1] * n[i + 1] + face[2] * n[i + 2] < -1e-9) wrong++;
  }
  return wrong;
}

test('a pierced drum has its openings let into it, and every face looks the way it is lit', () => {
  for (const head of ['flat', 'round', 'pointed', 'hole']) {
    const { kit, joints } = built(
      into =>
      piercedDrum(into, { wide: 10, high: 12, narrows: 0.9, bands: [{ up: 6, high: 0.5, out: 0.1 }], openings: [{ up: 2, count: 6, wide: 1.2, high: 2, head, trim: 0x995544, sill: 0.1 }] }), // prettier-ignore
    );
    assert.equal(joints.openings.length, 6);
    for (const kind of ['rubble', 'stone', 'wood']) assert.equal(turnedOver(kit[kind]), 0, `${head}: ${kind}`);
    const deepest = Math.min(
      ...Array.from({ length: kit.wood.p.length / 3 }, (_, i) => Math.hypot(kit.wood.p[i * 3], kit.wood.p[i * 3 + 2])),
    );
    assert.ok(deepest < 4.4 && deepest > 3.5, `its back lies in the wall: ${deepest}`);
  }
});

const highest = kit =>
  Math.max(...['rubble', 'stone', 'wood', 'metal'].flatMap(kind => Array.from(kit[kind].p).filter((_, i) => i % 3 === 1)));

test('what stands on a tower takes its breadth from it, and its faces look the way they are lit', () => {
  for (const parapet of ['merlons', 'wall', 'rail', 'none']) {
    const { kit, joints } = built(into => galleryRing(into, { wide: 8, out: 1, parapet }));
    assert.equal(joints.edge.wide, 10);
    for (const kind of ['stone', 'metal']) assert.equal(turnedOver(kit[kind]), 0, `${parapet}: ${kind}`);
  }
  assert.throws(() => built(into => galleryRing(into, { parapet: 'hedge' })), /merlons, wall, rail or none/);
  const { kit } = built(into => seamedCone(into, { wide: 8, rise: 9, dormers: [{ up: 2 }] }));
  for (const kind of ['metal', 'wood']) assert.equal(turnedOver(kit[kind]), 0, kind);
  assert.ok(Math.abs(highest(kit) - 10.9) < 0.1);
});

test('a stair round a tower climbs evenly to its landing, in steps one can take', () => {
  for (const stuff of ['wood', 'stone']) {
    const { joints } = built(into => stairAround(into, { round: 14, high: 3.2, from: 1.3, to: 0.1, stuff })),
      ups = joints.treads.map(({ at }) => at.elements[13]);
    assert.equal(ups.at(-1), 3.2);
    for (let i = 1; i < ups.length; i++) assert.ok(ups[i] - ups[i - 1] > 0.12 && ups[i] - ups[i - 1] < 0.22, `${ups[i - 1]} to ${ups[i]}`);
  }
});

test('the whole tower takes many forms by its words alone', () => {
  const plain = built(into => greatTower(into, {}));
  assert.ok(Math.abs(highest(plain.kit) - (34 + 6 + 14 + 1.9)) < 0.3, `${highest(plain.kit)}`);
  assert.ok(plain.joints.treads.length > 10);
  const keep = built(into => greatTower(into, { cone: 0, drum: 0, door: 0, parts: { gallery: { parapet: 'wall' } } }));
  assert.ok(highest(keep.kit) < 36 && !keep.joints.treads.length);
  const corners = Object.values(plain.kit).reduce((sum, { p }) => sum + (p?.length ?? 0) / 9, 0);
  assert.ok(corners < 60000, `${corners} triangles`);
});

test('a rampart follows its line and its ground, and round a closed line its merlons are outside', () => {
  const slope = { groundAt: x => -0.1 * x },
    raise = told => {
      const kit = houses.kitNew();
      return { kit, joints: rampart(houses.site({ ...kit, ...slope }, { seed: 5 }), told) };
    },
    { kit, joints } = raise({ line: [[-30, 0], [0, 4], [28, -3]], high: 8, courses: {} }), // prettier-ignore
    walk = joints.walk.map(({ at }) => at.elements);
  assert.equal(turnedOver(kit.rubble), 0);
  assert.ok(walk[0][13] - walk.at(-1)[13] > 4, 'its walk falls with the land');
  const square = [[0, 0], [8, 0], [8, 8], [0, 8]]; // prettier-ignore
  for (const line of [square, square.toReversed()]) {
    const { p } = raise({ line, closed: true, high: 6, level: 6, thick: 1, uneven: 0 }).kit.rubble,
      top = Math.max(...Array.from(p).filter((_, i) => i % 3 === 1)),
      xs = [];
    for (let i = 0; i < p.length; i += 3) if (p[i + 1] > top - 0.05) xs.push(p[i]);
    assert.ok(Math.min(...xs) < -0.4 && Math.max(...xs) > 8.4, `${Math.min(...xs)} to ${Math.max(...xs)}`);
  }
  assert.throws(() => raise({ parapet: 'hedge' }), /merlons, wall or none/);
});

test('a town wall leaves its gates open and stands its towers where they are told', () => {
  const { kit, joints } = built(into =>
    townWall(into, {
      line: [[-60, 0], [60, 0]], // prettier-ignore
      courses: {},
      towers: [{ at: 10 }, { at: 40, form: 'half', roof: 'cone' }, { at: 110, form: 'round' }],
      gates: [{ at: 75 }],
    }),
  );
  assert.equal(joints.towers.length, 3);
  assert.equal(joints.gates.length, 1);
  const [gateX, , gateZ] = joints.gates[0].front.at.elements.slice(12);
  assert.ok(Math.abs(gateX - 15) < 0.01 && gateZ > 1, `the gate looks out: ${gateX}, ${gateZ}`);
  const inTheWay = joints.solids.filter(({ at, wide }) => Math.abs(at.elements[12] - 15) < wide / 2 - 0.2 && wide > 2.5);
  assert.equal(inTheWay.length, 0, 'nothing stops who goes through');
  assert.equal(turnedOver(kit.rubble), 0);
  assert.throws(() => built(into => townWall(into, { towers: [{ at: 4, form: 'star' }] })), /square, half or round/);
});
