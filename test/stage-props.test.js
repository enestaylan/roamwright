import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createStageProps, hingedLeaves } from 'roamwright/geometry/props/stage-props.js';

const material = new THREE.MeshBasicMaterial();

test('a solid prop is made anew each time, in the material the page has by then', () => {
  let asked = 0;
  const { solid } = createStageProps({ material: () => (asked++, material), shadow: false }),
    post = solid('A post', builder => builder.box(0, 0, 0, 0.1, 2, 0.1, [1, 1, 1]), { grip: 0.05 });
  assert.equal(asked, 0, 'nothing is asked for before the prop is');
  const one = post(),
    two = post();
  assert.notEqual(one, two);
  assert.equal(one.name, 'A post');
  assert.equal(one.userData.grip, 0.05);
  assert.equal(one.children[0].material, material);
  assert.equal(one.children[0].castShadow, false);
});

test('a prop that changes keeps its own seconds and starts over with the scene', () => {
  const ends = [],
    seen = [],
    { since } = createStageProps({ material: () => material, onEnd: again => ends.push(again) }),
    prop = since(new THREE.Group(), (seconds, dt) => seen.push([seconds, dt]));
  prop.userData.tick(0.5);
  prop.userData.tick(0.25);
  for (const again of ends) again();
  prop.userData.tick(1);
  assert.deepEqual(seen, [
    [0, 0],
    [0.5, 0.5],
    [0.75, 0.25],
    [0, 0],
    [1, 1],
  ]);
});

test('one that waits for its first tick is not set before it', () => {
  const ends = [],
    seen = [],
    { since } = createStageProps({ material: () => material, onEnd: again => ends.push(again), atOnce: false }),
    prop = since(new THREE.Group(), seconds => seen.push(seconds));
  prop.userData.tick(2);
  for (const again of ends) again();
  assert.deepEqual(seen, [2]);
  prop.userData.tick(1);
  assert.deepEqual(seen, [2, 1]);
});

test('a light without a body sheds from its own place unless told otherwise', () => {
  const { shed } = createStageProps({ material: () => material }),
    near = shed('A glow', { power: 2 })(),
    above = shed('A glow over it', { power: 2, offset: [0, 1, 0] })();
  assert.equal(near.children.length, 0);
  assert.deepEqual(near.userData.light, { offset: [0, 0, 0], power: 2 });
  assert.deepEqual(above.userData.light.offset, [0, 1, 0]);
});

test('two leaves hang from hinges as far apart as they are told, and swing the same way', () => {
  const { group, swing } = hingedLeaves({
      apart: 4,
      up: 0.1,
      leaf: side => new THREE.Mesh(new THREE.BoxGeometry(2, 1, 0.1).translate(-side, 0.5, 0), material),
    }),
    bounds = () => {
      group.updateMatrixWorld(true);
      return new THREE.Box3().setFromObject(group);
    };
  const shut = bounds();
  assert.ok(shut.min.x > -2.01 && shut.max.x < 2.01 && shut.max.z < 0.06 && Math.abs(shut.min.y - 0.1) < 1e-6);
  swing(Math.PI / 2);
  const open = bounds();
  assert.ok(open.min.z < -1.99 && open.max.z < 0.06);
  swing(Math.PI / 2, 0);
  assert.ok(bounds().max.x > 1.99, 'the other stays shut');
});
