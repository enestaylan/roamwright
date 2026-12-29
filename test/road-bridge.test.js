import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bridgeAnglers, bridgeGlows, buildRoadBridge } from '../geometry/towns/landmark-road-bridge.js';

const SPEC = { x: 100, y: 5, z: -40, yaw: 0, size: [240, 26] };
const boxOf = ({ position }) => {
  const low = [Infinity, Infinity, Infinity],
    high = low.map(value => -value);
  position.forEach((value, i) => {
    low[i % 3] = Math.min(low[i % 3], value);
    high[i % 3] = Math.max(high[i % 3], value);
  });
  return { low, high };
};

test('a bridge spans its length and breadth and stands in the water, in every form and at every level', () => {
  for (const form of [
    {},
    { rise: 3, piers: 'columns', span: 15 },
    { trams: true, rooms: true, opens: 50, rods: 30 },
    { lampsAt: 'middle' },
  ])
    for (const level of [0, 1, 2]) {
      const { walls, glass } = buildRoadBridge(SPEC, { ...form, level }),
        { low, high } = boxOf(walls);
      assert.ok(walls.position.every(Number.isFinite) && glass.position.every(Number.isFinite));
      assert.ok(Math.abs(low[0] - -20) < 0.2 && Math.abs(high[0] - 220) < 0.2, `${low[0]} to ${high[0]}`);
      assert.ok(low[2] <= -53 && high[2] >= -27);
      assert.ok(low[1] < -5 && high[1] > 6);
      assert.equal(glass.faces > 0, !!form.rooms);
    }
});

test('fewer faces are drawn farther off', () => {
  const [near, middle, far] = [0, 1, 2].map(level => buildRoadBridge(SPEC, { trams: true, rooms: true, level }).walls.faces);
  assert.ok(near > middle && middle > far * 1.5, `${near}, ${middle}, ${far}`);
});

test('whoever fishes stands on a walk by the rail, looks out, and leaves the stretch that opens free', () => {
  const places = bridgeAnglers(SPEC, { rods: 60, opens: 50, rise: 2 });
  assert.ok(places.length > 25);
  for (const { x, y, z, yaw } of places) {
    const out = z + 40;
    assert.ok(Math.abs(out) > 12 && Math.abs(out) < 13, `${out} m from the middle`);
    assert.ok(Math.cos(yaw) * Math.sign(out) > 0.99);
    assert.ok(Math.abs(x - 100) > 25 && y > 5.1 && y < 7.2);
  }
});

test('each lamp throws its pool on the roadway, from the sides or from the middle, or from none', () => {
  const pools = form => bridgeGlows(SPEC, form);
  assert.ok(pools().length > 14 && pools().every(({ x, z }) => x > -20 && x < 220 && Math.abs(z + 40) < 13 - 3.6));
  assert.ok(pools({ lampsAt: 'middle' }).every(({ z }) => Math.abs(z + 40) < 2));
  assert.equal(pools({ lampsAt: 'none' }).length, 0);
});
