import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { partsGeometry } from '../geometry/plants/foliage.js';
import { lighterTwin } from '../geometry/meshes/geometry-view.js';
import { growFallen, growStump } from '../geometry/plants/tree-deadwood.js';
import { growTree } from '../geometry/plants/tree-grow.js';
import { OAK, SPRUCE } from '../geometry/plants/tree-species.js';
import { RENDER_LAYERS } from '../rendering/gpu/context.js';
import { updatePackedWoods } from '../rendering/plants/packed-wood.js';
import { standReach, standTreeCells } from '../rendering/plants/plant-cells.js';
import { standTrees } from '../rendering/plants/stand-trees.js';

const reach = (parts, axis) => {
  let low = Infinity,
    high = -Infinity;
  for (let i = axis; i < parts.p.length; i += 3) [low, high] = [Math.min(low, parts.p[i]), Math.max(high, parts.p[i])];
  return [low, high];
};

test('a packed wood draws each tree by its own distance for the eye, its shade in the next lighter form, and its reflection apart', () => {
  const { near, far, distant } = growTree(SPRUCE, 3, { distant: true }),
    forms = [near, far, distant].map(partsGeometry),
    group = new THREE.Group(),
    camera = new THREE.PerspectiveCamera(68, 16 / 9, 0.25, 4000),
    places = [0, 5, 100, 400],
    matrices = new Float32Array(places.length * 16);
  places.forEach((x, i) => new THREE.Matrix4().makeTranslation(x, 0, 0).toArray(matrices, i * 16));
  const material = new THREE.MeshBasicMaterial(),
    wood = standTreeCells({ matrices, colours: new Float32Array(places.length * 3).fill(1) }, forms, {
      material,
      group,
      cell: 30,
      reach: [60, 200],
    }),
    look = (x, towards, options) => {
      camera.position.set(x, 2, 0);
      camera.lookAt(towards, 2, 0);
      camera.updateMatrixWorld();
      camera.updateProjectionMatrix();
      updatePackedWoods(group, camera, { force: true, ...options });
      return wood.eyeMeshes.map(m => m.count);
    };
  assert.equal(group.children.length, 8, 'three forms, one on lighter wood, two of shade and two of the mirror: however many cells');
  assert.ok(wood.eyeMeshes.every((m, k) => !m.castShadow && m.userData.eyeOnly && m.userData.coarseCaster === forms[Math.min(k + 1, 2)]));
  assert.ok(
    wood.shadeMeshes.every((m, k) => m.castShadow && m.layers.mask === 1 << RENDER_LAYERS.shadowOnly && m.geometry === forms[k + 1]),
  );
  assert.equal(wood.lightMesh.geometry.index, lighterTwin(forms[0]).index);

  assert.deepEqual(look(0, 500, { shadowRange: 150, cull: false }), [2, 1, 1]);
  assert.deepEqual(
    wood.shadeMeshes.map(m => m.count),
    [2, 1],
    'near trees cast in the far form, far ones in the distant',
  );
  const mirrored = shows => wood.mirrorMeshes.map(m => (m.userData.packForMirror(shows) ? m.count : 0));
  assert.deepEqual(
    mirrored(() => true),
    [2, 2],
    'a mirror too',
  );
  assert.deepEqual(
    mirrored(box => box.min.x > 200),
    [0, 1],
    'which draws the cells its water shows',
  );

  const nearForms = (x, lensScale, now = 1) => {
      look(x, 500, { shadowRange: 60, cull: false, lensScale, now });
      return [wood.eyeMeshes[0].count, wood.lightMesh.count];
    },
    changes = mesh => [...mesh.geometry.attributes.aChange.array.subarray(0, mesh.count)];
  assert.deepEqual(nearForms(-20, 1), [2, 0]);
  assert.deepEqual(nearForms(-50, 1), [0, 2], 'trees a little way off are drawn on lighter wood');
  assert.deepEqual(changes(wood.lightMesh), [0, 0], 'at once after a jump');
  assert.deepEqual(nearForms(-33, 1, 2), [1, 2], 'one that is walked up to dissolves from the one form into the other');
  assert.deepEqual([changes(wood.eyeMeshes[0]), changes(wood.lightMesh)], [[2], [-2, 0]]);
  assert.deepEqual(nearForms(-35, 1, 3), [1, 1], 'and is wholly in it a moment later, and a step back does not change it again');
  assert.deepEqual(nearForms(-35, 1.35, 4), [2, 1], 'a longer lens sees the finer wood farther');
  updatePackedWoods(group, camera, { shadowRange: 60, cull: false, lensScale: 1.35, now: 4.3 });
  assert.equal(wood.lightMesh.count, 1);
  updatePackedWoods(group, camera, { shadowRange: 60, cull: false, lensScale: 1.35, now: 5 });
  assert.equal(wood.lightMesh.count, 0, 'what has dissolved is packed no more, though nobody moves');

  // What stands behind the eye is not drawn, yet its shade is where it falls into view.
  const behind = light => {
    const [, far, distant] = look(160, 500, { shadowRange: 120, lightDirection: light }),
      all = count => wood.shadeMeshes.reduce((sum, mesh) => sum + count(mesh), 0);
    return [far + distant, all(mesh => mesh.count), all(mesh => mesh.userData.aroundCount)];
  };
  assert.deepEqual(behind({ x: 0, y: 1, z: 0 }), [1, 0, 1]);
  assert.deepEqual(behind({ x: -0.995, y: 0.1, z: 0 }), [1, 4, 4], 'a low light carries the shade of the whole wood into the near map');

  assert.deepEqual(look(5000, 0, { shadowRange: 60, cull: false }), [0, 0, 4]);
  assert.ok(
    wood.shadeMeshes.every(m => !m.visible),
    'a far wood casts no shadow on the ground near the eye',
  );
});

test('a tree is drawn a little way off on the same leaves and lighter wood, from the same vertices', () => {
  const { near } = growTree(OAK, 5),
    whole = partsGeometry(near),
    light = lighterTwin(whole),
    leaves = geometry => geometry.index.array.filter(i => geometry.attributes.aLeaf.array[i] > 0).length;
  assert.equal(light.attributes.position, whole.attributes.position);
  assert.equal(leaves(light), leaves(whole), 'every leaf');
  const wood = geometry => geometry.index.count - leaves(geometry);
  assert.ok(wood(light) < wood(whole) * 0.6, `${wood(light)} of ${wood(whole)} corners of wood`);
  assert.equal(lighterTwin(whole.clone()), null, 'a copy, which may be cut or bent, has none');
});

test('a distant tree keeps the outline of the far one with a third of its triangles or fewer', () => {
  const { far, distant } = growTree(OAK, 5, { distant: true });
  assert.ok(distant.l.length < far.l.length / 3);
  for (const axis of [0, 1, 2]) {
    const [a, b] = [reach(far, axis), reach(distant, axis)];
    assert.ok(Math.abs(a[1] - b[1]) < 1 && Math.abs(a[0] - b[0]) < 1.1, `axis ${axis}: ${a} and ${b}`);
  }
});

test('a fallen trunk lies along the ground from its torn roots, a stump stands knee-high in it', () => {
  const log = growFallen(OAK, 7, { length: 7 }).near,
    along = reach(log, 0),
    up = reach(log, 1);
  assert.ok(along[1] > 6 && along[0] > -2, `it reaches ${along}`);
  assert.ok(up[0] < 0.05 && up[1] < 3.2, `and lies low: ${up}`);
  const { near, far } = growStump(OAK, 7, { height: 0.6 }),
    high = reach(near, 1);
  assert.ok(high[0] < -0.1 && high[1] > 0.5 && high[1] < 1.1, `a stump from ${high}`);
  assert.ok(far.l.length < near.l.length / 4);
});

test('a thick wood turns to its lighter forms sooner than a thin one, and never falls into thousands of cells', () => {
  const wood = (trees, side) => {
      const matrices = new Float32Array(trees * 16);
      for (let i = 0; i < trees; i++) [matrices[i * 16 + 12], matrices[i * 16 + 14]] = [((i * 0.618034) % 1) * side, (i / trees) * side];
      return matrices;
    },
    forms = [15000, 1400, 370],
    thin = standReach(wood(40, 300), forms),
    thick = standReach(wood(4000, 300), forms),
    vast = standReach(wood(20000, 3000), forms);
  assert.deepEqual(thin.reach, [75, 170]);
  assert.ok(thick.reach[0] < 25 && thick.reach[1] > thick.reach[0] * 2 && thick.cell < 30, JSON.stringify(thick));
  assert.ok((3000 / vast.cell) ** 2 < 200, JSON.stringify(vast));
});

test('a wood in a part of the land that is hidden by itself is packed with the land', () => {
  const land = new THREE.Group(),
    part = new THREE.Group(),
    camera = new THREE.PerspectiveCamera(60, 1.5, 0.1, 2000),
    shape = new THREE.BoxGeometry(1, 6, 1).translate(0, 3, 0),
    material = new THREE.MeshBasicMaterial();
  land.add(part);
  standTrees(part, { near: shape, far: shape.clone() }, [[0, 0, -10, 1, 0]], { material, updatedWith: land }); // prettier-ignore
  camera.updateMatrixWorld();
  updatePackedWoods(land, camera, { force: true, cull: false });
  assert.ok(part.children.some(mesh => mesh.isInstancedMesh && mesh.visible && mesh.count === 1));
});
