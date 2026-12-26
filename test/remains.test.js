import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { GB } from '../geometry/builder/builder.js';
import { TRS, defaultUnitShapes, plainUnitShapes } from '../geometry/builder/primitives.js';
import {
  BONE_TONES,
  FALLEN_FIELD,
  RIB_RACK,
  beastSkull,
  createRemains,
  femur,
  longBone,
  ribRack,
  skull,
  strewFallen,
} from '../geometry/props/remains.js';
import { ashBoneMound, charredBoneScatter, emberBoneHeap } from '../geometry/props/bone-heaps.js';
import { remainsMeshes } from '../rendering/props/remains.js';
import { mulberry32 } from '../math/numbers/random.js';

const U = plainUnitShapes();
const bone = [0.8, 0.78, 0.72];
const dark = [0.05, 0.04, 0.04];

// Every shape the kit makes, into any sink with a builder's `add`.
function everyShape(sink) {
  longBone(sink, U, { x: 1, y: 0.03, z: 2, radius: 0.05, length: 0.4, ry: 0.7, rx: 0, rz: Math.PI / 2, color: bone });
  beastSkull(sink, U, { x: -2, y: 0, z: 3, size: 1, yaw: 1.2, color: bone, socket: dark });
  ribRack(sink, U, { x: 3, y: 0, z: -1, yaw: 0.4, color: bone });
  skull(sink, U, { x: 0, y: 0.2, z: -3, scale: 0.3, yaw: 2.1, tone: bone, dark });
  femur(sink, U, [0, 0.1, 0], [0.5, 0.2, 0.3], { radius: 0.03, tone: bone });
}

test('the shapes are frozen defaults and put their pieces in a known order', () => {
  assert.ok(Object.isFrozen(BONE_TONES) && Object.isFrozen(RIB_RACK) && Object.isFrozen(FALLEN_FIELD));
  const remains = createRemains();
  everyShape(remains);
  // a long bone, a skull's three pieces, six ribs, a skull's five pieces, and a femur's shaft and four knobs
  assert.equal(remains.count, 1 + 3 + RIB_RACK.ribs + 5 + 5);
  const counts = new Map(remains.shapes().map(s => [s.geometry, s.count]));
  assert.equal(counts.get(U.cyl6), 1 + RIB_RACK.ribs + 1);
  assert.equal(counts.get(U.sph), 2 + 4 + 4);
  assert.equal(counts.get(U.box), 1);
  assert.equal(counts.get(U.cone6), 1);
});

test('remains baked back into a builder in the order they came make the bytes the builder makes itself, under a frame', () => {
  const frame = TRS(1240, 2, -860, 1, 1, 1, 0.3);
  const direct = new GB();
  direct.M = frame;
  everyShape(direct);
  const remains = createRemains();
  remains.M = frame;
  everyShape(remains);
  const baked = new GB();
  remains.forEachPiece((geometry, color, matrix) => baked.add(geometry, color, matrix));
  const a = direct.build().attributes,
    b = baked.build().attributes;
  for (const name of ['position', 'normal', 'color']) assert.deepEqual([...a[name].array], [...b[name].array], name);
});

test('remainsMeshes draws a shape to a mesh, placed about its origin, and empties the remains', () => {
  const remains = createRemains();
  everyShape(remains);
  remains.box(5, 0, 5, 0.1, 0.1, 0.5, bone, 0.2);
  const parent = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true });
  const meshes = remainsMeshes(remains, { parent, material, origin: { x: 1000, z: -500 }, castShadow: true });
  assert.equal(meshes.length, 4);
  assert.equal(parent.children.length, 4);
  assert.equal(remains.count, 0);
  const total = meshes.reduce((n, m) => n + m.count, 0);
  assert.equal(total, 1 + 3 + RIB_RACK.ribs + 5 + 5 + 1);
  for (const mesh of meshes) {
    assert.ok(mesh.isInstancedMesh && mesh.castShadow && mesh.instanceColor);
    assert.equal(mesh.position.x, 1000);
    assert.ok(mesh.geometry.attributes.color, 'a vertex-coloured material reads white vertex colours');
    const tag = mesh.geometry.attributes.aTag;
    assert.ok(tag && tag.count === mesh.geometry.attributes.position.count && tag.getX(0) < -50, 'tagged as well up a clean face');
    const m = new THREE.Matrix4();
    mesh.getMatrixAt(0, m);
    assert.ok(Math.abs(m.elements[12] + 1000) < 10, 'instances are placed relative to the origin');
  }
});

test('strewFallen lays the dead thickest at the middle, a beast to every dozen, breathing as it goes', async () => {
  const bodies = [],
    beasts = [];
  let breaths = 0;
  await strewFallen({
    count: 60,
    random: mulberry32(5),
    x: 10,
    z: -4,
    rx: 30,
    rz: 50,
    body: (i, x, z) => bodies.push([x, z]),
    beast: (i, x, z) => beasts.push([i, x, z]),
    breathe: async () => breaths++,
  });
  assert.equal(beasts.length, 5);
  assert.ok(beasts.every(([i]) => i % FALLEN_FIELD.every === FALLEN_FIELD.beastAt));
  assert.equal(bodies.length, 55);
  assert.equal(breaths, 7, 'breathes after each of the 5 beasts as well as every breatheEvery');
  const near = bodies.filter(([x, z]) => Math.hypot((x - 10) / 30, (z + 4) / 50) < 0.5).length;
  assert.ok(near > bodies.length / 2, 'most lie in the inner half of the reach');
});

test('charredBoneScatter, ashBoneMound and emberBoneHeap build repeatable charred mounds and bone scatters', () => {
  const shapes = defaultUnitShapes();
  const ground = (x, z) => 0.1 * Math.sin(x) + 0.05 * Math.cos(z);
  const build = () => {
    const gb = new GB();
    charredBoneScatter(gb, shapes, mulberry32(7), { x: 2, z: -3, heightAt: ground });
    ashBoneMound(gb, shapes, mulberry32(8), { x: -4, z: 5, radius: 3, heightAt: ground });
    emberBoneHeap(gb, shapes, mulberry32(9), { x: 6, y: ground(6, 1), z: 1, size: 1.5 });
    return gb.parts();
  };
  const first = build();
  assert.deepEqual(build(), first);
  assert.ok(first.position.length > 0, 'emits mound and bone vertices');

  const remains = createRemains();
  ashBoneMound(remains, shapes, mulberry32(10), { x: 0, z: 0, radius: 2, heightAt: () => 0, bones: 10 });
  assert.equal(remains.count, 12, 'ash mound adds ash rock, charred heart and requested bone count');
  emberBoneHeap(remains, shapes, mulberry32(11), { x: 4, y: 0, z: 0, size: 1.2, bones: 5 });
  assert.equal(remains.count, 12 + 7, 'ember heap adds two domes and requested bone count');
});
