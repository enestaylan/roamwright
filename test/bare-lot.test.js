import assert from 'node:assert/strict';
import test from 'node:test';
import { bareLot, brokenRelief, raggedOutline } from '../geometry/ground/bare-lot.js';
import { gardenPlots } from '../geometry/ground/garden-plots.js';
import { lineDistance } from '../geometry/ground/path-field.js';
import { createNaturalCover } from '../geometry/land/natural-cover.js';
import { plantWays } from '../geometry/plants/planted-ways.js';
import { insidePolygon, polygonArea } from '../math/plane/polygon.js';

const OUTLINE = [[0, 0], [2, 34], [41, 36], [44, 3]]; // prettier-ignore

// The longest stretch of an outline that runs straight on, metres.
function straightest(points) {
  let [longest, run] = [0, 0];
  for (let i = 0; i < points.length * 2; i++) {
    const [a, b, c] = [0, 1, 2].map(k => points[(i + k) % points.length]),
      [ux, uz, vx, vz] = [b[0] - a[0], b[1] - a[1], c[0] - b[0], c[1] - b[1]],
      turned = Math.abs(Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz));
    run = turned < 0.02 ? run + Math.hypot(vx, vz) : Math.hypot(vx, vz);
    longest = Math.max(longest, run);
  }
  return longest;
}

test('no side of a ragged outline is straight for more than a few metres, and it stays by the outline it was made of', () => {
  assert.ok(straightest(OUTLINE) > 30);
  for (const outline of [OUTLINE, [...OUTLINE].reverse()]) {
    const edge = raggedOutline(outline, { inset: 2, reach: 0.9 });
    assert.ok(straightest(edge) < 4, `${straightest(edge).toFixed(1)} m`);
    for (const [x, z] of edge) {
      assert.ok(insidePolygon(OUTLINE, x, z), `${x.toFixed(1)}, ${z.toFixed(1)}`);
      assert.ok(lineDistance([...OUTLINE, OUTLINE[0]], x, z) < 3.2);
    }
  }
});

test('a bare lot is worn within, its earth of more than one tone, and weeds stand by its rim alone', () => {
  const lot = bareLot({
      ...{ outline: OUTLINE, patches: [[12, 14, 6, 0.86]], grown: [[33, 26, 3]] },
      wheels: [[[6, 5], [16, 12], [21, 28]]], // prettier-ignore
    }),
    cover = createNaturalCover({ country: 'lawn', areas: lot.cover }),
    tones = new Set(lot.areas.filter(({ surface }) => surface === 'soil').map(({ colour }) => colour)),
    weeds = plantWays({ ways: lot.rows, isFree: (x, z) => !insidePolygon(lot.within, x, z) });
  assert.ok(cover.at(20, 18, [])[3] > 0.8 && cover.at(-12, 18, [])[3] < 0.1);
  assert.ok(tones.size >= 5, `${tones.size} tones`);
  assert.equal(lot.areas.filter(({ line }) => line).length, 2, 'two wheels');
  assert.ok(weeds.length > 40, `${weeds.length} weeds`);
  assert.ok(weeds.every(({ x, z }) => lineDistance(lot.rows[0].line, x, z) < 4.5));
});

test('the beds of a garden have no straight edge, and their plants stand in them in lines', () => {
  const beds = [[0, 0, 9, 6, 0], [12, 1, 8, 6, 1]], // prettier-ignore
    { areas, rows } = gardenPlots({ beds, turn: 0.13 }),
    plants = plantWays({ ways: rows });
  assert.ok(areas.every(({ points }) => straightest(points) < 3));
  assert.ok(rows.length >= 8 && plants.length > 40, `${plants.length} plants in ${rows.length} rows`);
  assert.ok(
    plants.every(({ x, z }) => beds.some(([bx, bz, long, deep]) => Math.abs(x - bx) < long / 2 + 1 && Math.abs(z - bz) < deep / 2 + 1.2)),
  );
});

test('on a slope fine earth lies in fans that widen to the foot, and the largest stones have rolled down to it', () => {
  const foot = [[2, 33], [40, 35]], // prettier-ignore
    face = bareLot({ outline: OUTLINE, turf: null, weeds: [], runs: [{ line: [[20, 6], [20, 30]], width: 8, light: 1.2 }], scree: { foot } }), // prettier-ignore
    plain = bareLot({ outline: OUTLINE, turf: null, weeds: [] });
  assert.ok(face.areas.every(({ surface }) => surface === 'soil'));
  const fans = face.areas.slice(plain.areas.length),
    breadth = (points, from, to) => {
      const xs = points.filter(([, z]) => z > from && z < to).map(([x]) => x);
      return Math.max(...xs) - Math.min(...xs);
    };
  assert.ok(fans.length > 1 && fans[0].colour !== fans.at(-1).colour);
  assert.ok(breadth(fans[0].points, 24, 30) > 1.6 * breadth(fans[0].points, 6, 12));
  assert.ok(straightest(fans[0].points) < 4);
  assert.deepEqual(plain.seams, []);
  assert.ok(face.seams.length > 2);
  face.seams.forEach(({ line, size, count }, band) => {
    assert.ok(count > 1 && line.every(([x, z]) => insidePolygon(OUTLINE, x, z)), 'they lie on the face');
    if (band) assert.ok(size[1] < face.seams[band - 1].size[1] && line[0][1] < face.seams[band - 1].line[0][1], 'smaller and higher');
  });
});

test('a broken face has humps and gullies and lumps, and has run out at its rim', () => {
  const calm = { outline: OUTLINE, rough: 0 },
    hump = brokenRelief({ ...calm, humps: [[14, 18, 7, 1.4]] }),
    gully = brokenRelief({ ...calm, gullies: [{ line: [[28, 4], [28, 32]], width: 5, deep: 0.8 }] }), // prettier-ignore
    lumps = brokenRelief({ outline: OUTLINE });
  assert.ok(Math.abs(hump(14, 18) - 1.4) < 1e-6 && hump(18, 18) < 1 && hump(22, 18) === 0);
  assert.ok(Math.abs(gully(28, 18) + 0.8) < 1e-6 && gully(31, 18) === 0);
  const inner = Array.from({ length: 20 }, (_, i) => lumps(8 + i * 1.4, 18));
  assert.ok(Math.max(...inner) - Math.min(...inner) > 0.2);
  assert.equal(lumps(-3, 10), 0);
  for (const [x, z] of [[0.01, 0.1], [20, 1.5], [20, 34.9]]) assert.ok(Math.abs(lumps(x, z)) < 0.02, `${x}, ${z}: ${lumps(x, z)}`); // prettier-ignore
});

test('a small worn place given by its middle and its reach has every tongue within the last, and no straight side', () => {
  const { areas, within } = bareLot({ at: [40, 12, 4], turf: null }),
    sizes = areas.map(({ points }) => Math.abs(polygonArea(points)));
  assert.equal(areas.length, 5);
  for (let i = 1; i < sizes.length; i++) assert.ok(sizes[i] < sizes[i - 1] * 0.98, sizes.map(size => size.toFixed(1)).join(' '));
  assert.ok(sizes.at(-1) > 1 && sizes[0] < 60 && straightest(areas[0].points) < 3);
  assert.ok(within.every(([x, z]) => Math.hypot(x - 40, z - 12) < 5));
});
