// The board of a game and its pieces: they stand and lie where they should, and are the same each time.
import assert from 'node:assert/strict';
import test from 'node:test';
import { GeometryBuilder, buildGameBoard, buildSpilledPieces } from '../index.js';

test('a board and its spilled pieces are the same each time they are built', () => {
  for (const build of [buildGameBoard, buildSpilledPieces]) {
    const [a, b] = [new GeometryBuilder(), new GeometryBuilder()];
    build(a);
    build(b);
    assert.ok(a.parts().position.length > 0);
    assert.deepEqual(b.parts(), a.parts());
  }
});

test('a game board stands on its foot with its pieces over it, and spilled pieces lie on the ground within their reach', () => {
  const span = (build, axis) => {
    const gb = new GeometryBuilder();
    build(gb);
    const { position } = gb.parts();
    let low = Infinity,
      high = -Infinity;
    for (let i = axis; i < position.length; i += 3) {
      low = Math.min(low, position[i]);
      high = Math.max(high, position[i]);
    }
    return [low, high];
  };
  const [foot, top] = span(gb => buildGameBoard(gb), 1),
    [, bare] = span(gb => buildGameBoard(gb, { pieces: 0 }), 1);
  assert.ok(Math.abs(foot) < 1e-6 && top > bare - 0.01 && top < 0.1);
  const [under, over] = span(gb => buildSpilledPieces(gb, { reach: 0.6 }), 1),
    [west, east] = span(gb => buildSpilledPieces(gb, { reach: 0.6 }), 0);
  assert.ok(under > -0.01 && over < 0.03);
  assert.ok(west > -0.65 && east < 0.65 && east - west > 0.5);
});
