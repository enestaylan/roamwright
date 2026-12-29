import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildFarShore, domesOver, placeOf } from '../geometry/towns/far-shore.js';
import { insidePolygon } from '../math/plane/polygon.js';

const topOf = ({ position }) => {
  let top = -Infinity;
  for (let i = 1; i < position.length; i += 3) top = Math.max(top, position[i]);
  return top;
};
const build = (...things) => buildFarShore({ things, heightAt: () => 10 });

test('a far thing is found by a place or by its bearing and distance', () => {
  const { x, z } = placeOf({ bearing: 90, distance: 500 }, { x: 10, z: 20 });
  assert.ok(Math.abs(x - 510) < 1e-9 && Math.abs(z - 20) < 1e-9);
  assert.ok(placeOf({ bearing: 180, distance: 500 }).z > 499);
  assert.deepEqual(placeOf({ x: 3, z: 4 }), { x: 3, z: 4 });
});

test('each kind is as high as asked, on the ground where it stands', () => {
  for (const [thing, top] of [
    [{ kind: 'domes', size: 60, height: 53, halves: 2, court: true, spires: [76, 76, 56, 56] }, 86],
    [{ kind: 'domes', size: 40, height: 36, halves: 4, spires: [] }, 49.4],
    [{ kind: 'tower', width: 11, height: 85, tiers: 3 }, 95],
    [{ kind: 'tower', width: 30, height: 200, isGlass: true, cap: 'mast' }, 254],
    [{ kind: 'arches', length: 300, height: 27 }, 37],
  ]) {
    const parts = build({ x: 100, z: 50, ...thing });
    assert.ok(parts.position.every(Number.isFinite));
    assert.ok(Math.abs(topOf(parts) - top) < 0.2, `${thing.kind} ends at ${topOf(parts)}, not ${top}`);
  }
  assert.throws(() => build({ kind: 'balloon', x: 0, z: 0 }), /balloon.*domes/);
});

test('roofs fill their outline, leave a hall its room, and come the same from the same seed', () => {
  const outline = [[0, 0], [400, 0], [400, 300], [0, 300]], // prettier-ignore
    town = { kind: 'roofs', outline, every: 16 },
    hall = { kind: 'domes', x: 200, z: 150, size: 60, height: 50 },
    alone = build(hall),
    both = buildFarShore({ things: [town, hall], heightAt: () => 10, seed: 3 }),
    count = both.faces - alone.faces;
  assert.ok(count / ((400 * 300) / (16 * 16)) < 60, 'a small house takes few faces');
  for (let i = 0; i < count * 12; i += 12) {
    const [x, , z] = both.position.subarray(i, i + 3);
    assert.ok(insidePolygon([[-15, -15], [415, -15], [415, 315], [-15, 315]], x, z)); // prettier-ignore
    assert.ok(Math.hypot(x - 200, z - 150) > 45, 'a house stands in the hall');
  }
  assert.deepEqual(both.position, buildFarShore({ things: [town, hall], heightAt: () => 10, seed: 3 }).position);
});

test('a town of timber has its own colours, and a wall follows its line over the ground with towers as often as told', () => {
  const outline = [[0, 0], [200, 0], [200, 200], [0, 200]], // prettier-ignore
    [timber, plaster] = [{ walls: [0x6f5d4b], tiles: [0x9a5f48] }, {}].map(own => build({ kind: 'roofs', outline, tiled: 1, ...own }));
  assert.deepEqual(timber.position, plaster.position);
  assert.notDeepEqual(timber.paint, plaster.paint);
  const line = [[0, 0], [150, 0], [150, 150]], // prettier-ignore
    [few, many] = [100, 30].map(every => build({ kind: 'wall', line, height: 10, every }));
  assert.ok(many.faces > few.faces);
  assert.ok(Math.abs(topOf(few) - 25.3) < 0.1, `its towers end at ${topOf(few)}`);
});

test('rooms round a court have a dome each, more of them where the court is larger', () => {
  const [school, inn] = [30, 60].map(width => build({ kind: 'cells', x: 0, z: 0, width, deep: 26, height: 5 }));
  assert.ok(Math.abs(topOf(school) - (10 + 5 + 5.4 * 0.44 * 0.8)) < 0.1);
  assert.ok(inn.faces > school.faces * 1.3);
});

test('the quarters of an uneven town differ in height and in how close they stand, and some houses stand over the rest', () => {
  const outline = [[0, 0], [600, 0], [600, 600], [0, 600]], // prettier-ignore
    town = { kind: 'roofs', outline, every: 16, heights: [5, 8], tiled: 1 },
    [even, uneven, tall] = [{}, { uneven: 1 }, { tall: { share: 0.1, heights: [14, 18], walls: [0xc9bda4] } }].map(own =>
      build({ ...town, ...own }),
    );
  assert.ok(uneven.faces < even.faces * 0.98, 'houses stand apart in some quarters');
  assert.ok(topOf(uneven) > topOf(even));
  assert.ok(topOf(tall) > topOf(even) + 5 && topOf(tall) < topOf(even) + 14);
  assert.deepEqual(build(town).position, build({ ...town, uneven: 0 }).position);
});

test('domes over a plan stand on its middle, along its first side, as wide as its narrower one', () => {
  const { x, z, size, height, turn, stone } = domesOver([[10, 20], [40, 20], [40, 40], [10, 40]], { share: 0.8, stone: 0xc9b79a }); // prettier-ignore
  assert.deepEqual([x, z, size, height, stone], [25, 30, 20, 16, 0xc9b79a]);
  assert.equal(Math.abs(turn), 0);
  assert.equal(domesOver([[0, 0], [4, 0], [4, 4], [0, 4]]).size, 9); // prettier-ignore
});
