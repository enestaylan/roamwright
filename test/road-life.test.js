import assert from 'node:assert/strict';
import test from 'node:test';
import { planRoads } from '../geometry/maps/road-plan.js';
import { openWay } from '../math/plane/open-way.js';
import { drivenKinds } from '../geometry/vehicles/vehicle-kinds.js';
import { createRoadLife } from '../motion/towns/road-life.js';
import { createRoadWatch } from '../motion/towns/road-watch.js';
import { SIGNAL, createSignals } from '../motion/towns/signal-phases.js';
import { streetLanes } from '../motion/towns/street-lanes.js';

// A carriageway each way that the map has in pieces, joined by a scrap of road, a side road off it, a blind alley, and all of it longer than the ground.
const roads = [
  { line: [[-3, 300], [-3, 100]], width: 7, isOneWay: true, pace: 11, rank: 3 },
  { line: [[-3, 100], [-3, 4], [-3, -300]], width: 7, isOneWay: true, pace: 11, rank: 3 },
  { line: [[10, -300], [10, 4], [10, 300]], width: 7, isOneWay: true, pace: 11, rank: 3 },
  { line: [[-3, 4], [10, 4]], width: 7 },
  { line: [[10, 4], [60, 4], [60, 60], [300, 60]], width: 6 },
  { line: [[60, 60], [60, 100]], width: 6 },
]; // prettier-ignore
const box = [-200, -200, 200, 200],
  slows = [{ x: 10, z: 60, pace: 4, long: 4 }];

test('the roads of a map: pieces are one road, a scrap is a junction, blind ends are left out, and it ends where the ground does', () => {
  const { nodes, legs } = planRoads({ roads, within: box, slows });
  assert.equal(legs.length, 5); // two carriageways, each in two at the junction, and the side road
  assert.equal(nodes.filter(node => node.legs.length > 1).length, 1);
  for (const { way, slows: slow, oneWay, lanes } of legs) {
    for (const [x, z] of way.pts) assert.ok(Math.abs(x) < 200.1 && Math.abs(z) < 200.1);
    assert.equal(lanes, 2);
    if (!oneWay) assert.ok(slow.some(({ pace }) => pace < 6)); // it bends
  }
  assert.equal(legs.filter(({ slows: slow }) => slow.some(({ pace }) => pace === 4)).length, 1);
  const { lanes } = streetLanes({ nodes, legs }, { through: true });
  assert.ok(lanes.every(({ links }) => links.length));
});

test('cars and buses go on, slowly over a crossing, and none stands for good', () => {
  const line = { line: [[-3, 150], [-3, -150], [10, -150], [10, 150]], stops: [{ x: 14, z: -60 }], count: 1 }, // prettier-ignore
    life = createRoadLife({ roads: planRoads({ roads, within: box, slows }), count: 14, line, heightAt: () => 0, seed: 2 }),
    { vehicles, bodies } = life.traffic,
    stood = vehicles.map(() => 0);
  let [most, least] = [0, Infinity];
  for (let i = 0; i < 20 * 400; i++) {
    life.update(1 / 20);
    least = Math.min(least, vehicles.filter(({ v }) => v > 0.5).length);
    vehicles.forEach(({ v }, n) => (most = Math.max(most, (stood[n] = v > 0.3 ? 0 : stood[n] + 1 / 20))));
    for (const { x, z, v } of bodies) if (Math.abs(x - 10) < 3 && Math.abs(z - 60) < 1) assert.ok(v < 5.2, `${v}`);
  }
  assert.ok(most < 60 && least > 3, `one stood ${most.toFixed(0)} s, ${least} moved at least`);
  assert.equal(life.doorAt(0), 0);
});

test('a car stops for whoever is on the road and drives on when they are gone; nobody steps out before one', () => {
  const [left, right] = [1.7, -1.7],
    people = [],
    street = planRoads({ roads: [{ line: [[-150, 0], [450, 0]], width: 7, isOneWay: true }], leadsOn: () => true }), // prettier-ignore
    life = createRoadLife({
      roads: street,
      count: 3,
      kinds: drivenKinds().filter(({ name }) => name === 'saloon'),
      heightAt: () => 0,
      onFoot: () => people,
      seed: 1,
    }),
    { bodies } = life.traffic;
  // before all of them, and one on a bridge
  const at = Math.max(...bodies.map(({ x }) => x)) + 70;
  people.push(...[left, right].map(az => ({ ax: at, az, ground: 0, out: 1 })), { ax: at - 40, az: left, ground: 9, out: 1 });
  for (let i = 0; i < 20 * 90; i++) {
    life.update(1 / 20);
    for (const { x, z, length, width } of bodies)
      for (const { ax, az, ground } of people) assert.ok(ground || Math.abs(ax - x) > length / 2 || Math.abs(az - z) > width / 2);
  }
  assert.ok(bodies.every(({ x, v }) => v < 0.1 && x < at - 2));
  const { x, z } = bodies.reduce((first, body) => (body.x > first.x ? body : first));
  assert.ok(life.isDriven(x + 2.6, z) && !life.isDriven(x, z + 4) && !life.isDriven(x + 8, z));
  people.length = 0;
  for (let i = 0; i < 20 * 4; i++) life.update(1 / 20);
  assert.ok(bodies.some(({ v }) => v > 2));
});

test('of two abreast who go the same way the one behind lets the other in, and goes past it once both have stood', () => {
  const bus = { x: 2, y: 0, z: 0, yaw: Math.PI / 2, length: 12, width: 2.5, v: 5 },
    watch = createRoadWatch({ vehicles: () => [bus], foresees: 1.5 }),
    into = (metres, out) => Object.assign(out, { x: metres, z: 5 - metres * 0.4 }), // from the lane beside it
    looks = { y: 0, half: 0.9, sight: 20 };
  assert.ok(watch.room(into, looks) < 12);
  assert.equal(watch.room(into, { ...looks, isSqueezed: true }), Infinity);
  assert.equal(watch.room(into, { ...looks, y: 6 }), Infinity); // on a bridge over it
});

test('a turn goes round the island of a junction, on the road all the way', () => {
  const isRoad = ([x, z]) => (Math.abs(x) < 4 || Math.abs(z) < 4 || Math.hypot(x, z) < 16) && Math.hypot(x, z) > 5,
    way = openWay({ from: [-14, 1.8], to: [14, 1.8], isOpen: isRoad });
  assert.ok(way.every(isRoad));
  assert.deepEqual(
    [way[0], way.at(-1)],
    [
      [-14, 1.8],
      [14, 1.8],
    ],
  );
  assert.equal(openWay({ from: [-14, 0], to: [14, 0], isOpen: ([x]) => Math.abs(x) > 3 }), null);
  const roads = [[[-90, 0], [0, 0]], [[0, 0], [90, 0]], [[0, 0], [0, 90]]].map(line => ({ line, width: 6 })), // prettier-ignore
    plan = planRoads({ roads, leadsOn: () => true }),
    turns = net => net.links.filter(({ isAway }) => !isAway);
  assert.ok(turns(streetLanes(plan, { through: true })).some(link => !link.way.pts.every(isRoad)));
  assert.ok(turns(streetLanes(plan, { through: true, isRoad })).every(link => link.way.pts.every(isRoad)));
});

test('who is on a roundabout goes first, and a ring that no road comes to is left out', () => {
  const at = turn => [Math.cos(turn) * 18, Math.sin(turn) * 18],
    arc = (from, to) => Array.from({ length: 9 }, (_, i) => at(from + ((to - from) * i) / 8)),
    ring = [0, 1, 2].map(i => ({ line: arc((i * 2 * Math.PI) / 3, ((i + 1) * 2 * Math.PI) / 3), width: 5, isOneWay: true, rank: 2 })),
    ways = [0, 1, 2].map(i => ({ line: [at((i * 2 * Math.PI) / 3), at((i * 2 * Math.PI) / 3).map(v => v * 6)], width: 6, rank: 2 })),
    afar = arc(0, 2 * Math.PI).map(([x, z]) => [x + 400, z]),
    { legs } = planRoads({
      roads: [...ring, ...ways, { line: afar, width: 5, isOneWay: true, rank: 2 }],
      leadsOn: ([x, z]) => Math.hypot(x, z) > 90,
    });
  assert.ok(legs.every(({ line }) => line[0][0] < 200));
  assert.deepEqual([...new Set(legs.filter(({ oneWay }) => oneWay).map(({ rank }) => rank))], [2.5]);
  assert.deepEqual([...new Set(legs.filter(({ oneWay }) => !oneWay).map(({ rank }) => rank))], [2]);
});

test('cars stop at the lines painted before surveyed lights, and the lamps can be asked for the same second', () => {
  const lines = [
      { x: 0, z: -14, light: [7, 0] },
      { x: -12, z: 0, light: [9, 0] },
    ],
    plan = planRoads({
      roads: [
        { line: [[0, -200], [0, 0], [0, 200]], width: 7, isOneWay: true },
        { line: [[-200, 0], [0, 0], [200, 0]], width: 7, isOneWay: true },
      ],
      within: box,
      lines: [...lines, { x: 90, z: 90, light: [3, 0] }], // the last lies on no road
    }), // prettier-ignore
    signals = createSignals({ nodes: [{ x: 0, z: 0, phases: [{ ends: [[7, 0]], green: 15 }, { ends: [[9, 0]], green: 10 }] }] }), // prettier-ignore
    life = createRoadLife({ roads: plan, signals, count: 16, heightAt: () => 0, seed: 4 }),
    { vehicles } = life.traffic;
  assert.deepEqual(plan.legs.flatMap(leg => leg.lines.filter(Boolean).map(({ light }) => light[0])).sort(), [7, 9]);
  assert.ok(signals.holds(7, 0) && !signals.holds(7, 1));
  const before = vehicles.map(() => null);
  let [over, waited] = [0, 0];
  for (let i = 0; i < 20 * 240; i++) {
    life.update(1 / 20);
    vehicles.forEach((vehicle, n) => {
      const { piece, s, v } = vehicle,
        last = before[n];
      if (piece.light && v < 0.1 && piece.stop - s < 1) waited++;
      if (last?.piece === piece && piece.light && last.s <= piece.stop + 1 && s > piece.stop + 1) {
        over++;
        assert.notEqual(signals.at(...piece.light, life.seconds), SIGNAL.stop);
      }
      before[n] = { piece, s };
    });
  }
  assert.ok(over > 10 && waited > 100, `${over} went, ${waited}`);
});

test('the halves of a road that a map leaves short of where they part are joined, and lie as far aside as is said', () => {
  const near = { width: 6, isOneWay: true, joins: 3, aside: 0.5 },
    plan = planRoads({
      roads: [
        { line: [[0, -200], [0, 0]], width: 7 },
        { line: [[-2, 0.5], [-6, 100], [-6, 200]], ...near },
        { line: [[6, 200], [6, 100], [2, 0.5]], ...near },
      ],
      within: box,
    }); // prettier-ignore
  assert.equal(plan.legs.length, 3);
  assert.equal(plan.nodes.filter(node => node.legs.length === 3).length, 1);
  const { lanes } = streetLanes(plan, { through: true }),
    down = lanes.find(({ leg, index }) => plan.legs[leg].line.at(-1)[0] < 0 && index === 0);
  assert.ok(Math.abs(down.way.pts.at(-1)[0] + 5) < 0.05); // half a lane to the left of the middle at -6, and 0.5 to the right
});

test('two who each want the short lane the other stands on do not wait for good', () => {
  // a town with short ways out of it, and more cars than those hold
  const NEAR = 20,
    town = [
      { line: [[-NEAR, 0], [0, 0], [200, 0]], width: 7 },
      { line: [[0, -NEAR], [0, 0]], width: 7 },
      { line: [[200, 0], [200, 200], [0, 200], [0, 0]], width: 7 },
      { line: [[200, 0], [200 + NEAR, 0]], width: 7 },
    ]; // prettier-ignore
  for (const seed of [1, 2, 3, 4]) {
    const { traffic, update } = createRoadLife({
        roads: planRoads({ roads: town, leadsOn: () => true }),
        count: 12,
        heightAt: () => 0,
        seed,
      }),
      stood = traffic.vehicles.map(() => 0);
    let most = 0;
    for (let i = 0; i < 4000; i++) {
      update(0.1);
      traffic.vehicles.forEach(({ v }, n) => (most = Math.max(most, (stood[n] = v > 0.3 ? 0 : stood[n] + 0.1))));
    }
    assert.ok(most < 60, `seed ${seed}: one stood ${most.toFixed(0)} s`);
  }
});

test('a bend is taken so wide that it keeps half a metre off the kerb', () => {
  const corner = planRoads({ roads: [{ line: [[-80, 0], [0, 0], [80, 0]], width: 7 }, { line: [[0, 0], [0, 80]], width: 7 }], leadsOn: () => true }), // prettier-ignore
    bends = isRoad => streetLanes(corner, { through: true, isRoad }).links.filter(({ isAway, turn }) => !isAway && turn === 'right'),
    middle = ({ way: { pts } }) => pts[pts.length >> 1],
    [first] = bends(() => true),
    [mx, mz] = middle(first),
    // two streets with a kerb round the corner between them, a hand's breadth from where the first bend was driven
    reach = Math.hypot(mx, mz) + 0.1,
    isRoad = ([x, z]) => Math.abs(z) < 3.5 || Math.abs(x) < 3.5 || (x * mx + z * mz) / Math.hypot(mx, mz) < reach;
  const [taken] = bends(isRoad).filter(({ from, to }) => from === first.from && to === first.to);
  assert.ok(Math.hypot(...middle(taken)) < reach - 0.45, `${Math.hypot(...middle(taken))} of ${reach}`);
});
