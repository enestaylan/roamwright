import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ICE_FLOE_DEFAULTS,
  buildFreezingSheet,
  buildIceFloes,
  freezeShareAt,
  planFreezingWater,
  planIceFloes,
} from '../geometry/land/ice-floes.js';
import { mulberry32 } from '../math/numbers/random.js';

// A builder that keeps every vertex it is given.
function keeper() {
  const v = [];
  return { v, raw: (x, y, z, nx, ny, nz) => v.push({ x, y, z, nx, ny, nz }) };
}
// A river 20 m wide along z = 0 from x = 0 to 400: a floe there stands at most 8 m from its line and no wider than 8 m.
const onRiver = random => {
  const x = random() * 400,
    across = (random() - 0.5) * 16;
  return [x, across, 9 - Math.abs(across)];
};

test('floes lie on the water they are given, never one on another', () => {
  const floes = planIceFloes({ count: 200, place: onRiver, size: [1, 5], random: mulberry32(3) });
  assert.ok(floes.length > 60, `${floes.length} floes`);
  for (const f of floes) assert.ok(f.r >= 0.6 && f.r <= 5 && Math.abs(f.z) + f.r <= 9 + 1e-9, 'each within the river');
  for (let i = 0; i < floes.length; i++)
    for (let j = i + 1; j < floes.length; j++) {
      const a = floes[i],
        b = floes[j];
      assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= a.r + b.r, 'none overlaps another');
    }
  const small = floes.filter(f => f.r < 3).length;
  assert.ok(small > floes.length / 2, 'the small outnumber the large');
});

test('floes planned a slice at a time among those before are the floes planned at once', () => {
  const whole = planIceFloes({ count: 200, place: onRiver, size: [1, 5], random: mulberry32(3) }),
    random = mulberry32(3),
    sliced = [];
  for (let k = 0; k < 4; k++) sliced.push(...planIceFloes({ count: 50, place: onRiver, size: [1, 5], random, among: sliced }));
  assert.deepEqual(sliced, whole);
});

test('a floe is a slab on the water: its top over it, its sides on under it, the same each time', () => {
  const floes = planIceFloes({ count: 30, place: onRiver, random: mulberry32(5) }),
    a = keeper(),
    b = keeper(),
    level = x => 4 - x * 0.01;
  const triangles = buildIceFloes(a, floes, { level });
  buildIceFloes(b, floes, { level });
  assert.deepEqual(a.v, b.v);
  assert.equal(a.v.length, triangles * 3);
  for (const f of floes) {
    const mine = a.v.filter(p => Math.hypot(p.x - f.x, p.z - f.z) <= f.r * 1.2 + 1e-6),
      water = level(f.x),
      top = Math.max(...mine.map(p => p.y)),
      foot = Math.min(...mine.map(p => p.y));
    assert.ok(
      top > water && top <= water + ICE_FLOE_DEFAULTS.freeboard + ICE_FLOE_DEFAULTS.crown + 1e-6,
      'its top stands just over the water',
    );
    assert.ok(foot < water - 0.3, 'its sides run on under the water');
  }
  const up = a.v.filter(p => p.ny > 0.9).length;
  assert.ok(up > a.v.length * 0.3 && a.v.every(p => p.ny > -0.35), 'its faces look up and out, none down');
});

test('timed freezing still water progresses from open water through rim ice and floes to a sealed ice sheet', () => {
  assert.equal(freezeShareAt(0, { start: 5, duration: 20 }), 0);
  assert.equal(freezeShareAt(25, { start: 5, duration: 20 }), 1);
  assert.ok(freezeShareAt(15, { start: 5, duration: 20 }) > 0.4 && freezeShareAt(15, { start: 5, duration: 20 }) < 0.6);

  const plan = planFreezingWater({ center: [10, -5], radius: 16, radiusZ: 12, floeCount: 22, seed: 31 });
  assert.ok(plan.outline.length >= 24 && plan.floes.length > 8);

  const open = keeper();
  const r0 = buildFreezingSheet(open, plan, 0, { level: 3 });
  assert.equal(r0.triangles, 0);
  assert.equal(r0.sealed, false);

  const early = keeper();
  const rEarly = buildFreezingSheet(early, plan, 0.35, { level: 3 });
  const late = keeper();
  const rLate = buildFreezingSheet(late, plan, 0.78, { level: 3 });
  assert.ok(rEarly.triangles > 0 && rLate.activeFloes >= rEarly.activeFloes);
  assert.equal(rLate.sealed, false);

  const sealed = keeper();
  const rSealed = buildFreezingSheet(sealed, plan, 1, { level: 3 });
  assert.equal(rSealed.sealed, true);
  assert.ok(rSealed.triangles > 0);
  assert.ok(sealed.v.every(p => Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z) && p.ny > 0.8));
});
