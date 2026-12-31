/** A glazed lean-to is closed where it is glazed, open at its doors, and its roof lies on its front. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Vector3 } from 'three';
import { GB } from '../geometry/builder/builder.js';
import { glazedLeanTo } from '../geometry/props/glazed-lean-to.js';
import { buildThing } from '../geometry/props/thing-kinds.js';

const TOLD = { wide: 9, deep: 1.5, high: 2.2, rise: 0.6, over: 0.1, across: [1, 1, 1.8, 1, 1, 1.8], bar: 0.08 },
  placeOf = ({ at }) => new Vector3().setFromMatrixPosition(at);

const boxOf = write => {
  const into = new GB();
  write(into);
  return new Box3().setFromBufferAttribute(into.build().getAttribute('position'));
};

test('it is as large as its room says, at every distance', () => {
  for (const detail of [0, 1, 2]) {
    const { min, max } = boxOf(into => buildThing(into, 'glazedLeanTo', { ...TOLD, detail }));
    assert.ok(Math.abs(max.x - min.x - 9.2) < 0.02, 'its roof passes the ends');
    assert.ok(Math.abs(max.z - 1.6) < 0.02 && min.z > -0.02, 'it goes out from its wall and not into it');
    assert.ok(max.y > 2.8 && max.y < 2.95 && min.y > -0.01, `its roof meets the wall at ${max.y}`);
  }
});

test('what bars the way is its front and its ends, but for the doors', () => {
  const closed = glazedLeanTo(new GB(), TOLD),
    open = glazedLeanTo(new GB(), { ...TOLD, doors: [{ column: 2, high: 2, leaves: 0 }] });
  assert.equal(closed.walls.length, 3);
  assert.equal(open.walls.length, 4);
  const [way] = open.ways,
    { x } = placeOf(way),
    front = open.walls.filter(wall => wall.wide > 0.1);
  for (const wall of front) assert.ok(Math.abs(placeOf(wall).x - x) >= (wall.wide + way.wide) / 2 - 1e-6, 'a wall stands in the doorway');
  assert.ok(Math.abs(front.reduce((sum, wall) => sum + wall.wide, 0) + (9 * 1.8) / 7.6 - 9) < 1e-6);
  assert.equal(open.leaves.length, 0);
});

test('a sign hangs in the middle of its own pane, outside the glass', () => {
  const bare = boxOf(into => glazedLeanTo(into, { ...TOLD, over: 0 })),
    signed = boxOf(into => glazedLeanTo(into, { ...TOLD, over: 0, signs: [0], sign: { thick: 0.3 } }));
  assert.ok(signed.max.z > bare.max.z + 0.2);
  assert.throws(() => glazedLeanTo(new GB(), { ...TOLD, sign: { width: 1 }, signs: [0] }), /width/);
});
