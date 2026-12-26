// The steps of people on their way in a film, and values read between marks.
import assert from 'node:assert/strict';
import test from 'node:test';
import { betweenMarks } from '../math/numbers/between.js';
import { fileSteps, guardSteps, partySteps, walkEnds, walkSteps, wayPoint } from '../runtime/films/script-ways.js';

const ROAD = [[0, 0], [0, -40], [30, -40]]; // prettier-ignore

test('each leg of a walk begins as the last ends, at one pace, and may have a rest and a height', () => {
  assert.deepEqual(walkSteps(2, 'ann', [[0, 0], [4, 0], [4, 6, 1.5]], { pace: 2, rests: [1] }), [[2, 'move', 'ann', 4, 0, 2], [5, 'move', 'ann', 4, 6, 3, 1.5]]); // prettier-ignore
  assert.equal(walkEnds(walkSteps(2, 'ann', [[0, 0], [4, 0]], { pace: 2 })), 4); // prettier-ignore
  assert.equal(walkSteps(0, 'ann', [[0, 0], [0.01, 0]], { least: 0.4 })[0][5], 0.4); // prettier-ignore
});

test('a file goes round the corner of its way, each at its side of it', () => {
  assert.deepEqual(wayPoint(ROAD, 50), [10, -40]);
  assert.deepEqual(wayPoint(ROAD, 10, 1), [-1, -10]);
  const steps = fileSteps(0, 'ox', ROAD, [10, 60], { pace: 1 });
  assert.deepEqual(steps.map(([t, , , x, z]) => [t, x, z]), [[0, 0, -40], [30, 20, -40]]); // prettier-ignore
});

test('a party keeps its order round a corner, set down where it starts', () => {
  const steps = partySteps(1, ROAD, 2, { ann: [0, 0], bob: [2, 0] });
  assert.deepEqual(steps[0], [1, 'place', 'ann', 0, 0, null, 0, -40]);
  const [, , last] = steps.filter(([, , who]) => who === 'bob');
  assert.ok(Math.abs(last[3] - 28) < 1e-9 && Math.abs(last[4] + 40) < 1e-9 && Math.abs(last[5] - 15) < 1e-9);
});

test('guards step aside and come back, never two at one time', () => {
  const steps = guardSteps(['a', 'b'], [[0, 0], [5, 0]], 0, 12); // prettier-ignore
  assert.ok(steps.some(([, , id]) => id === 'b') && steps.every(([t]) => t < 12));
  assert.deepEqual(steps.filter(([, , id]) => id === 'a')[1].slice(3, 5), [0, 0]);
});

test('a value is read between marks, rising or falling, and stays at the ends', () => {
  const up = betweenMarks([[0, 0], [10, 5], [20, 5]]), // prettier-ignore
    down = betweenMarks([[8, 1, 10], [4, 3, 30]]); // prettier-ignore
  assert.deepEqual([up(-3), up(4), up(15), up(99)], [0, 2, 5, 5]);
  assert.deepEqual([down(9), down(6), down(0)], [[1, 10], [2, 20], [3, 30]]); // prettier-ignore
});
