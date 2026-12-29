// The ground under the rows of a car park: a plane from the lane on, where the land would fall away under the cars; the cars stand on it on their four wheels.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BAY_GRADES, bayGrades } from '../geometry/ground/bay-grades.js';
import { carPark } from '../geometry/ground/car-park.js';
import { workedHeights } from '../geometry/ground/ground-heights.js';
import { carsInBays } from '../rendering/vehicles/street-traffic-view.js';

const lane = [[0, 6], [40, 6]], // prettier-ignore
  { bays } = carPark({ points: [[0, 3], [40, 3], [40, 14], [0, 14]], aisles: [{ line: lane, width: 6 }] }), // prettier-ignore
  bank = (x, z) => 0.03 * x - 0.05 * Math.max(0, z - 8) ** 2; // it climbs along the lane and falls away behind it

// How far the worst wheel of a car is off the ground.
function off({ x, y, z, yaw, pitch, bank: over }, heightAt) {
  const [ax, az] = [Math.sin(yaw), Math.cos(yaw)];
  return Math.max(
    ...[
      [1.4, 0.78],
      [1.4, -0.78],
      [-1.4, 0.78],
      [-1.4, -0.78],
    ].map(
      (
        [on, aside], // prettier-ignore
      ) => Math.abs(y + Math.sin(pitch) * on + Math.sin(over) * aside - heightAt(x + ax * on + az * aside, z + az * on - ax * aside)),
    ),
  );
}

test('a row over a bank becomes a plane that starts at its lane, and its cars stand on four wheels', () => {
  const grades = bayGrades(bays, { heightAt: bank, lanes: [lane] }),
    heightAt = workedHeights({ heightAt: bank, grades }),
    worst = land => Math.max(...carsInBays(bays, { heightAt: land, taken: 1 }).map(car => off(car, land)));
  assert.equal(grades.length, 1);
  assert.ok(worst(bank) > 0.05, `${worst(bank)} m before`);
  assert.ok(worst(heightAt) < 0.02, `${worst(heightAt)} m`);
  const [front, back] = [heightAt(20, 9.1), heightAt(20, 13.9)];
  assert.ok(Math.abs(front - bank(20, 9)) < 0.1, 'at the height of the lane');
  assert.ok(front - back <= BAY_GRADES.deep * BAY_GRADES.steepest + 0.01 && front > back, 'and falls from it no more than it may');
});

test('even rows are left as they are, and those far from any lane keep their middle', () => {
  assert.deepEqual(bayGrades(bays, { heightAt: (x, z) => 0.05 * x + 0.02 * z, lanes: [lane] }), []);
  const [row] = bayGrades(bays, { heightAt: bank }),
    { x, z } = bays[8];
  assert.ok(Math.abs(row.y(x, z) - (bank(x, z - 2.6) + bank(x, z + 2.6)) / 2) < 0.02);
});
