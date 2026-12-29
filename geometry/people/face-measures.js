/**
 * The measures of living faces: the middle and the spread published for grown men and women, how the measures of one face hang
 * together, and between which places of the sculpted head (head-form.js) each is taken. `toMeasure` gives a face the measures it is asked
 * for, by the one trait (head-traits.js) that each is worked by.
 *
 * Millimetres, and degrees for the slant of the eyes.
 *
 * @level part
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';
import { lidEdge } from './head-mesh-folds.js';
import { EYE, headForm } from './head-form.js';
import { NEUTRAL, headWarp } from './head-traits.js';

/** The places on a face that faces are measured between, by name, in the head's millimetres. */
const DEGREE = 180 / Math.PI,
  // Places about the skin of the sculpted head, on the person's left: each is drawn along its last three numbers onto it.
  SKIN = {
    zygion: [72, -18, 20, 1, 0, 0], // the cheekbone's arch at its furthest out
    gonion: [57, -70, -4, 1, 0, 0], // the angle of the jaw
    flank: [55, -66, 20, 1, 0, 0], // the cheek before it, level with the lips: far enough that the jaw runs into it without a step
    temple: [53, 32, 60, 1, 0, 0], // the ridge at the side of the forehead
    euryon: [76.5, 40, -20, 1, 0, 0], // the skull at its broadest
    root: [8.3, 0, 89, 1, 0, 0], // the side of the nose between the eyes
    wing: [17.8, -41, 95, 1, 0, 0],
    brow: [0, 18, 97, 0, 0, 1], // between the brows
    nape: [0, 10, -101, 0, 0, -1], // the skull at its furthest back
    sellion: [0, 4, 94, 0, 0, 1], // the deepest place of the bridge
    tip: [0, -37, 118.6, 0, 0, 1],
    under: [0, -50, 101.5, 0, 0, 1], // where the nose meets the lip
    chin: [0, -119, 82, 0, -1, 0], // its underside
    top: [0, 120.8, -9, 0, 1, 0],
    // down the middle of the profile
    high: [0, 72, 78, 0, 0, 1], // the forehead under the hair
    over: [0, -65, 104, 0, 0, 1], // the red of the upper lip at its fullest, and of the lower one
    beneath: [0, -75.5, 103, 0, 0, 1],
    pit: [0, -87, 98, 0, 0, 1], // the hollow between lip and chin
    pogonion: [0, -105, 96, 0, 0, 1], // the chin where it stands out furthest
  },
  /** Where each place on a head is that a measure is taken at: those on the skin, and those drawn elsewhere: the eyes, and where the lips meet. */
  MARK = {
    pupil: EYE.at,
    inner: EYE.inner,
    outer: EYE.outer,
    low: lidEdge(0.5, -1), // the edge of the lower lid, under the pupil
    seam: [0, -69, 102.5],
    corner: [26, -69.4, 88],
  };
// (each is looked for when it is first asked: the head's form is some tenths of a second's work, and the page of a town that has its heads made
// on workers asks once its first picture is there)
for (const [name, [x, y, z, dx, dy, dz]] of Object.entries(SKIN)) {
  let place = null;
  Object.defineProperty(MARK, name, {
    enumerable: true,
    get() {
      if (place) return place;
      let far = 0;
      for (let i = 0; i < 12; i++) far -= 0.8 * headForm.distance(x + far * dx, y + far * dy, z + far * dz);
      return (place = [x + far * dx, y + far * dy, z + far * dz]);
    },
  });
}

/**
 * Each measure: a man's middle and deviation, a woman's, a child's of eight years; how much of its spread goes with the size of the whole head and how much with its
 * breadth (the rest is its own); the trait that works it; and how it is taken, of a function that gives where a mark lies.
 *
 * Sources.
 * [Z] Zhuang and Bradtmiller, Head-and-face anthropometric survey of U.S. respirator users, J. Occup. Environ. Hyg. 2 (2005), table VI:
 *     2,543 men and 1,454 women. Their nose is measured from its tip to the lip as the crow flies (21.1 and 19.8 mm), here only forward;
 *     their face from the bridge to the chin (122.7 and 113.4 mm), here in its three parts.
 * [V] The eyelids of 300 Malaysian South Indian adults, by photograph (PMC3482776).
 * A child's are [E], on a head drawn as large as a grown one's (it is given its size with the body, figure-skeleton.js): the skull is nearly grown
 *     by eight, the face under it is not: an eighth narrower and a sixth shorter than a woman's.
 * [E] An estimate from memory of the usual tables, checked against no print; so are all the shares of `size` and `broad`.
 */
const MEASURES = {
  cheekbones: {
    men: [143.5, 6.9],
    women: [135.1, 6.5],
    children: [127, 4.5],
    size: 0.5,
    broad: 0.65,
    by: 'wide',
    of: at => 2 * at('zygion')[0],
  }, // [Z]
  skull: { men: [153, 6], women: [146.8, 5.6], children: [147, 5], size: 0.5, broad: 0.5, by: 'vault', of: at => 2 * at('euryon')[0] }, // [Z]
  skullLong: {
    men: [197.3, 7.4],
    women: [187.5, 7.2],
    children: [186, 6],
    size: 0.7,
    broad: -0.1,
    by: 'back',
    of: at => at('brow')[2] - at('nape')[2],
  }, // [Z]
  height: {
    men: [230, 7.5],
    women: [217, 7],
    children: [200, 5.5],
    size: 0.7,
    broad: -0.2,
    by: 'crown',
    of: at => at('top')[1] - at('chin')[1],
  }, // [E]
  forehead: {
    men: [105.5, 5.7],
    women: [102.9, 5.4],
    children: [100, 4.5],
    size: 0.4,
    broad: 0.4,
    by: 'temple',
    of: at => 2 * at('temple')[0],
  }, // [Z]
  jaw: { men: [120.4, 10.4], women: [110.1, 8.9], children: [97.5, 5], size: 0.35, broad: 0.6, by: 'jaw', of: at => 2 * at('gonion')[0] }, // [Z]
  flank: { men: [103.6, 6.6], women: [96.8, 5.8], children: [87.5, 4], size: 0.35, broad: 0.6, by: 'flank', of: at => 2 * at('flank')[0] }, // [E]
  pupils: {
    men: [64.5, 3.6],
    women: [61.9, 3.5],
    children: [57.5, 2.6],
    size: 0.4,
    broad: 0.35,
    by: 'eyeGap',
    of: at => 2 * at('pupil')[0],
  }, // [Z]
  root: { men: [16.6, 2.3], women: [16.3, 2], children: [15.2, 1.6], size: 0.1, broad: 0.25, by: 'bridgeW', of: at => 2 * at('root')[0] }, // [Z]
  nose: { men: [36.6, 4.1], women: [33.2, 3.9], children: [30.4, 2.4], size: 0.2, broad: 0.35, by: 'noseW', of: at => 2 * at('wing')[0] }, // [Z]
  noseOut: {
    men: [17.4, 2.3],
    women: [16.4, 2.3],
    children: [12.6, 1.5],
    size: 0.3,
    broad: -0.25,
    by: 'nose',
    of: at => at('tip')[2] - at('under')[2],
  }, // [Z]
  noseLong: {
    men: [52, 4.1],
    women: [48.2, 3.8],
    children: [39.5, 2.4],
    size: 0.45,
    broad: -0.2,
    by: 'midface',
    of: at => at('sellion')[1] - at('under')[1],
  }, // [Z]
  lipLong: {
    men: [22.3, 2.6],
    women: [20.1, 2.4],
    children: [18, 1.4],
    size: 0.25,
    broad: 0,
    by: 'philtrum',
    of: at => at('under')[1] - at('seam')[1],
  }, // [E]
  chinLong: {
    men: [48.4, 4.2],
    women: [45.1, 3.7],
    children: [35.5, 2.4],
    size: 0.55,
    broad: 0,
    by: 'chinH',
    of: at => at('seam')[1] - at('chin')[1],
  }, // [Z, E]
  mouth: { men: [51.1, 4.2], women: [48, 4], children: [43.5, 2.8], size: 0.3, broad: 0.35, by: 'mouthW', of: at => 2 * at('corner')[0] }, // [Z]
  eye: {
    men: [30.9, 1.8],
    women: [29.6, 2.2],
    children: [30, 1.5],
    size: 0.3,
    broad: 0.2,
    by: 'eyeLong',
    of: at => at('outer')[0] - at('inner')[0],
  }, // [V]
  lid: {
    men: [5.6, 0.45],
    women: [5.5, 0.45],
    children: [5.7, 0.4],
    size: 0,
    broad: 0,
    by: 'lidLow',
    of: at => at('pupil')[1] - at('low')[1],
  }, // [E]: it touches the iris
  slant: {
    men: [4.7, 2.4], // [V]
    women: [7, 3],
    children: [6, 2.5],
    size: 0,
    broad: 0.1,
    by: 'tilt',
    of: at => Math.atan2(at('outer')[1] - at('inner')[1], at('outer')[0] - at('inner')[0]) * DEGREE,
  },
};
// What no face goes past however its chances fall: one measure as a share of another. Beyond it a chance face is no longer anybody's.
const WITHIN = [
  ['height', 'skull', 1.37, 1.53],
  ['jaw', 'cheekbones', 0.762, 0.84],
  ['flank', 'jaw', 0.845, 0.915],
  ['flank', 'cheekbones', 0.678, 0.722],
  ['forehead', 'cheekbones', 0.68, 0.81],
  ['cheekbones', 'skull', 0.86, 1],
  ['noseLong', 'cheekbones', 0.3, 0.42],
  ['noseOut', 'noseLong', 0.27, 0.41],
  ['lipLong', 'noseLong', 0.33, 0.52],
  ['nose', 'mouth', 0.58, 0.86],
];
const NAMES = Object.keys(MEASURES),
  ROUNDS = 8, // times the measures are gone over: a trait moves its neighbours' a little
  STEP = 0.05;

/**
 * The measures of the head some traits make.
 * @param {object} traits - As head-traits.js.
 * @returns {Record<string, number>} By MEASURES' names.
 */
const measuresOf = traits => takenOf(traits, MEASURES);

/**
 * The measures of a table that the head some traits make has.
 * @param {object} traits - As head-traits.js.
 * @param {Record<string, { by: string, of: function(function(string): number[]): number }>} table - As MEASURES: each with the trait that works it, and how it is taken.
 * @returns {Record<string, number>} By the table's names.
 */
function takenOf(traits, table) {
  const at = marksOf(traits);
  return Object.fromEntries(Object.keys(table).map(name => [name, table[name].of(at)]));
}
const marksOf = traits => {
  const warp = headWarp(traits);
  return name => warp(MARK[name], [0, 0, 0]);
};

const gains = new WeakMap();
// How far one more of its trait moves each measure of the sculpted head.
const gainOf = measure => {
  if (!gains.has(measure)) {
    const { by, of } = measure,
      [low, high] = [-STEP, STEP].map(step => of(marksOf({ [by]: NEUTRAL[by] + step })));
    gains.set(measure, (high - low) / (2 * STEP));
  }
  return gains.get(measure);
};

/**
 * Sets the traits that work the measures so that a head has those asked for, whatever its other traits do to them.
 * @param {object} traits - Changed in place.
 * @param {Record<string, number>} wanted - By the table's names, all of them.
 * @param {typeof MEASURES} [table=MEASURES] - The measures, each with the trait that works it.
 * @returns {object} The same traits.
 */
function toMeasure(traits, wanted, table = MEASURES) {
  for (let round = 0; round < ROUNDS; round++) {
    const has = takenOf(traits, table);
    for (const [name, measure] of Object.entries(table))
      traits[measure.by] = (traits[measure.by] ?? NEUTRAL[measure.by]) + (wanted[name] - has[name]) / gainOf(measure);
  }
  return traits;
}

/**
 * Gives a head the measures taken from somebody, or from a drawing: any of them; what is not said stays as it is. Where the `height` of the head is among them,
 * all are read as parts of it, for how large a head is goes with the body it is on.
 *
 * @param {object} traits - As head-traits.js; changed in place.
 * @param {Record<string, number>} taken - By MEASURES' names, millimetres.
 * @returns {object} The same traits.
 */
function measuredAs(traits, taken) {
  const unknown = Object.keys(taken).filter(name => !(name in MEASURES));
  if (unknown.length) throw new Error(`There is no measure "${unknown[0]}" of a face. There are ${NAMES.join(', ')}.`);
  const has = measuresOf(traits),
    as = taken.height ? MEASURES.height.men[0] / taken.height : 1;
  return toMeasure(traits, { ...has, ...Object.fromEntries(Object.entries(taken).map(([name, value]) => [name, value * as])) });
}

/**
 * The measures of one person of a kind.
 * @param {'men'|'women'|'children'} kind
 * @param {Record<string, number>} own - By MEASURES' names, how far each is off the middle in deviations, of what is its own.
 * @param {number} size - The same of the whole head's size,
 * @param {number} broad - and of its breadth for its height.
 * @returns {Record<string, number>}
 */
function measuresFor(kind, own, size, broad) {
  const face = Object.fromEntries(
    NAMES.map(name => {
      const measure = MEASURES[name],
        [middle, deviation] = measure[kind],
        left = Math.sqrt(1 - measure.size ** 2 - measure.broad ** 2);
      return [name, middle + deviation * (measure.size * size + measure.broad * broad + left * own[name])];
    }),
  );
  for (const [name, beside, least, most] of WITHIN) face[name] = clamp(face[name], least * face[beside], most * face[beside]);
  return face;
}

export { MARK, MEASURES, measuredAs, measuresFor, measuresOf, takenOf, toMeasure };
