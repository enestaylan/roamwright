import assert from 'node:assert/strict';
import test from 'node:test';
import { COMPANY_FLIGHT_DEFAULTS, createCompanyFlight, rideCameraRows } from '../motion/animals/company-flight.js';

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

test('a sloping landing fits the timed path without changing the approach clock or departure', () => {
  const points = [
    [0, 10, -90],
    [0, 2, -20],
    [0, 1, 0],
  ];
  const touchdown = { y: 2, dx: 0.1, dz: -0.2, rx: 0.05, rz: -0.2, turn: 0.1, lift: 0.4 };
  const route = createCompanyFlight({ ways: [{ points }, { points, touchdown }], flare: 2 });
  const { t } = route.landing(0);
  assert.deepEqual(route.landing(1), { t, x: 0.1, y: 2, z: -0.2 });
  for (const time of [t - 3, t + 5]) assert.deepEqual(route.poseAt(1, time, {}), route.poseAt(0, time, {}));
  const rest = route.poseAt(1, t + 0.5, {});
  assert.deepEqual([rest.rx, rest.ry, rest.rz, rest.y], [0.05, 0.1, -0.2, 2]);
  const jump = route.poseAt(1, t + 2.64, {});
  assert.ok(jump.y > rest.y && Math.abs(jump.rx - rest.rx) < 0.02);
  assert.ok(route.poseAt(1, t - 1, {}).y - route.poseAt(0, t - 1, {}).y > 0.88);
  assert.deepEqual(route.poseAt(1, t + 2.64, {}), jump);
});

test('a high approach clears earlier landings without moving the clock, surface fit or launch', () => {
  const points = [
    [0, 1, -90],
    [0, 1, 0],
  ];
  const touchdown = { y: 2, rx: 0.12, turn: 0.2, lift: 0.5 };
  const approach = {
    height: 6,
    rise: 1,
    hold: 0.5,
    descent: 1.5,
    yaw: { radians: 0.15, start: 2, full: 1.5, recover: 0.5 },
    pitch: { radians: -0.08, start: 1, full: 0.5, recover: 0.2 },
  };
  const flight = createCompanyFlight({
    ways: [
      { points, touchdown },
      { points, touchdown: { ...touchdown, approach } },
    ],
    speed: 20,
    skim: 10,
  });
  const { t } = flight.landing(0);
  assert.equal(t, 5);
  assert.deepEqual(flight.landing(1), flight.landing(0));
  const pose = (until, i = 1) => flight.poseAt(i, t - until, {});
  for (const until of [4, 3, 0, -0.2, -3, -6]) assert.deepEqual(pose(until), pose(until, 0));
  for (const until of [2.5, 1.7, 1, 0.3]) {
    const high = pose(until),
      normal = pose(until, 0);
    assert.deepEqual({ ...high, y: normal.y, ry: normal.ry, rx: normal.rx }, normal);
  }
  assert.equal(pose(2.5).y, 4.5);
  assert.equal(pose(1.7).y, 8);
  assert.equal(pose(0.75).y, 5);
  assert.equal(pose(1).ry, 0.15);
  assert.equal(pose(0.4).rx, pose(0.4, 0).rx - 0.08);
  // Both position and velocity meet at each join, even on out-of-order seeks.
  for (const until of [3, 2, 1.5, 0.5, 0.2, 0]) {
    const dt = 1e-5;
    for (const key of ['y', 'ry', 'rx']) {
      const left = pose(until + dt)[key],
        centre = pose(until)[key],
        right = pose(until - dt)[key];
      assert.ok(Math.abs(left + right - 2 * centre) / dt < 0.001, key + ' at ' + until);
    }
  }
});

test('curl tracks approach and launch even when a pose is reused across a seek', () => {
  const points = [
    [0, 1, -90],
    [0, 1, 0],
  ];
  const approach = { height: 4, rise: 0.5, hold: 0.5, descent: 1, tail: { curvature: 0.5, start: 1, full: 0.5, release: 1 } };
  const flight = createCompanyFlight({ ways: [{ points, touchdown: { y: 1, approach } }, { points }], speed: 20, skim: 10, rest: 2 });
  const pose = {};
  for (const [time, curl] of [
    [4, 0],
    [4.25, 0.25],
    [4.5, 0.5],
    [7, 0.5],
    [7.5, 0.25],
    [8, 0],
    [5, 0.5],
  ])
    assert.equal(flight.poseAt(0, time, pose).curl, curl);
  assert.equal(flight.poseAt(1, 5, pose).curl, 0);
});
