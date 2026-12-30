import assert from 'node:assert/strict';
import test from 'node:test';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { hangDoor } from '../geometry/premises/hung-ways.js';

test('a solid lower row in a glazed entrance replaces the side lights below the sill and leaves the passage clear', () => {
  const entrance = blind => {
    const glazed = { wide: 5, high: 3, across: 5, up: [0.8, 1.5, 0.7], of: 'wood', board: 0x875934, blind },
      rooms = { name: 'hall', doors: [{ at: [4, 8], wide: 1, high: 2.3, leaves: 1, glazed }] },
      outline = [[0, 0], [0, 8], [8, 8], [8, 0]], // prettier-ignore
      building = readBuilding({ name: 'Shop', outline, storeys: [{ height: 3.4, rooms }] });
    return hangDoor(building.doors[0], building);
  };
  const glass = entrance([]),
    panels = entrance([0]);
  assert.ok(panels.still.wood.count > glass.still.wood.count);
  assert.ok(panels.still.clear.count > 0 && panels.still.clear.count < glass.still.clear.count);
  assert.equal(panels.moving.length, 1);
  assert.deepEqual(panels.moving[0].motion, glass.moving[0].motion);
});
