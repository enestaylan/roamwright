import assert from 'node:assert/strict';
import test from 'node:test';
import { createGuidedGroup } from '../motion/towns/guided-group.js';
import { keptBefore } from '../motion/towns/kept-free.js';
import { beforeGuide } from '../motion/towns/place-spots.js';

const DT = 1 / 30,
  TOUR = {
    ways: [{ line: [[0, 0], [30, 0], [30, 24]], width: 4 }], // prettier-ignore
    stops: [
      { x: 0, z: 4, yaw: Math.PI },
      { x: 34, z: 24, yaw: -Math.PI / 2 },
    ],
    ...{ guide: 'steward', count: 7, heightAt: () => 0, minutes: [0.2, 0.3], seed: 2 },
  };
const apart = (a, b) => Math.hypot(a.ax - b.ax, a.az - b.az);
function nearest(figures) {
  let least = Infinity;
  figures.forEach((one, i) => figures.slice(0, i).forEach(other => (least = Math.min(least, apart(one, other)))));
  return least;
}

test('those who listen stand in a bow, each clear of the next, with their faces to the guide', () => {
  const {
    spots: [guide, ...others],
    rest,
  } = beforeGuide({ x: 5, z: 6, yaw: 0.8, count: 9 });
  assert.equal(rest, 'wait');
  others.forEach(({ x, z, yaw }, i) => {
    const [dx, dz] = [guide.x - x, guide.z - z];
    assert.ok(Math.cos(Math.atan2(dx, dz) - yaw) > 0.95);
    assert.ok(-dx * Math.sin(0.8) - dz * Math.cos(0.8) > 0.3, 'before the guide, not beside or behind');
    for (const other of others.slice(0, i)) assert.ok(Math.hypot(other.x - x, other.z - z) > 0.6);
  });
});

test('a guide takes the whole group from stop to stop, and nobody goes through another', () => {
  const tour = createGuidedGroup(TOUR),
    [lead, ...others] = tour.figures,
    been = new Set();
  for (const figure of tour.figures) figure.out = 1;
  let least = Infinity,
    wasGoing = false;
  for (let i = 0; i < 260 / DT; i++) {
    tour.update(DT);
    least = Math.min(least, nearest(tour.figures));
    const { stop, isGoing } = tour.told();
    if (isGoing) wasGoing = true;
    if (isGoing || lead.at !== 'teach') continue;
    assert.ok(Math.hypot(lead.ax - TOUR.stops[stop].x, lead.az - TOUR.stops[stop].z) < 0.05);
    if (others.every(one => apart(one, lead) < 3.4 && one.speed === 0)) been.add(stop);
  }
  assert.ok(wasGoing);
  assert.equal(been.size, 2);
  assert.ok(least > 0.36, `${least} m between two of them`);
});

test('a tour listens outside the opening view until the whole group may cross it', () => {
  const first = TOUR.stops[createGuidedGroup(TOUR).told().stop],
    eye = [first.x, 1.7, first.z],
    free = keptBefore({ eye, look: [first.x, 1, first.z + 4] }),
    tour = createGuidedGroup({ ...TOUR, free, minutes: [0, 0] });
  free.begin();
  tour.update(8);
  assert.ok(!tour.told().isGoing);
  assert.ok(tour.figures.every(({ ax, az, home }) => home === 1 && !free.holds(ax, az)));
  free.pass(31);
  tour.update(DT);
  assert.ok(tour.told().isGoing);
});

test('they stay where they are while the ground before the opening view is kept free, and go on after it', () => {
  const free = keptBefore({ eye: [0, 1.7, 0], look: [0, 1, 9] }),
    tour = createGuidedGroup({ ...TOUR, minutes: [0, 0], free }),
    goes = seconds => {
      for (let i = 0; i < seconds / DT; i++) tour.update(DT);
      return tour.told().isGoing;
    };
  for (const figure of tour.figures) figure.out = 1;
  assert.equal(goes(20), false);
  free.begin();
  free.pass(31);
  assert.equal(goes(1), true);
});

test('they are there by their hours, and are told what a stop lacks', () => {
  const tour = createGuidedGroup({
    ...TOUR,
    hour: 11,
    hours: [
      [9, 0],
      [9.1, 1],
      [16, 1],
      [16.1, 0],
    ],
  });
  assert.ok(tour.figures.every(({ home }) => home === 1));
  tour.update(DT, 20);
  assert.ok(tour.figures.every(({ home }) => home === -1));
  for (const count of [0, 2.5, 10]) assert.throws(() => createGuidedGroup({ ...TOUR, count }), /one to nine/);
  assert.throws(() => createGuidedGroup({ ...TOUR, stops: TOUR.stops.slice(1) }), /two or more/);
  assert.throws(() => createGuidedGroup({ ...TOUR, heightAt: x => (x > 32 ? (x % 1) * 4 : 0) }), /stop 1 has no level room/);
});

test('a listener waiting for the guide moves on when a bend puts them directly in front', () => {
  const tour = createGuidedGroup({ ...TOUR, at: { '': 1 } }),
    [guide, ...visitors] = tour.figures;
  for (const figure of tour.figures) figure.out = 1;
  for (let i = 0; i < 30 / DT; i++) {
    tour.update(DT);
    if (!tour.told().isGoing || guide.speed < 0.5) continue;
    const waiting = visitors.find(one => one.role === 'wait' && !one.doing);
    if (!waiting) continue;
    // Put the waiting visitor a step ahead, as on the inside of a tight turn.
    waiting.ax = guide.ax + 0.85 * Math.sin(guide.yaw);
    waiting.az = guide.az + 0.85 * Math.cos(guide.yaw);
    tour.update(DT);
    assert.ok(waiting.speed > 0, 'the guide and the visitor must not wait for one another');
    return;
  }
  assert.fail('no visitor waited for the guide to pass');
});

test('the group returns around a sharp bend and leaves again', () => {
  const tour = createGuidedGroup({
    ...TOUR,
    ways: [{ line: [[0, 30], [0, 0], [-4, 2.1], [-4.1, 4.1], [-25, 4]], width: 2.4 }], // prettier-ignore
    stops: [
      { x: -28, z: 6, yaw: 3.67 },
      { x: -3, z: 32, yaw: 2.62 },
    ],
    blocks: [{ x: -2, z: 3, r: 0.45 }, { x: -2.7, z: 2.1, r: 0.45 }], // prettier-ignore
    minutes: [0.12, 0.17],
    seed: 4,
  });
  const first = tour.told().stop;
  let departures = 0,
    walking = false;
  for (const figure of tour.figures) figure.out = 1;
  for (let i = 0; i < 180 * 60; i++) {
    tour.update(1 / 60);
    const { stop, isGoing } = tour.told();
    if (isGoing && !walking) departures++;
    if (departures === 3) {
      assert.notEqual(stop, first);
      return;
    }
    walking = isGoing;
  }
  assert.fail('the party did not complete a round trip together');
});
