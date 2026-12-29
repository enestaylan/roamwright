/**
 * Timber post-and-rail paddock fence builder: constructs circular post-and-rail enclosures grounded on arbitrary
 * terrain heights into a `GeometryBuilder` (worker-safe) or directly as a static `THREE.Mesh`.
 *
 * ```js
 * addFenceRing(into, { groundAt, cx: 0, cz: 0, radius: 8, posts: 16 });
 * ```
 *
 * @level part
 * @need a round fence of posts and rails for horses
 * @module
 */

import * as THREE from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { GB } from '../builder/builder.js';
import { C } from '../builder/primitives.js';

/**
 * Default dimensions, vertical rail offsets (metres), timber sRGB colours, colour jitter and material roughness
 * for post-and-rail timber fences.
 */
export const DEFAULT_FENCE_STYLE = Object.freeze({
  postWidth: 0.15,
  postHeight: 1.28,
  postSink: 0.1,
  railWidth: 0.07,
  railHeight: 0.1,
  railHeights: Object.freeze([0.48, 0.92]),
  postColor: 0x6d563f,
  postJitter: 0.1,
  railColor: 0x7e654b,
  railJitter: 0.08,
  roughness: 0.92,
});

/**
 * Appends a circular timber post-and-rail fence grounded on `groundAt(x, z)` into a `GeometryBuilder`. Worker-safe:
 * creates no Three.js meshes or materials.
 *
 * @param {GB} builder - Geometry builder receiving the posts and rails.
 * @param {object} [options] - Ring placement, dimensions and timber tint options.
 * @param {(x: number, z: number) => number} [options.groundAt] - Terrain elevation sampler `(x, z) => y` in metres (defaults to flat `0`).
 * @param {number} [options.cx=0] - Ring centre X coordinate in metres.
 * @param {number} [options.cz=0] - Ring centre Z coordinate in metres.
 * @param {number} [options.radius=16.5] - Ring radius in metres.
 * @param {number} [options.posts=28] - Number of perimeter posts (and rail spans) around the ring.
 * @param {() => number} [options.random] - Deterministic PRNG in `[0, 1)` for subtle timber tint jitter (defaults to `mulberry32(1)`).
 * @param {number} [options.postHeight=1.28] - Total post height in metres (including buried footing `postSink`).
 * @param {number} [options.postWidth=0.15] - Post square cross-section width in metres.
 * @param {number} [options.postSink=0.1] - Depth each post foot sinks below `groundAt(x, z)` in metres.
 * @param {readonly number[]} [options.railHeights=[0.48, 0.92]] - Rail elevations above the midpoint ground height in metres.
 * @param {number} [options.railWidth=0.07] - Rail thickness in metres.
 * @param {number} [options.railHeight=0.1] - Rail vertical height in metres.
 * @param {number} [options.postColor=0x6d563f] - Base sRGB hex colour for posts.
 * @param {number} [options.postJitter=0.1] - Timber colour variation amplitude for posts.
 * @param {number} [options.railColor=0x7e654b] - Base sRGB hex colour for rails.
 * @param {number} [options.railJitter=0.08] - Timber colour variation amplitude for rails.
 * @returns {GB} The supplied `builder` for chaining.
 */
export function addFenceRing(
  builder,
  {
    groundAt = () => 0,
    cx = 0,
    cz = 0,
    radius = 16.5,
    posts = 28,
    random = mulberry32(1),
    postHeight = DEFAULT_FENCE_STYLE.postHeight,
    postWidth = DEFAULT_FENCE_STYLE.postWidth,
    postSink = DEFAULT_FENCE_STYLE.postSink,
    railHeights = DEFAULT_FENCE_STYLE.railHeights,
    railWidth = DEFAULT_FENCE_STYLE.railWidth,
    railHeight = DEFAULT_FENCE_STYLE.railHeight,
    postColor = DEFAULT_FENCE_STYLE.postColor,
    postJitter = DEFAULT_FENCE_STYLE.postJitter,
    railColor = DEFAULT_FENCE_STYLE.railColor,
    railJitter = DEFAULT_FENCE_STYLE.railJitter,
  } = {},
) {
  if (!Number.isInteger(posts) || posts < 3) throw new RangeError('posts must be an integer >= 3');
  if (!(radius > 0)) throw new RangeError('radius must be positive');

  for (let i = 0; i < posts; i++) {
    const a0 = (i / posts) * TAU;
    const a1 = ((i + 1) / posts) * TAU;
    const x0 = cx + Math.cos(a0) * radius;
    const z0 = cz + Math.sin(a0) * radius;
    const y0 = groundAt(x0, z0);
    const x1 = cx + Math.cos(a1) * radius;
    const z1 = cz + Math.sin(a1) * radius;
    const y1 = groundAt(x1, z1);

    builder.box(x0, y0 - postSink, z0, postWidth, postHeight, postWidth, C(postColor, postJitter, random));

    const mx = (x0 + x1) / 2;
    const mz = (z0 + z1) / 2;
    const my = (y0 + y1) / 2;
    const span = Math.hypot(x1 - x0, z1 - z0);
    const yaw = Math.atan2(x1 - x0, z1 - z0);
    for (let r = 0; r < railHeights.length; r++) {
      builder.box(mx, my + railHeights[r], mz, railWidth, railHeight, span, C(railColor, railJitter, random), yaw);
    }
  }
  return builder;
}

/**
 * Builds a circular timber post-and-rail paddock fence grounded on `groundAt(x, z)` and returns the resulting static
 * `THREE.Mesh`, optionally attaching it to `parent`.
 *
 * @param {object} [options] - All {@link addFenceRing} options plus optional `parent`, `material` and `roughness`.
 * @param {THREE.Object3D | null} [options.parent=null] - Optional scene or group to attach the fence mesh to.
 * @param {THREE.Material | null} [options.material=null] - Optional timber material (defaults to vertex-coloured `MeshStandardMaterial`).
 * @param {number} [options.roughness=0.92] - Material roughness when `material` is omitted.
 * @returns {THREE.Mesh} The built fence mesh.
 */
export function buildFenceRing({ parent = null, material = null, roughness = DEFAULT_FENCE_STYLE.roughness, ...ringOptions } = {}) {
  const fence = addFenceRing(new GB(), ringOptions);
  const mat = material ?? new THREE.MeshStandardMaterial({ vertexColors: true, roughness });
  return fence.mesh(mat, parent);
}
