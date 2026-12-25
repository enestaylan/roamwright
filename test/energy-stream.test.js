import assert from 'node:assert/strict';
import test from 'node:test';
import { createEnergyStreamPool } from '../rendering/effects/energy-stream.js';

test('stream uses the moving interval of a path and reuses the same buffers after release', () => {
  const pool = createEnergyStreamPool({ capacity: 1, segments: 4 });
  const ribbon = pool.acquire();
  const mesh = pool.group.children[0];
  const position = mesh.geometry.getAttribute('position');
  assert.equal(mesh.visible, false);
  assert.equal(pool.acquire(), null);
  const sample = (u, out) => out.set(8 * u, u * u, 0);
  ribbon.update(sample, 0.25, 0.75, 0.1, 1);
  assert.equal(mesh.visible, true);
  assert.equal(position.getX(0), 2);
  assert.equal(position.getX(9), 6);
  assert.equal(mesh.geometry.index.count, 24);
  assert.ok(mesh.geometry.getAttribute('tangent').getX(9) > 0);
  ribbon.update(sample, 1, 1, 0.1, 2);
  assert.equal(mesh.visible, false);
  ribbon.release();
  assert.equal(pool.acquire(), ribbon);
  assert.equal(mesh.geometry.getAttribute('position'), position);
  pool.dispose();
});
