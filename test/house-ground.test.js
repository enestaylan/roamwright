// A closed house on ground that is laid later: a few heights before its walls and its door tell the ground beside it, and how far its steps go down.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HOUSE_GROUND, groundBySpots, groundSpots, onWall, outerWalls, stepsDrop } from '../geometry/premises/house-ground.js';
import { insidePolygon } from '../math/plane/polygon.js';

const outline = [[0, 0], [12, 0], [12, 8], [5, 8], [5, 5], [0, 5]], // prettier-ignore
  slope = (x, z) => 0.1 * x - 0.12 * z;

test('the walls run from left to right as one sees them, whichever way the outline goes', () => {
  for (const points of [outline, [...outline].reverse()])
    for (const wall of outerWalls(points)) {
      assert.ok(!insidePolygon(points, ...onWall(wall, wall.far / 2, 0.3)), 'out of the house');
      assert.ok(insidePolygon(points, ...onWall(wall, wall.far / 2, -0.3)));
    }
});

test('the heights at a few places tell the ground beside every wall and before the door', () => {
  const walls = outerWalls(outline),
    door = { wall: walls[2], u: 3 },
    spots = groundSpots(walls, door),
    { groundAt, before, lowest } = groundBySpots(
      spots.map(([x, z]) => slope(x, z)),
      walls,
    );
  assert.ok(spots.length < 60);
  for (const wall of walls)
    for (const share of [0.4, 0.55]) {
      const [x, z] = onWall(wall, wall.far * share, HOUSE_GROUND.before);
      assert.ok(Math.abs(groundAt(x, z) - slope(x, z)) < 0.01);
    }
  for (const out of [0.3, 1, 2.75]) assert.ok(Math.abs(before(out) - slope(...onWall(door.wall, door.u, out))) < 0.01);
  assert.ok(Math.abs(lowest - Math.min(...spots.slice(0, -HOUSE_GROUND.count).map(([x, z]) => slope(x, z)))) < 1e-9);
});

test('steps go down to where they end, not to the ground at the door', () => {
  const level = stepsDrop(() => 0, 0.6, 1.5),
    falling = stepsDrop(out => -0.3 * out, 0.6, 1.5);
  assert.ok(Math.abs(level - 0.6) < 1e-9);
  assert.ok(falling > 0.6 + 0.3 * 1.5, `${falling} m`);
  assert.equal(
    stepsDrop(out => -9 * out, 0.6, 1.5),
    2.4,
  );
});
