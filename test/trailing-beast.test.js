// A beast whose body follows its head.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BufferGeometry, Float32BufferAttribute, Group, MeshBasicMaterial, Vector3 } from 'three';
import { createTrailingBeast } from '../rendering/animals/trailing-beast.js';

const middles = Array.from({ length: 12 }, (_, i) => -4 - i * 2),
  still = { hump: { tall: 0, long: 20, every: 5 }, wind: { wide: 0, long: 30, every: 5 } };
function worm(extra = {}) {
  const group = new Group(),
    skin = new BufferGeometry().setAttribute('position', new Float32BufferAttribute([0, 0, 0], 3)),
    beast = createTrailingBeast(group, skin, new MeshBasicMaterial(), {
      head: 5,
      hinge: 1,
      middles,
      rides: middles.map(() => 0),
      ways: still,
      ...extra,
    });
  return { group, ...beast, bones: beast.mesh.skeleton.bones };
}

test('its body lies where its head has been, straight behind it where it has not', () => {
  const { group, update, mesh, bones } = worm(),
    at = new Vector3();
  update(1 / 30, 0);
  assert.equal(mesh.visible, false, 'until it moves there is no way it came');
  for (let i = 0; i <= 100; i++) {
    group.position.set(i <= 60 ? 0 : (i - 60) * 0.3, 0, Math.min(i, 60) * 0.3); // up along z, then off to +x: a corner at 18
    update(1 / 30, i / 30);
  }
  assert.equal(mesh.visible, true);
  bones[2 + 1].getWorldPosition(at); // the second segment, six metres back: on the second leg
  assert.ok(Math.abs(at.z - 18) < 0.3 && Math.abs(at.x - 6) < 0.3, `${at.x} ${at.z}`);
  bones[2 + 9].getWorldPosition(at); // twenty-two metres back: round the corner, ten up the first leg
  assert.ok(Math.abs(at.x) < 0.3 && Math.abs(at.z - 8) < 0.4, `${at.x} ${at.z}`);
});

test('its mood moves its head, and it can lose it', () => {
  const calm = { thrash: 0, rear: 0, gape: 0.1, snap: 0 },
    { group, update, mood, behead, bones } = worm({ ways: { ...still, moods: { calm, angry: { ...calm, rear: 0.4, gape: 0.7 } } } });
  mood('angry');
  for (let i = 0; i < 120; i++) {
    group.position.z = i * 0.1;
    update(1 / 30, i / 30);
  }
  assert.ok(bones[0].rotation.x < -0.35 && bones[1].rotation.x > 0.6);
  behead();
  update(1 / 30, 4);
  assert.ok(bones[0].scale.x < 0.01);
});
