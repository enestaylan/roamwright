/**
 * The dark of holes on ground that is not cut: a pit's mouth, a cellar whose floor fell in, a well seen from above. Each lies on the ground wherever that
 * rises and falls under it, and is drawn over what is laid there by itself (trodden earth, a drape of sand, a stain), but never over the feet of who
 * stands in it.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { placesOnArc } from 'roamwright/math/plane/arc-places.js';
 * import { layDarkMouths } from 'roamwright/rendering/land/dark-mouths.js';
 *
 * const pit = placesOnArc({ count: 8, radius: 3, middle: [12, 4] }), cellar = [[0, 0], [5, 0], [5, 3], [0, 3]];
 * layDarkMouths(scene, [pit, cellar], { builder: new GeometryBuilder(), groundAt: (x, z) => 0.1 * Math.sin(x) });
 * ```
 *
 * @level part
 * @need the dark mouth of a pit, a cellar or a well on ground that is not cut
 * @module
 */
import { MeshLambertMaterial } from 'three';
import { C } from '../../geometry/builder/primitives.js';
import { ringed } from '../../geometry/props/limb.js';
import { twinMaterial } from '../materials/material-lod.js';

let plain = null;
// Its depth is drawn toward the eye by a few steps, the same from everywhere: a pull that grows with the slope it is seen at would lay the dark over
// the boots of whoever stands there, seen from low down.
const overTheGround = base =>
  Object.assign(twinMaterial(base, 'dark mouth'), {
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: 0,
    polygonOffsetUnits: -4,
  });

// An outline's corners with the places between them, none further from the next than `pace`.
const finer = (outline, pace) =>
  outline.flatMap(([ax, az], i) => {
    const [bx, bz] = outline[(i + 1) % outline.length],
      steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / pace));
    return Array.from({ length: steps }, (_, k) => [ax + ((bx - ax) * k) / steps, az + ((bz - az) * k) / steps]);
  });

/**
 * Lays them, as one mesh.
 *
 * @param {import('three').Object3D} parent What takes the mesh.
 * @param {[number, number][][]} outlines Each one's corners in order, `[x, z]` metres, either way round; it bulges outward everywhere.
 * @param {object} options
 * @param {import('../../geometry/builder/builder.js').GB} options.builder An empty builder, in whose frame the corners are.
 * @param {(x: number, z: number) => number} [options.groundAt] The ground's height in that frame, metres. Level if not said.
 * @param {number} [options.up=0.03] How far over the ground they lie, metres.
 * @param {number} [options.pace=2] How often each follows the ground, metres.
 * @param {number} [options.dark=0x231d18] Their colour.
 * @param {import('three').Material} [options.like] The material of the ground's own stone, to be lit and lie in the fog as that does; it takes the
 *   colours of its corners.
 * @param {number} [options.order=3] Their place in the frame, after what lies on the ground.
 * @returns {import('three').Mesh}
 */
export function layDarkMouths(
  parent,
  outlines,
  {
    builder,
    groundAt = () => 0,
    up = 0.03,
    pace = 2,
    dark = 0x231d18,
    like = (plain ??= new MeshLambertMaterial({ vertexColors: true })),
    order = 3,
  },
) {
  const { ox, oy, oz } = builder; // its rings are written as they are
  for (const outline of outlines) {
    const [midX, midZ] = [0, 1].map(axis => outline.reduce((sum, corner) => sum + corner[axis], 0) / outline.length),
      area = outline.reduce((sum, [x, z], i) => {
        const [nx, nz] = outline[(i + 1) % outline.length];
        return sum + x * nz - nx * z;
      }, 0),
      edge = finer(area > 0 ? outline.toReversed() : outline, pace), // round it from +z towards +x
      paces = Math.max(1, Math.ceil(Math.max(...outline.map(([x, z]) => Math.hypot(x - midX, z - midZ))) / pace));
    ringed(
      builder,
      Array.from({ length: paces + 1 }, (_, i) =>
        edge.map(([x, z]) => {
          const share = 1 - i / paces,
            [px, pz] = [midX + (x - midX) * share, midZ + (z - midZ) * share];
          return [px + ox, groundAt(px, pz) + up + oy, pz + oz];
        }),
      ),
      C(dark),
    );
  }
  const mesh = builder.mesh(overTheGround(like), parent, false);
  mesh.renderOrder = order;
  return mesh;
}
