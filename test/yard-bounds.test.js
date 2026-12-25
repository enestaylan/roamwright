import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { createHouseKit, createUnitShapes } from '../index.js';
import { slitWindow } from '../geometry/towns/front-parts.js';
import { barredGate, fieldstoneWall } from '../geometry/towns/yard-bound-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });

function built(make, more = {}) {
  const kit = houses.kitNew(),
    joints = make(houses.site({ ...kit, ...more }, { seed: 4 })),
    points = kind => {
      const { p } = kit[kind];
      return Array.from({ length: p.length / 3 }, (_, i) => p.slice(i * 3, i * 3 + 3));
    };
  return { joints, points };
}
const placeOf = joint => new Vector3().setFromMatrixPosition(joint.at),
  outOf = joint => new Vector3(0, 0, 1).transformDirection(joint.at);

test('a wall of field stones goes once round a yard, open at its gate, on the ground it is piled on', () => {
  const slope = (x, z) => x * 0.1 + z * 0.02,
    { joints, points } = built(into => fieldstoneWall(into, { round: 12, open: 3, high: 1.2, onGround: true }), { groundAt: slope });
  for (const [x, y, z] of points('rubble')) {
    assert.ok(Math.abs(Math.hypot(x, z) - 12) < 1.1, 'on the ring');
    assert.ok(z < 0 || Math.abs(x) > 1, 'its gate is clear');
    assert.ok(y - slope(x, z) < 1.7 && y - slope(x, z) > -0.5, `on the ground, ${y - slope(x, z)}`);
  }
  const [first, last] = joints.ends;
  assert.ok(Math.abs(Math.abs(placeOf(first).x) - 1.5) < 1e-6 && Math.abs(placeOf(first).x + placeOf(last).x) < 1e-6);
  assert.ok(outOf(first).x < -0.9 && outOf(last).x > 0.9, 'each end looks into the gate');
  assert.ok(joints.solids.length > 12);
  const around = joints.solids.reduce((sum, { wide }) => sum + wide, 0);
  assert.ok(Math.abs(around - (2 * Math.PI * 12 - 3)) < 1, `${around}`);
});

test('a wall of field stones runs along a line, and its head loses the share told', () => {
  const stones = fallen => built(into => fieldstoneWall(into, { points: [[0, 0], [9, 0], [9, 6]], fallen })).points('rubble').length; // prettier-ignore
  assert.ok(stones(0.9) < stones(0) * 0.85 && stones(0.9) > stones(0) * 0.6);
});

test('a barred gate stands open as far as told and hangs from its posts, under its hoop', () => {
  const reach = ajar => {
    const { joints, points } = built(into => barredGate(into, { wide: 2.8, high: 2, ajar, hoop: 0 }));
    assert.ok(Math.abs(placeOf(joints.head).y - 2) < 1e-9);
    return points('trim').reduce(([x, z], at) => [Math.max(x, Math.abs(at[0])), Math.max(z, at[2])], [0, -Infinity]);
  };
  assert.ok(reach(0)[1] < 0.05);
  assert.ok(reach(1.5)[1] > 1.2, 'to the front');
  assert.ok(reach(1.5)[0] < 1.45, 'its hinges stay at the posts');
  const hoop = built(into => barredGate(into, { bars: 0, hoop: 2.4, rise: 0.9 })),
    ups = hoop.points('trim').map(([, y]) => y);
  assert.ok(Math.min(...ups) > 2.3 && Math.max(...ups) < 3.4, 'the hoop alone');
});

test('a slit is dark between a head and a sill that stand out before it', () => {
  const { points } = built(into => slitWindow(into, { wide: 0.3, high: 1, head: 0.2, sill: 0.1, proud: 0.12, out: 0.02 }));
  const dark = points('cloth'),
    stone = points('stone');
  assert.ok(dark.every(([x, y, z]) => Math.abs(x) < 0.151 && y > -1e-6 && y < 1.001 && z < 0.021));
  assert.ok(stone.every(([, y]) => y >= 0.999 || y <= 0.001));
  assert.ok(Math.max(...stone.map(([, , z]) => z)) > 0.11);
});
