/**
 * Specks that hang in air or in water, or are blown through it: snow on the wind, the grit a river carries. They fill a box, as one cloud of points;
 * with `wrap` the cloud can be blown along x without end.
 *
 * ```js
 * import { createSpecks } from 'roamwright/rendering/effects/blown-specks.js';
 *
 * const snow = createSpecks({ box: [20, 8, 30], count: 2400, size: 0.022, color: 0xf2f6ff, wrap: 3 });
 * scene.add(snow);
 * function frame(seconds) {
 *   snow.position.x = (snow.position.x + seconds * 7) % 20;
 * }
 * ```
 *
 * @level part
 * @need snow, grit or spores that drift past the camera
 * @module
 */
import { BufferAttribute, BufferGeometry, Group, Points, PointsMaterial } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';

/**
 * Makes a cloud of them.
 * @param {object} o
 * @param {number[]} o.box How wide, how high and how deep, metres: about the middle in x and z, from the foot up.
 * @param {number} o.count
 * @param {number} [o.size=0.02] Metres across one.
 * @param {number} [o.color=0xffffff] sRGB.
 * @param {number} [o.opacity=0.65]
 * @param {number} [o.low=1] How they lie in the height: 1 evenly, more nearer the foot.
 * @param {number} [o.wrap=1] How many such boxes stand side by side along x, the same cloud in each.
 * @param {number} [o.order=11] Its place among what is drawn see-through.
 * @param {number} [o.seed=1]
 * @returns {Group}
 */
export function createSpecks({ box, count, size = 0.02, color = 0xffffff, opacity = 0.65, low = 1, wrap = 1, order = 11, seed = 1 }) {
  const chance = mulberry32(seed),
    [wide, high, deep] = box,
    at = new Float32Array(count * 3),
    shape = new BufferGeometry(),
    material = new PointsMaterial({ size, color, opacity, transparent: true, depthWrite: false }),
    specks = new Group();
  for (let i = 0; i < at.length; i += 3) at.set([(chance() - 0.5) * wide, chance() ** low * high, (chance() - 0.5) * deep], i);
  shape.setAttribute('position', new BufferAttribute(at, 3));
  specks.name = 'specks';
  for (let i = 0; i < wrap; i++) {
    const cloud = new Points(shape, material);
    cloud.position.x = (i - (wrap - 1) / 2) * wide;
    cloud.renderOrder = order;
    specks.add(cloud);
  }
  return specks;
}
