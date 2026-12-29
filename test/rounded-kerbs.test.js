import assert from 'node:assert/strict';
import test from 'node:test';
import { CityFaces, SURFACE } from '../geometry/builder/city-surface.js';
import { beamsAlong, buildBeam } from '../geometry/ground/area-edges.js';
import { softCorners } from '../math/plane/soft-corners.js';

const LAWN = [[0, 0], [30, 0], [30, 20], [0, 20]]; // prettier-ignore

test('a corner goes round on a curve, and an edge that hardly turns stays as it is', () => {
  const soft = softCorners(LAWN, 3);
  assert.ok(soft.length > 28);
  for (const [i, [x, z]] of soft.entries()) {
    assert.ok(x >= 0 && x <= 30 && z >= 0 && z <= 20);
    // no corner is left, and no two points are one
    assert.ok(LAWN.every(([cx, cz]) => Math.hypot(x - cx, z - cz) > 1));
    const [nx, nz] = soft[(i + 1) % soft.length];
    assert.ok(Math.hypot(nx - x, nz - z) > 0.05);
  }
  const nearly = [[0, 0], [10, 0], [20, 0.5], [20, 20], [0, 20]]; // prettier-ignore
  assert.ok(softCorners(nearly, 2).some(([x, z]) => x === 10 && z === 0));
});

test('an arc told in a few straight pieces is round again, and the true corners stay sharp', () => {
  const apse = [[-4, 0], [-4, 6], [4, 6], [4, 0], [3.7, -1.53], [2.83, -2.83], [1.53, -3.7], [0, -4], [-1.53, -3.7], [-2.83, -2.83], [-3.7, -1.53]]; // prettier-ignore
  const soft = softCorners(apse, Infinity, { upTo: 0.7 });
  for (const x of [-4, 4]) assert.ok(soft.some(point => point[0] === x && point[1] === 6));
  const arc = soft.filter(([, z]) => z < -0.9);
  assert.ok(arc.length > 24, `${arc.length} points`);
  for (const [x, z] of arc) assert.ok(Math.abs(Math.hypot(x, z) - 4) < 0.1);
});

test('a curve ends before the next one begins, however short the way between', () => {
  const small = softCorners([[0, 0], [1, 0], [1, 1], [0, 1]], 9); // prettier-ignore
  assert.equal(new Set(small.map(point => point.join())).size, small.length);
});

test('the outer edge of a kerb is rounded off by its nose, and stands no higher or farther out for it', () => {
  const kerb = beamsAlong({ line: [...LAWN].reverse(), closed: true, width: 0.2, beyond: () => 'road', levels: () => [0, 0.15] }),
    built = nose => {
      const faces = new CityFaces().use(SURFACE.granite, [0.5, 0.5, 0.5]);
      for (const beam of kerb) buildBeam(faces, beam, nose);
      return { faces: faces.faces, ...faces.parts() };
    },
    [sharp, worn] = [built(0), built(0.03)];
  assert.equal(worn.faces, sharp.faces + 2 * kerb.length);
  let isOnCorner = false;
  for (let i = 0; i < worn.position.length; i += 3) {
    const [x, y, z] = worn.position.slice(i, i + 3);
    assert.ok(x > -1e-4 && x < 30 + 1e-4 && z > -1e-4 && z < 20 + 1e-4 && y < 0.15 + 1e-4);
    isOnCorner ||= Math.abs(z) < 1e-4 && y > 0.149;
  }
  assert.equal(isOnCorner, false);
});

test('the caps of an isolated kerb meet every facet of its rounded lip', () => {
  const faces = new CityFaces().use(SURFACE.granite, [0.5, 0.5, 0.5]);
  const beams = beamsAlong({ line: [[0, 0], [1, 0]], closed: false, width: 0.2, beyond: () => 'road', levels: () => [0, 0.15] }); // prettier-ignore
  for (const beam of beams) buildBeam(faces, beam, 0.03);
  const { position } = faces.parts();
  for (const end of [0, 1]) {
    const rim = new Map();
    for (let i = 0; i < position.length; i += 3) {
      const [x, y, z] = position.slice(i, i + 3);
      if (x === end && y > 0.1) rim.set(z, (rim.get(z) ?? 0) + 1);
    }
    // At either end the four upper corners are shared by the lengthwise faces and their cap.
    assert.deepEqual([...rim.values()].sort(), [3, 3, 4, 4]);
  }
});
