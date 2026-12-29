import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { dressedShaft, roundSteps, spreadFoot } from '../geometry/props/monument-parts.js';
import { MONUMENT } from '../geometry/props/monument-kinds.js';
import { roomOf } from '../geometry/props/spread.js';
import { buildThing } from '../geometry/props/thing-kinds.js';
import { MONUMENT_STUFFS, createMonumentMaterial } from '../rendering/materials/monument-material.js';
import { statueJobs, stillShape } from '../rendering/people/statue-shape.js';
import { createStatue } from '../rendering/people/statue.js';

const block = (wide, high, deep) => {
    const group = new THREE.Group(),
      mesh = new THREE.Mesh(new THREE.BoxGeometry(wide, high, deep));
    mesh.position.y = high / 2;
    group.add(mesh);
    return group;
  },
  sizeOf = (part, own) => {
    const builder = new GeometryBuilder();
    part(builder, own);
    const geometry = builder.build();
    geometry.computeBoundingBox();
    return geometry.boundingBox.getSize(new THREE.Vector3());
  },
  isNear = (a, b, by = 1e-4) => assert.ok(Math.abs(a - b) < by, `${a} is not ${b}`);

test('what a statue stands on is as broad and as high as it is told, square, of eight sides, round or long', () => {
  for (const sides of [4, 8, 32]) {
    const { x, y, z } = sizeOf(spreadFoot, { wide: 2, top: 1, high: 0.7, sides });
    isNear(x, 2, 0.03);
    isNear(z, 2, 0.03);
    isNear(y, 0.7);
  }
  isNear(sizeOf(dressedShaft, { wide: 1, high: 1, neck: 0.1, deep: 2 }).z, 2);
  isNear(sizeOf(roundSteps, { wide: 3, count: 3, riser: 0.2 }).y, 0.6);
  // every face looks out
  const builder = new GeometryBuilder();
  spreadFoot(builder, { wide: 2, top: 1, high: 0.7 });
  const { position, normal } = builder.build().toNonIndexed().attributes,
    [a, b, c, n] = Array.from({ length: 4 }, () => new THREE.Vector3());
  for (let i = 0; i < position.count; i += 3) {
    [a, b, c].forEach((corner, k) => corner.fromBufferAttribute(position, i + k));
    n.fromBufferAttribute(normal, i);
    assert.ok(b.sub(a).cross(c.sub(a)).dot(n) > -1e-9);
  }
});

test('its base is built from the steps to the slab, each part on the one before', () => {
  const joints = buildThing(new GeometryBuilder(), 'monumentBase', { steps: { count: 2, riser: 0.15 }, foot: { high: 0.5 }, shaft: { high: 1, neck: 0 }, slab: { high: 0.1 } }); // prettier-ignore
  isNear(joints.slab.top.at.elements[13], 0.3 + 0.5 + 1 + 0.1);
});

test('any figure is made as tall as it is told, turned and set on its base', () => {
  const statue = createStatue({
      figure: block(1, 2, 0.5),
      tall: 3,
      stuff: 'marble',
      base: { shaft: { high: 1 } },
      x: 10,
      y: 5,
      z: -4,
      yaw: Math.PI / 2,
    }),
    { min, max } = new THREE.Box3().setFromObject(statue.group, true);
  isNear(max.y, 5 + statue.high);
  isNear(statue.high - statue.stands, 3);
  isNear(min.y, 5);
  assert.ok(statue.solids[0].points.every(([x, z]) => Math.hypot(x - 10, z + 4) < 1.2));
  statue.dispose();
  assert.throws(() => createMonumentMaterial('cheese'), /bronze/);
  assert.ok(Object.keys(MONUMENT_STUFFS).length > 4);
});

test('a shape that a worker makes stands on the base when it comes, and is the one the page would make', async () => {
  const lion = { figure: block(1, 1, 1), base: null, tall: 2 },
    shape = statueJobs({ lion })['statue shape']({ name: 'lion' });
  assert.deepEqual(shape.high, stillShape(block(1, 1, 1)).high);
  const statue = createStatue({ ...lion, shape: Promise.resolve(shape) });
  assert.equal(statue.group.children.length, 0);
  await statue.ready;
  assert.equal(statue.group.children.length, 1);
});

test('a figure that stands mirrored, as a person does, still shows its outside', () => {
  const volumeOf = ({ position, index }) => {
    const [a, b, c] = Array.from({ length: 3 }, () => new THREE.Vector3());
    let volume = 0;
    for (let i = 0; i < index.length; i += 3) {
      [a, b, c].forEach((corner, k) => corner.fromArray(position, index[i + k] * 3));
      volume += a.dot(b.cross(c)) / 6;
    }
    return volume;
  };
  const mirrored = block(1, 2, 0.5);
  mirrored.scale.x = -1;
  isNear(volumeOf(stillShape(block(1, 2, 0.5))), 1);
  isNear(volumeOf(stillShape(mirrored)), 1);
});

test('a base and a pillar take the room they say, however they are told', () => {
  for (const [thing, told] of [
    ['monumentBase', {}],
    ['monumentBase', { steps: { count: 3 } }],
    ['monumentBase', { steps: { count: 2, wide: 3, riser: 0.2 }, foot: { wide: 1.8 }, slab: null }],
    ['monumentBase', { deep: 1.5, shaft: { wide: 1.3, high: 2 } }],
    ['monumentBase', { shaft: { wide: 2 }, slab: { wide: 1, high: 0.3 } }],
    ['monumentBase', { shaft: null, slab: null, name: null }],
    ['stonePillar', {}],
    ['stonePillar', { wide: 0.6, high: 0.9, deep: 2 }],
  ]) {
    const builder = new GeometryBuilder();
    buildThing(builder, thing, told);
    const geometry = builder.build();
    geometry.computeBoundingBox();
    const { x, y, z } = geometry.boundingBox.getSize(new THREE.Vector3()),
      { wide, deep, high } = roomOf(MONUMENT[thing], told),
      said = `${thing} ${JSON.stringify(told)}`;
    for (const [is, says, name] of [[x, wide, 'wide'], [z, deep, 'deep'], [y, high, 'high']]) assert.ok(Math.abs(is - says) < 0.03, `${said} is ${is} ${name} and says ${says}`); // prettier-ignore
  }
});
