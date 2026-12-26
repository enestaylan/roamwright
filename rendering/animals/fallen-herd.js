/**
 * A herd that lies dead where it fell: many of one beast over on their sides at the foot of a cliff or over a field, each in its own shade of the
 * coat, its full skin near the lens and plainer ones farther off.
 *
 * ```js
 * import { createFallenHerd, onItsSide } from 'roamwright/rendering/animals/fallen-herd.js';
 *
 * const herd = createFallenHerd({
 *   skins: { mid: onItsSide(geometry) }, // a standing beast's; `far` and `near` tell a plainer and a fuller one
 *   lying: { count: 84, x: [-12, -5], z: [-24, 25], groundAt }, // as `fallenDrift` takes it
 *   color: 0x674e3b,
 *   coat: 'bison',
 *   material,
 *   camera,
 *   parent: scene,
 * });
 * herd.update(); // each frame it is shown
 * ```
 *
 * @level place
 * @need a herd killed at a cliff's foot, or beasts dead on a field
 * @module
 */
import { Color } from 'three';
import { wearStill } from '../../geometry/animals/coat-breeds.js';
import { fallenDrift } from '../../geometry/land/fallen-drift.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { createStaticBeastLod } from './static-beast-lod.js';

/**
 * Lays a standing beast's shape over on its side, its length still along z, its lowest point a little in the ground.
 *
 * @param {import('three').BufferGeometry} geometry Changed itself.
 * @param {{ lean?: number, sunk?: number }} [how] How far over it is, radians (1.5), and how deep it lies, metres (0.06).
 * @returns {import('three').BufferGeometry} The same.
 */
export function onItsSide(geometry, { lean = 1.5, sunk = 0.06 } = {}) {
  geometry.rotateZ(lean);
  geometry.computeBoundingBox();
  return geometry.translate(0, -geometry.boundingBox.min.y - sunk, 0);
}

/**
 * Lays the herd.
 *
 * @param {object} options
 * @param {{ mid: import('three').BufferGeometry, far?: import('three').BufferGeometry, near?: Function }} options.skins The beast on its side, as
 *   `createStaticBeastLod` takes its three.
 * @param {object} options.lying Where they lie: what `fallenDrift` takes, its `random` left out.
 * @param {number} options.color The coat, sRGB.
 * @param {number} [options.darkest=0.72] The darkest of them, a share of that.
 * @param {string} [options.coat] The kind of its coat, as `wearStill` has it.
 * @param {number} [options.seed=1]
 * @param {import('three').Object3D} options.parent What they lie in.
 * What else `createStaticBeastLod` takes, `material`, `camera`, `finestLimit` and its distances, is told here too.
 * @returns {ReturnType<typeof createStaticBeastLod>} With its `update` and `dispose`.
 */
export function createFallenHerd({ skins, lying, color, darkest = 0.72, coat, seed = 1, material, parent, ...drawn }) {
  const random = mulberry32(seed),
    matrices = [],
    shades = [];
  // each draws its shade before the next is laid
  for (const place of fallenDrift({ ...lying, random })) {
    matrices.push(place);
    shades.push(new Color(color).multiplyScalar(darkest + random() * (1 - darkest)));
  }
  const herd = createStaticBeastLod({
    ...drawn,
    parent,
    origin: parent.position,
    groups: [{ ...skins, matrices, material, onInstance: (mesh, slot, i) => wearStill(mesh, slot, shades[i], coat, i + 1) }],
  });
  herd.update();
  return herd;
}
