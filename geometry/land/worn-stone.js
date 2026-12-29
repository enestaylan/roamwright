/**
 * Loose stones long in the weather, worn round between the flats where they broke: the common stones of a land's open ground, and the
 * smaller ones about an outcrop's foot. Pure geometry builders, worker-safe.
 *
 * ```js
 * const stone = wornStone(1, 7, { long: 1, high: 0.7, deep: 0.8 }); // about a hundred triangles, a metre long
 * ```
 *
 * @level matter
 * @need a loose stone, rounded by the weather, for a field or a stream
 * @module
 */

import * as THREE from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, clamp, lerp } from '../../math/numbers/scalar.js';
import { defaultValueNoise } from '../builder/defaults.js';
import { lump } from '../builder/primitives.js';
import { enterStone } from '../stones/stone-family.js';
import { FAMILY_SEED, stoneShape } from '../stones/stones.js';

/** Default depth in metres a loose weathered stone extends below its origin so it sits cleanly on slopes. */
export const WORN_STONE_FOOT = -0.3;

/**
 * Default shape descriptors for four loose weathered stone varieties (worn block, cobble, flat slab,
 * uneven lump). Dimensions (`long`, `high`, `deep`) are in metres.
 */
export const WORN_STONE_FORMS = Object.freeze([
  Object.freeze({ square: 2.7, long: 1.1, high: 0.7, deep: 0.8, wander: 0.14 }),
  Object.freeze({ square: 2.1, long: 1.0, high: 0.76, deep: 0.9, wander: 0.1 }),
  Object.freeze({ square: 2.9, long: 1.18, high: 0.5, deep: 0.76, wander: 0.12 }),
  Object.freeze({ square: 2.3, long: 0.96, high: 0.66, deep: 0.86, wander: 0.2 }),
]);

/**
 * Default shape descriptors for smaller scree stones lying around an outcrop's foot.
 */
export const SCREE_STONE_FORMS = Object.freeze([
  Object.freeze({ square: 2.5, long: 1.1, high: 0.72, deep: 0.86, wander: 0.16 }),
  Object.freeze({ square: 2.2, long: 1.0, high: 0.7, deep: 0.9, wander: 0.12 }),
  Object.freeze({ square: 2.8, long: 1.16, high: 0.56, deep: 0.78, wander: 0.14 }),
]);

/** Small faces round a stone at each level of detail: about 30, 100 and 330 triangles. */
export const SKIN_FACES = Object.freeze([2, 17, 74]);
/** Pieces struck from a stone's edges at each level of detail. */
export const EDGE_CHIPS = Object.freeze([0, 3, 9]);

const DRESSED = 3.8; // so square, a stone is a slab or a block somebody chose, and its kin are as square as it is

// How a form's numbers make a stone: the squarer it is, the more it is a broken block and the less a worn lump.
function wornForm({ square, long, high, deep, wander }, foot) {
  const blocky = clamp((square - 2.1) / 2.4, 0, 1);
  return {
    square: clamp(square, 2, 5),
    long,
    high,
    deep,
    foot,
    breaks: 2 + Math.round(3 * blocky),
    depth: lerp(0.1, 0.24, blocky) + 0.12 * Math.min(wander, 0.5),
    uneven: 0.03 + 0.12 * Math.min(wander, 0.5),
    stepped: 0.2 + 0.6 * blocky,
    wear: lerp(0.85, 0.4, blocky),
  };
}

// A great boulder keeps relief between its breaks, which plane faces cannot give it: a rounded lump, planed where it broke.
function greatBoulder(detail, seed, form, foot, noise) {
  const { square, long, high, deep, wander } = form,
    random = mulberry32(seed * FAMILY_SEED),
    half = [long / 2, high / 2, deep / 2],
    planes = Array.from({ length: 6 }, (_, i) => {
      const a = ((i + 0.7 * random()) / 6) * TAU,
        up = lerp(-0.2, 1.1, random()),
        size = Math.hypot(1, up);
      return [Math.cos(a) / size, up / size, Math.sin(a) / size, lerp(0.8, 0.99, random())];
    });
  return lump(detail, (dir, out) => {
    const boxiness = Math.abs(dir.x) ** square + Math.abs(dir.y) ** square + Math.abs(dir.z) ** square,
      broad = noise(dir.x * 2.3 + seed, dir.z * 2.3 + dir.y * 1.7, 612) - 0.5,
      grain = noise(dir.x * 6.7 + seed, dir.y * 6.7 + dir.z * 5.9, 613) - 0.5;
    let r = (1 + Math.min(wander, 0.35) * (0.7 * broad + 0.35 * grain)) / boxiness ** (1 / square);
    for (const [nx, ny, nz, off] of planes) {
      const towards = dir.x * nx + dir.y * ny + dir.z * nz;
      if (towards > 0.1) r = Math.min(r, off / towards);
    }
    return out.set(dir.x * r * half[0], Math.max(dir.y * r * half[1], foot), dir.z * r * half[2]);
  });
}

/**
 * A loose stone long in the weather: worn round between a few flats where it broke, its vertex colours white at the breaks and
 * darker at its foot, ready for a tint to each copy. Two more stones of its size come with it
 * ({@link geometry/stones/stone-family!stoneFamily | stoneFamily}), and what lays many of them chooses among the three by the place: with a
 * natural stone one that broke lately, its edges still sharp, and a second worn one; with a dressed one two as square as itself.
 *
 * @param {number} detail - Level of detail: `0`, `1` and `2` give about 30, 100 and 330 triangles; from `3` a great boulder with
 *   relief of its own (1,280, and four times as many for each level more).
 * @param {number} seed - Which stone; the same one at every level of detail to `2`, with a coarser skin.
 * @param {{ square?: number, long: number, high: number, deep: number, wander?: number, made?: keyof typeof import('../stones/stone-body.js').STONE_KINDS }} form -
 *   Its sizes in metres, how square it is (2 round, 5 a block) and how uneven; or, in place of those two, what `made` it: `slab`,
 *   `block`, `broken`, `boulder`, `river`, `wind`..., with that kind's own breaks and wear.
 * @param {object} [options]
 * @param {(x: number, z: number, salt: number) => number} [options.noise] - Value noise in `[0, 1)`, for a great boulder.
 * @param {number} [options.foot=-0.3] - Flat underside clip height in local metres.
 * @returns {import('three').BufferGeometry}
 */
export function wornStone(detail, seed, form, options = {}) {
  const foot = options.foot ?? WORN_STONE_FOOT;
  if (detail > 2) {
    const boulder = greatBoulder(detail, seed, form, foot, options.noise ?? defaultValueNoise());
    boulder.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(boulder.attributes.position.count * 3).fill(1), 3));
    return enterStone(boulder, 'worn');
  }
  if (form.made) {
    const { made, ...sizes } = form,
      least = detail ? {} : { stepped: 0 };
    return stoneShape(made, {
      seed,
      kind: 'worn',
      form: { soil: 1, ...sizes, ...least, foot, skin: SKIN_FACES[detail], chips: EDGE_CHIPS[detail] },
    });
  }
  const skin = { soil: 1, foot, skin: SKIN_FACES[detail], chips: EDGE_CHIPS[detail], ...(detail ? {} : { stepped: 0 }) },
    weathered = { ...wornForm(form, foot), ...(detail ? {} : { breaks: 3 }), ...skin },
    family = stoneShape('field', { seed, kind: 'worn', form: weathered });
  if (form.square >= DRESSED) return family;
  const { long, high, deep } = form,
    broken = { seed: seed + FAMILY_SEED, kind: 'worn', family: 1, form: { long, high, deep, ...skin } },
    worn = { seed: seed + 2 * FAMILY_SEED, kind: 'worn', family: 1, form: weathered };
  return enterStone(family, 'worn', () => [stoneShape('broken', broken), stoneShape('field', worn)]);
}

/**
 * A family of unlike stones, as they lie side by side on real ground: a slab by a block by a worn lump, one of them at each place.
 *
 * @param {number} detail - Level of detail, `0` to `2`, as {@link wornStone}'s: the same kin in the same order at each.
 * @param {number} seed - Which stones.
 * @param {ReadonlyArray<Parameters<typeof wornStone>[2]>} forms - The form of each.
 * @param {Parameters<typeof wornStone>[3]} [options] - As {@link wornStone}'s.
 * @returns {import('three').BufferGeometry} The first, with the others as its kin.
 */
export function mixedStones(detail, seed, forms, options = {}) {
  const [first, ...others] = forms.map((form, i) => wornStone(detail, seed + 101 * i, form, options));
  return enterStone(first, 'worn', () => others);
}
