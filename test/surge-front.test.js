// What a flood brings: its front over a land, and the trees that go down before it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { BufferGeometry, MeshBasicMaterial } from 'three';
import { DATE_PALM, growPalm } from '../geometry/plants/plant-palm.js';
import { createFallingTrees } from '../rendering/plants/falling-trees.js';
import { createSurgeFront } from '../rendering/water/surge-front.js';

const ground = (x, z) => 0.01 * z;

test('a front stands as a wall at its lip, falls back behind it and thins out at its sides', () => {
  const front = createSurgeFront({ from: -120, to: 120, back: -200, ground }),
    { position, color } = front.mesh.geometry.attributes,
    tallest = () => Math.max(...Array.from({ length: position.count }, (_, i) => position.getY(i) - ground(0, position.getZ(i))));
  front.at(0, { clock: 1, high: 10 });
  assert.ok(tallest() > 8 && tallest() < 14, `${tallest()} m`);
  assert.equal(color.getW(0), 0, 'nothing at its very side');
  assert.ok(Math.max(...Array.from({ length: color.count }, (_, i) => color.getW(i))) === 1);
  front.at(40, { clock: 2, high: 0.4, top: 1 });
  const behind = Array.from({ length: position.count }, (_, i) => i).filter(i => position.getZ(i) < 10);
  assert.ok(
    behind.every(i => position.getY(i) <= 1 + 1e-6),
    'level behind it, where it is told a height',
  );
  assert.ok(front.mesh.geometry instanceof BufferGeometry);
});

test('trees wave before the strike and lie the way it ran after it, one after another', () => {
  const palm = height => ({ height, parts: growPalm(height, { ...DATE_PALM, height }).near }),
    { group, at } = createFallingTrees({
      grown: [palm(7), palm(9)],
      material: new MeshBasicMaterial(),
      places: [[0, 0, 0], [6, 0, 0], [12, 1, 0]], // prettier-ignore
      gives: ([x]) => x / 6,
    }),
    leans = () => group.children.map(({ rotation }) => rotation.x);
  at(-1, 0);
  assert.ok(leans().every(lean => lean === 0));
  at(1.6, 0);
  assert.ok(leans()[0] > leans()[1] && leans()[1] > 0 && leans()[2] === 0);
  at(30, 1);
  assert.ok(
    leans().every(lean => Math.abs(lean - 1.42) < 0.1),
    `${leans()}`,
  );
  assert.equal(group.children[2].position.y, 1);
});
