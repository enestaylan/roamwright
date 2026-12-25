/** A blade pieced from shards is as long and as broad as it is told, runs to a point, and is mottled the same way each time. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { piecedBlade } from '../geometry/props/pieced-blade.js';

const made = told => {
    const into = new GeometryBuilder();
    const { tip } = piecedBlade(into, { long: 1.2, wide: 0.08, pieces: 20, tones: [0x808080, 0x101010], seed: 5, ...told });
    return { p: Array.from(into.p), tip };
  },
  reach = (p, axis, keep = () => true) => {
    const along = [];
    for (let i = 0; i < p.length; i += 3) if (keep(p[i + 2])) along.push(p[i + axis]);
    return Math.max(...along) - Math.min(...along);
  };

test('it goes from its joint to its tip, and no farther', () => {
  const { p, tip } = made();
  assert.ok(Math.abs(reach(p, 2) - 1.2) < 1e-4);
  assert.ok(Math.abs(tip.at.elements[14] - 1.2) < 1e-6);
});

test('it is broad at the hilt and narrow at the point', () => {
  const { p } = made({ uneven: 0 }),
    hilt = reach(p, 1, z => z < 0.05),
    point = reach(p, 1, z => z > 1.19);
  assert.ok(hilt > 0.07 && hilt <= 0.0801, `${hilt}`);
  assert.ok(point < hilt * 0.6, `${point}`);
});

test('one seed gives one blade, another a different one, and flecks lie on it', () => {
  assert.deepEqual(made().p, made().p);
  assert.notDeepEqual(made().p, made({ seed: 6 }).p);
  assert.ok(made({ flecks: 10 }).p.length > made().p.length);
});
