// The pavements of a map's roads as ways: along the kerbs, over the mouths of side roads and the crossings, on to the paths; and what no way joins is told apart.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createFootRoutes, footNet, waysApart } from '../motion/towns/foot-net.js';
import { roadsideWays } from '../motion/towns/roadside-ways.js';

const kind = { walk: { width: 2 } },
  north = [{ line: [[40, 0], [0, 0]], kind }, { line: [[90, 0], [50, 0]], kind }], // prettier-ignore
  south = { line: [[0, 6], [45, 6.05], [90, 6]], kind }; // prettier-ignore

test('one walks along the pavements, over the mouth of a side road and over the road at its crossing', () => {
  const ways = roadsideWays({ sides: [...north, south], crossings: [{ x: 20, z: 3, over: [0, 1], half: 3 }] }),
    { nearest, route } = createFootRoutes(footNet(ways));
  const [from, to] = [nearest(88, -1), nearest(88, 7)];
  assert.ok(from.off < 0.2 && to.off < 0.2, 'a walk lies behind each kerb, on the side of the land');
  assert.ok(route(from, to), 'the other side is come to');
  assert.equal(waysApart(ways).length, 1);
});

test('a path that ends close by is joined, an island has no way, and what nothing joins is a part of its own', () => {
  const paths = [{ line: [[60, 40], [60, 12]] }, { line: [[60, 90], [60, 60]] }], // prettier-ignore
    ways = roadsideWays({ sides: [...north, south, { line: [[0, 3], [90, 3]], kind, isIsland: true }], paths }), // prettier-ignore
    parts = waysApart(ways);
  assert.equal(parts.length, 2, 'without a crossing each side is alone');
  assert.ok(parts[0].long >= parts[1].long);
  assert.ok(
    ways.some(({ line }) => line.some(([x, z]) => x === 60 && z === 12)),
    'from the end of the path',
  );
  assert.ok(!ways.some(({ line }) => line.some(([, z]) => z > 1 && z < 5)));
});
