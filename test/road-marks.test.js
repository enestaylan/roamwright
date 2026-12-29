// Marks on a road lie where they are asked for and nowhere else: bars across a crossing, dashes along a bent lane, plates on the pavement.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { layGround } from '../geometry/ground/laid-ground.js';
import { roadMarks } from '../geometry/ground/road-marks.js';

const road = { surface: 'asphalt', colour: 0x4a4a4c },
  groundOf = (areas, before = []) =>
    layGround({ heightAt: () => 0, rect: { x0: -20, z0: -20, x1: 20, z1: 60 }, areas: [...before, ...areas], base: road });

test('a crossing is bars with road between them, evenly spread from kerb to kerb', () => {
  const marks = roadMarks([{ line: [[-6, 0], [6, 0]], bars: { long: 3, wide: 0.5, gap: 0.5 } }]), // prettier-ignore
    ground = groundOf(marks);
  assert.equal(marks.length, 12);
  assert.equal(ground.surfaceAt(-5.5, 1.4), 'marking');
  assert.equal(ground.surfaceAt(-5, 0), 'asphalt');
  assert.equal(ground.surfaceAt(-5.5, 1.6), 'asphalt');
  assert.equal(ground.surfaceAt(5.5, -1.4), 'marking');
});

test('its plates lie on the pavement, at its height', () => {
  const pavement = { points: [[6, -9], [6, 9], [12, 9], [12, -9]], rise: 0.15, group: 'pavement', surface: 'flags', colour: 0x777777 }, // prettier-ignore
    row = { line: [[-6, 0], [6, 0]], bars: { long: 3, wide: 0.5, gap: 0.5 }, plates: { rise: 0.15, group: 'pavement', colour: 0xddaa22 } }, // prettier-ignore
    ground = groundOf(roadMarks([row]), [pavement]);
  assert.equal(ground.areaAt(6.7, 0).colour, 0xddaa22);
  assert.ok(Math.abs(ground.heightAt(6.7, 0) - 0.15) < 1e-9);
  assert.equal(ground.surfaceAt(6.7, 2), 'flags');
});

test('lines lie to the right as one goes along, follow a bend, and are left out at the ends and in the gaps', () => {
  const ground = groundOf(
    roadMarks([
      { line: [[0, 0], [0, 40]], at: [3], ends: [2, 2], dash: [3, 5] }, // prettier-ignore
      { line: [[-14, 0], [-14, 20], [-4, 30]], width: 1.6, colour: 0x3f7f58 }, // prettier-ignore
    ]),
  );
  // southward, so the right is the west
  assert.equal(ground.surfaceAt(-3, 3), 'marking');
  assert.equal(ground.surfaceAt(3, 3), 'asphalt');
  assert.equal(ground.surfaceAt(-3, 1), 'asphalt');
  assert.equal(ground.surfaceAt(-3, 6), 'asphalt');
  assert.equal(ground.surfaceAt(-3, 11), 'marking');
  for (const [x, z] of [[-14, 10], [-14, 20], [-9, 25]]) assert.equal(ground.areaAt(x, z).colour, 0x3f7f58); // prettier-ignore
});

test('marks lie at the height of a road that has one of its own', () => {
  const line = [[0, 0], [0, 9]]; // prettier-ignore
  assert.ok(roadMarks([{ line, y: 6.5, dash: [3, 1] }]).every(({ y }) => y === 6.5));
  assert.ok(roadMarks([{ line }]).every(area => !('y' in area)));
});

test('marks lie as much lower than the land as their road does, the bars of a crossing too', () => {
  const sunk = { points: [[-9, -9], [-9, 50], [9, 50], [9, -9]], rise: -0.13, surface: 'asphalt', colour: 0x4a4a4c, group: 'road' }, // prettier-ignore
    marks = roadMarks([
      { line: [[0, 10], [0, 30]], rise: -0.13 }, // prettier-ignore
      { line: [[-6, 0], [6, 0]], bars: { long: 3, wide: 0.5, gap: 0.5 }, rise: -0.13 }, // prettier-ignore
    ]),
    ground = groundOf(marks, [sunk]);
  for (const [x, z] of [
    [0, 20],
    [-5.5, 0],
    [5.5, 1],
  ]) {
    // prettier-ignore
    assert.equal(ground.surfaceAt(x, z), 'marking');
    assert.ok(Math.abs(ground.heightAt(x, z) + 0.13) < 1e-9, `${ground.heightAt(x, z)} at ${x}, ${z}`);
  }
});
