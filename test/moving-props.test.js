// Props of a scene that change while they are seen: parts that go by rows of data, leaves that settle, light without a lamp.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Group, Matrix4, MeshBasicMaterial, Vector3 } from 'three';
import { createStageProps } from 'roamwright/geometry/props/stage-props.js';
import { createGlowCloud } from 'roamwright/rendering/light/glow-cloud.js';
import { createLightPatches, restless } from 'roamwright/rendering/light/light-patches.js';
import { createMovingProp } from 'roamwright/rendering/props/moving-prop.js';
import { createPosedProp } from 'roamwright/rendering/props/posed-prop.js';
import { createScatteredLeaves } from 'roamwright/rendering/props/scattered-leaves.js';

const material = new MeshBasicMaterial();

test('a prop told as rows keeps what shines by itself in a mesh of its own', () => {
  const glow = new MeshBasicMaterial(),
    { solid } = createStageProps({ material: () => material, glow: () => glow }),
    drawnWith = rows => solid('x', rows)().children.map(mesh => mesh.material);
  assert.deepEqual(new Set(drawnWith([{ thing: 'loaf' }, { thing: 'lantern', at: [0.3, 0, 0] }])), new Set([material, glow]));
  assert.deepEqual(drawnWith([{ thing: 'loaf' }]), [material]);
});

test('a part goes from row to row, keeps what a row does not say, and may be asked for out of turn', () => {
  const { parts, update } = createMovingProp(
      [{ build: b => b.box(0, 1, 0, 1, 2, 0.1, [1, 1, 1]), track: [[1, { x: 2 }], [2, { turn: -1 }, share => share], [4, { x: 0 }]] }], // prettier-ignore
      { material },
    ),
    [door] = parts;
  update(5);
  assert.deepEqual([door.position.x, door.rotation.y], [0, -1]);
  update(1.5);
  assert.deepEqual([door.position.x, door.rotation.y], [2, -0.5]);
  update(0);
  assert.deepEqual([door.position.x, door.rotation.y], [2, 0]);
  assert.throws(() => createMovingProp([{ build: () => {}, track: [[0, { yaw: 1 }]] }], { material }), /"yaw"/);
});

test('a part let go falls to what stops it, and is seen only between its seconds', () => {
  const { parts, update } = createMovingProp(
      [{ build: b => b.box(0, 1, 0, 1, 2, 0.1, [1, 1, 1]), drops: { after: 1, high: 2, to: -0.8 }, shown: [0.5, 9] }],
      { material },
    ),
    [ramp] = parts,
    leanAt = seconds => (update(seconds), ramp.rotation.x);
  assert.equal(leanAt(0.2), 0);
  assert.equal(ramp.visible, false);
  assert.ok(leanAt(1.4) < 0 && ramp.visible);
  assert.ok(Math.abs(leanAt(8) + 0.8) < 0.05, `it lies at ${leanAt(8)}`);
  const [alone, pushed] = [0, 2].map(push => createMovingProp([{ build: new Group(), drops: { after: 0, high: 2, to: 0.8, push } }]));
  for (const each of [alone, pushed]) each.update(0.3);
  assert.ok(pushed.parts[0].rotation.x > alone.parts[0].rotation.x + 0.3, 'what is pushed goes over sooner');
});

test('leaves lift, fly out and lie flat on the floor within their reach', () => {
  const { mesh, update } = createScatteredLeaves({ material, count: 12, far: [0.4, 1] }),
    matrix = new Matrix4(),
    placesAt = seconds => {
      update(seconds);
      return Array.from({ length: 12 }, (_, i) => (mesh.getMatrixAt(i, matrix), new Vector3().setFromMatrixPosition(matrix)));
    };
  assert.ok(placesAt(0.4).some(({ y }) => y > 0.1));
  for (const { x, y, z } of placesAt(9)) {
    const far = Math.hypot(x, z);
    assert.ok(far > 0.39 && far < 1.01 && y < 0.03, `${far} m out, ${y} m up`);
  }
});

test('patches of light lie or stand as they are told, fade to nothing at the edge, and swell', () => {
  const lying = createLightPatches([{ wide: 2, long: 4, lies: true }], { light: [0.5, 1, 1], fades: 0.4 }).mesh,
    standing = createLightPatches([{ up: 2 }, { up: 2, z: 5 }], { over: false }),
    box = new Box3().setFromObject(lying),
    { color } = lying.geometry.attributes;
  assert.ok(Math.abs(box.max.y) < 1e-9 && Math.abs(box.max.z - 2) < 1e-6);
  assert.equal(color.getW(0), 0);
  assert.ok(Array.from({ length: color.count }, (_, i) => color.getW(i)).includes(1));
  assert.equal(standing.mesh.material.transparent, false, 'a lit window is no see-through thing');
  standing.shine(0.5);
  assert.equal(standing.mesh.material.color.r, 0.5);
  for (let s = 0; s < 60; s += 0.1) assert.ok(restless(s) > 0.3 && restless(s) < 0.9);
});

test('a glow gathers, and the light it sheds with it', () => {
  const { group, light, update } = createGlowCloud({ gathers: 4, lights: { power: 10, reach: 6 } });
  assert.ok(light.power > 0 && light.power < 0.02);
  update(4);
  assert.ok(light.power > 8 && light.power < 11 && light.reach === 6);
  assert.equal(group.children[0].scale.x, 1.9);
});

test('a part goes to a named pose when it is told, in its own time, and back from wherever it is', () => {
  const block = b => b.box(0, 0, 0, 1, 1, 1, [1, 1, 1]),
    { parts, go, set, update } = createPosedProp(
      [
        { name: 'box', build: block, poses: { up: { y: 2 }, tipped: { y: 2, roll: 1 } }, takes: 1 },
        { name: 'lid', build: block, at: [0, 1, 0], poses: { off: { x: 3 } }, takes: 1, arcs: 0.5 },
      ],
      { material },
    );
  go('up');
  update(0.5);
  assert.deepEqual([parts.box.position.y, parts.lid.position.x], [1, 0]);
  go('rest', 'box');
  update(2);
  assert.equal(parts.box.position.y, 0);
  go('off');
  update(0.5);
  assert.deepEqual([parts.lid.position.x, parts.lid.position.y], [1.5, 0.5], 'over, not through');
  set('tipped', 'box');
  assert.equal(parts.box.rotation.z, 1);
  assert.throws(() => go('open'), /"open"/);
});
