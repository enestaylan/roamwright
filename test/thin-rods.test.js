import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { GB } from '../geometry/builder/builder.js';
import { plainUnitShapes, stick } from '../geometry/builder/primitives.js';
import { triplanarColor } from '../rendering/materials/surface-projection.js';

const U = plainUnitShapes();
const near = (a, b, eps = 1e-5) => Math.abs(a - b) < eps;

test('the six-sided rod has unit normals: sides point straight out from the axis, caps straight along it', () => {
  const { position: p, normal: n } = U.cyl6.attributes;
  for (let i = 0; i < p.count; i++) {
    const nx = n.getX(i),
      ny = n.getY(i),
      nz = n.getZ(i);
    assert.ok(near(Math.hypot(nx, ny, nz), 1), `normal ${i} is unit length`);
    if (near(Math.abs(ny), 1)) {
      // a cap: the top cap faces up, the bottom one down
      assert.ok(near(p.getY(i), ny > 0 ? 1 : 0), `cap normal ${i} faces away from the rod`);
    } else {
      assert.ok(near(ny, 0), `side normal ${i} lies across the rod`);
      const rx = p.getX(i),
        rz = p.getZ(i);
      assert.ok(near(Math.hypot(rx, rz), 0.5), `side vertex ${i} on the rim`);
      assert.ok((nx * rx + nz * rz) / 0.5 > 0.86, `side normal ${i} points outwards`);
    }
  }
});

test('the six-sided rod winds its triangles outwards, so no face is culled from outside', () => {
  const { position: p, normal: n } = U.cyl6.attributes,
    idx = U.cyl6.index.array,
    a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    c = new THREE.Vector3(),
    face = new THREE.Vector3(),
    avg = new THREE.Vector3();
  for (let t = 0; t < idx.length; t += 3) {
    a.fromBufferAttribute(p, idx[t]);
    b.fromBufferAttribute(p, idx[t + 1]);
    c.fromBufferAttribute(p, idx[t + 2]);
    face.subVectors(c, b).cross(a.clone().sub(b));
    avg.set(0, 0, 0);
    for (let k = 0; k < 3; k++) avg.add(new THREE.Vector3().fromBufferAttribute(n, idx[t + k]));
    assert.ok(face.dot(avg) > 0, `triangle ${t / 3} faces the way its normals do`);
  }
});

test('a stick keeps its normals unit length and across its length, whatever its thickness and direction', () => {
  const rods = [
    [[0, 0, 0], [0.6, 0.05, 0.1], 0.025],
    [[3, 1, -2], [3.2, 1.4, -2.3], 0.4],
    [[-1, 0.2, 5], [-1, 0.2, 4.2], 0.01],
  ];
  for (const [from, to, radius] of rods) {
    const gb = new GB();
    stick(gb, from, to, radius, [0.8, 0.78, 0.72]);
    const { position: p, normal: n } = gb.build().attributes,
      axis = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]).normalize();
    for (let i = 0; i < n.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(n, i);
      assert.ok(near(v.length(), 1, 0.02), 'unit normal, to the byte a compact geometry stores it in');
      const along = v.dot(axis);
      if (Math.abs(along) > 0.98) continue; // a cap
      assert.ok(Math.abs(along) < 0.02, 'a side normal lies across the rod');
      const out = new THREE.Vector3().fromBufferAttribute(p, i).sub(new THREE.Vector3(...from));
      out.addScaledVector(axis, -out.dot(axis));
      assert.ok(v.dot(out.normalize()) > 0.86, 'and points away from its axis');
    }
  }
});

test('instanced triplanar colour samples each instance from its own place on the tile, sideways only', () => {
  const glsl = triplanarColor({ texture: 'uTex', scale: '0.3', gain: '2.0', height: 'gH' });
  // the tile origin is where a seam sits; a thin instance projected from its own origin would read only that sliver
  const shift = /vec3 tq = vL \+ vec3\(vSeed, 0\.0, vSeed \* [\d.]+\);/;
  assert.match(glsl, shift);
  for (const plane of ['\\(tq\\.zy \\* faceX\\)', 'tq\\.xz', '\\(tq\\.xy \\* faceZ\\)'])
    assert.match(glsl, new RegExp(`texture2D\\(uTex, ${plane} \\* 0\\.3\\)`));
  assert.doesNotMatch(glsl, /texture2D\(uTex, vL\./, 'no plane samples the unshifted position');
});
