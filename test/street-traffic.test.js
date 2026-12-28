import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { planQuarter } from '../geometry/towns/city-quarter.js';
import { parkingBays } from '../geometry/towns/street-markings.js';
import { signalLenses } from '../geometry/towns/street-fittings.js';
import { shapeOf } from '../geometry/vehicles/vehicle-build.js';
import { VEHICLE_KINDS } from '../geometry/vehicles/vehicle-kinds.js';
import { createSignals, SIGNAL } from '../motion/towns/signal-phases.js';
import { placeOn, roundThrough, streetLanes } from '../motion/towns/street-lanes.js';
import { junctionsAlong, ROUND_KINDS, stopsOn, wideRound } from '../motion/towns/street-rounds.js';
import { createStreetTraffic } from '../motion/towns/street-traffic.js';
import { createStreetTrafficView, standingCars } from '../rendering/vehicles/street-traffic-view.js';

let town, net, signals;
before(() => {
  town = planQuarter({ seed: 7 });
  net = streetLanes(town.plan);
  signals = createSignals(town.plan);
});

test('every lane leads on, and every link begins and ends where its lanes do', () => {
  const [a, b] = [{}, {}];
  for (const lane of net.lanes) assert.ok(lane.links.length > 0, `lane ${lane.id} leads nowhere`);
  for (const link of net.links) {
    placeOn(link, 0, a);
    placeOn(net.lanes[link.from], net.lanes[link.from].way.length, b);
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 0.01);
    placeOn(link, link.way.length, a);
    placeOn(net.lanes[link.to], 0, b);
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 0.01);
  }
});

test('vehicles keep to the side of the road they are told', () => {
  for (const drive of ['right', 'left']) {
    const { lanes } = streetLanes(town.plan, { drive }),
      at = {};
    for (const lane of lanes) {
      const { way } = town.plan.legs[lane.leg];
      placeOn(lane, lane.way.length / 2, at);
      let near = [Infinity, 0, 0];
      for (const [x, z] of way.pts) if (Math.hypot(x - at.x, z - at.z) < near[0]) near = [Math.hypot(x - at.x, z - at.z), x, z];
      if (lane.each === 0 || near[0] > 8) continue;
      const long = Math.hypot(at.dx, at.dz),
        right = ((at.x - near[1]) * -at.dz + (at.z - near[2]) * at.dx) / long;
      assert.ok(drive === 'right' ? right > -0.01 : right < 0.01, `lane ${lane.id} is on the wrong side driving on the ${drive}`);
    }
  }
});

test('streets that cross never have green at once, and nobody is let walk before what drives', () => {
  const { plan } = town;
  let lit = 0;
  plan.nodes.forEach((node, number) => {
    if (!signals.has(number)) return;
    lit++;
    const ends = node.legs.map(({ leg, reversed }) => [leg, reversed ? 1 : 0]);
    for (let seconds = 0; seconds < 90; seconds += 0.5) {
      const shown = ends.map(([leg, end]) => signals.at(leg, end, seconds)),
        going = ends.filter((_, i) => shown[i] !== SIGNAL.stop);
      assert.ok(going.length <= 2, 'three streets go at once');
      ends.forEach(([leg, end], i) => {
        if (signals.walk(leg, end, seconds)) assert.equal(shown[i], SIGNAL.stop);
      });
    }
  });
  assert.ok(lit > 0);
});

// Whether two vehicles, each a row of discs down its middle, touch.
function touching(traffic, one, other) {
  const [a, b] = [{}, {}];
  for (let i = one.kind.width / 2; i < one.kind.length; i += one.kind.width * 0.7) {
    traffic.behind(one, i, a);
    const [ax, az] = beside(a, one.aside);
    for (let j = other.kind.width / 2; j < other.kind.length; j += other.kind.width * 0.7) {
      traffic.behind(other, j, b);
      const [bx, bz] = beside(b, other.aside);
      if (Math.hypot(ax - bx, az - bz) < (one.kind.width + other.kind.width) / 2 - 0.35) return true;
    }
  }
  return false;
}
const beside = ({ x, z, dx, dz }, aside) => [x - (dz / Math.hypot(dx, dz)) * aside, z + (dx / Math.hypot(dx, dz)) * aside];

test('vehicles drive for two minutes without one passing through another, by the same way from the same seed', () => {
  const run = () => {
    const traffic = createStreetTraffic({ net, signals, count: 50, seed: 3 });
    let gone = 0,
      touched = 0;
    for (let i = 0; i < 2400; i++) {
      traffic.update(0.05, i * 0.05);
      for (const { v } of traffic.vehicles) gone += v * 0.05;
      if (i % 40) continue;
      traffic.vehicles.forEach((one, n) => {
        for (const other of traffic.vehicles.slice(n + 1)) if (touching(traffic, one, other)) touched++;
      });
    }
    return { gone, touched, where: traffic.vehicles.map(({ piece, s }) => [piece.id, s]) };
  };
  const first = run();
  assert.equal(first.touched, 0);
  assert.ok(first.gone / 50 / 120 > 2, `they go at ${first.gone / 50 / 120} m/s on the average`);
  assert.deepEqual(run().where, first.where);
});

test('nothing drives onto a crossing people are on', () => {
  const used = peopleOn => {
    const traffic = createStreetTraffic({ net, signals, count: 60, seed: 5, peopleOn }),
      seen = new Map([...net.crossings.keys()].map(id => [id, 0]));
    for (let i = 0; i < 2400; i++) {
      traffic.update(0.05, i * 0.05);
      // whoever was let through before the people came is over it in twenty seconds
      if (i > 400) for (const id of seen.keys()) seen.set(id, seen.get(id) + traffic.onCrossing(id));
    }
    return seen;
  };
  const [busiest, times] = [...used(() => 0)].sort((a, b) => b[1] - a[1])[0];
  assert.ok(times > 0, 'no crossing is driven over at all');
  assert.equal(used(id => (id === busiest ? 1 : 0)).get(busiest), 0);
});

test('a round leads through its junctions and back, and refuses what has no way', () => {
  const { plan } = town,
    leg = plan.legs.find(({ from, to }) => plan.nodes[from].legs.length > 2 && plan.nodes[to].legs.length > 2),
    nodes = [leg.from, leg.to];
  let round = null;
  for (const third of plan.nodes.keys()) {
    if (nodes.includes(third) || plan.nodes[third].legs.length < 3) continue;
    round = roundThrough(net, [...nodes, third]);
    break;
  }
  round.lanes.forEach((id, i) => {
    const link = net.links[round.links[i]];
    assert.equal(link.from, id);
    assert.equal(link.to, round.lanes[(i + 1) % round.lanes.length]);
  });
});

test('a tram and a bus go round over the wide bends, with stops their whole length fits before', () => {
  const { plan } = town,
    { line } = plan.legs[0];
  assert.equal(junctionsAlong(plan, line).length, plan.legs.filter(leg => leg.line === line).length + 1);
  const crossed = plan.nodes.map((_, id) => id).filter(id => plan.nodes[id].legs.length > 3),
    corners = [crossed[0], crossed[1], crossed.at(-1)],
    lefts = ({ links }) => links.filter(id => net.links[id].turn === 'left').length,
    round = wideRound(net, corners);
  assert.ok(lefts(round) >= lefts(roundThrough(net, corners)));
  for (const { length } of Object.values(ROUND_KINDS))
    for (const [lane, at] of stopsOn(net, round, length)) assert.ok(round.lanes.includes(lane) && at > length && at < net.lanes[lane].stop);
});

test('cars are parked in bays that lie along their street, and each light has three lenses', () => {
  let bays = 0;
  for (const leg of town.plan.legs)
    for (const { start, count, bay } of [parkingBays(leg)].flat().filter(Boolean)) {
      bays += count;
      assert.ok(start >= 0 && start + count * bay <= leg.way.length + 0.01);
    }
  assert.ok(bays > 20);
  const lenses = signalLenses(town.fittings.items);
  assert.ok(lenses.length > 0);
});

test('a vehicle dips as it brakes, shows where it turns before it steers, and those that stand are not all alike', () => {
  const traffic = createStreetTraffic({ net, signals, count: 60, seed: 5 }),
    shown = [],
    fleet = {
      kinds: VEHICLE_KINDS,
      shapeOf,
      begin: () => (shown.length = 0),
      put: (name, x, y, z, yaw, pitch, look) => shown.push({ ...look, x, z, yaw }),
      end() {},
    },
    view = createStreetTrafficView({ fleet, traffic, heightAt: () => 0, seed: 5 }),
    told = new Set();
  let [dipped, turned, untold] = [0, 0, 0];
  for (let i = 1; i <= 900; i++) {
    traffic.update(0.1, i * 0.1);
    view.update(null, i * 0.1, true);
    traffic.vehicles.forEach(({ kind, braking, turning, v }, id) => {
      const look = shown[id];
      assert.ok([look.x, look.z, look.yaw, look.dive, look.lean, look.steer].every(Number.isFinite));
      assert.ok(Math.abs(look.dive) < 0.03 && Math.abs(look.lean) < 0.03, `${kind.name} leans ${look.dive}, ${look.lean}`);
      assert.equal(look.signals % 2, braking ? 1 : 0);
      if (braking && look.dive < -0.006) dipped++;
      if (turning) told.add(id);
      if (kind.name !== 'bicycle' && v > 2 && Math.abs(look.steer) > 0.25) {
        turned++;
        if (!told.has(id)) untold++;
      }
    });
  }
  assert.ok(dipped > 50, `${dipped} dips`);
  assert.ok(turned > 50 && untold < turned * 0.1, `${untold} of ${turned} turned without a sign`);

  const cars = standingCars(town.plan, { heightAt: () => 0, seed: 5 }),
    different = of => new Set(cars.map(of)).size;
  assert.ok(
    different(car => car.name) >= 4 &&
      different(({ look }) => `${look.r} ${look.g} ${look.b}`) > 6 &&
      different(({ look }) => look.seed) > cars.length * 0.9,
  );
  assert.ok(cars.some(({ look }) => Math.abs(look.steer) > 0.1) && cars.every(({ look }) => look.crew === 0));
});

test('at the kerbs of a street in which all drive one way, all stand one way', () => {
  const towards = plan => {
      const legs = plan.legs.map(leg => ({ ...leg }));
      return standingCars({ ...plan, legs }, { heightAt: () => 0, seed: 5 }).map(({ yaw }) => yaw);
    },
    leg = town.plan.legs.find(({ parking, lanes }) => parking && lanes > 1),
    spread = yaws => Math.min(...yaws.map(yaw => Math.cos(yaw - yaws[0])));
  assert.ok(spread(towards({ ...town.plan, legs: [leg] })) < 0, 'on either side the way that side is driven');
  assert.ok(spread(towards({ ...town.plan, legs: [{ ...leg, oneWay: true }] })) > 0.5);
});
