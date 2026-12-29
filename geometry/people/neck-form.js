/**
 * The neck of every person, near or far, by numbers: the column that leans from the shoulders to the skull, the two bands from behind the ears to the pit of
 * the throat, the cords of the nape with the furrow between them, the slopes to the shoulders, the voice box, the hollows over the collarbones and the last
 * vertebra. The sculpted head (head-form.js) and the sculpted body (body-form.js) are both made with a middling one, so that they are one there; what a
 * person's own differs by is neck-shape.js's to put on their body, their clothes and the skin of their head.
 *
 * ```js
 * import { neckNumbers, neckParts } from 'roamwright/geometry/people/neck-form.js';
 *
 * const wrestler = neckParts(neckNumbers({ w: 1.15, proportions: { neck: 1.2, muscle: 1.2 } }, 0)); // parts for createCreatureField
 * ```
 *
 * A look says them as `neck`: `createPerson({ neck: { breadth: 1.2, bands: 1.6 } })`; [The neck](../../docs/neck.md) has each with its range and a picture.
 * Metres, for a person 1.8 m tall: x to the side, y up from the soles, z forward.
 *
 * @level matter
 * @need a neck of my own on a person, slight or a wrestler's, smooth or corded, young or old
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';

/**
 * @typedef {object} NeckNumbers
 * @property {number} breadth How broad the column is, 1 a middling man's.
 * @property {number} depth How deep it is from the throat to the nape, 1 a middling man's.
 * @property {number} muscle The bulk of the bands and of the slopes to the shoulders: 0 hardly any, 1 a middling man's, 2 a wrestler's.
 * @property {number} slope How far out the slopes to the shoulders are filled, 1 a middling person's.
 * @property {number} fat 0 none, 1 a second chin and a full nape.
 * @property {number} bands How sharply the two bands stand out of the throat, 1 a middling man's.
 * @property {number} apple How far the voice box stands out, 1 a man's.
 * @property {number} nape How deep the furrow between the cords of the nape is, 1 a man's.
 * @property {number} hollow How deep the hollows over the collarbones and the pit of the throat are.
 * @property {number} vertebra How far the last vertebra stands out behind.
 * @property {number} creases How deep the folds round it are: 0 a child's, 1 an old person's.
 * @property {number} [head=1] How many times a common head's size the head is that it carries.
 * @property {?function(object[], NeckNumbers): object[]} own A world's own form: takes the parts and gives them back changed.
 */

/** The middling neck of a man and of a woman, whom every other is told from. @type {NeckNumbers[]} */
const MIDDLING = [
  { breadth: 1, depth: 1, muscle: 1, slope: 1, fat: 0, bands: 1, apple: 1, nape: 1, hollow: 1, vertebra: 1, creases: 0.3, own: null },
  {
    breadth: 0.87,
    depth: 0.9,
    muscle: 0.5,
    slope: 1,
    fat: 0.05,
    bands: 0.8,
    apple: 0,
    nape: 0.7,
    hollow: 1,
    vertebra: 0.8,
    creases: 0.25,
    own: null,
  },
];
/** The least and the most of each number. */
const LIMITS = {
  breadth: [0.6, 1.5],
  depth: [0.7, 1.4],
  muscle: [0, 2.4],
  slope: [0.7, 1.7],
  fat: [0, 1.4],
  bands: [0, 2.2],
  apple: [0, 2],
  nape: [0, 1.6],
  hollow: [0, 2],
  vertebra: [0, 2.2],
  creases: [0, 1],
};

const STOUTEST = 5; // the stouter a neck is told to be, the less each further part of it adds: none is as broad as the head it carries

/**
 * The neck of somebody, from what is known of them; a look's own `neck` has the last word on each number.
 *
 * @param {object} look `w` how broad they are built, `belly` metres, `gaunt` 0 to 1, `age` 0 to 1, `child`, `proportions` (body-proportions.js: `neck`, `slope`, `muscle`), and `neck`, the numbers it names.
 * @param {0 | 1} fem 1 for a woman's.
 * @param {{ neckW?: number, fat?: number, larynx?: number }} [traits] Their face's.
 * @param {number} [head] How many times a common head's size theirs is on this body: a neck is as broad as the head it carries.
 * @returns {NeckNumbers}
 */
function neckNumbers({ w = 1, belly = 0, gaunt = 0, age = 0, child, proportions, neck }, fem, traits = {}, head = 1) {
  const own = MIDDLING[fem],
    { neck: girth = 1, slope = 1, muscle = 0.35 } = proportions ?? {},
    { neckW = 1, fat = 0, larynx = 0 } = traits,
    young = child ? 1 : 0,
    over = w - 1,
    told = neckW * girth * (1 + 0.4 * over) * lerp(1, head, head < 1 ? 0.9 : 0.3),
    broad = (told > 1 ? 1 + (told - 1) / (1 + STOUTEST * (told - 1)) : told) * (1 - 0.1 * young) * (1 - 0.07 * gaunt),
    out = {
      ...own,
      breadth: own.breadth * broad,
      depth: own.depth * (1 + 0.55 * (broad - 1)),
      muscle:
        (own.muscle + 1.6 * over + 0.9 * (muscle - 0.35) + 1.6 * (Math.min(1.2, girth * neckW) - 1)) *
        (1 - 0.75 * young) *
        (1 - 0.6 * gaunt) *
        (1 - 0.25 * age),
      slope,
      fat: own.fat + 0.8 * fat + 1.5 * belly + 0.15 * young - 0.1 * gaunt,
      bands: (own.bands + 0.9 * gaunt + 0.35 * age) * (1 - 0.65 * young),
      apple: (own.apple + larynx * (fem ? 0.4 : 0.7) + 0.35 * gaunt) * (1 - young),
      nape: own.nape * (1 - 0.6 * young),
      hollow: own.hollow * (1 + 0.8 * gaunt - 0.5 * young) - belly * 4,
      vertebra: own.vertebra + 0.7 * gaunt + 0.35 * age - 0.5 * young,
      creases: own.creases * (1 - young) + 0.7 * age,
      head,
      ...neck,
    };
  for (const [name, [least, most]] of Object.entries(LIMITS)) out[name] = clamp(out[name], least, most);
  return out;
}

/** How far forward the middle of the neck stands at its foot, metres. */
const AXIS = -0.032;

// The column, from inside the skull down into the chest: height, how far forward its middle is, how far before and behind that it reaches, half its breadth.
const COLUMN = [
  [1.665, -0.02, 0.043, 0.044, 0.045],
  [1.625, -0.023, 0.044, 0.048, 0.0485],
  [1.59, -0.029, 0.045, 0.049, 0.05],
  [1.555, -0.036, 0.047, 0.05, 0.051],
  [1.515, -0.043, 0.05, 0.054, 0.053],
  [1.465, -0.042, 0.058, 0.062, 0.06],
];

// The cords of the nape and the slopes to the shoulders.
function toShoulders({ breadth, depth, slope }, shoulders, thick, bulk) {
  const out = 0.5 * (slope - 1);
  return [
    // the cords of the nape, which spread below into the slopes to the shoulders
    {
      muscle: [
        [0.016 * breadth, 1.64, -0.052 * depth, 0.015 * thick],
        [0.019 * breadth, 1.6, -0.058 * depth, 0.0165 * thick],
        [0.024 * breadth, 1.56, -0.063 * depth, 0.0185 * thick],
        [0.035 * breadth, 1.528, -0.065, 0.0205 * thick],
        [0.06 * shoulders, 1.497, -0.058, 0.0225 * thick],
        [0.1 * shoulders, 1.4665, -0.04, 0.023],
        [0.148 * shoulders, 1.434, -0.014, 0.018],
      ],
      k: 0.026,
    },
    // the upper edge of those slopes: from the skull it lies along the column, and leaves it in a long hollow curve
    {
      muscle: [
        [0.037 * breadth, 1.612, -0.044, 0.011 * thick],
        [0.041 * breadth, 1.565, -0.048, 0.0135 * bulk ** 0.15],
        [0.055 * breadth + 0.024 * out, 1.526, -0.05, 0.0165 * bulk ** 0.4],
        [(0.083 + 0.03 * out) * shoulders, 1.492, -0.044, 0.0185 * bulk ** 0.4],
        [0.118 * shoulders, 1.4615, -0.03, 0.019],
        [0.15 * shoulders, 1.436, -0.014, 0.017],
      ],
      k: 0.03,
    },
  ];
}

/**
 * The parts a neck is sculpted from, for a field of a body (creature-field.js).
 *
 * @param {NeckNumbers} numbers neckNumbers's, or one of `MIDDLING`.
 * @param {number} [shoulders] How far apart the shoulders are, 1 a man's: the slopes end on them.
 * @param {boolean} [slopes] False leaves out the slopes to the shoulders.
 * @returns {object[]}
 */
function neckParts(numbers, shoulders = 1, slopes = true) {
  const { breadth, depth, muscle, fat, bands, apple, nape, hollow, vertebra, head = 1, own } = numbers,
    bulk = 0.6 + 0.4 * muscle, // what of a muscle's thickness is told by how strong it is
    thick = 0.72 + 0.28 * bulk,
    parts = [
      {
        loft: COLUMN.map(([y, z, before, behind, half]) => [y, z, before * depth, behind * depth, half * breadth, 2.15, 2.15, 0]),
        k: 0.02,
      },
      // the bands, from behind the ears to the pit of the throat
      {
        muscle: [
          [0.047 * breadth, 1.627, -0.032, 0.0085 * thick],
          [0.0425 * breadth, 1.592, -0.022, 0.0098 * thick],
          [0.036 * breadth, 1.555, -0.004 * depth, 0.0102 * thick],
          [0.025 * breadth, 1.515, 0.0115 * depth, 0.0092 * thick],
          [0.0115, 1.474, 0.0265, 0.0062],
        ],
        k: lerp(0.034, 0.012, Math.min(1, 0.4 * bands)),
      },
      ...(slopes ? toShoulders(numbers, shoulders, thick, bulk) : []),
      { ball: [0, 1.628, -0.054 * depth], r: [0.036 * breadth, 0.04, 0.026], k: 0.035 }, // where the nape's muscles hold on to the skull
      // the windpipe, and the voice box on it
      {
        muscle: [
          [0, 1.6, 0.03 * depth, 0.017],
          [0, 1.556, 0.0215 * depth, 0.018],
          [0, 1.525, 0.0145 * depth, 0.018],
          [0, 1.485, 0.005, 0.017],
        ],
        k: 0.028,
      },
    ];
  if (apple) parts.push({ ball: [0, 1.547, 0.0345 * depth], r: [0.008, 0.013, 0.004 + 0.0055 * apple], tilt: 0.25, k: 0.009 });
  if (nape) parts.push({ crease: [[0, 1.632, -0.075, 0.5], [0, 1.598, -0.084, 1], [0, 1.558, -0.094, 0.9], [0, 1.52, -0.104, 0.1]], r: 0.02, by: -0.003 * nape }); // prettier-ignore
  if (vertebra) parts.push({ swell: [0, 1.499, -0.104], r: [0.026, 0.022, 0.035], by: 0.0022 * vertebra });
  if (hollow) {
    parts.push({ swell: [0.05 * shoulders, 1.4835, 0.012], r: [0.032, 0.021, 0.04], by: -0.0065 * hollow }); // over the collarbone, beside the band
    // the pit of the throat, a soft dip over the inner ends of the collarbones: it is gone where the trunk's skin takes over (1.476 m), or its lower edge is a nick
    parts.push({ swell: [0, 1.489, 0.028], r: [0.02, 0.016, 0.03], by: -0.003 * hollow });
  }
  if (fat) {
    parts.push({
      ball: [0, 1.562, 0.012 + 0.019 * fat],
      r: [0.03 + 0.014 * fat, 0.024 + 0.008 * fat, 0.016 + 0.016 * fat],
      k: 0.02 + 0.016 * fat,
    }); // under the chin
    parts.push({ ball: [0.024 * breadth, 1.568, 0.006 * fat - 0.006], r: [0.02 + 0.02 * fat, 0.042, 0.028], k: 0.025 }); // at its sides
    parts.push({ ball: [0, 1.572, -0.056 - 0.012 * fat], r: [0.036, 0.028, 0.014 + 0.016 * fat], k: 0.02 }); // and the roll of a full nape
  }
  const made = own ? own(parts, numbers) : parts;
  return head === 1 ? made : made.map(part => forHead(part, head));
}

// How large a neck is drawn at a height: it follows the head's bone at the skull and the chest's at its foot, and grows from the one to the other with the
// size of the head (neck-follow.js). So one that carries a child's large head is made as much narrower above.
const drawnAt = (y, head) => lerp(1, head, sstep(1.5, 1.625, y));
function forHead(part, head) {
  const at = ([x, y, z, ...more]) => {
      const by = 1 / drawnAt(y, head);
      return [x * by, y, AXIS + (z - AXIS) * by, ...more];
    },
    out = { ...part };
  if (part.loft)
    out.loft = part.loft.map(([y, z, before, behind, half, ...more]) => {
      const by = 1 / drawnAt(y, head);
      return [y, AXIS + (z - AXIS) * by, before * by, behind * by, half * by, ...more];
    });
  if (part.muscle) out.muscle = part.muscle.map(row => [...at(row).slice(0, 3), row[3] / drawnAt(row[1], head)]);
  for (const name of ['ball', 'swell'])
    if (part[name]) {
      out[name] = at(part[name]);
      out.r = part.r.map(r => r / drawnAt(part[name][1], head));
    }
  if (part.crease) out.crease = part.crease.map(at);
  return out;
}

/**
 * The same parts in the measures of the sculpted head: millimetres from a middle that stands at a height and so far forward.
 *
 * @param {object[]} parts neckParts's.
 * @param {number[]} middle Metres up, and forward.
 * @returns {object[]}
 */
function inHead(parts, [up, forward]) {
  const small = v => v * 1000,
    at = ([x, y, z, ...more]) => [small(x), small(y - up), small(z - forward), ...more];
  return parts.map(part => {
    const out = { ...part, k: part.k && small(part.k) };
    if (part.loft)
      out.loft = part.loft.map(([y, z, a, b, half, ...more]) => [
        small(y - up),
        small(z - forward),
        small(a),
        small(b),
        small(half),
        ...more,
      ]);
    if (part.muscle) out.muscle = part.muscle.map(row => [...at(row).slice(0, 3), small(row[3])]);
    if (part.crease) out.crease = part.crease.map(at);
    for (const name of ['ball', 'swell']) if (part[name]) out[name] = at(part[name]);
    if (part.r) out.r = Array.isArray(part.r) ? part.r.map(small) : small(part.r);
    if (part.by) out.by = small(part.by);
    return out;
  });
}

export { AXIS, LIMITS, MIDDLING, inHead, neckNumbers, neckParts };
