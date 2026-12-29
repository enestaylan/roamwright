import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLineTraffic } from '../motion/towns/line-traffic.js';

const OVER = [[0, 0], [300, 0], [300, 200]]; // prettier-ignore

test('vehicles go along their line one behind the other, and none runs into the next', () => {
  const traffic = createLineTraffic({ lines: [{ line: OVER, out: 3, kinds: ['saloon', 'taxi'], every: 5, pace: 10 }], seed: 2 }),
    place = {};
  assert.ok(traffic.vehicles.length > 7);
  for (let t = 0; t < 120; t += 0.7) {
    traffic.update(0.7, t);
    const fronts = traffic.vehicles.map(({ s, kind }) => [s, kind.length]).sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < fronts.length; i++)
      assert.ok(fronts[i][0] - fronts[i][1] > fronts[i - 1][0], `${t} s: ${fronts[i]} on ${fronts[i - 1]}`);
  }
  const [one] = traffic.vehicles;
  one.s = 350; // past the bend
  assert.deepEqual([traffic.behind(one, 0, place).x, place.z, place.dx, place.dz], [300, 50, 0, 1]);
  assert.equal(traffic.behind(one, 60, place).x, 290);
});

test('a tram stands at its stops, brakes before them and moves without a leap', () => {
  const traffic = createLineTraffic({ lines: [{ line: OVER, kinds: ['tram'], every: 1000, stops: [120], stay: 10 }] }),
    [tram] = traffic.vehicles;
  let last = null,
    stood = 0,
    braked = false;
  for (let t = 0; t < 80; t += 0.1) {
    tram.late = 0;
    traffic.update(0.1, t);
    if (last !== null && tram.s >= last) assert.ok(tram.s - last < 1.2, `${tram.s - last} m in a tenth of a second`);
    if (Math.abs(tram.s - 120) < 0.05 && tram.v < 0.05) stood += 0.1;
    braked ||= tram.braking && tram.v > 1;
    last = tram.s;
  }
  assert.ok(stood > 9.5 && stood < 11.5, `${stood} s`);
  assert.ok(braked);
  assert.deepEqual(traffic.names, ['tramEnd', 'tramMiddle']);
  assert.throws(() => createLineTraffic({ lines: [{ line: OVER, kinds: ['tramEnd'] }] }), RangeError);
});
