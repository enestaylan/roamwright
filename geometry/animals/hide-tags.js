/**
 * What a point of a bare hide is made of, for the surface that draws it (rendering/materials/creature-hide.js). Every point of an animal without
 * hair carries `aHide`: two numbers of its chart, its kind, and how it takes the light.
 *
 * | kind | chart x, chart y | light |
 * |---|---|---|
 * | `slick` | mottles to a metre, how strong | wet 0 to 1 |
 * | `scales` | scales round the body, scales along it towards the tail | wet 0 to 1, over 1 silvered |
 * | `shields` | across (-1 to 1), shields along the belly | wet |
 * | `grains` | grains to a metre, how high they stand | wet |
 * | `chitin` | pits to a metre, how rough | polish |
 * | `rays` | rays across the fin, 0 at its root to 1 at its edge | wet |
 * | `eye` | the place on the eye's disc, -1 to 1 each way | the pupil: a `PUPIL` |
 * | `folds` | creases to a metre, how deep | wet |
 * | `fuzz` | hairs to a metre, how strong | - |
 * | `grooves` | grooves across a shell, how far along it | polish |
 * | `warts` | cells of skin to a metre, how high its warts stand | wet |
 * | `wing` | from hinge to tip, 0 at the fore edge to 1 at the hind one plus twice a `VEINS` | how much light it stops: 1 none passes |
 * | `pebbles` | scales to a metre, free to change over the body | how high they stand, 0 to 1; how folded the skin is comes beside the tag (`folded`) | wet |
 * | `metal` | pits to a metre, how rusted | polish |
 * | `membrane` | across a sheet of wing leather between two struts, 0 to 1 | along it from its root, 0 to 1 | how far apart its small wrinkles are, metres |
 * | `horn` | streaks round it, how long it is | polish |
 * | `hair` | across a lock, in hairs | 0 at its root to 1 at its tip | how greasy or wet, 0 to 1 |
 *
 * ```js
 * const scaled = (round, along) => [round * 24, along * 40, HIDE.scales, 0.3], // 24 scales round the body, a little wet
 *   leather = [60, 0.4, folded(0.6), 0.2]; // skin in folds round a leg
 * ```
 *
 * @level matter
 * @need to say which part of a creature is scales, horn, wet skin or an eye
 * @module
 */
/** The kinds of bare hide by name, for the third number of `aHide`: what each reads of the chart is told in the table above. */
const HIDE = {
  slick: 0,
  scales: 1,
  shields: 2,
  grains: 3,
  chitin: 4,
  rays: 5,
  eye: 6,
  folds: 7,
  horn: 8,
  fuzz: 9,
  grooves: 10,
  warts: 11,
  wing: 12,
  pebbles: 13,
  metal: 14,
  membrane: 15,
  hair: 16,
};
/** How far beside a leather's own tag a skin that is all folds is told: the greatest fraction that still rounds to the kind. */
const FOLDED = 0.49;
/**
 * The kind of a leather hide with how folded it is there: a fraction beside the tag, so that it is eased from point to point as the rest of the chart is.
 *
 * @param {number} how 0 smooth to 1 all folds, that run round what stands upright (a leg, a hanging arm); less than 0 to -1 round what lies along the body (a neck).
 * @returns {number} The third number of `aHide`.
 */
const folded = how => HIDE.pebbles + FOLDED * Math.max(-1, Math.min(1, how));
/** The pupils an eye may have: round, a slit standing up (a viper's), one lying down (a toad's), the facets of an insect's, a dark bead, or a wet cornea whose iris and pupil are built in geometry (`socketEye`). */
const PUPIL = { round: 0, upright: 1, level: 2, facets: 3, bead: 4, cornea: 5 };

/** How a wing is veined: under powder (a moth's), a fly's, a wasp's, a net (a dragonfly's), or stretched skin. */
const VEINS = { powder: 0, few: 1, cells: 2, net: 3, skin: 4 };

export { FOLDED, HIDE, PUPIL, VEINS, folded };
