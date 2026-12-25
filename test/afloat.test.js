/** Ships in the distance and a thing adrift (motion/ships/afloat.js), and copies that stand (rendering/batches/stand-copies.js, geometry/ground/scattered-places.js). */
import assert from 'node:assert/strict';
import test from 'node:test';
import { InstancedMesh, Matrix4, MeshStandardMaterial, Object3D, Vector3 } from 'three';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { griddedPlaces, scatteredPlaces } from '../geometry/ground/scattered-places.js';
import { createAdrift, createShipsPassing } from '../motion/ships/afloat.js';
import { hullDimensions, hullPeriods } from '../motion/ships/hull-hydrostatics.js';
import { standCopies } from '../rendering/batches/stand-copies.js';

const hull = hullPeriods(hullDimensions({ L: 12, beam: 3, draught: 1.6 }));

test('ships follow one another along their way, bow first, and begin again', () => {
  const ships = [new Object3D(), new Object3D()],
    sail = createShipsPassing(ships, { from: [-500, 40], to: [500, 40], speed: 5, hull, level: 2, apart: 300, aside: 20 });
  sail(0);
  assert.ok(Math.abs(ships[0].position.x + 500) < 1e-9 && Math.abs(ships[1].position.x + 200) < 1e-9);
  assert.equal(ships[1].position.z - ships[0].position.z, 20);
  const bow = new Vector3(0, 0, -1).applyEuler(ships[0].rotation);
  assert.ok(bow.x > 0.95, 'her bow is ahead');
  sail(10);
  assert.ok(Math.abs(ships[0].position.x + 450) < 1e-9);
  assert.ok(Math.abs(ships[0].position.y - 2) < 1);
  sail(210);
  assert.ok(Math.abs(ships[0].position.x + 450) < 1e-9, 'from the beginning again');
});

test('a thing adrift stays about its place', () => {
  const float = createAdrift({ x: 3, y: 1, z: -8, wander: [0.4, 0.9], lift: 0.05 }),
    at = new Vector3();
  let far = 0;
  for (let t = 0; t < 200; t += 1.7) {
    float(t, at);
    assert.ok(Math.abs(at.x - 3) <= 0.4 && Math.abs(at.y - 1) <= 0.05 && Math.abs(at.z + 8) <= 0.9);
    far = Math.max(far, Math.abs(at.z + 8));
  }
  assert.ok(far > 0.8);
});

test('places are strewn within their area, out of the way, and one left out moves no other', () => {
  const area = [-10, 0, 10, 30],
    all = scatteredPlaces({ count: 80, area, seed: 4 }),
    some = scatteredPlaces({ count: 80, area, seed: 4, but: x => x > 0 });
  assert.equal(all.length, 80);
  assert.ok(all.every(({ x, z, share }) => Math.abs(x) <= 10 && z >= 0 && z <= 30 && share >= 0 && share < 1));
  assert.deepEqual(some, all.filter(({ x }) => x <= 0)); // prettier-ignore
});

test('gridded places keep near their rows', () => {
  const places = griddedPlaces({ columns: 5, rows: 3, apart: [10, 20], loose: [2, 4], x: 100, seed: 2 });
  assert.equal(places.length, 15);
  places.forEach(({ x, z }, i) => {
    assert.ok(Math.abs(x - (100 + ((i % 5) - 2) * 10)) <= 1);
    assert.ok(Math.abs(z - (Math.floor(i / 5) - 1) * 20) <= 2);
  });
  const thinned = griddedPlaces({ columns: 30, rows: 30, apart: [1, 1], kept: 0.5, seed: 3 }).length;
  assert.ok(thinned > 380 && thinned < 520);
});

test('copies stand where they are told, and faint ones have a material of their own', () => {
  const material = new MeshStandardMaterial(),
    mesh = new InstancedMesh(createUnitShapes().box, material, 4),
    at = new Matrix4();
  standCopies([mesh], [{ x: 5 }, { x: -5, z: 2, size: [1, 3, 1] }], { opacity: 0.4 });
  assert.equal(mesh.count, 2);
  mesh.getMatrixAt(1, at);
  assert.deepEqual([at.elements[0], at.elements[5], at.elements[12], at.elements[14]], [1, 3, -5, 2]);
  assert.ok(mesh.boundingSphere.radius > 5);
  assert.notEqual(mesh.material, material);
  assert.equal(mesh.material.opacity, 0.4);
  assert.equal(material.opacity, 1);
  assert.throws(() => standCopies([mesh], Array(5).fill({})), /room for 4/);
});
