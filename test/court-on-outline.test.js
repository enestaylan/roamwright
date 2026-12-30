// A court from a map's outline lies in the middle of it, turned as it is, and fits.
import assert from 'node:assert/strict';
import test from 'node:test';
import { courtOnOutline } from '../geometry/towns/court-on-outline.js';
import { playCourt } from '../geometry/towns/play-court.js';

const isNear = (a, b, spare = 1e-6) => assert.ok(Math.abs(a - b) < spare, `${a} is not ${b}`),
  // the corners of one outline each lie on one of the other's
  isSame = (one, other) =>
    one.forEach(([x, z]) =>
      assert.ok(
        other.some(([a, b]) => Math.hypot(a - x, b - z) < 1e-6),
        `${x}, ${z}`,
      ),
    );

test('the floor is the outline, whichever side is told first', () => {
  const upright = [[0, 0], [17, 0], [17, 36], [0, 36]], // prettier-ignore
    turned = [[0, 0], [20, 20], [8, 32], [-12, 12]]; // prettier-ignore
  for (const [outline, game] of [
    [upright, 'tennis'],
    [upright.slice(1).concat([upright[0]]), 'tennis'],
    [turned, 'volleyball'],
  ]) {
    // prettier-ignore
    const court = playCourt(courtOnOutline(outline, game));
    isSame(court.points, outline);
  }
  isNear(courtOnOutline(upright).ends, (36 - 23.77) / 2);
});

test('where the floor is too small the court is smaller, and what is no court is told', () => {
  const { game, sides, ends } = courtOnOutline([[0, 0], [30, 0], [30, 12], [0, 12]], 'basketball'), // prettier-ignore
    size = 11.2 / 15;
  isNear(sides, 0.4);
  isNear(ends, (30 - 28 * size) / 2);
  isNear(game.wide, 11.2);
  assert.equal(game.line, 0.05);
  isNear(game.lines[1].radius, 1.8 * size);
  isNear(game.lines[3].end, Math.PI / 2);
  assert.throws(() => courtOnOutline([[0, 0], [9, 0], [9, 9], [0, 9]], 'chess'), /no court "chess"/); // prettier-ignore
});
