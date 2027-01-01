import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { lineDistance } from '../geometry/ground/path-field.js';
import { chargingBays } from '../geometry/ground/road-symbols.js';
import { roadSurface } from '../geometry/ground/road-surface.js';
import { coverFence } from '../geometry/plants/covered-fence.js';
import { WALL_COVERS } from '../geometry/plants/wall-cover-kinds.js';
import { buildFitting } from '../geometry/towns/street-fittings.js';

const line = [[0, 0], [9, 0], [9, 5]], // prettier-ignore
  slope = (x, z) => 0.2 * x - 0.1 * z,
  patches = told =>
    coverFence({ line, high: 1.2, heightAt: slope, ...told }).flatMap(({ names, rows }) => rows.map(row => ({ name: names[0], row })));

test('a creeper covers a fence from the ground to over its top, on both sides, and follows the land', () => {
  const all = patches();
  for (const { name, row } of all) {
    assert.ok(WALL_COVERS[name], name);
    assert.equal(row.length, 8);
    const up = row[1] - slope(row[0], row[2]);
    assert.ok(up > 0.1 && up < 1.35, `a patch ${up} m over the land`);
  }
  // along the first leg the leaves to either side look away from the fence
  const onLeg = all.filter(({ row: [x, , z] }) => x < 8 && Math.abs(z) < 0.3);
  for (const side of [-1, 1]) {
    const looking = onLeg.filter(({ row }) => Math.sign(Math.cos(row[4])) === side);
    for (let x = 0; x < 8; x += 1) assert.ok(looking.some(({ row }) => Math.abs(row[0] - x - 0.5) < 0.9), `bare at ${x} on side ${side}`); // prettier-ignore
  }
  assert.ok(
    all.some(({ row: [x, , z] }) => Math.abs(x - 9) < 0.3 && z > 3),
    'it goes round the corner',
  );
});

test('it keeps a bare side bare, and a half-covered fence has less of it', () => {
  const left = patches({ sides: [1, 0] }).filter(({ row: [x, , z] }) => x < 8 && Math.abs(z) < 0.3);
  assert.ok(left.length && left.every(({ row }) => Math.cos(row[4]) < 0), 'only towards the left hand of the way');
  assert.ok(patches({ full: 0.5 }).length < patches().length * 0.85);
  assert.deepEqual(patches({ full: 0 }), []);
});

test('a rack of loops stands on its feet, as long as its loops need', () => {
  const reach = told => {
    const faces = new CityFaces();
    buildFitting(faces, { kind: 'loopRack', x: 0, y: 2, z: 0, ax: 1, az: 0, pick: 0.5, ...told });
    const own = Array.from(faces.position.subarray(0, faces.faces * 12)),
      axis = k => own.filter((_, i) => i % 3 === k);
    return { low: Math.min(...axis(1)), high: Math.max(...axis(1)), long: Math.max(...axis(0)) - Math.min(...axis(0)) };
  };
  const three = reach({}),
    five = reach({ loops: 5, high: 0.9 });
  assert.ok(Math.abs(three.low - 2) < 0.03 && Math.abs(three.high - 2.7) < 0.05, JSON.stringify(three));
  assert.ok(Math.abs(five.high - 2.9) < 0.05 && five.long > three.long + 0.8);
});

test('one yard among many may have closer corners than the rest', () => {
  const roads = [{ line: [[-40, 0], [40, 0]], width: 7 }], // prettier-ignore
    lots = [0, 30].map(x => [[x - 8, 1], [x - 8, 20], [x + 8, 20], [x + 8, 1]]), // prettier-ignore
    { kerbs } = roadSurface({ roads, lots, lotCorner: lot => (lot ? 1.5 : 4), lotRound: lot => (lot ? 0.5 : 1.5) }),
    // how far the kerb runs from the corner that the edges would make
    away = ([x, z]) => Math.min(...kerbs.map(kerb => lineDistance([...kerb, kerb[0]], x, z)));
  assert.ok(away([22, 3.5]) < away([-8, 3.5]) * 0.6, 'where it meets the road');
  assert.ok(away([22, 20]) < away([-8, 20]) * 0.9, 'and at its own far side');
});

test('bays for electric cars share their line, lie on its right, and each has its field and its plug', () => {
  const areas = chargingBays({ from: [0, 0], to: [6, 8], count: 4, long: 5, field: 0x99bb88 }),
    fields = areas.filter(({ colour }) => colour === 0x99bb88),
    // along the line and to the right of it, whose way is (0.6, 0.8)
    told = ([x, z]) => [0.6 * x + 0.8 * z, -0.8 * x + 0.6 * z];
  assert.equal(fields.length, 4);
  fields.forEach(({ points }, i) => {
    const on = points.map(p => told(p)[0]);
    assert.ok(Math.min(...on) >= i * 2.5 && Math.max(...on) <= (i + 1) * 2.5, `field ${i}`);
  });
  assert.equal(areas.length, 4 + 5 + 4 * 4, 'fields, lines between and beside them, and four strokes for a plug');
  for (const { points, line: own = points } of areas)
    for (const p of own) {
      const [on, right] = told(p);
      assert.ok(on > -0.1 && on < 10.1 && right > -0.1 && right < 5.1, `${on} ${right}`);
    }
});
