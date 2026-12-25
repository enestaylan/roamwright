import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { writeSmoothNormals } from 'roamwright/geometry/meshes/smooth-normals.js';

// A heaving grid, as a wave's front is laid: columns by rows, two triangles to a cell.
function heavingGrid(columns, rows, indexed) {
  const position = new Float32Array(columns * rows * 3),
    index = [];
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < columns; i++) {
      const k = (j * columns + i) * 3;
      position[k] = i * 6;
      position[k + 1] = Math.sin(i * 0.3 + j) * 3;
      position[k + 2] = j * 10 + Math.sin(i) * 2;
      if (i && j) {
        const a = (j - 1) * columns + i - 1,
          d = j * columns + i - 1;
        index.push(a, d, a + 1, a + 1, d, d + 1);
      }
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setIndex(index);
  return indexed ? geometry : geometry.toNonIndexed();
}

test('smooth normals are Three.js’s own, indexed or not, and are rewritten in place', () => {
  for (const indexed of [true, false]) {
    const ours = heavingGrid(40, 6, indexed),
      theirs = ours.clone();
    writeSmoothNormals(ours);
    theirs.computeVertexNormals();
    assert.deepEqual([...ours.attributes.normal.array], [...theirs.attributes.normal.array]);
    const array = ours.attributes.normal.array;
    ours.attributes.position.array[4] += 5; // the second vertex heaves
    writeSmoothNormals(ours);
    theirs.attributes.position.array[4] += 5;
    theirs.computeVertexNormals();
    assert.equal(ours.attributes.normal.array, array);
    assert.deepEqual([...ours.attributes.normal.array], [...theirs.attributes.normal.array]);
  }
});
