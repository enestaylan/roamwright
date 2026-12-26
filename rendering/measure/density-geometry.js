/**
 * Disposable geometry copies for the density-pricing probe. Snapshot and GPU-readback ownership stays with that probe.
 *
 * @level page
 * @module
 */

import * as THREE from 'three';
import { attributeOver, attributeStore } from '../../geometry/meshes/geometry-view.js';
import { clusterTriangleMesh } from '../../geometry/meshes/vertex-cluster.js';
import { copyDrawnRanges, sourceArrays } from './drawn-mesh-merge.js';
import { mergeCompatibleGeometries } from './static-mesh-merge.js';

/**
 * Returns a snapshot's typed-array part record without copying it; the simplified result owns every array it returns.
 *
 * @param {THREE.BufferGeometry} geometry The geometry.
 */
export function geometryParts(geometry) {
  const parts = {};
  for (const [name, attribute] of Object.entries(geometry.attributes)) parts[name] = attributeStore(attribute).array;
  if (geometry.index) parts.index = geometry.index.array;
  return parts;
}

/** Builds an ordinary geometry from simplified parts, preserving every source attribute's item size and normalization. */
export function geometryWithParts(source, parts) {
  const geometry = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(source.attributes))
    geometry.setAttribute(name, attributeOver(parts[name], attributeStore(attribute).width, attribute.itemSize, attribute.normalized));
  geometry.setIndex(new THREE.BufferAttribute(parts.index, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * Simplifies a main-pass snapshot to one drawing-buffer pixel of position error per source vertex. Perspective depth is measured
 * along the camera's forward axis, so a mesh spanning near and far geometry receives a conservative budget at every vertex.
 *
 * @param {object} options
 * @param {THREE.BufferGeometry} options.geometry The snapshot.
 * @param {THREE.Object3D} options.scene What the snapshot stands under.
 * @param {THREE.Camera} options.camera The view it is thinned for.
 * @param {number} options.height The picture's height in drawn pixels.
 * @returns {object} `geometry`, thinned, and how many triangles it had and has.
 */
export function simplifyForScreen({ geometry, scene, camera, height }) {
  const view = new THREE.Matrix4().multiplyMatrices(camera.matrixWorldInverse, scene.matrixWorld),
    elements = view.elements,
    projection = camera.projectionMatrix.elements,
    orthographic = camera.isOrthographicCamera,
    near = camera.near,
    errorAt = (x, y, z) => {
      if (orthographic) return 2 / (projection[5] * height);
      const depth = Math.max(near, -(elements[2] * x + elements[6] * y + elements[10] * z + elements[14]));
      return (2 * depth) / (projection[5] * height);
    },
    simplified = clusterTriangleMesh(geometryParts(geometry), { errorAt });
  return { geometry: geometryWithParts(geometry, simplified.parts), ...simplified };
}

function outsidePlane(plane, points, a, b, c) {
  const { normal, constant } = plane,
    nx = normal.x,
    ny = normal.y,
    nz = normal.z;
  return (
    nx * points[a] + ny * points[a + 1] + nz * points[a + 2] + constant < 0 &&
    nx * points[b] + ny * points[b + 1] + nz * points[b + 2] + constant < 0 &&
    nx * points[c] + ny * points[c + 1] + nz * points[c + 2] + constant < 0
  );
}

/**
 * Reduces submitted ranges to runs of triangles not wholly outside any one frustum plane. Keeping every other triangle is
 * conservative: a triangle crossing a plane or the viewport edge remains, as do all its original attributes and indices.
 *
 * @param {object} options
 * @param {ArrayLike<number>} options.position The points.
 * @param {ArrayLike<number>} options.index The triangles.
 * @param {Array<{ start: number, count: number }>} options.ranges The parts of the index that were drawn.
 * @param {THREE.Matrix4} options.matrix The mesh's place in the space the frustum is given in.
 * @param {THREE.Frustum} options.frustum What the camera sees.
 * @returns {{ ranges: object[], sourceTriangles: number, triangles: number }} The parts to keep, and the triangles before and after.
 */
export function frustumRanges({ position, index, ranges, matrix, frustum }) {
  const points = new Float64Array(position.length),
    elements = matrix.elements;
  for (let at = 0; at < position.length; at += 3) {
    const x = position[at],
      y = position[at + 1],
      z = position[at + 2];
    points[at] = elements[0] * x + elements[4] * y + elements[8] * z + elements[12];
    points[at + 1] = elements[1] * x + elements[5] * y + elements[9] * z + elements[13];
    points[at + 2] = elements[2] * x + elements[6] * y + elements[10] * z + elements[14];
  }
  const kept = [];
  let sourceTriangles = 0,
    triangles = 0;
  for (const [start, count] of ranges) {
    const first = Math.max(0, start),
      end = Math.min(index ? index.length : position.length / 3, first + count);
    let run = -1;
    for (let at = first; at + 2 < end; at += 3) {
      sourceTriangles++;
      const a = (index ? index[at] : at) * 3,
        b = (index ? index[at + 1] : at + 1) * 3,
        c = (index ? index[at + 2] : at + 2) * 3;
      let outside = false;
      for (const plane of frustum.planes) {
        if (outsidePlane(plane, points, a, b, c)) {
          outside = true;
          break;
        }
      }
      if (outside) {
        if (run >= 0) kept.push([run, at - run]);
        run = -1;
      } else {
        if (run < 0) run = at;
        triangles++;
      }
    }
    if (run >= 0) kept.push([run, end - run]);
  }
  return { ranges: kept, sourceTriangles, triangles };
}

/**
 * Makes the frustum-retaining copy that bounds what independently culled spatial pieces could save for a source mesh.
 *
 * @param {object} options As for `copyDrawnRanges` (drawn-mesh-merge.js): `renderer`, `mesh`, `ranges`, `scene`, `cache` and `relative`; and
 * @param {THREE.Camera} options.camera The view it is cut to.
 */
export function frustumForTrial({ renderer, mesh, ranges, scene, camera, cache, relative }) {
  const source = sourceArrays(renderer.getContext(), mesh.geometry, cache),
    position = source.attributes.get('position'),
    frustum = new THREE.Frustum(),
    projection = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    filtered = frustumRanges({
      position: position.array,
      index: source.index,
      ranges,
      matrix: mesh.matrixWorld,
      frustum: frustum.setFromProjectionMatrix(projection),
    });
  if (!filtered.triangles) return { geometry: null, ...filtered };
  const snapshot = copyDrawnRanges(renderer, mesh, { ranges: filtered.ranges, parent: scene, cache, relative });
  return { geometry: snapshot?.geometry ?? null, sourceTriangles: filtered.sourceTriangles, triangles: filtered.triangles };
}

/**
 * Applies the frustum-retaining trial independently to every material group, then rejoins the compatible arrays with their
 * original group order and material indices. This keeps a multi-material ground or shell intact instead of treating it as one
 * material with no groups.
 *
 * @param {object} options As for `copyDrawnRanges` (drawn-mesh-merge.js): `renderer`, `mesh`, `scene`, `cache` and `relative`; and
 * @param {THREE.Camera} options.camera The view it is cut to.
 * @returns {{ geometry: THREE.BufferGeometry | null, sourceTriangles: number, triangles: number }} The copy, and the triangles before
 *   and after.
 */
export function frustumGroupsForTrial({ renderer, mesh, scene, camera, cache, relative }) {
  const pieces = [];
  let sourceTriangles = 0,
    triangles = 0;
  for (const group of mesh.geometry.groups) {
    const drawStart = mesh.geometry.drawRange.start,
      drawEnd = drawStart + mesh.geometry.drawRange.count,
      start = Math.max(group.start, drawStart),
      end = Math.min(group.start + group.count, drawEnd);
    if (end <= start) continue;
    const made = frustumForTrial({ renderer, mesh, ranges: [[start, end - start]], scene, camera, cache, relative });
    sourceTriangles += made.sourceTriangles;
    triangles += made.triangles;
    if (made.geometry) pieces.push({ geometry: made.geometry, materialIndex: group.materialIndex });
  }
  if (!pieces.length) return { geometry: null, sourceTriangles, triangles };
  const geometry = mergeCompatibleGeometries(pieces.map(piece => piece.geometry));
  let start = 0;
  for (const piece of pieces) {
    const count = piece.geometry.index.count;
    geometry.addGroup(start, count, piece.materialIndex);
    start += count;
    piece.geometry.dispose();
  }
  geometry.computeBoundingSphere();
  return { geometry, sourceTriangles, triangles };
}
