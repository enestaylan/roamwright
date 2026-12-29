/**
 * A square of ground for a space of its own: a flat grid shaped by a height function, coloured by a tint function, with the
 * ground's grain coordinates, and optionally a skirt that runs it on to a far reach ({@link geometry/land/terrain-extension! | geometry/land/terrain-extension})
 * so that from the air it ends in the haze rather than at a cliff of nothing. Each has an async form that breathes between
 * slices of its vertices and triangles, so a large ground never holds a frame. The world gives the material.
 *
 * ```js
 * const ground = groundSquareGeometry({ centerX: 0, centerZ: 0, size: 60, segments: 30, heightAt: (x, z) => Math.sin(x / 9) + Math.cos(z / 7), tint: (x, z, y) => (y > 1 ? [150, 140, 110] : [90, 110, 60]) });
 * ```
 *
 * @level place
 * @need a small piece of ground of my own, shaped and coloured by a rule
 * @module
 */
import * as THREE from 'three';
import { shadeGroundPoints } from './ground-square-arrays.js';
import { createFarTerrain } from './far-terrain.js';
import { createShoreOutland } from './shore-outland.js';
import { terrainExtension } from './terrain-extension.js';
import { sstep } from '../../math/numbers/scalar.js';

/** How much is done between two breaths of the async forms. */
export const GROUND_SQUARE_SLICES = Object.freeze({
  /** Vertices shaped per breath. */
  vertices: 4096,
  /** Triangles summed into the vertex normals per breath. */
  triangles: 32768,
});

/**
 * Vertex normals of an indexed triangle mesh on flat arrays (the same area-weighted sum as Three's `computeVertexNormals`),
 * breathing between slices of triangles and once before they are made unit length.
 * @param {Float32Array} positions Vertex positions [x, y, z, ...].
 * @param {ArrayLike<number>} indices Triangle indices.
 * @param {() => Promise<void>} breathe Gives a frame back.
 * @param {number} [sliceTriangles] Triangles per breath ({@link GROUND_SQUARE_SLICES}).
 * @returns {Promise<Float32Array>} Unit normals [x, y, z, ...] (zero where a vertex has no triangle).
 */
export async function vertexNormalsInSlices(positions, indices, breathe, sliceTriangles = GROUND_SQUARE_SLICES.triangles) {
  const normals = new Float32Array(positions.length);
  for (let t = 0; t < indices.length; t += sliceTriangles * 3) {
    if (t > 0) await breathe();
    const end = Math.min(indices.length, t + sliceTriangles * 3);
    for (let i = t; i < end; i += 3) {
      const first = indices[i] * 3,
        second = indices[i + 1] * 3,
        third = indices[i + 2] * 3,
        cbx = positions[third] - positions[second],
        cby = positions[third + 1] - positions[second + 1],
        cbz = positions[third + 2] - positions[second + 2],
        abx = positions[first] - positions[second],
        aby = positions[first + 1] - positions[second + 1],
        abz = positions[first + 2] - positions[second + 2],
        nx = cby * abz - cbz * aby,
        ny = cbz * abx - cbx * abz,
        nz = cbx * aby - cby * abx;
      normals[first] += nx;
      normals[first + 1] += ny;
      normals[first + 2] += nz;
      normals[second] += nx;
      normals[second + 1] += ny;
      normals[second + 2] += nz;
      normals[third] += nx;
      normals[third + 1] += ny;
      normals[third + 2] += nz;
    }
  }
  await breathe();
  for (let i = 0; i < normals.length; i += 3) {
    const len = Math.hypot(normals[i], normals[i + 1], normals[i + 2]);
    if (len > 0) {
      const inv = 1 / len;
      normals[i] *= inv;
      normals[i + 1] *= inv;
      normals[i + 2] *= inv;
    }
  }
  return normals;
}

// Gives a laid-out geometry its uv and colour attributes from its shaped vertices.
function setShade(geometry, uvs, colors) {
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

/**
 * Shapes a ground geometry laid out flat ({@link shadeGroundPoints} over all its vertices) and gives it `uv` and `color`.
 * @param {THREE.BufferGeometry} geometry
 * @param {(x: number, z: number) => number} heightAt Height in metres.
 * @param {(x: number, z: number, height: number) => number[]} tint sRGB colour, 0 to 255.
 */
export function shapeGroundGeometry(geometry, heightAt, tint) {
  const positions = geometry.attributes.position.array,
    count = positions.length / 3,
    uvs = new Float32Array(count * 2),
    colors = new Float32Array(positions.length);
  shadeGroundPoints(positions, uvs, colors, { from: 0, to: count, heightAt, tint });
  setShade(geometry, uvs, colors);
}

/**
 * {@link shapeGroundGeometry} breathing between slices of {@link GROUND_SQUARE_SLICES}' vertices.
 * @param {THREE.BufferGeometry} geometry
 * @param {(x: number, z: number) => number} heightAt Height in metres.
 * @param {(x: number, z: number, height: number) => number[]} tint sRGB colour, 0 to 255.
 * @param {() => Promise<void>} breathe Gives a frame back.
 */
export async function shapeGroundGeometryAsync(geometry, heightAt, tint, breathe) {
  const positions = geometry.attributes.position.array,
    count = positions.length / 3,
    uvs = new Float32Array(count * 2),
    colors = new Float32Array(positions.length);
  for (let from = 0; from < count; from += GROUND_SQUARE_SLICES.vertices) {
    if (from > 0) await breathe();
    shadeGroundPoints(positions, uvs, colors, { from, to: Math.min(count, from + GROUND_SQUARE_SLICES.vertices), heightAt, tint });
  }
  setShade(geometry, uvs, colors);
}

// Vertex normals for a geometry, in slices where it is indexed.
async function computeNormalsAsync(geometry, breathe) {
  const index = geometry.index?.array;
  if (!index) {
    geometry.computeVertexNormals();
    return;
  }
  const normals = await vertexNormalsInSlices(geometry.attributes.position.array, index, breathe);
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
}

// A flat grid of `segments` cells a side, `size` metres across, centred on (centerX, centerZ).
const flatSquare = (centerX, centerZ, size, segments) =>
  new THREE.PlaneGeometry(size, size, segments, segments).rotateX(-Math.PI / 2).translate(centerX, 0, centerZ);

/**
 * A square of ground: `segments` cells a side, `size` metres across about (centerX, centerZ), shaped, coloured and with normals.
 * @param {object} options
 * @param {number} options.centerX Its middle, x in metres.
 * @param {number} options.centerZ Its middle, z in metres.
 * @param {number} options.size Metres a side.
 * @param {number} options.segments Cells a side.
 * @param {(x: number, z: number) => number} options.heightAt Height in metres.
 * @param {(x: number, z: number, height: number) => number[]} options.tint sRGB colour, 0 to 255.
 * @returns {THREE.BufferGeometry}
 */
export function groundSquareGeometry({ centerX, centerZ, size, segments, heightAt, tint }) {
  const geometry = flatSquare(centerX, centerZ, size, segments);
  shapeGroundGeometry(geometry, heightAt, tint);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * {@link groundSquareGeometry} breathing between slices of its shaping and its normals.
 *
 * @param {object} options As {@link groundSquareGeometry}, with `breathe` (gives a frame back).
 * @param {number} options.centerX The square's middle, metres; `centerZ` likewise.
 * @param {number} options.centerZ
 * @param {number} options.size Its side, metres.
 * @param {number} options.segments Squares along each side.
 * @param {Function} options.heightAt The ground's height at (x, z).
 * @param {Function} options.tint Writes its colour there.
 * @returns {Promise<THREE.BufferGeometry>}
 */
export async function groundSquareGeometryAsync({ centerX, centerZ, size, segments, heightAt, tint, breathe }) {
  const geometry = flatSquare(centerX, centerZ, size, segments);
  await shapeGroundGeometryAsync(geometry, heightAt, tint, breathe);
  await breathe();
  await computeNormalsAsync(geometry, breathe);
  return geometry;
}

// The skirt's flat rings round the square, and the square's vertex under each of its first ring's points.
function flatSkirt(options) {
  const { coast, landscape } = options,
    far = landscape ? createFarTerrain(options, landscape) : options,
    outland = coast ? createShoreOutland({ ...options, ...far, ...coast }) : terrainExtension({ ...options, relief: !!landscape }),
    { positions, indices, boundary } = outland,
    geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  const { heightAt, tint } = coast ? outland : far;
  return { geometry, boundary, heightAt, tint };
}

// The skirt's first ring takes the square's normals, so no seam shows where they meet.
function matchEdge(skirt, square, boundary) {
  if (!square) return;
  const normals = skirt.attributes.normal,
    edge = square.attributes.normal;
  for (let i = 0; i < boundary.length; i++) normals.copyAt(i, edge, boundary[i]);
}

/**
 * The ground round a square of ground ({@link groundSquareGeometry}'s `square`) out to `reach` metres from its middle: square
 * rings growing outwards, the first on the square's own edge (the same points, heights and normals, so no seam shows), shaped
 * and coloured by the same functions or blended into a seeded landscape beyond the edge. Fewer cells per ring as the distance grows.
 * @param {object} options As {@link groundSquareGeometry}, with optional `square` (omit for a built rim without a ground mesh) and `reach` (metres from the middle).
 * @param {object} [options.landscape] Relief and palette options for {@link geometry/land/far-terrain!createFarTerrain | createFarTerrain}.
 * @param {{ sea: number, noise: object, hard?: number, seed?: number, shape?: object }} [options.coast] For a square at a shore: the water's level
 * and how its coast wanders on past the square ({@link geometry/land/shore-outland!createShoreOutland | createShoreOutland}), in place of the rings; a `landscape` is bent with it.
 * @returns {THREE.BufferGeometry}
 */
export function groundSkirtGeometry(options) {
  const { square } = options;
  const { geometry, boundary, heightAt, tint } = flatSkirt(options);
  shapeGroundGeometry(geometry, heightAt, tint);
  geometry.computeVertexNormals();
  matchEdge(geometry, square, boundary);
  return geometry;
}

/**
 * {@link groundSkirtGeometry} breathing between slices of its shaping and its normals.
 * @param {object} options As {@link groundSkirtGeometry}, with `breathe` (gives a frame back).
 * @returns {Promise<THREE.BufferGeometry>}
 */
export async function groundSkirtGeometryAsync(options) {
  const { square, breathe } = options;
  const { geometry, boundary, heightAt, tint } = flatSkirt(options);
  await shapeGroundGeometryAsync(geometry, heightAt, tint, breathe);
  await breathe();
  await computeNormalsAsync(geometry, breathe);
  matchEdge(geometry, square, boundary);
  return geometry;
}

/** How the floor of an open sea goes down from a square of ground (`deepenSeaFloor`): metres in each metre out, and the metres of
 *  water over which it comes to that, so that no shore moves. */
export const SEA_FLOOR = Object.freeze({ slope: 0.012, from: 2 });

/**
 * Has the ground of a skirt (`groundSkirtGeometry`) go on down under an open sea. A floor a few metres under the water is, some
 * kilometres off, nearer to it than a depth buffer tells apart, and from high up it showed through the sea in flat pale stripes.
 * @param {THREE.BufferGeometry} geometry - The skirt; its heights are changed.
 * @param {object} options
 * @param {number} options.centerX - The middle of the square it lies round, metres.
 * @param {number} options.centerZ
 * @param {number} options.size - That square's side: at its edge nothing changes.
 * @param {number} options.sea - The water's level.
 * @param {number} [options.slope=SEA_FLOOR.slope]
 */
export function deepenSeaFloor(geometry, { centerX, centerZ, size, sea, slope = SEA_FLOOR.slope }) {
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const deep = sea - position.getY(i),
      out = Math.max(Math.abs(position.getX(i) - centerX), Math.abs(position.getZ(i) - centerZ)) - size / 2;
    if (deep > 0 && out > 0) position.setY(i, sea - deep - out * slope * sstep(0, SEA_FLOOR.from, deep));
  }
  position.needsUpdate = true;
  geometry.boundingSphere = geometry.boundingBox = null;
}

/**
 * Wraps a typed-array pack returned by {@link geometry/land/ground-square-arrays!groundSquareArrays | groundSquareArrays} back into a `THREE.BufferGeometry`.
 * @param {{ position: Float32Array, normal: Float32Array, uv: Float32Array, color: Float32Array, index: ArrayLike<number> | null }} arrays
 * @returns {THREE.BufferGeometry}
 */
export function groundGeometryFromArrays({ position, normal, uv, color, index }) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
  if (index) geometry.setIndex(new THREE.BufferAttribute(index, 1));
  return geometry;
}
