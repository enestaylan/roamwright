/**
 * A sculpture cut in flat planes: limbs, a cloak, a wing or a wave as angular masses that run into each other, as the abstract bronzes before halls and on squares of the last century have them.
 * Each mass goes along a line, broad and thick as each of its places says, its corners set off by chance so that no two of its planes are alike.
 *
 * ```js
 * import * as THREE from 'three';
 * import { facetedCast } from 'roamwright/geometry/props/faceted-cast.js';
 * import { createStatue } from 'roamwright/rendering/people/statue.js';
 *
 * const wave = facetedCast({
 *   seed: 3,
 *   masses: [
 *     { line: [[-1, 0, 0, 0.5, 0.3], [-0.6, 2, 0, 0.7, 0.4], [0.6, 2.9, 0, 0.8, 0.3], [1.6, 2, 0, 0.1, 0.1]] }, // up, over and down to a point
 *     { line: [[-2, 0.2, 0, 0.8, 0.6], [2, 0.2, 0, 0.8, 0.6]], sides: 4, rough: 0 }, // the block under it
 *   ],
 * });
 * const statue = createStatue({ figure: new THREE.Mesh(wave), tall: 3, base: null });
 * ```
 *
 * @level part
 * @need an abstract sculpture, a great draped or winged mass cut in flat planes
 * @module
 */
import * as THREE from 'three';
import { mulberry32 } from '../../math/numbers/random.js';

const _way = new THREE.Vector3(),
  _broad = new THREE.Vector3(),
  _thick = new THREE.Vector3(),
  _p = new THREE.Vector3();

/**
 * @param {object} o
 * @param {{ line: number[][], broad?: number[], sides?: number, rough?: number }[]} o.masses Each along its `line`, places `[x, y, z, half its breadth, half its thickness]` in metres, y up. `broad` is the way its
 *   breadth goes, nearly (across the line and level unless given), `sides` how many planes go round it (7), `rough` how far its corners are off an even shape, a share (0.2).
 * @param {number} [o.seed=1]
 * @returns {THREE.BufferGeometry} Every plane with corners of its own, so that it is lit as a plane.
 */
export function facetedCast({ masses, seed = 1 }) {
  const random = mulberry32(seed),
    position = [];
  for (const { line, broad = null, sides = 7, rough = 0.2 } of masses) {
    const rings = line.map(([x, y, z, wide, deep], i) => {
      const [before, after] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
      _way.set(after[0] - before[0], after[1] - before[1], after[2] - before[2]).normalize();
      if (broad) _broad.fromArray(broad);
      else _broad.set(_way.z, 0, -_way.x);
      _broad.addScaledVector(_way, -_broad.dot(_way));
      if (_broad.lengthSq() < 1e-4) _broad.set(1, 0, 0).addScaledVector(_way, -_way.x);
      _broad.normalize();
      _thick.crossVectors(_way, _broad);
      return Array.from({ length: sides }, (_, k) => {
        const turn = ((k + 0.5 + rough * 1.4 * (random() - 0.5)) / sides) * 2 * Math.PI,
          // four even sides make a block as broad as it is told
          out = (sides === 4 ? Math.SQRT2 : 1) * (1 + rough * 2 * (random() - 0.5));
        return _p.set(x, y, z).addScaledVector(_broad, Math.cos(turn) * wide * out).addScaledVector(_thick, Math.sin(turn) * deep * out).toArray(); // prettier-ignore
      });
    });
    for (let i = 0; i + 1 < rings.length; i++)
      for (let k = 0; k < sides; k++) {
        const [a, b, c, d] = [rings[i][k], rings[i][(k + 1) % sides], rings[i + 1][(k + 1) % sides], rings[i + 1][k]];
        // the crease goes over the plane one way here and the other there
        position.push(...(random() < 0.5 || !rough ? [a, b, c, a, c, d] : [a, b, d, b, c, d]).flat());
      }
    const [first, last] = [rings[0], rings.at(-1)];
    for (let k = 1; k + 1 < sides; k++) position.push(...first[0], ...first[k + 1], ...first[k], ...last[0], ...last[k], ...last[k + 1]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.computeVertexNormals();
  return geometry;
}
