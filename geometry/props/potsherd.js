/**
 * A broken piece of a pot's wall, as a shape to strew by the hundred: curved as the pot was, its edges snapped, a thicker lip on one from its
 * rim. It is as wide as one metre and lies on its back, its lowest point at the origin.
 *
 * ```js
 * import { strewGrit } from 'roamwright/geometry/land/ground-litter.js';
 * import { potsherd } from 'roamwright/geometry/props/potsherd.js';
 * import { createRemains } from 'roamwright/geometry/props/remains.js';
 *
 * const heap = createRemains();
 * for (const [seed, color] of [0xa75839, 0xead6af, 0x433b35].entries())
 *   strewGrit(heap, { shape: potsherd({ seed, rim: seed === 1 }), count: 90, area: [-4, -4, 4, 4], ground: () => 0, size: [0.08, 0.26], colors: [color], seed });
 * console.log(heap.count);
 * ```
 *
 * @level part
 * @need broken pottery lying about, on a rubbish heap, a ruin or the floor of a kitchen
 * @module
 */
import * as THREE from 'three';
import { defaultValueNoise } from '../builder/defaults.js';

/**
 * Shapes one.
 *
 * @param {object} [options]
 * @param {number} [options.arc=1.2] How much of the pot's round it is, radians.
 * @param {number} [options.tall=0.9] How far it goes up the pot, times its breadth.
 * @param {boolean} [options.rim=false] Whether its upper edge is the pot's lip.
 * @param {number} [options.thick=0.06] The wall, times its breadth.
 * @param {number} [options.lip=2.2] How thick the lip is, times the wall.
 * @param {number} [options.broken=0.18] How far its edges stray from straight, times the way from one of its corners to the next.
 * @param {number} [options.round=3] Faces round the pot, and `up` along it.
 * @param {number} [options.up=2]
 * @param {number} [options.seed=0] Which sherd.
 * @param {(x: number, z: number, salt: number) => number} [options.noise] Value noise, 0 to 1.
 * @returns {THREE.BufferGeometry} Its corners with their normals, and its bounding box.
 */
export function potsherd({
  arc = 1.2,
  tall = 0.9,
  rim = false,
  thick: wall = 0.06,
  lip = 2.2,
  broken: strays = 0.18,
  round: aroundCount = 3,
  up: upCount = 2,
  seed = 0,
  noise = defaultValueNoise(),
} = {}) {
  const round = 0.5 / Math.sin(arc / 2);
  const broken = (i, j, k) => strays * (noise(i * 3.7 + seed, j * 2.9 + k * 5.1, 951) - 0.5) * 2;
  const edge = (i, j) => i === 0 || i === aroundCount || j === 0 || j === upCount;
  const point = (i, j, side) => {
    const u = i + (edge(i, j) ? broken(i, j, 0) : 0);
    const v = j + (edge(i, j) ? broken(i, j, 1) : 0);
    const a = (u / aroundCount - 0.5) * arc;
    const thick = wall * (rim && j === upCount ? lip : 1);
    const r = round - side * thick;
    return [r * Math.sin(a), round - r * Math.cos(a), (v / upCount - 0.5) * tall];
  };
  const corners = [];
  const quad = (a, b, c, d) => corners.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i < aroundCount; i++)
    for (let j = 0; j < upCount; j++) {
      quad(point(i, j, 0), point(i + 1, j, 0), point(i + 1, j + 1, 0), point(i, j + 1, 0));
      quad(point(i, j + 1, 1), point(i + 1, j + 1, 1), point(i + 1, j, 1), point(i, j, 1));
    }
  const outline = [];
  for (let i = 0; i < aroundCount; i++) outline.push([i, 0]);
  for (let j = 0; j < upCount; j++) outline.push([aroundCount, j]);
  for (let i = aroundCount; i > 0; i--) outline.push([i, upCount]);
  for (let j = upCount; j > 0; j--) outline.push([0, j]);
  for (let k = 0; k < outline.length; k++) {
    const [i0, j0] = outline[k];
    const [i1, j1] = outline[(k + 1) % outline.length];
    quad(point(i1, j1, 0), point(i0, j0, 0), point(i0, j0, 1), point(i1, j1, 1));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3));
  g.computeVertexNormals();
  g.computeBoundingBox();
  return g;
}
