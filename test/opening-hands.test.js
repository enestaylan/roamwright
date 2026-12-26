import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { createOpeningHands, openingHandGeometry } from '../rendering/effects/opening-hands.js';
import { createLightShafts, shaftsAbout } from '../rendering/light/light-shafts.js';

const highest = (geometry, name) => {
  const { array } = geometry.attributes[name];
  let top = -Infinity;
  for (let i = 1; i < array.length; i += 3) top = Math.max(top, array[i]);
  return top;
};

test('a hand opens from its wrist: the fingers rise, the arm under it stays', () => {
  const geometry = openingHandGeometry({ arm: { bend: 0.1 } }),
    { position, bendTo, bendBy } = geometry.attributes;
  assert.ok(highest(geometry, 'bendTo') > highest(geometry, 'position') + 0.05);
  assert.equal(bendTo.count, position.count);
  const from = new Vector3(),
    to = new Vector3(),
    by = new Vector3();
  let arms = 0;
  for (let i = 0; i < position.count; i++) {
    from.fromBufferAttribute(position, i);
    if (from.y > -0.1) continue;
    arms++;
    assert.ok(from.distanceTo(to.fromBufferAttribute(bendTo, i)) < 1e-5 && from.distanceTo(by.fromBufferAttribute(bendBy, i)) < 1e-5);
  }
  assert.ok(arms > 50);
});

test('many hands are one draw for each side, each at its own place and as open as it is told', () => {
  const hands = createOpeningHands({ count: 5, pairs: true, detail: 2 });
  assert.deepEqual(
    hands.meshes.map(mesh => mesh.count),
    [3, 2],
  );
  for (let i = 0; i < 5; i++) hands.set(i, new Matrix4().makeTranslation(i, 0, 0), i / 4);
  const [, left] = hands.meshes,
    place = new Matrix4();
  left.getMatrixAt(1, place);
  assert.equal(place.elements[12], 3);
  assert.equal(left.geometry.attributes.handOpen.getX(1), 0.75);
  hands.dispose();
});

test('shafts of light begin where they are told and stream as far; with no light they are not drawn', () => {
  const shafts = shaftsAbout({ count: 4, out: 2, from: 1, rise: 0.5, long: [3, 6], leans: 0 }),
    rays = createLightShafts({ shafts, count: 2 });
  rays.mesh.geometry.computeBoundingBox();
  const { min, max } = rays.mesh.geometry.boundingBox;
  assert.ok(Math.abs(min.y - 1) < 1e-5 && Math.abs(max.y - 8.5) < 1e-5);
  assert.deepEqual(
    shafts.map(({ long }) => long),
    [3, 4, 5, 6],
  );
  rays.shine(0);
  assert.equal(rays.mesh.visible, false);
  rays.shine(0.5);
  assert.equal(rays.mesh.visible, true);
  rays.dispose();
});
