// Marks on a road lie where they are asked for and nowhere else: bars across a crossing, dashes along a bent lane, plates on the pavement.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SURFACE } from '../geometry/builder/city-surface.js';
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

test('tactile ribs turn with a pavement and the warning plates have studs instead', () => {
  const marks = roadMarks([
      {
        line: [
          [0, 0],
          [0, 8],
          [8, 8],
        ],
        width: 0.3,
        surface: 'tactile',
        seed: 6,
      },
      {
        line: [
          [10, 0],
          [18, 0],
        ],
        bars: { long: 3, wide: 0.5, gap: 0.5 },
        plates: {},
      },
    ]),
    ground = groundOf(marks);
  assert.equal(ground.surfaceAt(9.2, 0), 'tactile');
  assert.equal(ground.areaAt(9.2, 0).seed, 0);
  assert.equal(ground.surfaceAt(0.16, 3), 'asphalt');
  const legs = new Set();
  for (const { faces } of ground.tiles()) {
    const { position, along, kind } = faces.parts();
    for (let i = 0; i < position.length / 3; i++) {
      if (kind[4 * i] !== SURFACE.tactile || kind[4 * i + 1] !== 6) continue;
      const x = position[3 * i],
        z = position[3 * i + 2];
      if (x < 1 && z > 7) continue;
      const straight = x < 1;
      assert.ok(Math.abs(along[2 * i + 1] - (straight ? z : 8 + x)) < 1e-5);
      assert.ok(Math.abs(along[2 * i]) < 0.151);
      legs.add(straight);
    }
  }
  assert.equal(legs.size, 2);
});
