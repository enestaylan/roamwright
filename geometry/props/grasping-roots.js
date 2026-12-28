/**
 * What closes on a thing and drags it down: roots that weave in and out of the soil from one place to another and rise there round what lies in their
 * grasp; and the burnt, twisted body of one who was caught by fire, his limbs drawn up and embers still in his cracks.
 *
 * ```js
 * import * as THREE from 'three';
 * import { GeometryBuilder } from 'roamwright';
 * import { burntRemains, graspingRoots } from 'roamwright/geometry/props/grasping-roots.js';
 *
 * const wood = new GeometryBuilder(), char = new GeometryBuilder(), flame = new GeometryBuilder();
 * graspingRoots({ wood }, { reach: 12, count: 5 }); // from the origin along +z
 * burntRemains({ cloth: char, flame }, { at: new THREE.Matrix4().makeTranslation(0, 0, 12) }); // in their grasp: `at`, the frame it lies in
 * ```
 *
 * @level part
 * @need living roots that seize a man, a house or a grave; a burnt body
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { dim } from '../../math/numbers/color.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C, TRS, createUnitShapes, stick } from '../builder/primitives.js';
import { within } from './craft.js';
import { bentLimbs } from './line-parts.js';

/** The roots, from their place out along +z. Joints: `grasp`, the ground in the middle of their claws. */
export const graspingRoots = definePart(
  'graspingRoots',
  {
    reach: [12, 1, 200, 'm'], // to where they close
    count: [7, 1, 60],
    broad: [3.2, 0, 40, 'm'], // how far apart they leave the ground, the outermost two
    thick: [0.58, 0.01, 6, 'm'], // at their foot
    arch: [0.32, 0, 6, 'm'], // how high they rise out of the soil on the way
    sway: [0.35, 0, 6, 'm'], // and how far aside
    claws: [6, 0, 40],
    cage: [[1.4, 1.3]], // how far round their grasp the claws stand, and how high they rise, metres
    bark: [0x6e5f4e],
    vary: [0.12, 0, 1],
  },
  (into, own) => {
    const { reach, count, broad, thick, arch, sway, claws, cage, at, bone, bark, vary, detail, seed } = own,
      chance = mulberry32(seed),
      root = i => {
        const side = count > 1 ? (i / (count - 1) - 0.5) * broad : 0,
          phase = chance() * TAU,
          steps = Math.ceil(reach / 0.7);
        return {
          tip: 0.3,
          points: Array.from({ length: steps + 1 }, (_, k) => {
            const share = k / steps,
              z = share * reach,
              up = Math.max(-0.15, 0.18 + arch * Math.sin(z * 0.8 + phase)) * (1 - 0.3 * share);
            return [side * (1 - 0.75 * share ** 2) + sway * Math.sin(z * 0.55 + phase), up, z];
          }),
        };
      },
      // roots rising out of the ground round their grasp and bending over it, a cage closing
      claw = i => {
        const bearing = (i / claws) * TAU + chance() * 0.4;
        return {
          thick: thick * 0.55,
          tip: 0.2,
          points: Array.from({ length: 6 }, (_, k) => {
            const share = k / 5,
              out = cage[0] * (1 - 0.75 * share);
            return [Math.cos(bearing) * out, Math.sin(share * Math.PI * 0.8) * cage[1] - 0.1, reach + Math.sin(bearing) * out];
          }),
        };
      },
      limbs = [...Array.from({ length: count }, (_, i) => root(i)), ...Array.from({ length: claws }, (_, i) => claw(i))];
    bentLimbs(into, { at, bone, limbs, thick, bark, vary, detail, seed });
    return { grasp: [0, 0, reach] };
  },
);

const LIMBS = [
  [[0.2, 0.2, 0.3], [0.5, 0.55, 0.65], 0.12],
  [[-0.2, 0.2, 0.25], [-0.55, 0.4, -0.1], 0.12],
  [[0.15, 0.15, -0.2], [0.6, 0.45, -0.5], 0.1],
  [[-0.1, 0.15, -0.3], [-0.45, 0.6, -0.65], 0.1],
]; // prettier-ignore

/** A body burned and twisted, lying along z, its head to -z. No joints. */
export const burntRemains = definePart(
  'burntRemains',
  {
    size: [1, 0.1, 20], // over a grown man's
    char: [0x453f3c],
    embers: [5, 0, 60],
    ember: [0xffa04f],
    heat: [2.2, 0, 20], // how many times brighter than its colour an ember is
  },
  (into, own) => {
    const { sph, taper } = createUnitShapes(),
      { size, embers, heat } = own,
      char = C(own.char),
      ember = C(own.ember),
      chance = mulberry32(own.seed),
      lump = (builder, color, [x, y, z], [wide, high, long], turn = 0.3) =>
        builder.add(sph, color, TRS(x * size, y * size, z * size, wide * size, high * size, long * size, turn)),
      scaled = point => point.map(value => value * size);
    within(into, 'cloth', own, builder => {
      lump(builder, char, [0, 0.18, 0], [0.55, 0.32, 0.95]);
      lump(builder, dim(char, 1.2), [0.1, 0.24, -0.55], [0.28, 0.26, 0.3]);
      for (const [from, to, thick] of LIMBS)
        stick(builder, scaled(from), scaled(to), thick * size, dim(char, lerp(0.9, 1.1, chance())), taper);
    });
    if (embers)
      within(into, 'glow', own, builder => {
        for (let i = 0; i < embers; i++)
          lump(builder, dim(ember, heat), [0.12 * (i - (embers - 1) / 2), 0.3, 0.15 * (i % 3) - 0.15], [0.05, 0.02, 0.18], i);
      });
    return {};
  },
);
