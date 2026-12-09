import assert from 'node:assert/strict';
import test from 'node:test';
import { COMPANY_FLIGHT_DEFAULTS, createCompanyFlight, rideCameraRows } from '../motion/company-flight.js';

function sampleFlight() {
  return createCompanyFlight({
    ways: [
      {
        start: 0,
        points: [
          [0, 30, -160],
          [0, 20, -60],
          [0, 14, 0],
          [-50, 12, 0],
          [-90, 10.5, 0],
        ],
      },
      {
        start: 0.4,
        points: [
          [5, 30, -160],
          [5, 20, -60],
          [5, 14, 0],
          [-50, 12, 5],
          [-96, 10.5, 5],
        ],
      },
    ],
    out: [
      [-40, 44, -30],
      [10, 64, -280],
    ],
  });
}

test('createCompanyFlight evaluates cruise, bank, skim, rest, dismount, leap, leave and gone phases', () => {
  assert.ok(Object.isFrozen(COMPANY_FLIGHT_DEFAULTS));
  const flight = sampleFlight();
  assert.equal(flight.count, 2);

  const l0 = flight.landing(0);
  const l1 = flight.landing(1);
  assert.equal(l0.x, -90);
  assert.equal(l0.y, 10.5);
  assert.equal(l0.z, 0);
  assert.ok(l1.t > l0.t, 'second staggered flier lands later');

  const pose = {};
  // Approach cruise
  flight.poseAt(0, 2, pose);
  assert.equal(pose.seated, true);
  assert.equal(pose.gone, false);
  assert.equal(pose.beat, COMPANY_FLIGHT_DEFAULTS.cruiseBeat);

  // Near the 90-degree corner, flier banks
  flight.poseAt(0, 6.0, pose);
  assert.ok(Math.abs(pose.rz) > 0.1, `expected bank into turn, got ${pose.rz}`);

  // Touchdown rest (still seated before dismount, then dismounted)
  flight.poseAt(0, l0.t + 0.2, pose);
  assert.equal(pose.seated, true);
  assert.equal(pose.beat, COMPANY_FLIGHT_DEFAULTS.restBeat);
  assert.ok(Math.abs(pose.x - l0.x) < 1e-6 && Math.abs(pose.y - l0.y) < 1e-6);

  flight.poseAt(0, l0.t + COMPANY_FLIGHT_DEFAULTS.dismount + 0.2, pose);
  assert.equal(pose.seated, false);
  assert.equal(pose.beat, COMPANY_FLIGHT_DEFAULTS.restBeat);

  // Leap climb
  flight.poseAt(0, l0.t + COMPANY_FLIGHT_DEFAULTS.rest + 1.0, pose);
  assert.equal(pose.seated, false);
  assert.equal(pose.beat, COMPANY_FLIGHT_DEFAULTS.leapBeat);
  assert.ok(pose.y > l0.y + 8, 'flier climbs during leap');

  // Departure wheeling onto out path
  flight.poseAt(0, l0.t + COMPANY_FLIGHT_DEFAULTS.rest + COMPANY_FLIGHT_DEFAULTS.leap + 0.8, pose);
  assert.equal(pose.beat, COMPANY_FLIGHT_DEFAULTS.outBeat);
  assert.equal(pose.gone, false);
  assert.ok(Math.abs(pose.rz) > 0.05, 'flier banks while wheeling onto departure route');

  // Gone past end of departure path
  flight.poseAt(0, l0.t + 60, pose);
  assert.equal(pose.gone, true);
});

test('rideCameraRows and flight.rideCamera generate consistent keyframe rows', () => {
  const flight = sampleFlight();
  const rows = flight.rideCamera(0, 2, 4, { step: 0.5, back: 5, up: 2, ahead: 20, down: 1, lens: 44 });
  assert.equal(rows.length, 5);
  assert.equal(rows[0][0], 2);
  assert.equal(rows[0][7], 1, 'first row cuts');
  assert.equal(rows[1][7], 0, 'subsequent rows blend');
  assert.equal(rows[0][8], 44);
  const direct = rideCameraRows((t, out) => flight.poseAt(0, t, out), 2, 4, { step: 0.5, back: 5, up: 2, ahead: 20, down: 1, lens: 44 });
  assert.deepEqual(rows, direct);
});

test('poseAt reuses caller pose without mutating or allocating per-frame route data', () => {
  const flight = sampleFlight();
  const pose = { x: 0, y: 0, z: 0, ry: 0, rx: 0, rz: 0, beat: 0, seated: false, gone: false };
  const origMap = Array.prototype.map;
  const origSlice = Array.prototype.slice;
  Array.prototype.map = () => {
    throw new Error('unexpected Array.map in poseAt');
  };
  Array.prototype.slice = () => {
    throw new Error('unexpected Array.slice in poseAt');
  };
  try {
    for (let t = 0; t <= 40; t += 0.5) {
      const ret = flight.poseAt(0, t, pose);
      assert.equal(ret, pose);
    }
  } finally {
    Array.prototype.map = origMap;
    Array.prototype.slice = origSlice;
  }
});
