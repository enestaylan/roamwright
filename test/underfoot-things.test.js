import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { buildFitting } from '../geometry/towns/street-fittings.js';
import { strewUnderfoot } from '../geometry/towns/underfoot-things.js';

const heightAt = (x, z) => 5 + 0.1 * x - 0.05 * z,
  ways = [{ line: [[0, 0], [60, 0], [60, 40]], width: 6 }], // prettier-ignore
  squares = [[[-40, -40], [-10, -40], [-10, -10], [-40, -10]]]; // prettier-ignore

test('what lies underfoot lies on the ground, also on a slope', () => {
  const rows = strewUnderfoot({ ways, squares, heightAt, seed: 3 });
  assert.deepEqual([...new Set(rows.map(({ kind }) => kind))].sort(), ['gully', 'lid', 'litter']);
  for (const row of rows) {
    const faces = new CityFaces();
    buildFitting(faces, { ...row, y: heightAt(row.x, row.z), ax: Math.cos(row.yaw), az: -Math.sin(row.yaw), pick: 0.71 });
    const { position } = faces.parts();
    for (let i = 0; i < position.length; i += 3) {
      const over = position[i + 1] - heightAt(position[i], position[i + 2]);
      assert.ok(over > -0.002 && over < 0.09, `${row.kind}: ${over}`);
    }
  }
});

test('it is strewn as thick as asked, and nowhere where a place is taken', () => {
  const many = o => strewUnderfoot({ ways, squares, heightAt, seed: 3, ...o }).length;
  assert.ok(many({ litter: 1.5 }) > 1.7 * many({ litter: 3.2 }));
  assert.equal(many({ lids: 0, gullies: 0, litter: 0 }), 0);
  assert.equal(many({ isFree: () => false }), 0);
  assert.ok(strewUnderfoot({ ways: [], squares, heightAt, seed: 1 }).every(({ x, z }) => x > -40 && x < -10 && z > -40 && z < -10));
});
