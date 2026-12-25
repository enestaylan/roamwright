import assert from 'node:assert/strict';
import test from 'node:test';
import { MESA_CAP, buildMesaCap, buildMesaCliff } from '../geometry/land/strata-mesa.js';

const mesa = { x: 40, z: -12, r: 20 };
const level = 9;

test('a mesa cap lies at its level, inside its rim, facing up', () => {
  const cap = buildMesaCap(mesa, level);
  const p = cap.p,
    n = cap.n;
  assert.ok(p.length > 0 && p.length % 9 === 0, 'whole triangles');
  for (let i = 0; i < p.length; i += 3) {
    assert.ok(Math.abs(p[i + 1] - (level + 0.12)) <= MESA_CAP.relief + 1e-6, 'within its relief of the level');
    assert.ok(Math.hypot(p[i] - mesa.x, p[i + 2] - mesa.z) <= mesa.r + 1e-6, 'inside the outline');
    assert.ok(n[i + 1] > 0.9, 'lit from above');
  }
});

test("a mesa cap's rim meets its cliff's top ledge", () => {
  const ground = (x, z) => (Math.hypot(x - mesa.x, z - mesa.z) < mesa.r * 0.75 ? level : 0);
  const cliff = buildMesaCliff(mesa, ground).p,
    cap = buildMesaCap(mesa, level).p;
  const top = y => Math.abs(y - (level + 0.12)) < 1e-4;
  const rimOf = p => {
    const out = new Set();
    for (let i = 0; i < p.length; i += 3) if (top(p[i + 1])) out.add(`${p[i].toFixed(3)},${p[i + 2].toFixed(3)}`);
    return out;
  };
  const cliffTop = rimOf(cliff);
  let shared = 0;
  for (const key of rimOf(cap)) if (cliffTop.has(key)) shared++;
  assert.ok(shared >= 72, `the cap's rim points are the ledge's (${shared} shared)`);
});

test('a mesa cap is the same for the same mesa', () => {
  assert.deepEqual(Array.from(buildMesaCap(mesa, level).p), Array.from(buildMesaCap(mesa, level).p));
});
