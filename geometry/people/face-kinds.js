/**
 * The kinds of eyes, brows and resting mouths a crowd's faces are of, over the measures each has of its own (face-measures.js,
 * face-profile.js). Measures alone make everyone a variation of one face; what tells strangers apart at a few steps is whether a
 * brow is straight or arched, an eye round or hooded, and whether a mouth at rest looks friendly.
 *
 * ```js
 * import { everydayFace } from 'roamwright/geometry/people/face-kinds.js';
 * import { mulberry32 } from 'roamwright/math/numbers/random.js';
 *
 * const face = { traits: { brow: 0.9, socket: 1 }, hair: { brow: 1 } };
 * everydayFace(face, 'women', mulberry32(7)); // the same face: its brows and eyes of one of the kinds, its mouth at rest
 * ```
 *
 * @level part
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';

/**
 * The kinds of eyes: what each has of the traits of head-traits.js, over what a face has already.
 * @type {Readonly<Record<string, Readonly<Record<string, number>>>>}
 */
export const EYE_KINDS = Object.freeze({
  almond: { tilt: 0.35, eyeLong: 0.6, lidPeak: 0.3 },
  round: { open: 0.5, eyeLong: -0.5, tilt: -0.1, hood: -0.3 },
  hooded: { hood: 0.7, open: -0.3 },
  falling: { tilt: -0.55, lidPeak: -0.4, hood: 0.15 },
  rising: { tilt: 0.8, eyeLong: 0.3 },
  heavy: { open: -0.7, lidLow: 0.35, lidPeak: 0.1 },
});

/**
 * The kinds of brows: how each lies (face-hair.js, BrowForm) and, as `strong`, how strong it is beside a common one.
 * @type {Readonly<Record<string, object>>}
 */
export const BROW_KINDS = Object.freeze({
  straight: { up: -1.5, arch: -1.2, tail: 0.6, apart: 0, long: 0, dense: 1, strong: 1 },
  arched: { up: 0.4, arch: 2.6, tail: -1, apart: 1, long: 1, dense: 0.95, strong: 0.85 },
  rounded: { up: 1, arch: 1.2, tail: -1.6, apart: 1.5, long: 0, dense: 0.9, strong: 0.8 },
  rising: { up: -1.4, arch: 1.4, tail: 1.8, apart: 0.5, long: 2, dense: 1, strong: 0.95 },
  full: { up: -1, arch: 0.2, tail: 0, apart: -0.6, long: 1.5, dense: 1.25, strong: 1.3 },
  short: { up: -0.4, arch: 0.6, tail: 0, apart: 2, long: -6, dense: 0.8, strong: 0.75 },
});

// What a face of each sort has at most of the bone about its eyes, and how strong its brows and lashes are (times)
const SORTS = {
    men: { socket: 0.62, cheek: 1.1, noseTip: 0.35, hood: 0.7, fold: 0.7, corners: [0.12, 0.75], brow: [0.7, 1.15], lash: 1, dimmed: 1 },
    women: {
      socket: 0.45,
      cheek: 0.85,
      noseTip: 0.1,
      hood: 0.5,
      fold: 0.42,
      corners: [0.2, 0.85],
      brow: [0.5, 0.9],
      lash: 1.45,
      dimmed: 0.85,
    },
    children: { socket: 0.4, cheek: 0.95, noseTip: 0.5, hood: 0.3, fold: 0.2, corners: [0.3, 0.9], brow: [0.4, 0.6], lash: 1.2, dimmed: 0 },
  },
  LOWERED = 0.35, // how much lower than wide awake the upper lids of someone who thinks of nothing lie (millimetres)
  SMILES = { share: 0.34, by: [0.35, 0.95], beam: 0.4 }, // how many smile a little, how much, and how far it reaches the cheeks
  // how much blood shows in the cheeks, the nose and the ears of the palest beside what a skin of their shade has at least (person-skin-colour.js), and from which skin on
  BLOOD = { by: [1.15, 1.9], from: [0.28, 0.5] },
  STRAYS = 0.5; // how far one's own brows lie off their kind's (millimetres)

const oneOf = (kinds, chance) => Object.values(kinds)[Math.floor(chance() * Object.keys(kinds).length)];

/**
 * Makes a face one of a crowd's: eyes and brows of a kind, a mouth at ease, and no more bone about the eyes than lets light into them.
 *
 * @param {{ traits: object, hair: object }} face A PersonLook's traits (head-traits.js) and hair (person-hair.js, HairLook); changed in place.
 * @param {'men' | 'women' | 'children'} kind Which measures it has.
 * @param {() => number} chance Its chances, in [0, 1).
 * @returns {object} The face.
 */
export function everydayFace(face, kind, chance) {
  const { traits, hair } = face,
    sort = SORTS[kind],
    { strong, ...lies } = oneOf(BROW_KINDS, chance);
  for (const [name, more] of Object.entries(oneOf(EYE_KINDS, chance))) traits[name] = (traits[name] ?? 0) + more;
  traits.open = (traits.open ?? 0) - LOWERED * sort.dimmed;
  for (const name of ['socket', 'hood', 'fold', 'cheek']) traits[name] = clamp(traits[name] ?? 0, 0, sort[name]);
  traits.noseTip = Math.min(traits.noseTip ?? 0, sort.noseTip);
  traits.corners = clamp(traits.corners ?? 0, ...sort.corners);
  const [smiles, much] = [chance(), chance()];
  if (smiles < SMILES.share) {
    traits.smile = Math.max(traits.smile ?? 0, lerp(...SMILES.by, much));
    traits.beam = Math.max(traits.beam ?? 0, SMILES.beam * traits.smile);
  }
  for (const name in lies) lies[name] += name === 'dense' ? 0 : (chance() + chance() - 1) * STRAYS;
  hair.browForm = lies;
  hair.brow = strong * lerp(...sort.brow, chance());
  hair.lash = (hair.lash ?? 1) * sort.lash;
  return face;
}

/**
 * How much blood shows through someone's skin: on a pale face more, and on one more than on another.
 *
 * @param {number} skin Their skin, 0xrrggbb.
 * @param {() => number} chance Their chances, in [0, 1).
 * @returns {number} The `warmth` of a PersonLook (person-skin-colour.js).
 */
export function bloodOf(skin, chance) {
  const red = ((skin >> 16) / 255) ** 2.2,
    green = (((skin >> 8) & 255) / 255) ** 2.2;
  return clamp(red * 1.9, 0.25, 1) * lerp(1, lerp(...BLOOD.by, chance()), sstep(...BLOOD.from, green));
}
