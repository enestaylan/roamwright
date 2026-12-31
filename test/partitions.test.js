import assert from 'node:assert/strict';
import test from 'node:test';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { INNER_WINDOWS, windowsBetween } from '../geometry/premises/inner-windows.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { openingsOf } from '../geometry/premises/room-sight.js';

const house = side => ({
  name: 'Offices',
  outline: [[0, 0], [0, 10], [12, 10], [12, 0]], // prettier-ignore
  storeys: [
    {
      height: 3.2,
      rooms: {
        cut: 'x',
        at: [5],
        parts: [
          { name: 'office', sides: { hall: side }, doors: ['hall'] },
          { name: 'hall', doors: [{ at: [12, 5] }] },
        ],
      },
    },
  ],
});
const innerOf = building => building.walls.find(wall => wall.b !== null);

test('windows in an inner wall keep clear of its doors and are looked through, not walked through', () => {
  const building = readBuilding(house({ windows: { sill: 1, head: 2, wide: 1.4 } })),
    wall = innerOf(building),
    [door] = wall.holes.filter(hole => hole.kind === 'door'),
    panes = wall.holes.filter(hole => hole.kind === 'pane');
  assert.equal(wall.kind, 'wall');
  assert.equal(panes.length, 4);
  for (const { u0, u1, v0, v1 } of panes) {
    assert.ok(u1 <= door.u0 - INNER_WINDOWS.frame.wide || u0 >= door.u1 + INNER_WINDOWS.frame.wide);
    assert.ok(u0 > 0 && u1 < wall.length && Math.abs(v0 - 1) < 1e-9 && Math.abs(v1 - 2) < 1e-9);
  }
  const through = openingsOf(building).filter(({ b, door: way }) => b !== null && !way);
  assert.equal(through.length, 4, 'one sees the other room by each');
  const plain = readBuilding(house('wall')),
    faces = plan => plan.cells.map(cell => buildCell(plan, cell).panes.faces);
  assert.equal(
    faces(building).reduce((sum, n) => sum + n),
    faces(plain).reduce((sum, n) => sum + n) + 4,
    'each pane is laid once, by one of its two rooms',
  );
});

test('a short wall gets one narrow window and a low storey a lower head', () => {
  const [only, ...more] = windowsBetween({ length: 1.2, y: 3, height: 2, doors: [], windows: {} });
  assert.equal(more.length, 0);
  assert.ok(only.u1 - only.u0 < 0.85 && only.v0 > 3 && only.v1 <= 4.8);
  assert.throws(() => windowsBetween({ length: 3, y: 0, height: 3, doors: [], windows: { sill: 2, head: 1 } }), /no height/);
});

test('no window of an inner wall runs into the thick outer wall it ends at', () => {
  const wall = { storey: 0, thick: 0.15, from: [0, 0], to: [0, 3], length: 3, y: 0, height: 3, doors: [], windows: { wide: 5 } },
    outer = { storey: 0, thick: 0.5, from: [-4, 3], to: [4, 3] },
    [alone] = windowsBetween(wall),
    [beside] = windowsBetween(wall, [outer, { ...outer, storey: 1, from: [-4, 0], to: [4, 0] }]);
  assert.ok(alone.u1 > 2.5);
  assert.ok(beside.u1 < 2.5 && beside.u1 > 2.2, `it ends at ${beside.u1}`);
  assert.equal(beside.u0, alone.u0, 'another storey has no say');
});

test('a light stands over a door, with or without windows beside it', () => {
  const door = { u: 2, opening: { wide: 1.6, high: 2.2 } },
    wall = { length: 6, y: 3, height: 3.4, doors: [door] },
    [light, ...none] = windowsBetween({ ...wall, windows: { wide: 0, over: 0.5 } });
  assert.equal(none.length, 0);
  assert.ok(Math.abs(light.u1 - light.u0 - 1.6) < 1e-9 && light.v0 > 5.2 && Math.abs(light.v1 - light.v0 - 0.5) < 1e-9);
  assert.equal(windowsBetween({ ...wall, height: 2.4, windows: { wide: 0, over: 0.5 } }).length, 0, 'no room for one');
  assert.ok(windowsBetween({ ...wall, windows: { over: 0.5 } }).length > 1);
});

test('a wall of glass takes timber posts and boards at its foot', () => {
  const plain = readBuilding(house('glass')),
    timber = readBuilding(house({ glass: { of: 'wood', colour: 0x8a4f2c, every: 0.8, rails: [2.1], panel: { high: 0.95 } } })),
    faces = building => building.cells.map(cell => buildCell(building, cell).faces.faces);
  assert.equal(innerOf(timber).kind, 'glass');
  faces(timber).forEach((count, i) => assert.ok(count > faces(plain)[i] + 10));
});
