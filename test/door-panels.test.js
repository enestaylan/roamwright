import assert from 'node:assert/strict';
import test from 'node:test';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { hangDoor, isSeenThrough } from '../geometry/premises/hung-ways.js';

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

test('the lower panel travels with each sliding leaf and leaves the upper glass clear', () => {
  const entrance = blind => {
    const look = { panes: [1, 2], blind, board: 0xbcc2c3 },
      glazed = { wide: 4, across: 4, high: 2.4, up: [1.2, 1.2] },
      rooms = { name: 'hall', doors: [{ at: [4, 8], wide: 2, high: 2.4, leaves: 2, kind: 'sliding', glazed, look }] },
      outline = [[0, 0], [0, 8], [8, 8], [8, 0]], // prettier-ignore
      building = readBuilding({ name: 'Shop', outline, storeys: [{ height: 3.4, rooms }] });
    return hangDoor(building.doors[0], building);
  };
  const clear = entrance([]),
    screened = entrance([0]);
  assert.equal(screened.moving.length, 2);
  for (const [i, leaf] of screened.moving.entries()) {
    const other = clear.moving[i];
    assert.equal(leaf.parts.clear.count * 2, other.parts.clear.count);
    assert.ok(leaf.parts.clear.count > 0 && leaf.parts.metal.count > other.parts.metal.count);
    assert.deepEqual(leaf.motion, other.motion);
  }
  assert.equal(screened.still.clear.count, clear.still.clear.count);
});

test('a door without sidelights stops the view only when every row is boarded', () => {
  const look = { panes: [1, 2], blind: [0] };
  assert.ok(isSeenThrough({ look }));
  assert.equal(isSeenThrough({ look: { ...look, blind: [0, 1] } }), false);
});
