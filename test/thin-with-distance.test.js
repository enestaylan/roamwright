import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Mesh, PerspectiveCamera } from 'three';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { plantWall } from '../geometry/props/plant-wall.js';
import { shareAt, thinWithDistance } from '../rendering/premises/thin-with-distance.js';

test('from afar fewer leaves are drawn, and they still lie over the whole wall', () => {
  const builder = new GeometryBuilder();
  plantWall(builder, { wide: 6, high: 3 });
  const geometry = builder.build(),
    { count, array } = geometry.getAttribute('position'),
    mesh = thinWithDistance(new Mesh(geometry)),
    from = metres => {
      const camera = new PerspectiveCamera();
      camera.position.set(0, 1.6, metres);
      camera.updateMatrixWorld();
      mesh.onBeforeRender(null, null, camera);
      return geometry.drawRange.count;
    };
  assert.equal(from(2), count);
  assert.ok(from(14) < count * 0.7 && from(14) > from(40) && from(40) < count * 0.36);
  assert.equal(from(40) % 3, 0);
  // each square of 1.5 m keeps its share
  const squares = new Map(),
    few = from(40);
  for (let i = 0; i < count; i++) {
    const at = `${Math.floor(array[i * 3] / 1.5)},${Math.floor(array[i * 3 + 1] / 1.5)}`,
      [all, kept] = squares.get(at) ?? [0, 0];
    squares.set(at, [all + 1, kept + (i < few ? 1 : 0)]);
  }
  for (const [at, [all, kept]] of squares) if (all > 500) assert.ok(kept / all > 0.2 && kept / all < 0.5, `${at}: ${kept / all}`);
  assert.equal(shareAt(0), 1);
});

test('unlimited reach leaves all the leaves and their shadows intact', () => {
  const builder = new GeometryBuilder();
  plantWall(builder, { wide: 1, high: 1 });
  const geometry = builder.build(),
    mesh = thinWithDistance(new Mesh(geometry), { whole: true }),
    camera = new PerspectiveCamera(),
    count = geometry.getAttribute('position').count;
  camera.position.z = 60;
  camera.updateMatrixWorld();
  mesh.onBeforeRender(null, null, camera);
  assert.ok(geometry.drawRange.count >= count);
  mesh.onBeforeShadow();
  assert.ok(geometry.drawRange.count >= count);
});
