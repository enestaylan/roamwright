import assert from 'node:assert/strict';
import test from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { buildCourtGroups, buildSportsGround, courtGround, courtGroup } from '../geometry/towns/court-group.js';
import { hallOnOutline, carportRoof, carportBays } from '../geometry/towns/roof-plans.js';
import { buildPoolTerrace, terracePlaces } from '../geometry/towns/pool-terrace.js';
import { landingDeck } from '../geometry/towns/landing-deck.js';
import { mappedReeds } from '../geometry/plants/shore-reeds.js';

const rectangle = (x, z, w, d) => [
  [x, z],
  [x + w, z],
  [x + w, z + d],
  [x, z + d],
];

test('two mapped courts share the level of the centre and only the outer fence', () => {
  const outlines = [rectangle(0, 0, 36, 18), rectangle(0, 18, 36, 18)],
    groups = [courtGroup({ outlines })],
    { grades } = courtGround(groups, (x, z) => x + z),
    { panels, nets } = buildCourtGroups(new CityFaces(), groups),
    open = buildSportsGround({ groups: [courtGroup({ outlines, fence: null })] });
  assert.deepEqual(
    grades.map(g => g.y),
    [36, 36],
  );
  assert.ok(panels.length > 0 && nets.length > 0);
  assert.equal(open.meshes.panels.length, 0);
  assert.deepEqual(open.meshes.nets, nets);
  assert.throws(() => courtGroup({ outlines: [] }), RangeError);
});

test('a hall with a split side is closed, cars can drive under a rotated double row', () => {
  const hall = hallOnOutline(
      [
        [3, 5],
        [3, 10],
        [3, 45],
        [20, 45],
        [20, 5],
      ],
      { over: 0, solidHeight: 8 },
    ),
    row = {
      line: [
        [0, 0],
        [0, 27],
      ],
      deep: 10,
    },
    roof = carportRoof(row),
    bays = carportBays(row),
    { solids } = buildSportsGround({ roofs: [hall, roof], heightAt: () => 4 });
  assert.deepEqual([hall.long, hall.wide, hall.ax, hall.az], [40, 17, 0, 1]);
  assert.equal(solids.length, 1);
  assert.equal(solids[0].y1, 12);
  assert.equal(bays.length, 20);
  assert.equal(bays.length, 2 * carportBays({ ...row, paired: false }).length);
  assert.equal(bays[0].x, -bays[1].x);
  assert.equal(bays[0].z, bays[1].z);
  assert.equal(bays[0].way[0], -bays[1].way[0]);
  assert.throws(() => carportBays({ ...row, width: 0 }), RangeError);
  assert.throws(
    () =>
      carportRoof({
        line: [
          [1, 1],
          [1, 1],
        ],
      }),
    RangeError,
  );
});

test('pool water excludes terrace seats and the far batch keeps their colour', () => {
  const yard = rectangle(0, 0, 36, 24),
    pools = [rectangle(10, 8, 16, 8)],
    places = terracePlaces({ yard, pools, empty: 0, spacing: [4, 4], stagger: 0 }),
    { near, far } = buildPoolTerrace(places, { seats: { colour: 0xff0000 } }),
    red = part => part.paint.some((v, i, a) => i % 4 === 0 && v === 255 && a[i + 1] === 0 && a[i + 2] === 0);
  assert.ok(places.length > 0 && places.every(({ x, z }) => x < 10 || x > 26 || z < 8 || z > 16));
  assert.ok(near.faces > far.faces && red(near) && red(far));
  const ground = buildSportsGround({ terrace: { places, at: [18, 12] } });
  assert.equal(ground.walls.length, 1);
  assert.equal(ground.walls[0].x, 18);
});

test('a turned bridge has a solid rail at the well and a hut at bank height', () => {
  const openings = [
      [
        [14, 18],
        [-1, 1],
      ],
    ],
    { walls, solids } = landingDeck({
      way: [0, 1],
      from: [5, 1],
      openings,
      high: 1.2,
      huts: [{ along: -6, out: 2 }],
      heightAt: (x, z) => x + z,
    });
  assert.equal(walls[0].near, walls[0].far);
  assert.deepEqual(solids.at(-2), {
    points: [
      [6, 15],
      [6, 19],
      [4, 19],
      [4, 15],
    ],
    y0: -2,
    y1: 2,
  });
  assert.equal(solids.at(-1).y0, -3);
  assert.throws(() => landingDeck({ openings: [...openings, ...openings] }), RangeError);
});

test('mapped reed beds cross the bank, tolerate a repeated point and thin at the rim', () => {
  const shore = [...rectangle(0, 0, 32, 16), [0, 0]],
    bed = { x: 16, z: 0, radius: 8 },
    rows = mappedReeds(shore, [bed], { wet: -1, heightAt: () => 1 });
  assert.deepEqual(new Set(rows.map(row => row[1])), new Set([-1, 0.95]));
  assert.ok(rows.every(([x, , z]) => Math.hypot(x - 16, z) <= 8));
  assert.throws(() => mappedReeds(shore, [{ ...bed, every: 0 }]), RangeError);
});
