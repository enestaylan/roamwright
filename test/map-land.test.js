import assert from 'node:assert/strict';
import test from 'node:test';
import { mendMapData } from '../geometry/maps/map-check.js';
import { createMapLand, openGround } from '../geometry/maps/map-land.js';
import { ringContains } from '../geometry/ground/path-field.js';
import { mapBridges, streetStretches } from '../geometry/maps/map-streets.js';
import { buildMapQuays, riverSurface } from '../geometry/maps/map-works.js';

// A slope from 34 m in the north to the sea in the south, with a river, a pond, a street across the river and a quay.
const { data } = mendMapData({
  heights: {
    values: Array.from({ length: 256 }, (_, k) => 34 - 2.4 * Math.floor(k / 16)),
    columns: 16,
    rows: 16,
    x0: -300,
    z0: -300,
    spacing: 40,
  },
  shores: [
    [
      [-300, 220],
      [-100, 230],
      [-40, 225],
      [60, 225],
      [140, 235],
      [300, 220],
    ],
  ],
  rivers: [
    {
      line: [
        [100, -300],
        [80, 0],
        [110, 260],
      ],
      width: 14,
    },
  ],
  lakes: [
    {
      outline: [
        [-220, -120],
        [-160, -130],
        [-150, -70],
        [-210, -60],
      ],
      depth: 2,
    },
  ],
  streets: [
    {
      line: [
        [-200, 60],
        [250, 40],
      ],
      kind: 'main',
    },
  ],
  footprints: [
    {
      outline: [
        [0, 70],
        [12, 70],
        [12, 80],
        [0, 80],
      ],
    },
  ],
  quays: [
    {
      line: [
        [60, 225],
        [-40, 225],
      ],
      height: 2,
    },
  ],
});
const land = createMapLand({ data, seed: 3 }),
  { place } = land,
  { heightAt, site } = place;

test('the sea, the river, the pond and the quay hold their water', () => {
  assert.ok(heightAt(-200, 275) < -1.5, 'the sea is wet');
  assert.ok(heightAt(-200, 180) > 0.5, 'and the land beside it dry');
  assert.ok(place.shoreAt(-100, 230) < 14 && place.shoreAt(-100, 230) > -14, 'the shore stays where it was surveyed');
  const [river] = place.channels;
  let last = Infinity;
  for (let t = 0.12; t < 0.95; t += 0.05) {
    const [x, z] = river.line[Math.round(t * river.mouthT * (river.n - 1))],
      bed = heightAt(x, z),
      water = river.level(t);
    assert.ok(water <= last, 'the river never rises');
    assert.ok(water - bed > 0.4, `water stands ${(water - bed).toFixed(2)} m deep in it`);
    last = water;
  }
  assert.equal(river.level(1), 0);
  // the water is as wide as the map says: 14 m, here where the river runs nearly due south
  const [middle, at] = river.line[Math.round(0.4 * river.mouthT * (river.n - 1))],
    wet = x => heightAt(x, at) < river.level(0.4);
  assert.ok(wet(middle - 6) && wet(middle + 6) && !wet(middle - 8.5) && !wet(middle + 8.5));
  const [pond] = place.lakes;
  assert.ok(
    pond.water.every(([x, z]) => pond.insideAt(x, z) < -1.5 && heightAt(x, z) > pond.level),
    'its sheet runs in under the bank',
  );
  assert.ok(ringContains(pond.outline, -185, -95) && pond.insideAt(-185, -95) > 20, 'and it lies where it was surveyed');
  assert.ok(heightAt(-185, -95) < pond.level - 0.8 && site.water === pond.level);
  assert.ok(heightAt(-185, -51) > pond.level, 'and its bank holds it');
  assert.ok(Math.abs(heightAt(10, 212) - 2) < 0.05 && site.quay === 1, 'the quay is level');
  assert.ok(heightAt(10, 228) < -3, 'and deep at its face');
});

test('a street runs evenly over the ground and over the river on a bridge', () => {
  const [street] = place.streets;
  assert.equal(street.w, 7.5);
  const [x, z] = street.fine[30];
  assert.ok(Math.abs(heightAt(x, z) - heightAt(x + 0.3, z + 3)) < 0.1 && site.street === 1);
  const bridges = mapBridges(place.streets, place.channels, heightAt);
  assert.equal(bridges.length, 1);
  const [before, after, ...more] = streetStretches(street, bridges);
  assert.ok(!more.length && before.at(-1)[0] < 72 && after[0][0] > 88, 'its own surface ends at the bridge on both sides');
  assert.ok(Math.abs(bridges[0].x - 81) < 3 && Math.abs(bridges[0].len - 23) < 1.5);
  // the arch stands open over the water, and the street climbs to it with no step
  const [bridge] = bridges,
    [river] = place.channels,
    under = river.line.findIndex(([, atZ]) => atZ > bridge.z),
    water = river.level(under / (river.n - 1) / river.mouthT);
  assert.ok(bridge.y > water + 3, `the roadway is ${(bridge.y - water).toFixed(1)} m over the water`);
  for (const end of [-1, 1]) {
    const at = out => heightAt(bridge.x + bridge.dx * end * (bridge.len / 2 + out), bridge.z + bridge.dz * end * (bridge.len / 2 + out));
    assert.ok(Math.abs(at(1) - bridge.y) < 0.6, `a step of ${(bridge.y - at(1)).toFixed(2)} m at its end`);
    for (let out = 1; out < 40; out += 3) assert.ok(Math.abs(at(out + 3) - at(out)) < 1.1, 'a cart can climb it');
  }
  const open = openGround(data, place);
  assert.deepEqual(
    [open(-60, -60, 2), open(x, z, 2), open(6, 75, 2), open(82, 10, 2), open(-185, -95, 2)],
    [true, false, false, false, false],
  );
});

test('a worker with the same data bakes the same rows', () => {
  const other = createMapLand({ data: structuredClone(data), seed: 3 });
  land.layOut();
  other.layOut({ normals: false });
  land.bakeRows(land.sheet, 0, land.sheet.rows);
  other.bakeRows(other.sheet, 60, 76);
  const { stride } = land.sheet,
    rows = array => array.slice(60 * stride, 76 * stride);
  assert.deepEqual(rows(other.sheet.heights), rows(land.sheet.heights));
  assert.equal(other.sheet.normals, null);
  land.bakeNormals();
  assert.ok(land.sheet.colors.some(value => value > 0));
});

test('the river’s water lies in its bed and the quay’s wall stands in the sea', () => {
  const [river] = place.channels,
    { position, color, index } = riverSurface(river, place.shoreAt, place.area);
  assert.equal(index.length, (position.length / 12 - 1) * 18, 'one unbroken strip');
  const corner = k => [0, 2].map(axis => position[index[k] * 3 + axis]),
    [[ax, az], [bx, bz], [cx, cz]] = [0, 1, 2].map(corner);
  assert.ok((bz - az) * (cx - ax) - (bx - ax) * (cz - az) > 0, 'it faces up');
  for (let i = 0; i < position.length; i += 12) {
    const middle = heightAt((position[i] + position[i + 9]) / 2, (position[i + 2] + position[i + 11]) / 2);
    assert.ok(position[i + 1] > middle + 0.3, 'over the bed');
  }
  // four points across it: thin at both banks, whole between them, and its own water gone over into the sea's by the time it ends
  assert.equal(color.length / 4, position.length / 3);
  const shown = k => color[k * 4 + 3],
    last = color.length / 4 - 4;
  assert.deepEqual([0, 1, 2, 3].map(shown), [0, 1, 1, 0]);
  assert.ok(shown(last + 1) < 0.05, `the last of it still shows by ${shown(last + 1)}`);
  // the land lies on the left along the line: here the quay runs from the west to the east, and the sea is south of it
  const boxes = [],
    posts = buildMapQuays({ box: (...box) => boxes.push(box) }, [
      {
        line: [
          [-40, 225],
          [60, 225],
        ],
        height: 2,
      },
    ]);
  assert.ok(boxes.every(([, , z]) => z > 219 && z < 226));
  assert.ok(boxes.some(([, y]) => y < -4) && posts.length === 11 && posts.every(({ z }) => z < 225));
});
