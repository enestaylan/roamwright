import assert from 'node:assert/strict';
import test from 'node:test';
import { sandDriftShape, sandStreets, streetDrifts } from '../geometry/towns/street-sand.js';
import { paintTown } from '../geometry/towns/town-ground.js';
import { HOUSE, LANE, SQUARE, STREET, layTown } from '../geometry/towns/town-plan.js';
import { townLots } from '../geometry/towns/town-lots.js';
import { mulberry32 } from '../math/numbers/random.js';

const town = {
  margin: 6,
  kept: [{ id: 'court', u: 30, v: 70, w: 20, d: 16, paved: true }],
  squares: [{ id: 'market', u: -20, v: 60, w: 20, d: 18 }],
  streets: [
    {
      id: 'high',
      w: 8,
      pts: [
        [0, 6],
        [0, 114],
      ],
    },
    {
      id: 'cross',
      w: 5,
      pts: [
        [-64, 40],
        [64, 40],
      ],
    },
  ],
  districts: [{ id: 'home', u0: -64, u1: 64, v0: 6, v1: 114, lanes: 8, alleys: 6, lane: 4 }],
};
const plan = layTown({ half: 70, depth: 120, inland: true, town }, mulberry32(4));
const lots = townLots(plan, mulberry32(5)).filter(lot => !lot.open); // stamps the houses into the plan
const atlas = () => paintTown(plan, null, []).data;

test('the sand sheet lowers paving and earth together, by its depth, and only where asked', () => {
  const bare = atlas();
  const still = atlas();
  assert.equal(sandStreets(plan, still, { sheet: 0, open: 0, kept: 0, wallDepth: 0 }), 0);
  assert.deepEqual(still, bare, 'no depth asked, no texel changed');

  const data = atlas();
  const covered = sandStreets(plan, data);
  assert.ok(covered > 1000);
  let street = 0;
  let deepest = 0;
  for (let i = 0; i < plan.nu * plan.nv; i++) {
    const k = i * 4;
    assert.equal(data[k + 2], bare[k + 2], 'lamplight untouched');
    assert.equal(data[k + 3], bare[k + 3], 'the walls untouched');
    if (!bare[k + 3]) continue;
    const s = 1 - (data[k] + data[k + 1]) / 255;
    assert.ok(s > -0.01 && s <= 1.01);
    if (data[k] !== bare[k] && bare[k] > 0) {
      // R and G are scaled by the same factor, so the shortfall is the depth to within rounding
      const scale = data[k] / bare[k];
      assert.ok(Math.abs(scale - (1 - s)) < 0.02, `texel ${i}: R scaled ${scale}, shortfall ${s}`);
    }
    const c = plan.cells[i];
    if (c === STREET || c === LANE || c === SQUARE) {
      street++;
      assert.ok(s > 0.6, 'every street, lane and square texel is under sand, across the whole width');
    }
    deepest = Math.max(deepest, s);
  }
  assert.ok(street > 500);
  assert.ok(deepest > 0.95, 'the sand banks deeper toward the walls');
});

test('the sand banks deeper toward a house wall than in the middle of the way', () => {
  const data = atlas();
  sandStreets(plan, data, { sheet: 0.5, open: 0, wallDepth: 1, wallReach: 4 });
  const depthAt = i => 1 - (data[i * 4] + data[i * 4 + 1]) / 255;
  let beside = 0;
  let besideN = 0;
  let away = 0;
  let awayN = 0;
  for (let j = 2; j < plan.nv - 2; j++) {
    for (let i = 2; i < plan.nu - 2; i++) {
      const k = j * plan.nu + i;
      if (plan.cells[k] !== STREET && plan.cells[k] !== LANE) continue;
      const nextToHouse = [k - 1, k + 1, k - plan.nu, k + plan.nu].some(q => plan.cells[q] === HOUSE);
      const ring = [];
      for (let b = -5; b <= 5; b++) for (let a = -5; a <= 5; a++) ring.push(plan.cells[k + b * plan.nu + a]);
      if (nextToHouse) {
        beside += depthAt(k);
        besideN++;
      } else if (!ring.includes(HOUSE) && !ring.includes(5)) {
        away += depthAt(k);
        awayN++;
      }
    }
  }
  assert.ok(besideN > 50 && awayN > 10);
  assert.ok(beside / besideN > away / awayN + 0.2, `beside ${beside / besideN}, away ${away / awayN}`);
});

test('drifts bank along sanded wall feet, face the way, and stop at the cap', () => {
  const drifts = streetDrifts(plan, lots, mulberry32(9));
  assert.ok(drifts.length > 40, `${drifts.length} drifts`);
  assert.deepEqual(streetDrifts(plan, lots, mulberry32(9)), drifts, 'the same stream gives the same drifts');
  assert.ok(drifts.some(d => d.doorstep));
  for (const d of drifts) {
    assert.ok(Math.abs(Math.hypot(d.nu, d.nv) - 1) < 1e-9);
    assert.ok(d.length > 0 && d.length <= 7 && d.reach >= 1 && d.reach <= 2.4 && d.height >= 0.2 && d.height <= 0.75);
    const c = plan.at(d.u + d.nu * 0.9, d.v + d.nv * 0.9);
    assert.ok(c === STREET || c === LANE || c === SQUARE, 'a drift spreads out over the sanded way');
    assert.equal(plan.at(d.u - d.nu * 1.2, d.v - d.nv * 1.2), HOUSE, 'its back is against the house');
  }
  assert.equal(streetDrifts(plan, lots, mulberry32(9), { max: 25 }).length, 25);
  assert.equal(streetDrifts(plan, [], mulberry32(9)).length, 0);
});

test('the unit drift is one cached shape, white, standing at the wall and sinking at its toe', () => {
  const shape = sandDriftShape();
  assert.equal(sandDriftShape(), shape);
  const position = shape.attributes.position;
  assert.ok(position.count >= 10 && position.count <= 20);
  assert.ok(shape.attributes.color.array.every(c => c === 1));
  shape.computeBoundingBox();
  const { min, max } = shape.boundingBox;
  assert.ok(Math.abs(max.y - 1) < 1e-6 && min.y < 0 && min.y > -0.1);
  assert.ok(Math.abs(min.x + 0.5) < 1e-6 && Math.abs(max.x - 0.5) < 1e-6 && min.z === 0 && Math.abs(max.z - 1) < 1e-6);
  const normal = shape.attributes.normal;
  for (let i = 0; i < normal.count; i++) assert.ok(normal.getY(i) > 0, 'every face looks up');
});
