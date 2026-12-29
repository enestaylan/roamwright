/** What `timber.js`, `turned.js` and the small parts leave out because nobody would see it. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { GB } from '../geometry/builder/builder.js';
import { scroll } from '../geometry/props/book-parts.js';
import { timber } from '../geometry/props/timber.js';
import { hollow, plainer, radiusAt } from '../geometry/props/turned.js';
import { sidesFor } from '../geometry/meshes/round-sides.js';

const wood = [0.2, 0.15, 0.1];
function board(options) {
  const into = new GB();
  timber(into, [0, 0, 0], [0, 0, 1], { wide: 0.2, thick: 0.04, ...options }, wood);
  return into;
}
// The least and the most of an axis.
function reach(into, axis) {
  const { position } = into.parts(false),
    values = position.filter((_, i) => i % 3 === axis);
  return [Math.min(...values), Math.max(...values)];
}

test('a board draws no face where it lies against another, and still reaches to it', () => {
  const free = board({}),
    lies = board({ against: [[0, 0, -1]] }),
    between = board({
      against: [
        [0, 0, -1],
        [0, 0, 1],
      ],
    });
  assert.ok(lies.drawn < free.drawn && between.drawn < lies.drawn);
  for (const axis of [0, 1, 2]) assert.deepEqual(reach(between, axis), reach(free, axis));
});

test('what is small or far is turned with fewer sides, never fewer than it needs to look round', () => {
  assert.ok(sidesFor(0.4, 0) > sidesFor(0.02, 0));
  for (const radius of [0.01, 0.05, 0.3, 2]) {
    const sides = [0, 1, 2].map(detail => sidesFor(radius, detail));
    assert.deepEqual(
      sides,
      [...sides].sort((a, b) => b - a),
    );
    assert.ok(sides[2] >= 5);
  }
});

test('an outline keeps its ends and the points one would miss', () => {
  const outline = [
    [0.1, 0],
    [0.1003, 0.1],
    [0.1, 0.2],
    [0.16, 0.3],
    [0.1, 0.4],
  ];
  assert.deepEqual(
    plainer(outline, 1).map(([, height]) => height),
    [0, 0.2, 0.3, 0.4],
  );
});

test('a hollow thing stays inside its own wall at every distance', () => {
  const goblet = [
    [0.04, 0],
    [0.008, 0.02],
    [0.008, 0.08],
    [0.04, 0.11],
    [0.045, 0.16],
  ];
  for (const detail of [0, 1, 2]) {
    const whole = hollow(goblet, 0.004, detail),
      inside = whole.slice(goblet.length);
    for (const [radius, height] of inside) assert.ok(radius < radiusAt(goblet, height), `${radius} at ${height}`);
  }
});

test('a scroll in a rack is closed only where one sees it', () => {
  const drawn = ends => {
    const into = new GB();
    scroll(into, { detail: 1, ends });
    return into.drawn;
  };
  assert.ok(drawn(1) < drawn(2));
});
