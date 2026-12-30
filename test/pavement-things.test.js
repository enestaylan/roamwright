import assert from 'node:assert/strict';
import test from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { atCart } from '../geometry/towns/who-waits.js';
import { buildFitting } from '../geometry/towns/street-fittings.js';

const built = row => {
    const faces = new CityFaces();
    buildFitting(faces, { x: 0, y: 0, z: 0, ax: 1, az: 0, pick: 0.4, ...row });
    return faces.parts();
  },
  reach = ({ position }, axis) => {
    const own = position.filter((_, i) => i % 3 === axis);
    return [Math.min(...own), Math.max(...own)];
  };

test('a stone bench rises from its low end to its high one, in blocks with a joint between', () => {
  const bench = built({ kind: 'wedgeBench', long: 9, low: 0.4, high: 0.9, left: 0 }),
    [x0, x1] = reach(bench, 0),
    [, top] = reach(bench, 1);
  assert.ok(x1 - x0 > 8.95 && x1 - x0 <= 9 && Math.abs(top - 0.9) < 0.01);
  assert.ok(bench.position.every(Number.isFinite));
  // whichever way a face lies, light runs over its edges: some look neither up nor out but between
  let between = 0;
  for (let i = 0; i < bench.normal.length; i += 4) if (bench.normal[i + 1] > 40 && bench.normal[i + 1] < 110) between++;
  assert.ok(between > 100);
  assert.ok(built({ kind: 'wedgeBench', long: 9, left: 4 }).faces > bench.faces);
});

test('bags of refuse are as large as told', () => {
  const [, small] = reach(built({ kind: 'bags', count: 3 }), 1),
    [, large] = reach(built({ kind: 'bags', count: 3, size: 1.5 }), 1);
  assert.ok(Math.abs(large / small - 1.5) < 0.01);
});

test('a tree pit lies in its paving as that slopes', () => {
  assert.deepEqual(
    reach(built({ kind: 'pit', half: 0.8 }), 0).map(x => +x.toFixed(2)),
    [-0.87, 0.87],
  );
  const [, level] = reach(built({ kind: 'pit' }), 1),
    [, raised] = reach(built({ kind: 'pit', lean: [0.1, 0] }), 1);
  assert.ok(level < 0.1 && Math.abs(raised - level - 0.069) < 0.005);
});

test('a queue goes on behind those who buy at a cart, along its kerb', () => {
  const cart = { x: 4, z: 2, yaw: 0 },
    alone = atCart(cart),
    asked = atCart(cart, { queue: 5 });
  assert.equal(alone.length, 3);
  assert.ok(asked.length >= 8);
  for (const { x, z } of asked.slice(3)) assert.ok(x < 3.1 && x > -3 && z > 3);
});
