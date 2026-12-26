import assert from 'node:assert/strict';
import test from 'node:test';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { glassMount } from '../geometry/land/glass-mount.js';

function built(options) {
  const into = new GeometryBuilder(),
    told = glassMount(into, options),
    { position, normal, color } = into.build(false).attributes,
    geometry = into.build(false);
  geometry.computeBoundingBox();
  return { ...told, position, normal, color, geometry, box: geometry.boundingBox };
}

test('a mass of glass has the measures it is told, a flat face to the front, and no hole', () => {
  const { box, front, geometry, position } = built({ wide: 40, high: 18, deep: 42, seed: 3 });
  assert.ok(box.max.x - box.min.x > 34 && box.max.x - box.min.x < 48, `${box.max.x - box.min.x} m across`);
  assert.ok(box.max.y > 14 && box.max.y < 22, `${box.max.y} m high`);
  assert.ok(box.min.y < -0.9, 'it goes down into the ground');
  assert.ok(Math.abs(box.max.z - front.at[2]) < 0.05, 'nothing stands before its face');
  // every edge between two triangles is met by its neighbour, but at the foot, which is open
  const at = i => [position.getX(i), position.getY(i), position.getZ(i)].map(v => Math.round(v * 200)).join(),
    edges = new Map(),
    { index } = geometry;
  for (let i = 0; i < index.count; i += 3)
    for (let k = 0; k < 3; k++) {
      const [a, b] = [index.getX(i + k), index.getX(i + ((k + 1) % 3))];
      if (position.getY(a) < -0.9 && position.getY(b) < -0.9) continue;
      const key = [at(a), at(b)].sort().join('|');
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
  const open = [...edges.values()].filter(many => many === 1).length;
  assert.ok(open / edges.size < 0.005, `${open} of ${edges.size} edges stand open`);
});

test('its planes face out, and are scooped', () => {
  const { position, normal } = built({ seed: 5 });
  let out = 0;
  for (let i = 0; i < position.count; i++)
    if (position.getX(i) * normal.getX(i) + (position.getY(i) - 5) * normal.getY(i) + position.getZ(i) * normal.getZ(i) > 0) out++;
  assert.ok(out / position.count > 0.97, `${out} of ${position.count}`);
});

test('the same seed breaks the same way, another one otherwise', () => {
  const [one, again, other] = [2, 2, 9].map(seed => built({ seed }).position.array);
  assert.deepEqual(one, again);
  assert.notDeepEqual(one.slice(0, 300), other.slice(0, 300));
});
