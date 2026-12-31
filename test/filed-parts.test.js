/** Which part lies uppermost at a place, whatever the parts' sizes. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createFiledParts, inConvex } from '../geometry/ground/filed-parts.js';
import { mulberry32 } from '../math/numbers/random.js';

const oblong = (x, z, wide, deep) => [[x, z], [x, z + deep], [x + wide, z + deep], [x + wide, z]]; // prettier-ignore

test('the last part filed lies on top, whether it is a bed or a wood', () => {
  const random = mulberry32(3),
    laid = createFiledParts(),
    rows = Array.from({ length: 400 }, (_, i) => {
      const wide = [3, 20, 90, 700, 5000][i % 5] * (0.5 + random());
      return { x: 2400 * random() - 1600, z: 2400 * random() - 1600, wide, deep: wide * (0.3 + random()) };
    });
  rows.forEach((row, i) => laid.file(oblong(row.x, row.z, row.wide, row.deep), { name: i }));
  const reach = ({ x, z, wide, deep }, px, pz, side = 0) => px + side > x && px < x + wide && pz + side > z && pz < z + deep;
  for (let k = 0; k < 500; k++) {
    const [x, z] = [2600 * random() - 1700, 2600 * random() - 1700],
      over = rows.map((row, i) => (reach(row, x, z) ? i : -1)).filter(i => i >= 0);
    assert.equal(laid.at(x, z)?.name, over.at(-1));
    assert.equal(laid.at(x, z, ({ name }) => name % 2 === 0)?.name, over.filter(i => i % 2 === 0).at(-1));
    assert.deepEqual(
      laid.over(x, z, 16).map(({ name }) => name),
      rows.map((row, i) => (reach(row, x, z, 16) ? i : -1)).filter(i => i >= 0),
    );
    const asked = [];
    assert.ok(!laid.some(x, z, x + 16, z + 16, ({ name }) => (asked.push(name), false)));
    assert.deepEqual([...new Set(asked)].sort((a, b) => a - b), rows.map((row, i) => (reach(row, x, z, 16) ? i : -1)).filter(i => i >= 0)); // prettier-ignore
    assert.equal(
      laid.some(x, z, x + 16, z + 16, () => true),
      asked.length > 0,
    );
  }
});

test('files that share their numbers are ordered together', () => {
  let count = 0;
  const [low, high] = [0, 1].map(() => createFiledParts(() => count++));
  low.file(oblong(0, 0, 4, 4));
  high.file(oblong(0, 0, 4, 4));
  assert.deepEqual([low.at(1, 1).order, high.at(1, 1).order], [0, 1]);
});

test('on a broad tile, a rounded corner stays on the shared edge', () => {
  const index = createFiledParts(undefined, 512);
  index.file(oblong(10, 10, 2, 2), { name: 'field' });
  index.file(oblong(12 + 1e-10, 10, 2, 2), { name: 'road' });
  assert.equal(index.at(12, 11).name, 'road');
  assert.equal(index.at(12 - 1e-6, 11).name, 'field');
  assert.equal(index.over(0, 0, 512).length, 2);
});

test('what a small square remembers is what asking each part gives, on any tile and after more is filed', () => {
  const random = mulberry32(11);
  // many-cornered, slanting, thin ones too
  const rounded = () => {
    const [x, z] = [900 * random() - 450, 900 * random() - 450],
      [wide, deep, corners] = [0.2 + 60 * random() ** 3, 0.2 + 60 * random() ** 3, 3 + Math.floor(random() * 7)],
      turn = random() * 7;
    return Array.from({ length: corners }, (_, i) => {
      const angle = -(i / corners) * Math.PI * 2;
      const [across, along] = [Math.cos(angle) * wide, Math.sin(angle) * deep];
      return [x + across * Math.cos(turn) - along * Math.sin(turn), z + across * Math.sin(turn) + along * Math.cos(turn)];
    });
  };
  for (const tile of [48, 128, 512]) {
    const laid = createFiledParts(undefined, tile),
      parts = [];
    let held = 0;
    for (let round = 0; round < 3; round++) {
      for (let i = 0; i < 300; i++) {
        parts.push(rounded());
        laid.file(parts.at(-1), { name: parts.length - 1 });
      }
      for (let k = 0; k < 1500; k++) {
        // half of them near a corner, where rounding tells
        const near = parts[Math.floor(random() * parts.length)][0],
          [x, z] = k % 2 ? [900 * random() - 450, 900 * random() - 450] : near.map(v => v + (random() - 0.5) * 1e-3),
          name = parts.findLastIndex(part => inConvex(part, x, z));
        assert.equal(laid.at(x, z)?.name ?? -1, name, `at ${x}, ${z} on a tile of ${tile}`);
        held += name >= 0;
      }
    }
    assert.ok(held > 1000, 'most of the places asked for lie on something');
  }
});
