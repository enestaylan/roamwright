/**
 * The line of a face seen from the side, in measures: how far forehead, brow, root and tip of the nose, lips and chin stand before or behind the
 * foot of the nose, for a man, a woman and a child, with what people differ by. `toProfile` gives a head's traits (head-traits.js) those of one person
 * and leaves the measures it has from before (face-measures.js) as they are.
 *
 * ```js
 * import { toProfile } from 'roamwright/geometry/people/face-profile.js';
 * import { headWarp } from 'roamwright/geometry/people/head-traits.js';
 *
 * const plain = toProfile({}, 'men'), // the middle one
 *   fleeing = toProfile({}, 'women', { told: { chin: -9, forehead: -18 } }), // a chin that flees, under a forehead that does
 *   snub = toProfile({}, 'children', { told: { tipUp: 13 } });
 * [plain, fleeing, snub].map(traits => headWarp(traits)([0, -105, 95], [0, 0, 0])); // where each has the chin
 * ```
 *
 * @level part
 * @need a profile with a natural nose, lips and chin, of one's own
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';
import { MEASURES, measuresOf, toMeasure } from './face-measures.js';
import { NEUTRAL } from './head-traits.js';

const before = (mark, of = 'under') => ({ of: at => at(mark)[2] - at(of)[2] });

/**
 * Each measure in millimetres: the middle and the deviation of men, women and children of eight, which trait works it and how it is taken. All but `tipUp`, which
 * is how high the tip lies over the foot of the nose, are how far a place stands before the foot of the nose (behind it: below 0), of a head that looks level.
 *
 * Brow, lips, hollow and chin: Arnett and others, Soft tissue cephalometric analysis, Am. J. Orthod. Dentofacial Orthop. 116 (1999), 20 men and 26 women; the rest, and
 * all of the children's, are estimates from memory of the usual tables, checked against no print.
 */
export const PROFILE = Object.freeze({
  forehead: { men: [-16, 3.6], women: [-10.5, 2.8], children: [-7.5, 2.4], by: 'slope', ...before('high') },
  brow: { men: [-7.6, 2.3], women: [-8.4, 2.1], children: [-6.4, 1.6], by: 'foreOut', ...before('brow') },
  root: { men: [-13, 2.2], women: [-12.4, 2], children: [-9.6, 1.5], by: 'root', ...before('sellion') },
  tipUp: { men: [9.4, 1.6], women: [10.4, 1.6], children: [10.2, 1.2], by: 'tipUp', of: at => at('tip')[1] - at('under')[1] },
  upperLip: { men: [3.4, 1.3], women: [3.8, 1.2], children: [3.9, 0.9], by: 'lipOver', ...before('over') },
  lowerLip: { men: [1.2, 1.4], women: [2, 1.3], children: [2, 1], by: 'lipUnder', ...before('beneath') },
  hollow: { men: [-6.8, 1.5], women: [-5.4, 1.4], children: [-4.8, 1], by: 'pit', ...before('pit') },
  chin: { men: [-3.4, 2.2], women: [-2.8, 2], children: [-4.6, 1.4], by: 'chinOut', ...before('pogonion') },
});
const ALL = { ...MEASURES, ...PROFILE },
  NAMES = Object.keys(PROFILE),
  // what no profile goes past, however its chances fall: one place against another, millimetres
  BETWEEN = [
    ['root', 'brow', -6.2, -2.5],
    ['lowerLip', 'upperLip', -3.6, -0.6],
    ['hollow', 'lowerLip', -10, -4.5],
    ['chin', 'hollow', 0.8, 6.5],
  ],
  // nor does a nose of a crowd go past these shares of a deviation: two of them at once are a caricature
  NOSES = { noseLong: 1, noseOut: 0.9, nose: 1.4 },
  // A child's face under the skull that is nearly grown: longer than face-measures.js has it, where chin and nose are so short that the cheek
  // is folded over the jaw
  CHILD = { noseLong: 43.5, chinLong: 39, lipLong: 17.2, noseOut: 13.4, jaw: 100 },
  UNGROWN = 0.2, // the share by which all of it is shorter than a grown one,
  GROWN_WAY = ['lower', 'noseL', 'midface', 'philtrum', 'chinH', 'crown'], //   in place of these traits, which shorten it a stretch at a time
  ROUND_TIP = { men: 0.7, women: 0.45, children: 0.4 }, // how round the tip of a nose is (head-traits.js, `ballTip`)
  BROWS = { men: 0.35, women: 0, children: 0 }, // and how far the bone over the eyes may stand out (`brow`): past this the light from above leaves one dark band from eye to eye
  LIPS = { men: 0.75, women: 0.35, children: 0.35 }, // how much fuller the red of either lip is than the sculpture has it (`lipUpper`, `lipLower`)
  RIDGE = { men: [-0.6, 1.5], women: [-1, 0.7], children: [-1.1, 0] }, // how hollow or humped its ridge may be (`bridge`),
  CHEEKS = 1; //   and the most soft flesh there is on a cheek (`full`): more, and it hangs over the jaw as a pouch

/**
 * Gives a head the profile of one person.
 *
 * @param {object} traits The head's traits (head-traits.js), changed in place.
 * @param {'men'|'women'|'children'} kind Whose middle and deviations.
 * @param {object} [options]
 * @param {(name: string) => number} [options.off] How far off the middle each measure is, in deviations; the middle of all where it is left out.
 * @param {Partial<Record<keyof typeof PROFILE, number>>} [options.told={}] The measures that are said, in millimetres.
 * @returns {object} The same traits.
 */
export function toProfile(traits, kind, { off = () => 0, told = {} } = {}) {
  const unknown = Object.keys(told).find(name => !(name in PROFILE));
  if (unknown) throw new Error(`There is no measure "${unknown}" of a profile. There are ${NAMES.join(', ')}.`);
  const wanted = Object.fromEntries(NAMES.map(name => [name, PROFILE[name][kind][0] + PROFILE[name][kind][1] * off(name)]));
  for (const [name, beside, least, most] of BETWEEN)
    wanted[name] = Math.min(wanted[beside] + most, Math.max(wanted[beside] + least, wanted[name]));
  const has = measuresOf(traits);
  for (const [name, most] of Object.entries(NOSES)) {
    const [middle, off] = MEASURES[name][kind];
    has[name] = clamp(has[name], middle - most * off, middle + most * off);
  }
  if (kind === 'children') {
    for (const [name, middle] of Object.entries(CHILD)) has[name] += middle - MEASURES[name].children[0];
    for (const name of GROWN_WAY) traits[name] = NEUTRAL[name];
    traits.short = UNGROWN;
  }
  traits.bridge = clamp(traits.bridge ?? 0, ...RIDGE[kind]);
  traits.brow = Math.min(traits.brow ?? NEUTRAL.brow, BROWS[kind]);
  for (const lip of ['lipUpper', 'lipLower']) traits[lip] = (traits[lip] ?? 0) + LIPS[kind];
  traits.full = Math.min(traits.full ?? 0, CHEEKS);
  traits.ballTip = (traits.ballTip ?? 0) + ROUND_TIP[kind];
  return toMeasure(traits, { ...has, ...wanted, ...told }, ALL);
}
