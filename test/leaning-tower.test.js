import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4 } from 'three';
import { GB } from '../geometry/builder/builder.js';
import { addLeaningTower } from '../geometry/towns/leaning-tower.js';

const tower = { x: 3, y: 5, z: -2, radius: 2.4, height: 40, lean: 0.15 };

// The highest point of what a builder holds, from a scalar offset on.
function peakOf(builder, from = 0) {
  const { positions, count } = builder;
  let at = from;
  for (let i = from; i < count; i += 3) if (positions[i + 1] > positions[at + 1]) at = i;
  return [positions[at], positions[at + 1], positions[at + 2]];
}

test('it leans towards its door, along +z of the builder', () => {
  const stone = new GB();
  addLeaningTower(stone, tower);
  const [x, y, z] = peakOf(stone),
    rise = y - tower.y + 0.4;
  assert.ok(Math.abs(x - tower.x) < 0.02);
  assert.ok(y > tower.y + tower.height);
  assert.ok(Math.abs(z - tower.z - rise * Math.tan(tower.lean)) < 0.02);
});

test('in a turned frame it leans to where its door is turned', () => {
  const stone = new GB();
  stone.M = new Matrix4().makeRotationY(-Math.PI / 2).setPosition(100, 0, 50); // +z goes to -x
  addLeaningTower(stone, tower);
  const [x, y, z] = peakOf(stone);
  assert.ok(Math.abs(x - (100 - tower.z - (y - tower.y + 0.4) * Math.tan(tower.lean))) < 0.02);
  assert.ok(Math.abs(z - (50 + tower.x)) < 0.02);
});

test('what stood in the builder before stays where it was', () => {
  const stone = new GB();
  stone.box(0, 0, 0, 1, 1, 1, [1, 1, 1]);
  const before = Array.from(stone.positions.subarray(0, stone.count));
  addLeaningTower(stone, tower);
  assert.deepEqual(Array.from(stone.positions.subarray(0, before.length)), before);
});

test('its sill is raised to the ground before the door, and what bars the way lies under the lean', () => {
  const low = new GB(),
    high = new GB();
  addLeaningTower(low, tower);
  addLeaningTower(high, { ...tower, doorGround: tower.y + 1 });
  assert.notDeepEqual(low.positions.slice(0, low.count), high.positions.slice(0, high.count));
  const { rounds, porch } = addLeaningTower(new GB(), tower);
  assert.equal(rounds.length, 2);
  assert.ok(rounds.every(({ x, z, radius }) => x === tower.x && z > tower.z && radius === tower.radius + 1));
  assert.ok(porch.z + porch.halfDeep > Math.max(...rounds.map(({ z, radius }) => z + radius)), 'the jambs stand out before the plinth');
});
