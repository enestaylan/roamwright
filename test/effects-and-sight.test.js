import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createInstanceSight } from 'roamwright/motion/solids/instance-sight.js';
import { createTextureFills } from 'roamwright/rendering/gpu/texture-fills.js';
import { glowLines } from 'roamwright/rendering/light/glow-lines.js';
import { glowShell } from 'roamwright/rendering/light/glow-shell.js';

test('segment outlines and shells share the supplied edge and sampled base', () => {
  const segments = [0, 2, 0, 4, 3, 0];
  const lines = glowLines(segments, 0xffffff);
  const shell = glowShell(segments, x => x / 4, 0xffffff);
  assert.equal(lines.geometry.instanceCount, 1);
  assert.deepEqual([...lines.geometry.attributes.from.data.array], segments);
  assert.deepEqual([...shell.geometry.attributes.position.array], [0, 2, 0, 4, 3, 0, 4, 1, 0, 0, 2, 0, 4, 1, 0, 0, 0, 0]);
  assert.equal(
    glowShell(segments, () => 2, 0),
    null,
  );
});

test('sight bounds respect space, active count, trunk and crown dimensions', () => {
  const index = createInstanceSight();
  const geometry = new THREE.BoxGeometry(2, 4, 2).translate(0, 2, 0);
  const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial(), 1);
  mesh.setMatrixAt(0, new THREE.Matrix4());
  const from = { x: 0.3, y: 0.7, z: -4 },
    to = { ...from, z: 4 };
  index.add('a', mesh, 0, 0);
  index.add('b', mesh, 0.8, 0.05);
  assert.equal(index.obstructed('a', from, to, 0), true);
  assert.equal(index.obstructed('b', from, to, 0), false);
  assert.equal(index.around('a', { x: 0.2, y: 3, z: 0.1 }), true);
  assert.equal(index.around('a', { x: 2.5, y: 3, z: 0 }), false);
  assert.equal(index.around('a', { x: 2.5, y: 3, z: 0 }, 2), true);
  assert.equal(index.around('b', { x: 0.2, y: 1, z: 0 }), false);
  const crowns = index.crowns(() => 'a');
  const metres = [crowns.distance(0.2, 3, 0.1), crowns.distance(2.5, 3, 0), crowns.distance(20, 3, 0), crowns.distance(400, 3, 0)];
  assert.ok(metres[0] === 0 && metres[1] > 1.4 && metres[1] < 2.5 && metres[2] >= 12 && metres[3] >= 12, String(metres));
  assert.equal(crowns.distance(0.2, 3, 0.1), 0, 'and again, once back');
  mesh.count = 0;
  assert.equal(index.obstructed('a', from, to, 0), false);
  assert.equal(index.around('a', { x: 0.2, y: 3, z: 0.1 }), false);
  index.clear('a');
  mesh.count = 1;
  assert.equal(index.obstructed('a', from, to, 0), false);
});

test('height-banded foliage profiles catch low conifer boughs and clear under high palm crowns', () => {
  const index = createInstanceSight({ widthFraction: 0.7 });
  const cone = new THREE.ConeGeometry(4, 10, 8).translate(0, 5, 0); // wide at base (y=0), narrow at top (y=10)
  cone.setAttribute('aLeaf', new THREE.BufferAttribute(new Float32Array(cone.attributes.position.count).fill(1), 1));
  const palm = new THREE.BufferGeometry();
  // Thin trunk 0..6, wide crown 6..9
  const pts = [0.2, 0, 0, -0.2, 0, 0, 0.2, 5.5, 0, -0.2, 5.5, 0, 3.5, 7, 0, -3.5, 7, 0, 0, 9, 3.5, 0, 9, -3.5];
  palm.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  palm.setAttribute('aLeaf', new THREE.Float32BufferAttribute(new Float32Array(pts.length / 3).fill(1), 1));
  const group = new THREE.Group();
  const mat = new Float32Array(new THREE.Matrix4().elements);
  index.add(group, { geometry: cone, matrices: mat, count: 1 }, 0.3, 0.25);
  index.bindGroup('wood', group);
  // Conifer skirt reaches ~3.3 m wide at eye height 1.72 m
  assert.equal(index.around('wood', { x: 2.5, y: 1.72, z: 0 }, 0.5), true);
  assert.equal(index.around('wood', { x: 6, y: 1.72, z: 0 }, 0.5), false);
  assert.equal(index.around('wood', { x: 2.5, y: 8.5, z: 0 }, 0.5), false);
  // Palm trunk is thin at eye height 1.72 m, wide at 7.5 m
  index.add('oasis', { geometry: palm, matrices: mat, count: 1 }, 0.5, 0.25);
  assert.equal(index.around('oasis', { x: 2.0, y: 1.72, z: 0 }, 0.5), false);
  assert.equal(index.around('oasis', { x: 2.0, y: 7.5, z: 0 }, 0.5), true);
  index.clear('wood');
  assert.equal(index.around('wood', { x: 2.5, y: 1.72, z: 0 }, 0.5), false);
});

test('queued texture fills use their typed view and late synchronous fallback once', async () => {
  const bytes = new Uint8Array([0, 4, 5, 6, 7, 0]).subarray(1, 5);
  let calls = 0,
    sync = 0;
  const fills = createTextureFills({
    definitions: { patch: { size: 1 } },
    fillPixels: () => {
      sync++;
      return bytes;
    },
    request: async () => {
      calls++;
      return bytes;
    },
  });
  const tex = fills.filledTexture('patch', { data: true });
  assert.equal(calls, 0);
  await fills.texturesFilled();
  assert.deepEqual([...tex.image.data], [4, 5, 6, 7]);
  assert.equal(calls, 1);
  const later = fills.filledLater('patch');
  later.fillNow();
  await Promise.resolve();
  assert.equal(sync, 1);
  assert.equal(later.texture.version, 1);
});
