import assert from 'node:assert/strict';
import test from 'node:test';
import { createDistrictCondition, sampleDistrictFire } from '../runtime/index.js';

const openings = { arch: { width: 2, height: 2.5 }, alley: { width: 1.3 } };
const phases = [
  {
    at: 4,
    occupancy: 0.5,
    closed: ['arch'],
    pyres: [
      { x: 5, z: 1 },
      { x: 7, z: 2, delay: 9 },
    ],
  },
  { at: 12, occupancy: 0 },
  { at: 55 },
];

test('district occupancy preserves whole parties, ordinary routines and the original era', () => {
  const { sample, bindCrowd, isGateOpen, admits } = createDistrictCondition({ openings, phases });
  const local = {},
    travellers = {},
    visitors = {},
    independent = {};
  bindCrowd(local, 0);
  bindCrowd(travellers, 0.1, { id: 'arch', width: 2, height: 2.5 });
  bindCrowd(visitors, 0.5);
  const present = () => [local, travellers, visitors, independent].map(isGateOpen);
  assert.equal(admits('unknown', 1, 2), false);
  assert.equal(admits('alley', 1.3, 4), true);
  assert.equal(admits('alley', 1.31, 2), false);
  assert.equal(admits('arch', 1.3, 2.51), false);
  assert.equal(sample(12), true);
  assert.deepEqual(present(), [false, false, false, true]);
  assert.equal(sample(15), false);
  sample(4);
  assert.deepEqual(present(), [true, false, false, true]);
  assert.equal(admits('arch', 0.1, 1), false);
  sample(55);
  assert.deepEqual(present(), [true, true, true, true]);
  sample(20);
  sample(-1);
  assert.deepEqual(present(), [true, true, true, true]);
});

test('isolated pyres retain independent starts and cool across changes of occupancy', () => {
  const { plan, sites, sample } = createDistrictCondition({ openings, phases, wind: [0.7, 0] });
  assert.deepEqual(
    plan.map(p => p.start),
    [4, 13],
  );
  assert.equal(sites[1].x, 7);
  const plumes = t => {
    sample(t);
    return plan.map(p => sampleDistrictFire(p, t, {}).smoke);
  };
  const peak = plumes(18);
  assert.deepEqual(peak, [1, 1]);
  assert.deepEqual(plumes(60), [0, 0]);
  assert.deepEqual(plumes(7), [1, 0]);
  assert.deepEqual(plumes(0), [0, 0]);
  assert.deepEqual(plumes(18), peak);
});

test('reject invalid schedules and envelopes at setup', () => {
  for (const bad of [
    [{ at: 1 }, { at: 1 }],
    [{ at: 0, occupancy: 1.1 }],
    [{ at: 0, closed: ['yard'] }],
    [{ at: 0, pyres: [{ x: 2, z: 1, delay: -1 }] }],
  ])
    assert.throws(() => createDistrictCondition({ openings, phases: bad }), RangeError);
  const district = createDistrictCondition({ openings });
  assert.throws(() => district.bindCrowd({}, 1), RangeError);
  assert.throws(() => district.bindCrowd({}, 0, { id: 'arch', width: -1, height: 2 }), RangeError);
});
