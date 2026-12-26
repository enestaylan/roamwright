/**
 * Things and stones strewn over ground that is not known when they are made, as a film's are that is shown on any land: rows of data, all in one
 * draw, each thing brought to the height of the ground under it whenever the whole is moved.
 *
 * ```js
 * import { thingsOnGround } from 'roamwright/rendering/land/things-on-ground.js';
 *
 * const clearing = thingsOnGround(
 *   [
 *     { thing: 'rock', at: [-5, 0, -1], turn: 0.4, made: 'wind', wide: 2.6, high: 2.3 },
 *     { thing: 'boulder', at: [4, 0, 2], wide: 1.4 },
 *   ],
 *   { material, groundAt },
 * );
 * clearing.position.set(120, groundAt(120, 40), 40);
 * clearing.userData.tick(); // each frame it is shown
 * ```
 *
 * @level whole
 * @need rocks or things strewn over whatever ground a scene is shown on
 * @module
 */
import { Group } from 'three';
import { GeometryBuilder } from '../../geometry/builder/builder.js';
import { keepArrays } from '../../geometry/meshes/geometry-view.js';
import { buildGroup } from '../../geometry/props/thing-group.js';
import { whenMoved } from './laid-on-ground.js';

/**
 * Strews them.
 *
 * @param {import('../../geometry/props/thing-group.js').GroupRow[]} rows Each thing; the second number of its `at` is how high over the ground its foot
 *   stands.
 * @param {object} options
 * @param {import('three').Material} options.material What they are all drawn with.
 * @param {(x: number, z: number) => number} options.groundAt The ground's height, metres.
 * @param {number} [options.seed=1]
 * @param {boolean} [options.shadow=true]
 * @returns {Group} With its `userData.tick`.
 */
export function thingsOnGround(rows, { material, groundAt, seed = 1, shadow = true }) {
  const builder = new GeometryBuilder(),
    group = new Group(),
    ends = rows.map((row, i) => {
      buildGroup(builder, [row], { seed: seed + i });
      return builder.count / 3;
    }),
    mesh = keepArrays(builder.mesh(material, group, shadow)), // its corners move with the ground after it was drawn
    { position } = mesh.geometry.attributes,
    own = Float32Array.from({ length: position.count }, (_, v) => position.getY(v));
  return whenMoved(group, (x, y, z) => {
    let v = 0;
    rows.forEach(({ at: [dx, , dz] = [0, 0, 0] }, i) => {
      const up = groundAt(x + dx, z + dz) - y;
      for (; v < ends[i]; v++) position.setY(v, own[v] + up);
    });
    position.needsUpdate = true;
    mesh.geometry.computeBoundingSphere();
    mesh.geometry.boundingBox = null;
  });
}
