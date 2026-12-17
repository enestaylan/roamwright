import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, Scene, Vector3 } from 'three';
import { createNoise, createUnitShapes, GeometryBuilder, geometryOf, mulberry32 } from '../index.js';
import { cardOnly } from '../geometry/card-only.js';
import { geometryView, sphereOf } from '../geometry/builder.js';
import { attributeStore, boxOf } from '../geometry/geometry-view.js';
import { createInstanceVisibility } from '../geometry/instance-visibility.js';
import { trackWorldMatrices } from '../rendering/world-matrices.js';

test('seeded streams resume at the same sample and tile across texture seams', () => {
  const a = mulberry32(321);
  a();
  const b = mulberry32(a.state());
  assert.equal(a(), b());
  const first = createNoise(123);
  const same = createNoise(123);
  const other = createNoise(456);
  assert.equal(first.fbm(-3.25, 8, 4, 7), same.fbm(-3.25, 8, 4, 7));
  assert.notEqual(first.fbm(-3.25, 8, 4, 7), other.fbm(-3.25, 8, 4, 7));
  assert.equal(first.tnoise(-0.25, 3, 16, 9), first.tnoise(15.75, 3, 16, 9));
});

test('packed buffers reconstruct the triangle bounds and normalized colors', () => {
  const g = new GeometryBuilder();
  g.box(2, 0, -1, 4, 2, 2, [0.5, 1, 0]);
  const buffers = g.parts(true, true);
  const bounds = sphereOf(buffers.position);
  const mesh = geometryOf(buffers, bounds);
  assert.equal(mesh.getAttribute('position').count, 36);
  // a padded colour is drawn as the three components it is, at its four-byte stride (no vertex-alpha program of its own)
  const colour = mesh.getAttribute('color');
  assert.equal(colour.normalized, true);
  assert.equal(colour.itemSize, 3);
  assert.equal(colour.isInterleavedBufferAttribute, true);
  assert.equal(colour.data.stride, 4);
  assert.equal(colour.data.array, buffers.color);
  assert.deepEqual(
    [colour.getX(0), colour.getY(0), colour.getZ(0)].map(c => Math.round(c * 255)),
    [...buffers.color.slice(0, 3)],
  );
  assert.equal(buffers.color[3], 255);
  assert.equal(attributeStore(colour).width, 4);
  assert.equal(attributeStore(mesh.getAttribute('position')).width, 3);
  assert.deepEqual(bounds.slice(0, 3), [2, 1, -1]);
  assert.equal(mesh.boundingSphere.radius, Math.sqrt(6));
  assert.deepEqual(mesh.boundingBox.min.toArray(), [0, 0, -2]);
  assert.deepEqual(mesh.boundingBox.max.toArray(), [4, 2, 0]);
  const view = geometryView(mesh);
  assert.deepEqual(view.boundingBox.min.toArray(), [0, 0, -2]);
  assert.deepEqual(view.boundingBox.max.toArray(), [4, 2, 0]);
  const raw = cardOnly(new BoxGeometry(2, 4, 6));
  assert.deepEqual(raw.boundingBox.min.toArray(), [-1, -2, -3]);
  assert.deepEqual(raw.boundingBox.max.toArray(), [1, 2, 3]);
  const inst = new InstancedMesh(geometryView(new BoxGeometry(2, 2, 2)), new MeshBasicMaterial(), 1);
  inst.setMatrixAt(0, new Matrix4().makeTranslation(10, 5, -3));
  createInstanceVisibility(inst);
  assert.deepEqual(inst.boundingBox.min.toArray(), [9, 4, -4]);
  assert.deepEqual(inst.boundingBox.max.toArray(), [11, 6, -2]);
  const shapes = createUnitShapes();
  assert.ok(shapes.box instanceof BoxGeometry);
  assert.ok(shapes.rock.attributes.normal.count > 0);
  assert.equal(shapes.torso, undefined);
  assert.equal(shapes.limb, undefined);
  const seeded = createUnitShapes(createNoise(123).fbm, { stoneSeed: 42, stoneJoints: [[1, 0, 0, 0.3]] });
  assert.notDeepEqual([...shapes.rock.attributes.position.array], [...seeded.rock.attributes.position.array]);
});

test('tracked world matrices follow movement and reparenting', async () => {
  const { Object3D } = await import('three');
  const scene = new Scene(),
    a = new Object3D(),
    b = new Object3D(),
    child = new Object3D();
  scene.add(a, b);
  a.position.x = 4;
  b.position.y = 12;
  child.position.z = 3;
  a.add(child);
  const place = trackWorldMatrices(scene);
  place();
  assert.deepEqual(new Vector3().setFromMatrixPosition(child.matrixWorld).toArray(), [4, 0, 3]);
  b.add(child);
  place();
  assert.deepEqual(child.matrixWorld.elements, new Matrix4().makeTranslation(0, 12, 3).elements);
});

test('fractional scalar hashes are repeatable and saltable on both sides of zero', async () => {
  const { hashNumber } = await import('../index.js');
  const points = [-11.158, -0.5, -0.125, 0, 0.125, 0.5, 11.158];
  const hashes = points.map(point => hashNumber(point));
  assert.equal(new Set(hashes).size, points.length);
  assert.ok(hashes.every(value => value >= 0 && value < 1));
  assert.deepEqual(
    points.map(point => hashNumber(point)),
    hashes,
  );
  assert.ok(points.every((point, index) => hashNumber(point, 17) !== hashes[index]));
});

test('GeometryBuilder does not share a non-indexed cache across clones of an indexed geometry', () => {
  const base = new BoxGeometry(1, 1, 1);
  assert.ok(base.index, 'base geometry must be indexed to exercise the non-indexed cache');
  const first = base.clone();
  const second = base.clone();
  // Mutate the first clone after cloning; three.js BufferGeometry.clone() shares userData by reference.
  first.scale(3, 5, 7).translate(10, 20, 30);

  const identity = new Matrix4();
  const white = [1, 1, 1];

  const firstBuilder = new GeometryBuilder();
  firstBuilder.add(first, white, identity);
  const secondBuilder = new GeometryBuilder();
  secondBuilder.add(second, white, identity);
  const baseBuilder = new GeometryBuilder();
  baseBuilder.add(base, white, identity);

  assert.deepEqual([...secondBuilder.p], [...baseBuilder.p], 'second clone must match unmutated base');
  assert.notDeepEqual([...firstBuilder.p], [...secondBuilder.p], 'first and second clones must stay distinct');
  for (let i = 0; i < secondBuilder.p.length; i++) {
    assert.ok(Math.abs(secondBuilder.p[i]) <= 0.5001, `second clone vertex ${secondBuilder.p[i]} must stay in unit box`);
  }
});

test('boxOf reads packed points or strided instance translations into a reused box', () => {
  assert.deepEqual(boxOf([1, 2, 3, -1, 5, 0]), [-1, 2, 0, 1, 5, 3]);
  const matrices = new Float32Array(32),
    out = new Float64Array(6);
  matrices.set([4, -2, 7], 12);
  matrices.set([-3, 6, 1], 28);
  assert.equal(boxOf(matrices, out, 16, 12, 2), out);
  assert.deepEqual([...out], [-3, -2, 1, 4, 6, 7]);
  assert.deepEqual(boxOf([]), [0, 0, 0, 0, 0, 0]);
});
