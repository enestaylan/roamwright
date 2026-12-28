// A quarter of a town of today as a world's land: its ground and river, its bounds and its map, the rounds of what goes through it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { planQuarter } from '../geometry/towns/city-quarter.js';
import { quarterLand } from '../geometry/towns/quarter-land.js';
import { streetLanes } from '../motion/towns/street-lanes.js';
import { quarterRounds } from '../motion/towns/street-rounds.js';

const quarter = planQuarter({ seed: 7 }),
  river = { wide: 120, level: -3 };

test('the ground is the streets’, and falls away under the river between its two walls only', () => {
  const land = quarterLand({ quarter, river }),
    { edge } = land.bounds;
  assert.equal(land.seaLevel, -3);
  assert.equal(land.groundAt(0, edge - 1), quarter.heightAt(0, edge - 1));
  assert.ok(land.groundAt(0, edge + 60) < land.seaLevel - 2, 'too deep to wade');
  assert.ok(land.groundAt(0, edge + 121) > land.seaLevel, 'the far bank');
  const dry = quarterLand({ quarter, river: null });
  assert.equal(dry.seaLevel, null);
  assert.ok(dry.groundAt(0, edge + 60) > -1);
});

test('a visitor gets past the river and the last streets, and the map shows more than that', () => {
  const land = quarterLand({ quarter, river, beside: 30 }),
    { extent, map, bounds } = land,
    south = extent.cz + extent.bz;
  assert.ok(Math.abs(south - (bounds.edge + 120 + 30)) < 1e-6);
  assert.ok(extent.cx - extent.bx < bounds.x0 && extent.cx + extent.bx > bounds.x1);
  assert.ok(map.x0 < extent.cx - extent.bx - 100 && map.z0 + map.size > south + 100, 'a small map at the edge of the town is whole');
  assert.ok(land.size >= map.size, 'the haze closes beyond both');
  assert.equal(map.streets.length, quarter.plan.legs.length);
  assert.equal(map.houses.length, quarter.houses.length);
  const [house] = quarter.houses;
  assert.equal(quarterLand({ quarter, beyond: [house, house] }).map.houses.length, map.houses.length + 2);
});

test('trams go round by the quay and buses by the other avenue; a plan without them has no rounds', () => {
  const { plan } = quarter,
    net = streetLanes(plan),
    rounds = quarterRounds(plan, net);
  assert.deepEqual(
    rounds.map(({ kind, count }) => [kind.name, count]),
    [['tram', 2], ['bus', 3]], // prettier-ignore
  );
  for (const { round, stops } of rounds) {
    assert.ok(round.lanes.length > 6 && round.lanes.length === round.links.length, 'it closes');
    assert.ok(stops.size > 1 && [...stops.keys()].every(id => round.lanes.includes(id)));
  }
  assert.deepEqual(
    quarterRounds(plan, net, { trams: 0, buses: 1 }).map(({ kind }) => kind.name),
    ['bus'],
  );
  const plain = { ...plan, legs: plan.legs.filter(({ kind }) => kind !== 'avenue') };
  assert.deepEqual(quarterRounds(plain, net), []);
});
