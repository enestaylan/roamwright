import assert from 'node:assert/strict';
import test from 'node:test';
import { planQuarter } from '../geometry/towns/city-quarter.js';
import { frontFlags } from '../geometry/towns/front-flags.js';
import { createFrontFlags } from '../rendering/towns/front-flags.js';

test('flags hang on fronts that have shops, below their eaves, and keep clear of what hangs there', () => {
  const { houses } = planQuarter({ seed: 7 }),
    rows = frontFlags(houses, { every: 20, kinds: ['striped', 'disc'] });
  assert.ok(rows.length > 4);
  for (const { y, ax, az, kind } of rows) assert.ok(y > 6 && Math.abs(Math.hypot(ax, az) - 1) < 1e-6 && ['striped', 'disc'].includes(kind));
  const [{ x, z }] = rows,
    beside = [{ line: [[x - 1, z], [x + 1, z]], up: [0, 40] }]; // prettier-ignore
  assert.ok(frontFlags(houses, { every: 20, beside }).every(row => Math.hypot(row.x - x, row.z - z) > 1));
});

test('all flags are one draw, whose cloths are told the time and the wind', () => {
  const flags = createFrontFlags([{ x: 0, y: 7, z: 0, ax: 0, az: 1 }, { x: 9, y: 7, z: 0, ax: 0, az: 1, kind: 'striped' }], { wind: [2, 1] }), // prettier-ignore
    { geometry, material } = flags.mesh,
    shader = { uniforms: {}, vertexShader: '#include <common>#include <beginnormal_vertex>#include <begin_vertex>', fragmentShader: '#include <common>#include <map_fragment>#include <emissivemap_fragment>' }; // prettier-ignore
  assert.ok(geometry.index.count / 3 < 700);
  assert.ok(geometry.attributes.position.array.every(Number.isFinite));
  material.onBeforeCompile(shader);
  flags.update(12.5);
  assert.equal(shader.uniforms.uFlagSeconds.value, 12.5);
  assert.deepEqual(shader.uniforms.uFlagWind.value.toArray(), [2, 1]);
  assert.match(shader.vertexShader, /clothAt/);
  assert.throws(() => createFrontFlags([{ x: 0, y: 7, z: 0, ax: 0, az: 1, kind: 'skull' }]), RangeError);
  flags.dispose();
});
