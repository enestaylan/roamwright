import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { footWays, mapCrossings } from '../geometry/towns/foot-ways.js';
import { signalPosts } from '../geometry/towns/street-fittings.js';
import { planStreets } from '../geometry/towns/street-plan.js';
import { insidePolygon } from '../math/plane/polygon.js';
import { createOpenWalkers } from '../motion/towns/open-walkers.js';
import { createSignals } from '../motion/towns/signal-phases.js';
import { streetLanes } from '../motion/towns/street-lanes.js';
import { createStreetTraffic } from '../motion/towns/street-traffic.js';

// Four blocks about an avenue of four lanes, one way, and a street of one lane, their corners rounded; and where one crosses.
const corner = (x, z, sx, sz) => [[x + 3 * sx, z], [x + 0.9 * sx, z + 0.9 * sz], [x, z + 3 * sz], [x, z + 60 * sz], [x + 60 * sx, z + 60 * sz], [x + 60 * sx, z]], // prettier-ignore
  blocks = [corner(8, 5, 1, 1), corner(-8, 5, -1, 1), corner(8, -5, 1, -1), corner(-8, -5, -1, -1)],
  crossings = [[[-8, 9], [8, 9]], [[-8, -9], [8, -9]], [[12, -5], [12, 5]]]; // prettier-ignore
let plan, ids, ways;
before(() => {
  const lines = [
    { kind: 'avenue', oneWay: true, lanes: 4, parking: 0, aside: 1.2, points: [[0, -120], [0, 120]] }, // prettier-ignore
    { kind: 'lane', points: [[-120, 0], [120, 0]] }, // prettier-ignore
  ];
  plan = planStreets({ lines });
  ids = mapCrossings(plan, crossings);
  ways = footWays({ blocks, crossings, ids });
});

test('ways go round each block on its pavement and over the streets where the map says so', () => {
  const [round, over] = [ways.filter(({ crosses }) => crosses === undefined), ways.filter(({ crosses }) => crosses !== undefined)];
  assert.equal(round.length, 4);
  assert.deepEqual(over.map(({ crosses }) => crosses).sort(), [...ids].sort());
  for (const { line } of round)
    for (const [x, z] of line)
      assert.ok(
        blocks.some(block => insidePolygon(block, x, z)),
        `${x}, ${z} is on no pavement`,
      );
  // what crosses ends on a point of the ways round the blocks
  const points = round.flatMap(({ line }) => line);
  for (const { line } of over)
    for (const [x, z] of [line[0], line.at(-1)]) assert.ok(points.some(point => Math.hypot(point[0] - x, point[1] - z) < 1e-6));
});

test('ways can be kept to what lies about a place', () => {
  const near = footWays({ blocks, crossings, ids, within: { x: 0, z: 0, r: 30 } });
  for (const { line } of near) for (const [x, z] of line) assert.ok(Math.hypot(x, z) < 30.01);
});

test("a way of the world's own over a square is led to the ways round it", () => {
  const [own] = footWays({ blocks, crossings, ids, over: [{ line: [[20, 30], [16, 12]], width: 9 }] }).filter(({ width }) => width === 9), // prettier-ignore
    round = footWays({ blocks, over: [{ line: [[20, 30], [16, 12]], width: 9 }] }).flatMap(({ line, width }) => (width === 9 ? [] : line)); // prettier-ignore
  assert.equal(own.line.length, 4);
  for (const [x, z] of [own.line[0], own.line.at(-1)]) assert.ok(round.some(point => Math.hypot(point[0] - x, point[1] - z) < 1e-6));
});

test('on a one-way street every lane goes on, and what leaves the map comes in again', () => {
  const net = streetLanes(plan),
    avenue = net.lanes.filter(({ leg }) => plan.legs[leg].kind === 'avenue');
  assert.equal(avenue.length, 8);
  assert.deepEqual([...new Set(avenue.map(({ offset }) => Number(offset.toFixed(2))))], [3.45, 0.35, -2.75, -5.85]);
  for (const { links } of net.lanes) assert.ok(links.length);
  const traffic = createStreetTraffic({ net, signals: createSignals(plan), count: 24, seed: 3 });
  let came = 0;
  const at = {},
    was = [];
  for (let i = 0; i < 1800; i++) {
    traffic.update(0.1, i * 0.1);
    for (const vehicle of traffic.vehicles) {
      // front and rear are never at two ends of the map
      const { x, z } = traffic.behind(vehicle, 0, at),
        rear = traffic.behind(vehicle, vehicle.kind.length, {});
      assert.ok(Math.hypot(rear.x - x, rear.z - z) < vehicle.kind.length + 0.1);
      // out at one end and at once in at another
      if (was[vehicle.id] && Math.hypot(was[vehicle.id][0] - x, was[vehicle.id][1] - z) > 50) came++;
      was[vehicle.id] = [x, z];
    }
  }
  assert.ok(came > 10, `${came} came in`);
});

test('people wait at the kerb for their light, and nobody drives over who crosses', () => {
  const signals = createSignals(plan),
    streets = { plan, signals },
    walkers = createOpenWalkers({ ways, heightAt: () => 0, streets, count: 120, seed: 5 }),
    traffic = (streets.traffic = createStreetTraffic({ net: streetLanes(plan), signals, count: 20, seed: 5, peopleOn: walkers.on }));
  const isOnAvenue = ({ ax, az }) => Math.abs(ax) < 6.5 && Math.abs(Math.abs(az) - 9) < 1.5,
    at = {};
  let over = 0;
  for (let i = 0; i < 3000; i++) {
    walkers.update(0.1, i * 0.1);
    traffic.update(0.1, i * 0.1);
    const crossing = walkers.figures.filter(isOnAvenue);
    over += crossing.length;
    if (i < 300 || !crossing.length) continue; // (some were set down before there were cars)
    for (const vehicle of traffic.vehicles) {
      const { x, z } = traffic.behind(vehicle, 1, at);
      for (const { ax, az } of crossing) assert.ok(Math.hypot(ax - x, az - z) > 1.2, `a car is at ${x}, ${z} with somebody before it`);
    }
  }
  assert.ok(over > 300, `${over}`);
  assert.ok(ids.every(id => walkers.on(id) >= 0));
});

test('nobody looks up from a road, and posts of lights in a road step back to the kerb', () => {
  const isStand = (x, z) => blocks.some(block => insidePolygon(block, x, z)),
    { figures } = createOpenWalkers({
      ...{ ways, isStand, heightAt: () => 0, count: 0, talking: 0, seed: 2 },
      sights: [{ x: 0, z: 0, up: 30, from: [6, 60], crowd: 80 }],
    });
  assert.ok(figures.length > 60, `${figures.length}`);
  for (const { ax, az } of figures) assert.ok(isStand(ax, az), `one stands at ${ax}, ${az}`);
  const usual = signalPosts(plan, { heightAt: () => 0 }),
    back = signalPosts(plan, { heightAt: () => 0, isStand });
  assert.equal(back.length, usual.length);
  assert.ok(usual.some(({ x, z }) => !isStand(x, z)) && back.every(({ x, z }) => isStand(x, z)));
});

test('a bus keeps to its street where others turn off', () => {
  const line = kind => {
    const traffic = createStreetTraffic({ net: streetLanes(plan, { through: true }), signals: createSignals(plan), count: 16, seed: 9 });
    let turned = 0;
    for (const vehicle of traffic.vehicles) vehicle.kind = { ...vehicle.kind, keepsOn: kind };
    const was = traffic.vehicles.map(({ piece }) => piece);
    for (let i = 0; i < 1500; i++) {
      traffic.update(0.1, i * 0.1);
      for (const { id, piece } of traffic.vehicles) {
        if (piece !== was[id] && i > 200 && (piece.turn === 'left' || piece.turn === 'right')) turned++;
        was[id] = piece;
      }
    }
    return turned;
  };
  assert.equal(line(true), 0);
  assert.ok(line(false) > 0);
});
