/**
 * One person's own head: the sculpted one (head-form.js) moved by what sets that person apart. A trait is one or a few soft
 * touches of the hand (a place, how far about it is felt, and which way it moves, swells or turns), so any number of them, and a
 * little unevenness between the two sides, leave the surface whole, with no hole or crease at any strength.
 *
 * The names are the ones a head's data is written in (head-presets.js). Millimetres, as head-form.js.
 *
 * @level part
 * @module
 */
import { clamp, sstep } from '../../math/numbers/scalar.js';
import { proportionsOf } from './body-proportions.js';
import { EYE } from './head-form.js';

// What the sculpture itself is, in the traits' own numbers: a trait at this strength moves nothing.
const NEUTRAL = {
  jaw: 0.4,
  chin: 0.85,
  chinW: 0.92,
  nose: 0.95,
  noseW: 0.96,
  noseL: 0.98,
  noseTip: 0,
  noseBase: 0,
  bridge: 0.1,
  bridgeW: 0,
  brow: 0.65,
  browY: 0,
  socket: 0.9,
  cheek: 1.05,
  hollow: 0.25,
  lips: 1,
  lipUpper: 0,
  lipLower: 0,
  mouthW: 0.97,
  mouthY: 0,
  corners: 0,
  smile: 0,
  beam: 0,
  muzzle: 0,
  eye: 1,
  eyeGap: 1,
  tilt: 0.15,
  hood: 0,
  slope: 0.65,
  forehead: 0,
  fold: 0.8,
  wide: 1,
  tall: 1,
  deep: 1,
  age: 0,
  fat: 0,
  full: 0,
  browIn: 0,
  neckW: 1,
  larynx: 0,
  bags: 0,
  vault: 0,
  back: 0,
  crown: 0,
  temple: 0,
  boneY: 0,
  angleY: 0,
  rootDeep: 0,
  flare: 0,
  eyeLong: 0,
  lidPeak: 0,
  lidLow: 0,
  canthus: 0,
  midface: 0,
  philtrum: 0,
  chinH: 0,
  lower: 0,
  flank: 0,
  short: 0,
  foreOut: 0,
  root: 0,
  tipUp: 0,
  ballTip: 0,
  lipOver: 0,
  lipUnder: 0,
  pit: 0,
  chinOut: 0,
};
const [eyeX, eyeY, eyeZ] = EYE.at;

// How each trait moves the head, for one more of its strength. `at` its middle on the person's left, `far` how far it is felt
// across, up and forward, `flat` the share of that within which it is felt whole. It moves by `by`, swells by `grow` (shares of
// the distance from `about`), or turns by `turn` (radians round the line forward through `about`).
const TOUCHES = {
  jaw: [
    { at: [58, -73, -11], far: [46, 52, 31], by: [8.6, -1.5, 0] }, // its angles, behind the cheek,
    { at: [40, -94, 32], far: [28, 22, 40], by: [3, -3, 1] }, //   and less of its edge before them
  ],
  chin: [{ at: [0, -106, 84], far: [34, 26, 34], by: [0, -5, 10] }],
  chinW: [{ at: [0, -104, 80], far: [44, 24, 40], grow: [1.1, 0, 0], about: [0, -104, 60] }],
  nose: [{ at: [0, -26, 102], far: [34, 44, 36], grow: [0, 0, 0.9], about: [0, 0, 80], flat: 0.3 }],
  noseW: [{ at: [0, -40, 98], far: [38, 22, 34], grow: [1.25, 0, 0], about: [0, -40, 90], flat: 0.2 }],
  noseL: [{ at: [0, -36, 104], far: [28, 46, 40], grow: [0, 0.9, 0], about: [0, 6, 90], flat: 0.2 }],
  noseTip: [{ at: [0, -37, 114], far: [18, 15, 22], by: [0, 4.5, 0.5] }],
  noseBase: [{ at: [0, -39, 110], far: [15, 14, 18], grow: [0.55, 0.3, 0.1], about: [0, -38, 104] }],
  bridge: [{ at: [0, -11, 99], far: [14, 27, 24], by: [0, 0, 3] }],
  bridgeW: [{ at: [9, -8, 92], far: [16, 26, 24], by: [2.6, 0, 1] }],
  brow: [
    { at: [26, 18, 82], far: [36, 13, 34], by: [0, -1.2, 4.4] },
    { at: [0, 17, 92], far: [18, 13, 26], by: [0, 0, 2.6] },
  ],
  browY: [{ at: [32, 21, 82], far: [40, 16, 34], by: [0, 4, 0] }],
  socket: [{ at: [eyeX, 0, eyeZ], far: [31, 22, 40], flat: 0.62, by: [0, 0, -3.4] }],
  cheek: [
    { at: [48, -20, 56], far: [30, 22, 40], by: [4, 1.5, 5] },
    { at: [67, -20, 28], far: [28, 34, 46], by: [3.4, 0, 0] },
  ],
  hollow: [
    { at: [44, -52, 56], far: [27, 26, 38], by: [-4, 0, -6] },
    { at: [58, -50, 22], far: [24, 26, 40], by: [-6, 0, 0] },
    { at: [64, 22, 44], far: [24, 30, 34], by: [-3.4, 0, -2] },
  ],
  lips: [{ at: [0, -69.5, 98], far: [36, 17, 26], flat: 0.25, grow: [0, 0.55, 0], about: [0, -69.2, 98], by: [0, 0, 2.6] }],
  lipUpper: [{ at: [0, -65, 100], far: [30, 9, 22], by: [0, 1.6, 2] }],
  lipLower: [{ at: [0, -75, 98], far: [28, 11, 22], by: [0, -1.8, 2.4] }],
  mouthW: [{ at: [0, -69, 90], far: [50, 28, 46], flat: 0.45, grow: [0.95, 0, 0], about: [0, -69, 90] }],
  mouthY: [{ at: [0, -70, 90], far: [46, 26, 46], flat: 0.3, by: [0, 4, 0] }],
  corners: [{ at: [27, -69.5, 86], far: [15, 14, 22], by: [0.6, 4, 0] }],
  // a mouth that smiles at rest: its corners out, up and back, the cheeks lifted over them and the lips drawn a little flat
  smile: [
    { at: [28, -69, 85], far: [27, 15, 28], by: [2.6, 2.6, -1.4] },
    { at: [38, -40, 76], far: [26, 22, 30], by: [0, 2, 1.4] },
    { at: [0, -69.5, 98], far: [34, 13, 22], by: [0, -0.5, -0.6] },
  ],
  // what a warm smile does above the mouth: the cheeks drawn up into two round cushions, a furrow from each wing of the nose down
  // toward the corner of the mouth, and the lower lids pushed up from beneath
  beam: [
    { at: [38, -33, 76], far: [19, 14, 24], by: [0.6, 1.4, 2.6] },
    { at: [24, -46, 88], far: [7, 14, 13], by: [0, 0, -1.7] },
    { at: [31, -10, 81], far: [18, 6, 16], by: [0, 0.7, 1.1] },
  ],
  muzzle: [{ at: [0, -68, 88], far: [46, 34, 44], by: [0, 0, 6] }],
  eye: [{ at: [eyeX, eyeY, eyeZ], far: [30, 23, 38], flat: 0.62, grow: [0.42, 0.42, 0.42], about: EYE.at }],
  eyeGap: [{ at: [eyeX, eyeY, eyeZ], far: [30, 24, 40], flat: 0.6, by: [30, 0, 0] }],
  tilt: [{ at: [eyeX, eyeY, eyeZ], far: [30, 23, 38], flat: 0.62, turn: 0.13, about: EYE.at }],
  hood: [{ at: [34, 12.5, 82], far: [21, 9, 18], by: [0, -3.6, 1.2] }],
  slope: [{ at: [0, 70, 62], far: [84, 54, 84], by: [0, 0, -10] }],
  forehead: [{ at: [0, 78, 50], far: [80, 60, 90], by: [0, 6, 2] }],
  fold: [
    { at: [38, -48, 80], far: [17, 24, 24], by: [0.8, -1, 2.6] },
    { at: [29, -55, 89], far: [8, 19, 14], by: [0, 0, -1.9] },
  ],
  // the soft flesh between the cheekbone and the jaw and over the temple, which the young have most of; less than none: a lean face
  full: [
    { at: [46, -46, 58], far: [32, 34, 44], by: [2.6, 0, 5.5] },
    { at: [60, -44, 24], far: [26, 36, 46], by: [3, 0, 0] },
    { at: [64, 20, 44], far: [24, 30, 36], by: [2.6, 0, 1.6] },
    { at: [30, -26, 84], far: [22, 18, 26], by: [0, 0, 2] },
    { at: [54, -76, 36], far: [32, 30, 44], by: [2.4, 0, 1.6] },
  ],
  browIn: [{ at: [12, 15, 90], far: [20, 14, 30], by: [0, 3, 0.4] }],
  // full cheeks that run on into the jaw, a second chin that fills the corner of the throat, and a thick neck
  fat: [
    { at: [48, -48, 50], far: [54, 56, 76], by: [9, -2, 7.5] },
    { at: [42, -92, 34], far: [52, 44, 68], by: [11, -9, 6] },
    { at: [58, -34, 26], far: [30, 32, 52], by: [2, 0, 0] },
    { at: [0, -121, 50], far: [68, 42, 54], by: [0, -16, 11] },
    { at: [0, -152, 30], far: [58, 50, 50], by: [0, -3, 9] },
    { at: [40, -165, 0], far: [80, 80, 110], by: [7, 0, 5] },
    { at: [62, 18, 40], far: [32, 40, 52], by: [2.6, 0, 1.6] },
    { at: [32, 11, 84], far: [22, 9, 18], by: [0, -1.4, 1.4] },
    { at: [0, -40, 100], far: [30, 22, 34], grow: [0.18, 0, 0], about: [0, -40, 90] },
  ],
  age: [
    { at: [37, -91, 50], far: [20, 20, 32], by: [2, -5, 1.4] },
    { at: [31, -70, 82], far: [13, 18, 20], by: [0.6, -3, 1.2] },
    { at: [31, -13, 80], far: [19, 8, 18], by: [0, -1.4, 1.7] },
    { at: [44, 13, 76], far: [20, 13, 26], by: [0, -3.4, 0.4] },
    { at: [0, -40, 110], far: [18, 16, 24], by: [0, -2.6, 0] },
    { at: [42, -48, 62], far: [22, 22, 32], by: [-2, -2, -3.2] },
    { at: [66, 20, 40], far: [24, 30, 36], by: [-3.4, 0, -2] },
    { at: [15, -146, 24], far: [9, 46, 24], by: [0.5, 0, 4] },
    { at: [0, -122, 44], far: [32, 28, 44], by: [0, -5, 3] },
  ],
  neckW: [{ at: [0, -150, -18], far: [110, 62, 120], flat: 0.4, grow: [0.9, 0, 0.35], about: [0, -150, -20] }],
  larynx: [{ at: [0, -141, 42], far: [17, 22, 26], by: [0, 0, 4.6] }],
  bags: [{ at: [31, -14, 80], far: [18, 7, 18], by: [0, -1.4, 2.2] }],
  // the skull: its breadth over the ears, the sides of the forehead
  vault: [{ at: [66, 42, -20], far: [80, 76, 116], by: [5, 0, 0] }],
  temple: [{ at: [54, 32, 58], far: [32, 40, 46], by: [4, 0, 0] }],
  // how high the cheekbones lie, and the angles of the jaw
  boneY: [{ at: [48, -19, 56], far: [32, 24, 50], by: [0, 4, 0] }],
  angleY: [{ at: [53, -76, 2], far: [30, 32, 44], by: [0, 7, -2] }],
  flank: [{ at: [57, -66, 26], far: [38, 36, 42], by: [4, 0, 0] }], // the cheek beside the lips
  rootDeep: [{ at: [0, 4, 92], far: [15, 14, 20], by: [0, 0, -3] }],
  flare: [{ at: [13.5, -43, 96], far: [11, 9, 15], by: [0.8, 1.6, 0] }],
  // the lids: how long their opening is, whether the upper one stands highest toward the temple or toward the nose, how high the lower one
  // lies, and the skin that hangs over the inner corner
  eyeLong: [
    { at: [47, 0.6, 71], far: [15, 14, 20], by: [1.2, 0, -0.5] },
    { at: [15.5, -2.2, 78], far: [10, 10, 16], by: [-0.7, 0, 0] },
  ],
  lidPeak: [
    { at: [40, 5, 80], far: [12, 9, 18], by: [0, 1.4, 0] },
    { at: [24, 5, 83], far: [10, 9, 18], by: [0, -1.2, 0] },
  ],
  lidLow: [{ at: [32, -6, 83], far: [19, 8, 18], by: [0, 1.5, 0] }],
  canthus: [{ at: [18, 5, 80], far: [10, 12, 14], by: [1.6, -3, 2] }],
  // the line of the profile, a place at a time, each worked by a measure (face-profile.js): how far the bone between the brows stands out, and
  // the root of the nose; how high the nose's tip lies over its foot, and how round it is; either lip, the hollow under them, and the chin
  foreOut: [{ at: [0, 22, 88], far: [76, 46, 64], flat: 0.1, by: [0, 0, 3] }],
  root: [{ at: [0, 3, 90], far: [21, 21, 28], flat: 0.15, by: [0, 0, 3] }],
  tipUp: [{ at: [0, -38, 112], far: [24, 23, 34], flat: 0.25, by: [0, 3, 0] }],
  ballTip: [
    { at: [0, -31, 113], far: [15, 12, 20], by: [0, 0, 2.2] },
    { at: [0, -45, 110], far: [13, 10, 18], by: [0, -1.4, 1.6] },
    { at: [5, -38, 110], far: [12, 12, 18], by: [1.5, 0, 0] },
  ],
  lipOver: [{ at: [0, -63.5, 100], far: [34, 12.5, 30], flat: 0.2, by: [0, 0, 3] }],
  lipUnder: [{ at: [0, -75.5, 98], far: [32, 11.5, 30], flat: 0.2, by: [0, 0, 3] }],
  pit: [{ at: [0, -87, 94], far: [34, 13, 30], flat: 0.15, by: [0, 0, 3] }],
  chinOut: [{ at: [0, -105, 84], far: [44, 30, 46], flat: 0.2, by: [0, 0, 3] }],
};
// The lengths of a face, one below another: from which height to which it grows by a millimetre for each of the strength, all that lies below it
// going down as far (`lower`: the whole jaw, a child's); the ears and what is behind them stay, and the neck takes it up.
const LENGTHS = { midface: [2, -47], philtrum: [-50, -61], chinH: [-80, -96], lower: [-54, -118] },
  SHORTEST = 0.45, // the most of its length any stretch of a face may give up: more, and its skin is folded over itself in a crease
  LENGTHENED = { back: [-34, 46], neck: [-122, -180] },
  // and by a millimetre how high the crown stands and how far the skull reaches back: all above the brows, and all behind the ears, drawn out evenly
  // a face that has not grown yet, all of it below the eyes shorter by a share (`short`) and the jaw with it: from under the lids on, coming on over some
  // millimetres; how far back it is felt; and where the neck takes it up
  SHORT = { from: 10, over: 18, back: [-62, 6], neck: [-122, -196] },
  CROWN = { from: 24, whole: 121 },
  BACK = { from: -6, whole: -100, nape: [-86, -24] };
// Which touches differ a little from one side of a face to the other, and by how much of a strength.
const UNEVEN = { jaw: 0.04, cheek: 0.05, browY: 0.09, corners: 0.07, hood: 0.1, fold: 0.12, tilt: 0.06, lips: 0.02, hollow: 0.05 },
  LEAN = { at: [0, -34, 110], far: [20, 28, 30], by: [0.7, 0, 0] }; // a nose is seldom quite straight

// The sculpture is laid out on a head a little too long for its breadth: over the brow and below the eyes it is drawn together
// to the heights published for adults (225 mm from the chin to the crown), and under the chin the neck takes up what that leaves.
const DRAWN = { crown: [16, 0.09, 30], face: [-8, 0.066, 24], neck: [-122, -188] },
  // a share taken off beyond a height, coming on over some millimetres
  beyond = (far, [, share, over]) => (far <= 0 ? 0 : share * (far < over ? (far * far) / (2 * over) : far - over / 2));
const drawnIn = y =>
  y > 0
    ? y - beyond(y - DRAWN.crown[0], DRAWN.crown)
    : y + beyond(DRAWN.face[0] - Math.max(y, DRAWN.neck[0]), DRAWN.face) * sstep(DRAWN.neck[1], DRAWN.neck[0], y);

/**
 * The move of one person's head, from their traits.
 * @param {object} traits - Strengths by name (NEUTRAL's names; one left out moves nothing).
 * @param {function(): number} [chance] - Chances in [0, 1) for the unevenness between the sides; an even face without.
 * @returns {function(ArrayLike<number>, number[]): number[]} Writes where a point of the sculpted head lies on this person's.
 */
function headWarp(traits, chance = null) {
  const touches = [];
  for (const [name, rows] of Object.entries(TOUCHES)) {
    const given = traits[name],
      more = given === undefined ? 0 : given - NEUTRAL[name],
      apart = chance && UNEVEN[name] ? (chance() - 0.5) * 2 * UNEVEN[name] : 0;
    if (!more && !apart) continue;
    for (const row of rows) touches.push({ ...row, left: more + apart, right: more - apart });
  }
  const { lower } = LENGTHS,
    given = clamp((traits.lower ?? 0) / (lower[1] - lower[0]), 0, SHORTEST), // what the whole of the lower face gives up already
    longer = Object.entries(LENGTHS)
      .map(([name, [from, to]]) => ({
        from,
        to,
        by: Math.max(traits[name] ?? 0, (SHORTEST - (name === 'lower' ? 0 : given)) * (to - from)),
      }))
      .filter(({ by }) => by),
    { back = 0, crown = 0, short = 0 } = traits,
    lean = chance ? (chance() - 0.5) * 2 : 0,
    wide = traits.wide ?? 1,
    tall = traits.tall ?? 1,
    deep = traits.deep ?? 1;
  const felt = ({ at, far, flat = 0 }, x, y, z) => {
    const dx = (x - at[0]) / far[0],
      dy = (y - at[1]) / far[1],
      dz = (z - at[2]) / far[2],
      r2 = dx * dx + dy * dy + dz * dz;
    if (r2 >= 1) return 0;
    const t = flat ? clamp((Math.sqrt(r2) - flat) / (1 - flat), 0, 1) : 0;
    return flat ? 1 - t * t * (3 - 2 * t) : (1 - r2) * (1 - r2);
  };
  return (p, out) => {
    const side = p[0] < 0 ? -1 : 1,
      x = Math.abs(p[0]),
      y = p[1],
      z = p[2];
    let mx = 0,
      my = 0,
      mz = 0;
    for (const touch of touches) {
      // on the middle line both sides are felt alike
      const w = felt(touch, x, y, z);
      if (!w) continue;
      const even = (touch.left + touch.right) / 2,
        own = side < 0 ? touch.right : touch.left,
        k = w * (x > 14 ? own : even + ((own - even) * x) / 14),
        { by, grow, turn, about, at } = touch;
      if (by) {
        mx += k * by[0] * (at[0] > 0 && x < at[0] ? x / at[0] : 1);
        my += k * by[1];
        mz += k * by[2];
      }
      if (grow) {
        mx += k * grow[0] * (x - about[0]);
        my += k * grow[1] * (y - about[1]);
        mz += k * grow[2] * (z - about[2]);
      }
      if (turn) {
        const a = k * turn;
        mx += (Math.cos(a) - 1) * (x - about[0]) - Math.sin(a) * (y - about[1]);
        my += Math.sin(a) * (x - about[0]) + (Math.cos(a) - 1) * (y - about[1]);
      }
    }
    if (longer.length && y < 2) {
      let down = 0;
      for (const { from, to, by } of longer) down += by * sstep(from, to, y);
      my -= down * sstep(LENGTHENED.back[0], LENGTHENED.back[1], z) * sstep(LENGTHENED.neck[1], LENGTHENED.neck[0], y);
    }
    if (short && y < -SHORT.from)
      my +=
        beyond(-Math.max(y, SHORT.neck[0]) - SHORT.from, [0, short, SHORT.over]) *
        sstep(...SHORT.back, z) *
        sstep(SHORT.neck[1], SHORT.neck[0], y);
    if (crown && y > CROWN.from) my += (crown * (y - CROWN.from)) / (CROWN.whole - CROWN.from);
    if (back && z < BACK.from) mz -= ((back * (BACK.from - z)) / (BACK.from - BACK.whole)) * sstep(...BACK.nape, y);
    out[0] = side * (x + mx) * wide + lean * LEAN.by[0] * felt(LEAN, x, y, z);
    out[1] = drawnIn(y + my) * tall;
    out[2] = (z + mz) * deep;
    return out;
  };
}

/**
 * How many times the breadth of the sculpted neck a person's is, for the shoulders it stands on (body-build.js).
 *
 * @param {object} [traits] The person's traits.
 */
const neckOf = (traits = {}) => 1 + 0.9 * ((traits.neckW ?? 1) - 1) + 0.12 * (traits.fat ?? 0);

const HEADS = { known: 1.04, by: -0.5, plainChild: 1.22, childBy: -0.75 },
  // metres in the figure's own size: the joint the head is scaled about, how far over it the sculpted head's crown is, and how tall that
  // head is from chin to crown
  STANDS = { joint: 1.53, crown: 0.26, tall: 0.232 };
/**
 * How large someone's head is for their body: a tall man's is little larger than a short one's, and a child's, the smaller the child, much
 * larger for its height (a head of 20 cm at 1.2 m, of 18 at 80 cm).
 * A look that names how many heads tall it stands (body-proportions.js) has the head that makes it so, whatever its height.
 * @param {{ child?: boolean, h?: number, proportions?: import('./body-proportions.js').BodyProportions }} look `h`: how tall they are, of a grown figure.
 * @param {boolean} known Whether it is the sculpted head (figure-person.js), and not the plain one.
 * @returns {number} How many times the size it is built in.
 */
function headSizeOf({ child, h = 1, proportions }, known) {
  const heads = proportions && proportionsOf({ proportions }).heads;
  if (heads) return STANDS.joint / (STANDS.tall * heads - STANDS.crown) / (known ? 1 : HEADS.known);
  if (!known) return child ? HEADS.plainChild : 1;
  return child ? h ** HEADS.childBy : HEADS.known * h ** HEADS.by;
}

export { NEUTRAL, headSizeOf, headWarp, neckOf };
