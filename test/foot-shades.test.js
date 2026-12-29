import assert from 'node:assert/strict';
import test from 'node:test';

import { footShades } from '../rendering/shadows/foot-shades.js';

const table = { x: 2, y: 3.71, z: -1, hx: 0.6, hy: 0.03, hz: 0.4, floor: 3 },
  chest = { x: 0, y: 3.4, z: 0, hx: 0.5, hy: 0.4, hz: 0.3, ry: Math.PI / 2, floor: 3 };
const read = geometry => {
  const [place, colour] = ['position', 'color'].map(name => geometry.getAttribute(name));
  return Array.from({ length: place.count }, (_, i) => ({ x: place.getX(i), y: place.getY(i), z: place.getZ(i), dark: colour.getW(i) }));
};
const darkest = box => Math.max(...read(footShades([box])).map(({ dark }) => dark));

test('a thing darkens the floor under it, the more the lower it stands, and nothing at the rim of its shade', () => {
  assert.ok(darkest(chest) > darkest(table) * 1.4);
  const corners = read(footShades([table]));
  assert.ok(
    corners.every(({ y }) => y > 3 && y < 3.03),
    'it lies on the floor',
  );
  for (const { x, z, dark } of corners) if (Math.abs(x - 2) > 0.6 || Math.abs(z + 1) > 0.4) assert.equal(dark, 0);
});

test('it turns with the thing, faces up, and leaves out rods and what hangs high', () => {
  const corners = read(footShades([chest]));
  assert.ok(Math.max(...corners.map(({ z }) => z)) > Math.max(...corners.map(({ x }) => x)), 'its long side lies along z now');
  const { index } = footShades([chest]);
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => corners[index.getX(i + k)]);
    assert.ok((b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z) > -1e-9);
  }
  assert.equal(
    footShades([
      { ...chest, hx: 0.01 },
      { ...table, y: 5.2 },
    ]),
    null,
  );
});
