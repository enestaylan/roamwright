import assert from 'node:assert/strict';
import test from 'node:test';
import { createGuidedGroup } from '../motion/towns/guided-group.js';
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
