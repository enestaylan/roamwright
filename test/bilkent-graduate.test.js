// At the extremes of the shift onto one leg a wrist can clear the hip while the fingers disappear into the trousers.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Ray, Vector3 } from 'three';
import { createGraduate } from '../examples/bilkent/graduate.js';
import { HAND_L, HAND_R, LEG_L, LEG_R, PELVIS, ROOT } from '../geometry/bodies/figure-bones.js';

function pointsOn(mesh, bones) {
  const { skinIndex, skinWeight } = mesh.geometry.attributes,
    points = [];
  for (let i = 0; i < skinIndex.count; i++) {
    let strongest = 0;
    for (let j = 1; j < 4; j++) if (skinWeight.getComponent(i, j) > skinWeight.getComponent(i, strongest)) strongest = j;
    if (bones.includes(skinIndex.getComponent(i, strongest))) points[i] = mesh.getVertexPosition(i, new Vector3());
  }
  return points;
}

// Look outwards from the skin. Extend the hand's box outwards too, to catch fingers entirely under the cloth.
function covered(clothes, skin, bone, outward) {
  const hand = pointsOn(skin, [bone]).filter(Boolean),
    cloth = pointsOn(clothes, [LEG_L, LEG_R, PELVIS, ROOT]),
    indices = clothes.geometry.index.array,
    bounds = new Box3().setFromPoints(hand),
    face = new Box3(),
    ray = new Ray(new Vector3(), outward),
    hit = new Vector3();
  assert.ok(hand.length > 0 && cloth.length > 0);
  bounds.expandByPoint(bounds.getCenter(new Vector3()).add(outward));
  for (let i = 0; i < indices.length; i += 3) {
    const a = cloth[indices[i]],
      b = cloth[indices[i + 1]],
      c = cloth[indices[i + 2]];
    if (!a || !b || !c || !face.setFromPoints([a, b, c]).intersectsBox(bounds)) continue;
    for (const point of hand) {
      ray.origin.copy(point);
      if (ray.intersectTriangle(a, b, c, false, hit)) return true;
    }
  }
  return false;
}

test('the graduate keeps his fingers outside the trousers as his weight shifts and a hand comes to the pocket', () => {
  const graduate = createGraduate({ bare: true }),
    clothes = graduate.figure.hi,
    skin = clothes.getObjectByName('flesh');
  try {
    // Arms hang on either side, then the right hand comes round in front.
    for (const [seconds, bone, outward] of [
      [6, HAND_R, new Vector3(1, 0, 0)],
      [86.5, HAND_L, new Vector3(-1, 0, 0)],
      [147, HAND_R, new Vector3(0, 0, 1)],
    ]) {
      graduate.update(seconds);
      graduate.group.updateMatrixWorld(true);
      clothes.skeleton.update();
      assert.ok(!covered(clothes, skin, bone, outward), `fingers in cloth at ${seconds} s`);
    }
  } finally {
    graduate.dispose();
  }
});
