import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createFigureAssembler, createFigureBuilder, geometryOf } from '../index.js';
import { POSED_BOUNDS_MARGIN, measureBoneReach } from '../rendering/posed-bounds.js';
import { bindOf } from '../rendering/skin-about-mesh.js';

const LOOK = { garb: 'tunic', h: 1.1, w: 1, skin: 0xb98f6e, hair: 0x2a2018, c1: 0x445566, c2: 0x332211, hairStyle: 'short', item: 'spear' };
const material = new THREE.MeshStandardMaterial({ vertexColors: true });
const { kit, buildBody } = createFigureBuilder();
const { assembleFigure } = createFigureAssembler({ material, holds: kit.holds });

function figure(look = LOOK) {
  const body = level => {
    const built = buildBody(look, 7, level);
    return { ...built, geo: geometryOf(built.parts) };
  };
  return assembleFigure(look, 'human', body(1), body(0));
}

// Every skinned vertex of the mesh where the pose puts it, in the world.
function posedVertices(mesh) {
  const out = [],
    v = new THREE.Vector3();
  for (let i = 0; i < mesh.geometry.attributes.position.count; i++)
    out.push(mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).clone());
  return out;
}
const worldSphere = mesh => mesh.boundingSphere.clone().applyMatrix4(mesh.matrixWorld);

const POSES = {
  standing: () => {},
  'arm raised high': f => f.armR.rotation.set(-2.9, 0, 0.2),
  'lying on its back': f => {
    f.root.rotation.x = -Math.PI / 2;
    f.root.position.y -= 0.8;
  },
  'kneeling, turned': f => {
    f.shinL.rotation.x = 1.8;
    f.shinR.rotation.x = 1.8;
    f.legL.rotation.x = -1.2;
    f.root.position.y -= 0.45;
    f.root.rotation.y = 1.1;
  },
};

for (const [name, pose] of Object.entries(POSES))
  test(`a figure's fitted bounds hold every vertex of its pose: ${name}`, () => {
    const f = figure(),
      g = f.group;
    g.position.set(1200, 30, -800);
    pose(f);
    g.updateMatrixWorld(true);
    for (const mesh of [f.hi, f.lo]) {
      mesh.visible = true;
      mesh.updateMatrixWorld(true);
      const sphere = worldSphere(mesh);
      for (const p of posedVertices(mesh))
        assert.ok(sphere.distanceToPoint(p) <= 1e-4, `${name}: a vertex ${sphere.distanceToPoint(p)} m out`);
    }
  });

test('the fitted bounds of a standing figure are far tighter than any pose would need, and follow it as it moves', () => {
  const f = figure(),
    g = f.group;
  g.updateMatrixWorld(true);
  const standing = worldSphere(f.hi);
  assert.ok(standing.radius < 2.4 * 1.1 * 0.8, `radius ${standing.radius}`);
  assert.ok(standing.radius > 0.9, 'yet it takes in the whole body');
  g.position.set(5, 0, 0);
  g.updateMatrixWorld(true);
  assert.ok(Math.abs(worldSphere(f.hi).center.x - standing.center.x - 5) < 1e-6);
});

test('a hidden body keeps its bounds, and a body that cannot be measured keeps any pose’s', () => {
  const f = figure();
  f.lo.visible = false;
  const before = f.lo.boundingSphere.clone();
  f.armR.rotation.set(-2.9, 0, 0);
  f.group.updateMatrixWorld(true);
  assert.ok(f.lo.boundingSphere.equals(before), 'not refitted while hidden');
  const empty = new THREE.BufferGeometry();
  f.hi.geometry = empty;
  f.group.updateMatrixWorld(true);
  assert.equal(f.hi.boundingSphere.radius, 2.4, 'the fallback, until the body comes');
});

test("each bone's reach is the furthest of its vertices from it", () => {
  const f = figure(),
    reach = measureBoneReach(f.hi.geometry, f.hi.skeleton, bindOf(f.hi));
  assert.equal(reach.length, f.hi.skeleton.bones.length);
  assert.ok(
    reach.some(r => r > 0.2),
    'a limb reaches its length',
  );
  assert.ok(Math.max(...reach) < 3, `no bone reaches further than a spear (${Math.max(...reach)} m)`);
  assert.ok(POSED_BOUNDS_MARGIN > 0);
  assert.equal(measureBoneReach(new THREE.BufferGeometry(), f.hi.skeleton, bindOf(f.hi)), null);
});
