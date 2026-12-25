/** Walls of mist thin where they are told to, and specks fill their box. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { createSpecks } from '../rendering/effects/blown-specks.js';
import { createMistWalls } from '../rendering/effects/mist-wall.js';

const alphaAt = ({ geometry }, height) => {
  const { position, color } = geometry.attributes;
  for (let i = 0; i < position.count; i++) if (Math.abs(position.getY(i) - height) < 1e-4) return color.getW(i);
};

test('a wall of mist thins towards its foot and its head, and the nearest is drawn last', () => {
  const walls = createMistWalls({ high: 16, foot: 4, head: 8, up: -2, rings: [{ radius: 30, opacity: 0.9, z: 3 }, { radius: 10, opacity: 0.4 }] }); // prettier-ignore
  assert.equal(walls.children.length, 2);
  const [far, near] = walls.children;
  assert.deepEqual([0, 2, 4, 8, 12, 16].map(y => alphaAt(far, y)), [0, 0.5, 1, 1, 0.5, 0]); // prettier-ignore
  assert.deepEqual(far.position.toArray(), [0, -2, 3]);
  assert.ok(near.renderOrder > far.renderOrder && !near.material.depthWrite);
  const [whole] = createMistWalls({ high: 8, rings: [{ radius: 5, opacity: 1 }] }).children;
  assert.deepEqual([0, 8].map(y => alphaAt(whole, y)), [1, 1]); // prettier-ignore
});

test('specks lie in their box, low when they are told to, and one cloud stands beside itself', () => {
  const specks = createSpecks({ box: [20, 8, 30], count: 400, wrap: 3, low: 2 }),
    [left, middle, right] = specks.children,
    { position } = middle.geometry.attributes;
  assert.equal(left.geometry, right.geometry);
  assert.deepEqual([left.position.x, middle.position.x, right.position.x], [-20, 0, 20]);
  let low = 0;
  for (let i = 0; i < position.count; i++) {
    assert.ok(Math.abs(position.getX(i)) <= 10 && Math.abs(position.getZ(i)) <= 15 && position.getY(i) >= 0 && position.getY(i) <= 8);
    if (position.getY(i) < 4) low++;
  }
  assert.ok(low > 240, `${low} of 400 in the lower half`);
});
