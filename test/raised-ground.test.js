/** What stands on ground that is not level or is raised by hand: a platform with its stair, a bridge on piers, a landmark set level, a fallen dome. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { GB } from '../geometry/builder/builder.js';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { standingGround } from '../geometry/ground/standing-ground.js';
import { batteredPlatform } from '../geometry/towns/battered-parts.js';
import { blindMass } from '../geometry/towns/blind-parts.js';
import { fallenDome } from '../geometry/towns/dome-parts.js';
import { KIT_KEYS } from '../geometry/builder/house-kit-palette.js';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { createLandmarks } from '../geometry/towns/landmarks.js';
import { stairFlight } from '../geometry/towns/masonry-parts.js';
import { wallMass, wedgeCap } from '../geometry/towns/stonework-parts.js';
import { pierBridge } from '../geometry/towns/waterside-parts.js';
import { mulberry32 } from '../math/numbers/random.js';
import { defineKind } from '../runtime/kinds/kinds.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const near = (value, wanted, words, by = 1e-6) => assert.ok(Math.abs(value - wanted) <= by, `${words}: ${value}, not ${wanted}`);
// Builds something over a ground and gives back its joints and how far its corners go: `[least, most]` in x, y and z.
function built(build, groundAt) {
  const kit = houses.kitNew(),
    joints = build(houses.site({ ...kit, groundAt }, { seed: 5 })),
    corners = KIT_KEYS.flatMap(kind => [...kit[kind].p]),
    spans = [0, 1, 2].map(axis => {
      const along = corners.filter((_, i) => i % 3 === axis);
      return [Math.min(...along), Math.max(...along)];
    });
  return { joints, spans, corners };
}

test('a platform reaches down to the lowest ground under its foot, stops a walker at its sides and carries one on its top', () => {
  const told = { wide: 20, deep: 10, high: 4, leans: 0.5, up: 3 },
    { joints, spans } = built(
      into => batteredPlatform(into, told),
      x => 0.1 * x,
    );
  near(spans[1][1], 7, 'its top');
  assert.ok(spans[1][0] < -1.2, `its foot at ${spans[1][0]}, under the ground at its low side`);
  assert.ok(spans[0][1] > 12, 'its sides slope out');
  const { solids, treads } = standingGround(joints);
  assert.equal(solids.length, 5);
  assert.deepEqual([treads.length, treads[0].y, treads[0].halfWide], [1, 7, 10]);
  const open = standingGround(built(into => batteredPlatform(into, { ...told, way: [2, 6] })).joints).solids.filter(({ z }) => z > 5);
  assert.ok(
    open.every(({ x, halfWide }) => x + halfWide <= -1 + 1e-6 || x - halfWide >= 5 - 1e-6),
    'nothing stops one who comes up the way',
  );
});

test('a stair that is told how high it goes climbs there from whatever ground its foot has', () => {
  const top = ground => {
    const { joints } = built(
      into => stairFlight(into, { to: 6, onGround: true, ahead: 10, sunk: 0, walked: true }),
      () => ground,
    );
    return Math.max(...standingGround(joints).treads.map(({ y, slope = 0, halfDeep }) => y + Math.abs(slope) * halfDeep));
  };
  near(top(1), 6, 'from a metre up', 0.3);
  near(top(4), 6, 'from four', 0.3);
});

test('a bridge on piers climbs from one end to the other, and each pier goes down into its own ground', () => {
  const bed = (x, z) => (Math.abs(z) < 8 ? -9 : 0),
    told = { long: 30, wide: 4, piers: [-3, 3], sunk: 1 },
    { joints, spans } = built(into => pierBridge(into, { ...told, climbs: 3 }), bed),
    { solids, treads } = standingGround(joints);
  near(spans[1][0], -10, 'the foot of its piers');
  assert.equal(solids.length, 2, 'its parapets');
  near(treads[0].slope, 0.1, 'its way');
  const flat = built(into => pierBridge(into, { ...told, parapet: 0 }), bed);
  assert.equal(standingGround(flat.joints).solids.length, 0);
  near(flat.spans[1][1], 0, 'its roadway');
});

test('a wedge caps what it stands on, its ridge the way it is told', () => {
  const cap = ridge => built(into => wedgeCap(into, { at: wallMass(into, { wide: 6, deep: 10, high: 3, sunk: 0 }).top.at, wide: 6, deep: 10, over: 0.5, rise: 2, ridge })); // prettier-ignore
  const { joints, spans } = cap('ahead');
  near(spans[1][1], 5, 'its ridge');
  assert.deepEqual([spans[0], spans[2]].map(span => span.map(Math.round)), [[-3, 4], [-5, 6]].map(([a, b]) => [Math.round(a - 0.5), Math.round(b - 0.5)])); // prettier-ignore
  assert.ok(joints.top.wide < 1 && joints.top.deep === 11);
  assert.ok(cap('aside').joints.top.deep < 1);
  assert.throws(() => cap('sideways'), /runs ahead, aside or none/);
});

test('a landmark set level stands on the highest corner of the ground it is told', () => {
  defineKind('house', 'levelHall', { title: 'Hall for a test', recipe: { hall: { part: wallMass, wide: 12, deep: 8, high: 6, sunk: 0 } } });
  const { raise } = createLandmarks({ houses, plots: { hill: { u: 40, v: 25 } } }),
    foot = row => {
      const [kit, grey] = [houses.kitNew(), new GB()];
      raise(
        { kit, grey, f: { world: (u, v) => [u, -v] }, Y: u => u / 10, solid() {}, sp: { decks: [] }, doors: [], workers: [], orders: [] },
        [{ plot: 'hill', kind: 'levelHall', seed: 4, ...row }],
        mulberry32(3),
      );
      return Math.min(...[...grey.p].filter((_, i) => i % 3 === 1));
    };
  near(foot({}), 4, 'where its middle is', 1e-3);
  near(foot({ level: [20, 10] }), 5, 'at the higher end of its piece', 1e-3);
  near(foot({ level: [20, 10], up: 2 }), 7, 'and over that', 1e-3);
});

test('a dome fallen in is broken off at a ragged edge, about as high as is left of it', () => {
  const dome = left => built(into => fallenDome(into, { wide: 12, high: 6, left })).spans;
  const [across, tall] = dome(0.5);
  assert.ok(across[1] > 5.5 && across[1] < 6.01);
  assert.ok(tall[1] > 2.5 && tall[1] < 5.5, `its highest edge at ${tall[1]}`);
  assert.ok(dome(0.2)[1][1] < tall[1]);
});

test('a blind mass is thrust out over the side it is told, and has no opening', () => {
  const told = { wide: 20, deep: 18, high: 24, odd: false, ledge: 0, thrust: 3 },
    [left, right] = [1, -1].map(over => built(into => blindMass(into, { ...told, over })).spans[0]);
  assert.ok(left[1] > 12.5 && left[0] >= -10.001);
  near(right[0], -left[1], 'the other way round', 1e-3);
  const { joints } = built(into => blindMass(into, told));
  assert.equal(standingGround(joints).solids.length, 1);
});
