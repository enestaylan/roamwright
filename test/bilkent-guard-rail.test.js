// The barrier follows the finished kerb. The raw centre line cuts through the corner of the car park.
import assert from 'node:assert/strict';
import test from 'node:test';

import { CityFaces } from '../geometry/builder/city-surface.js';
import { guardRail } from '../geometry/towns/guard-rail.js';
import { nearestOnLine } from '../math/plane/along-line.js';
import { GUARD_RAIL } from '../examples/bilkent/data/dry-ground.js';
import { roadSheet } from '../examples/bilkent/outskirts.js';
import { KERB_WIDTH, roadAt } from '../examples/bilkent/road-looks.js';

test('the guard rail on 7. Cadde faces traffic, entirely outside the kerb and clear of both drives', () => {
  const { solids } = guardRail(new CityFaces(), GUARD_RAIL),
    [start] = GUARD_RAIL.line,
    edge = roadSheet().kerbs.find(line => nearestOnLine(line, ...start).away < 1);
  assert.ok(edge);
  assert.ok(solids.length >= 12);
  for (const { points } of solids) {
    for (const [back, front] of [
      [points[0], points[3]],
      [points[1], points[2]],
    ]) {
      const [x, z] = front,
        road = roadAt(x, z),
        gap = nearestOnLine(edge, x, z).away;
      assert.ok(gap > KERB_WIDTH && gap < 0.65, 'just behind the kerb');
      assert.ok(Math.hypot(x - road.x, z - road.z) > road.half, 'outside the road');
      assert.ok(nearestOnLine(edge, ...back).away > gap + 0.2, 'posts behind the beam');
    }
  }
});
