import assert from 'node:assert/strict';
import test from 'node:test';
import { GB } from '../geometry/builder/builder.js';
import { bentTimber } from '../geometry/props/timber.js';
import { workedStone } from '../geometry/props/worked-stone.js';
import { createKitFrame } from '../geometry/towns/house-kit-frame.js';
import { mulberry32 } from '../math/numbers/random.js';

// Six times the volume a shape shuts in: right only if it has no hole and every triangle is seen from outside; and whether its light goes out with it.
function shutIn(build) {
  const builder = new GB();
  build(builder);
  const { position, normal, index } = builder.parts(false),
    drawn = index ?? Array.from({ length: position.length / 3 }, (_, i) => i),
    sides = new Map(),
    at = i => [...position.subarray(i * 3, i * 3 + 3)];
  let six = 0,
    lit = 0;
  for (let t = 0; t < drawn.length; t += 3) {
    const three = [drawn[t], drawn[t + 1], drawn[t + 2]],
      [a, b, c] = three.map(at),
      [u, v] = [b, c].map(p => p.map((value, k) => value - a[k])),
      cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    six += a.reduce((sum, value, k) => sum + value * cross[k], 0);
    if (three.every(i => cross.reduce((sum, value, k) => sum + value * normal[i * 3 + k], 0) > 0)) lit++;
    for (const [from, to] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      // prettier-ignore
      const name = [from, to].map(p => p.map(value => value.toFixed(5)).join()).join(' ');
      sides.set(name, (sides.get(name) ?? 0) + 1);
    }
  }
  const open = [...sides.keys()].filter(name => !sides.has(name.split(' ').reverse().join(' '))).length;
  return { volume: six / 6, triangles: drawn.length / 3, lit, open };
}

test('a worked stone is whole, a little less than its box, and keeps to it', () => {
  const plain = shutIn(b => workedStone(b, [3, 1, 2], [0.5, 0.3, 0.2], { turn: 0.4 }, [1, 1, 1])),
    worn = shutIn(b => workedStone(b, [3, 1, 2], [0.5, 0.3, 0.2], { turn: 0.4, chance: mulberry32(3) }, [1, 1, 1]));
  for (const { volume, triangles, lit, open } of [plain, worn]) {
    assert.equal(triangles, 44);
    assert.equal(lit, 44);
    assert.equal(open, 0);
    assert.ok(volume < 0.03 && volume > 0.025, `${volume}`);
  }
  assert.ok(worn.volume < plain.volume);
});

test('a bent timber is whole, as thick as told all along', () => {
  const points = Array.from({ length: 9 }, (_, i) => [0, Math.sin((i / 8) * Math.PI * 0.5), 1 - Math.cos((i / 8) * Math.PI * 0.5)]),
    { volume, lit, triangles, open } = shutIn(b =>
      bentTimber(b, points, { wide: 0.1, thick: 0.12, across: [1, 0, 0], ease: 0.004 }, [1, 1, 1]),
    );
  assert.equal(open, 0);
  assert.equal(lit, triangles);
  assert.ok(Math.abs(volume - 0.012 * (Math.PI / 2)) < 0.0005, `${volume}`);
});

test('a worn beam has its grain along it whatever way it lies, as a plain one has', () => {
  for (const [size, turn] of [
    [[4, 0.16, 0.15], 0],
    [[4, 0.16, 0.15], Math.PI / 2],
    [[0.15, 0.16, 4], 0],
    [[0.15, 3, 0.15], 0],
  ]) {
    const { wood } = createKitFrame().kitNew(),
      white = [1, 1, 1];
    wood.box(0, 0, 0, ...size, white, turn);
    const plain = wood.tg.at(-1);
    workedStone(wood, [0, 0, 0], size, { turn }, white);
    assert.equal(wood.tg.at(-1), plain, `${size} turned by ${turn}`);
  }
});
