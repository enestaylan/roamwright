import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createBusLine } from '../motion/towns/bus-line.js';
import { createRoadWatch } from '../motion/towns/road-watch.js';
import { createPlacePeople } from '../motion/towns/place-people.js';

const LINE = [[0, 0], [90, 0], [90, 70], [0, 70]], // clockwise as seen from above: its right is inside
  STOPS = [{ x: 45, z: 3 }, { x: 45, z: 67 }]; // prettier-ignore

test('buses go round, stand at each stop with their doors to the pavement, and never in one another', () => {
  const line = createBusLine({ line: LINE, stops: STOPS, count: 2, heightAt: () => 0 }),
    stood = new Set();
  for (let i = 0; i < 30 * 160; i++) {
    line.update(1 / 30);
    const [a, b] = line.buses;
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 11);
    for (const { stop, open, x, z } of line.buses) {
      if (stop < 0) assert.equal(open, 0);
      else if (open === 1) {
        stood.add(stop);
        const door = line.doors[line.doorAt(stop)];
        assert.ok(Math.hypot(door.x - STOPS[stop].x, door.z - STOPS[stop].z) < 2.2);
        assert.ok(door.isOpen());
        assert.ok(Math.sign(Math.cos(door.yaw)) === (stop ? -1 : 1) && Math.abs(Math.sin(door.yaw)) < 0.05); // it looks out to the right
        assert.equal(line.floorAt(x, z), 0.42);
      }
    }
  }
  assert.equal(stood.size, 2);
});

test('it stops before somebody on the road, and goes on once they are gone', () => {
  const someone = { ax: 70, az: 0, ground: 0, out: 1 },
    line = createBusLine({ line: LINE, stops: [STOPS[1]], heightAt: () => 0, watch: createRoadWatch({ onFoot: () => [someone] }) }),
    [bus] = line.buses;
  for (let i = 0; i < 30 * 40; i++) line.update(1 / 30);
  assert.ok(bus.x + 6 < 70 && bus.x + 6 > 60 && bus.v < 0.05, `${bus.x} ${bus.v}`);
  someone.out = 0;
  for (let i = 0; i < 30 * 5; i++) line.update(1 / 30);
  assert.ok(bus.v > 2);
  const { gone } = bus;
  for (let i = 0; i < 30 * 200; i++) line.update(1 / 30);
  assert.ok(bus.gone > gone + 500); // a line of one stop goes round too
});

test('who waits at a stop gets on, and others get off', () => {
  const buses = createBusLine({ line: LINE, stops: STOPS, count: 1, heightAt: () => 0 }),
    stays = STOPS.map(({ x, z }, stop) => ({
      spots: [0, 1, 2, 3].map(n => ({ x: x + n * 0.9, z: z + (stop ? -2 : 2), yaw: stop ? 0 : Math.PI })),
      ...{ rest: 'wait', door: 2 + buses.doorAt(stop), minutes: [8, 9] },
    })),
    people = createPlacePeople({
      ways: [{ line: [[0, 6], [45, 6], [90, 6]] }, { line: [[45, 6], [45, 64]] }, { line: [[0, 64], [45, 64], [90, 64]] }],
      doors: [{ x: 0, z: 6 }, { x: 90, z: 64 }, ...buses.doors],
      ...{ stays, count: 30, day: { out: 1, stay: 0.9 } },
      heightAt: (x, z) => buses.floorAt(x, z) ?? 0,
    }); // prettier-ignore
  let [on, off, most] = [0, 0, 0];
  const was = new Map();
  for (let i = 0; i < 30 * 240; i++) {
    buses.update(1 / 30);
    people.update(1 / 30);
    for (const [n, { out, ax, az, ground }] of people.figures.entries()) {
      const isNear = STOPS.some(({ x, z }) => Math.hypot(ax - x, az - z) < 9);
      if (was.has(n) && was.get(n) !== out && isNear) out ? off++ : on++;
      if (out === 1 && isNear) most = Math.max(most, ground);
      was.set(n, out);
    }
  }
  assert.ok(on > 3 && off > 3, `${on} on, ${off} off`);
  assert.ok(most > 0.4); // they step up into it
});

test('the projected centre of a bus follows its axles round a corner without moving the bus', () => {
  const line = createBusLine({ line: LINE, stops: [], count: 1, heightAt: () => 0 }),
    [bus] = line.buses,
    before = { x: bus.x, z: bus.z, s: bus.s, yaw: bus.yaw },
    out = {};
  bus.ahead(93, out);
  assert.ok(out.z > 12 && Math.abs(out.x - 90) < 1 && Math.abs(out.yaw) < 0.15);
  assert.deepEqual({ x: bus.x, z: bus.z, s: bus.s, yaw: bus.yaw }, before);
});

test('drivers allow for the swing of a long vehicle across a lane and its rise on a slope', () => {
  const bus = {
      x: 0,
      y: 2,
      z: 8,
      yaw: Math.PI / 2,
      length: 12,
      width: 2.55,
      pitch: 0.18,
      v: 4,
      ahead(metres, out) {
        out.x = metres * 0.5;
        out.z = 8 - metres * 0.5;
        out.yaw = Math.PI;
      },
    },
    watch = createRoadWatch({ vehicles: () => [bus], foresees: 1.5 }),
    road = (metres, out) => Object.assign(out, { x: metres - 8, z: 0 }),
    looks = { y: 0, half: 0.9, sight: 18 };
  assert.ok(watch.room(road, looks) < 18);
  bus.y = 6;
  assert.equal(watch.room(road, looks), Infinity);
});
