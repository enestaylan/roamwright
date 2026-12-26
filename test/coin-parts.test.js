/** Struck coins: one lies where it is laid, and rows of them follow what they lie on. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { coinHeap, coinShape, layBacking, layCoin, layCoinRows, strewCoins } from '../geometry/props/coin-parts.js';

// A sink that keeps where each coin lies and which way it looks.
function kept() {
  const coins = [];
  return {
    coins,
    add: (geometry, color, matrix) =>
      coins.push({
        geometry,
        color,
        at: new Vector3().setFromMatrixPosition(matrix),
        out: new Vector3().setFromMatrixColumn(matrix, 1).normalize(),
      }),
  };
}

test('a coin lies where it is told, its face the way it is told, and shares its shape', () => {
  const sink = kept();
  layCoin(sink, { at: [1, 2, 3], out: [0, 0, 5] });
  layCoin(sink, { at: [0, 0, 0] });
  assert.deepEqual(sink.coins[0].at.toArray(), [1, 2, 3]);
  assert.ok(sink.coins[0].out.distanceTo(new Vector3(0, 0, 1)) < 1e-6);
  assert.equal(sink.coins[0].geometry, sink.coins[1].geometry);
  coinShape().computeBoundingBox();
  assert.ok(Math.abs(coinShape().boundingBox.max.x - 0.5) < 1e-6);
});

test('rows go round what they lie on, lean as it narrows, and leave bare what they are told', () => {
  const stations = [[0, 0.1, 0.06], [-0.3, 0.05, 0.03]], // prettier-ignore
    sink = kept(),
    count = layCoinRows(sink, { stations, wide: 0.03 });
  assert.equal(count, sink.coins.length);
  for (const { at, out } of sink.coins) {
    const share = -at.y / 0.3,
      [wide, deep] = [0.1 - 0.05 * share, 0.06 - 0.03 * share];
    assert.ok(Math.abs((at.x / wide) ** 2 + (at.z / deep) ** 2 - 1) < 1e-6, 'on its round');
    assert.ok(out.x * at.x + out.z * at.z > 0, 'it looks outward');
    assert.ok(out.y < 0, 'and down, where the limb narrows downward');
  }
  const half = kept();
  layCoinRows(half, { stations, from: -1, to: 1, but: row => row === 2 });
  assert.ok(half.coins.length < sink.coins.length && half.coins.every(({ at }) => at.z > 0));
  const again = kept();
  layCoinRows(again, { stations, wide: 0.03 });
  assert.deepEqual(again.coins[7].at, sink.coins[7].at);
});

test('what they are laid on looks outward whichever end it is told from', () => {
  for (const stations of [
    [
      [0, 0.1, 0.06],
      [-0.3, 0.05, 0.03],
    ],
    [
      [-0.3, 0.05, 0.03],
      [0, 0.1, 0.06],
    ],
  ]) {
    // prettier-ignore
    const into = new GeometryBuilder();
    layBacking(into, { stations, color: [0.1, 0.1, 0.1] });
    for (let i = 0; i < into.p.length; i += 3) assert.ok(into.p[i] * into.n[i] + into.p[i + 2] * into.n[i + 2] > 0);
  }
});

test('a heap of coins fills what it lies in, and has as many as it is told', () => {
  const heap = options => {
      const into = new GeometryBuilder();
      const { top } = coinHeap(into, { wide: 0.6, deep: 0.4, high: 0.1, ...options });
      return { into, top };
    },
    bare = heap({ count: 0 }).into.count,
    { into, top } = heap({ count: 50 });
  assert.equal(into.count - bare, 2 * (heap({ count: 25 }).into.count - bare));
  assert.equal(top.at.elements[13], 0.1);
  for (let i = 0; i < into.p.length; i += 3)
    assert.ok(Math.abs(into.p[i]) < 0.32 && into.p[i + 1] < 0.13 && Math.abs(into.p[i + 2]) < 0.22);
});

test('coins that were dropped lie about their place, each on its own ground and at its own slant', () => {
  const sink = kept();
  strewCoins(sink, { x: 10, z: 4, reach: 0.6, count: 30, wide: 0.04, ground: x => x / 10 });
  assert.equal(sink.coins.length, 30);
  for (const { at, out } of sink.coins) {
    assert.ok(Math.abs(at.x - 10) <= 0.6 && Math.abs(at.z - 4) <= 0.6);
    assert.ok(Math.abs(at.y - at.x / 10 - 0.01) < 1e-6 && out.y > 0.9);
  }
  assert.ok(new Set(sink.coins.map(({ out }) => out.x)).size > 20);
});
