// A room that a worker furnishes brings the goods of its shelves with it, told and not drawn, so that the page's painter can stand them.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Matrix4 } from 'three';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { furnishedRoom } from '../geometry/premises/room-furniture.js';
import plan from '../examples/bilkent/buildings/meteksan.js';

const run = steps => {
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
};

test('a room furnished off the page tells its goods where somebody paints them, and draws them itself where nobody does', () => {
  const building = readBuilding(plan),
    { id } = building.rooms.find(({ name }) => name === 'hall'),
    cell = building.cells.find(({ rooms }) => rooms.some(room => room.id === id)),
    within = buildCell(building, cell).floors.get(id),
    told = run(furnishedRoom({ building, id, within, isStocked: true })),
    drawn = run(furnishedRoom({ building, id, within })),
    corners = ({ meshes }) => meshes.reduce((sum, { parts }) => sum + parts.position.length / 3, 0);
  assert.ok(
    told.goods.some(({ rows }) => rows.length > 20),
    'the shelves of a market are full',
  );
  assert.equal(drawn.goods.length, 0);
  assert.ok(corners(drawn) > corners(told), 'the goods are among the meshes');
  // as they come out of a worker: a frame is its elements, which is all a product of matrices reads
  const [{ rows, matrix }] = structuredClone(told.goods),
    [own] = told.goods;
  assert.deepEqual(
    new Matrix4().multiplyMatrices(matrix, rows[0].matrix).elements,
    new Matrix4().multiplyMatrices(own.matrix, own.rows[0].matrix).elements,
  );
});
