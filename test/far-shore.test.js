import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildFarShore, placeOf } from '../geometry/towns/far-shore.js';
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
