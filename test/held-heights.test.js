import assert from 'node:assert/strict';
import { test } from 'node:test';
import { holdHeights } from '../geometry/maps/held-heights.js';

const file = (x, z) => 0.1 * x - 0.02 * z;

test('the land goes through what is known and stays the file’s own away from it', () => {
  const heightAt = holdHeights(file, [{ line: [[20, -30], [20, 30]], y: [-4, -3] }, { x: 60, z: 0, y: 9 }], { reach: 25 }); // prettier-ignore
  const isAt = (x, z, y) => assert.ok(Math.abs(heightAt(x, z) - y) < 1e-9, `${x}, ${z}: ${heightAt(x, z)}`);
  isAt(20, -30, -4);
  isAt(20, 0, -3.5);
  isAt(20, 30, -3);
  isAt(60, 0, 9);
  assert.equal(heightAt(-6, 0), file(-6, 0));
  assert.equal(heightAt(20, 56), file(20, 56));
});

test('it has no step anywhere, and lies level between two level lines', () => {
  const heightAt = holdHeights(() => 0, [{ line: [[0, 0], [0, 60]], y: -5 }, { line: [[30, 0], [30, 60]], y: -5 }]); // prettier-ignore
  for (let x = -40; x < 70; x += 0.5) assert.ok(Math.abs(heightAt(x + 0.5, 30.2) - heightAt(x, 30.2)) < 0.25, `a step at ${x}`);
  for (let x = 1; x < 30; x++) assert.ok(Math.abs(heightAt(x, 30) + 5) < 0.9, `${x}: ${heightAt(x, 30)}`);
});
