// Lanterns on poles: along a line, at points and on decks; each flame where its row says, over the foot of its pole.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHouseKit, createUnitShapes } from '../index.js';
import { planPoleLanterns, standPoleLanterns } from '../geometry/towns/pole-lanterns.js';

test('they stand along a line on its left, at points and at the ends of landing stages', () => {
  const rows = planPoleLanterns({ line: [[0, 0], [60, 0]], every: 20, back: 2, points: [[30, 40, 0]], but: x => x > 45, up: 2, out: 0.5 }); // prettier-ignore
  assert.equal(rows.length, 3, 'two along the line, one at its point');
  for (const { z, up, out } of rows.slice(0, 2)) assert.ok(Math.abs(Math.abs(z) - 1.5) < 1e-9 && up === 2 && out === 0.5);
  assert.ok(Math.abs(rows[2].z - 40.5) < 1e-9);
  const [onDeck] = planPoleLanterns({
    landings: [{ x: 5, y: 1.4, z: 0, turn: 0, long: 20, wide: 4 }],
    groundAt: (_x, z) => -z / 10,
    up: 2,
  });
  assert.ok(Math.abs(onDeck.z - 19.5) < 1e-9 && Math.abs(onDeck.x - 6.3) < 1e-9, 'over its deck');
  assert.ok(Math.abs(-onDeck.z / 10 + onDeck.up - 3.4) < 1e-9, 'two metres over its planks, whatever lies under the water');
});

test('its glass hangs about the flame, and its post goes down to the ground', () => {
  const houses = createHouseKit({ shapes: createUnitShapes() }),
    kit = houses.kitNew();
  for (const up of [2, 2.6]) {
    const [foot] = standPoleLanterns([{ x: 3, z: 0, up, yaw: 0, out: 0.5 }], () => houses.site({ ...kit, groundAt: () => 5 }), { groundAt: () => 5, up }); // prettier-ignore
    assert.deepEqual(foot, { x: 3, z: -0.5 });
  }
  const heights = builder => [...builder.parts(true).position].filter((_, i) => i % 3 === 1);
  assert.ok(Math.min(...heights(kit.glass)) < 7 && Math.max(...heights(kit.glass)) > 7.6, 'about both flames');
  assert.ok(Math.min(...heights(kit.wood)) < 5);
});
