/**
 * The patterns clothes of today are cut by, as kinds of garment beside the engine's older ones (garment-kinds.js): cut straight
 * from the breast to the hem where those are drawn in at the waist, close at the shoulder and the sleeve, closed by a collar at the
 * neck, with their seams told to the material (sewn-lines.js). A look says what someone wears by their names and numbers.
 *
 * ```js
 * import { todaysGarments } from 'roamwright/geometry/people/wardrobe-today.js';
 * import { sewnClothes } from 'roamwright/rendering/materials/sewn-clothes.js';
 * import { createPerson } from 'roamwright/rendering/people/person.js';
 *
 * const kinds = todaysGarments(),
 *   dressed = shirt => createPerson({ wears: [{ cut: 'trousers', colour: 0x18181b }, { cut: 'buttoned shirt', ...shirt }] }, { kinds, material: sewnClothes() });
 * dressed({ colour: 0xe9ebee, hem: 0.8, curved: 0.05, lined: 0.3, pocket: true, cuffs: true }); // loose, with round tails and buttoned cuffs
 * dressed({ colour: 0x35506e, hem: 0.99, wide: 0.98, open: false }); // tucked in and closed to the neck
 * dressed({ colour: 0xb4502c, sleeve: 0.24, arms: 1.4, open: [[1.47, 0.05], [1.3, 0.002], [1.29, -0.01]] }); // of short wide sleeves, open far down
 * ```
 *
 * @level part
 * @need one person of my own in clothes of today: shirts, trousers, jackets and coats, cut as I say
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { defineKind, kindListOver, toldKind } from '../../runtime/kinds/kinds.js';
import { BAGS_TODAY } from './bags-today.js';
import { armShare, downArm } from './body-build.js';
import { hangsAt } from './cloth-hangs.js';
import { gapOf, lappedOpening, shutAt } from './front-opening.js';
import { addCollar } from './collars.js';
import { addFoldedCollar } from './folded-collar.js';
import { addHoodDown } from './hood-down.js';
import { knob, seat } from './garment-fittings.js';
import { layPatch } from './laid-patch.js';
import { layStrap } from './figure-straps.js';
import { KIND, garmentTag } from '../bodies/garment-tags.js';
import { C } from '../builder/primitives.js';
import { SCARVES_TODAY } from './scarves-today.js';
import { IRONED, LAPS, PART, SEWN } from './sewn-lines.js';
import { addShoes } from './shoes-today.js';
import { armGirth, trunkGirth } from './trunk-girth.js';
import { neckOpens } from './neck-line.js';
import { BELT_AT } from './wardrobe.js';

const EVER = 9,
  BREAST = 1.32, // the height cloth falls from,
  SEAT = 0.92, //   and the one it falls past
  NECK = { from: 1.37, z: -0.012, round: 0.068, behind: 0.054, nape: 1.526, rises: 0.1 }, // how low the neck's line can be, the middle of the neck there, how
  //   far round it the line runs, nearer `behind` where a slim back would be cut into below the neck, and how high it is at the most beside the neck, a little higher behind: at the foot of the neck, clear of the hair
  WRIST = 0.628,
  CUFF_BUTTONS = [
    [0.014, -0.03],
    [0.04, -0.03],
  ], // how far above the end of a sleeve each of a cuff's buttons is, and how far behind the arm's middle
  PRESSED = 0.045, // so far beside a crisp opening the cloth is still held by its strip (metres)
  UPPER = 0.13, // how far down the arm a sleeve is widest
  TUCKED = 0.95, // a hem above this is tucked in
  FLANKS = 0.5, // metres to a metre a top comes in under the fullest place at its sides and behind: a belly holds it out before, and it goes in to the hips
  // cloth that spans both thighs goes with the two of them, and little with a calf unless it reaches down it
  strides = hem => ({ knees: lerp(0.25, 0.9, sstep(0.45, 0.25, hem)), between: 0.95 }),
  SHORT = { ends: [0.7, 0.86], lies: 0.6 }; // the heights of a hem between which a top comes to lie on the seat of who sits, and how firmly

const sleeved = (x, y, fem) => armShare(x, y, fem) > 0.5;

/** How far under a neck's line a point is: the line runs round the neck, `deep` lower before, `loose` further out. */
function neckOf({ deep = 0, loose = 0 }) {
  return (x, y, z) => {
    if (y < NECK.from) return EVER;
    const before = sstep(-0.01, 0.05, z),
      behind = sstep(-0.03, -0.065, z),
      round = lerp(NECK.round + loose, NECK.behind, behind);
    return Math.min(Math.hypot(x, z - NECK.z) - round - deep * before, NECK.nape - NECK.rises * z - 0.5 * loose - y);
  };
}

/**
 * What covers the trunk and the arms.
 * @param {object} o
 * @param {0|1} o.fem
 * @param {number} [o.hem=0.87] The height it ends at.
 * @param {number} [o.curved=0] How much higher it ends at its sides, metres: the round tails of a shirt.
 * @param {number} [o.lined=0] How far above its hem its inner side is drawn near by, metres: of a loose shirt, whose far side one sees into past
 *   the near one.
 * @param {number} [o.sleeve=WRIST] How far down the arm its sleeves reach; 0 for none.
 * @param {object} [o.neck] How `deep` its neck is before and how `loose` all round, metres.
 * @param {number} [o.wide=1.05] How many times the breast's girth it is there,
 * @param {number} [o.hips=1.05] the seat's at the seat,
 * @param {number} [o.flare=1] and how much wider again at a hem under it.
 * @param {number} [o.shape=0.2] How far it goes in and out with the body between them: 0 straight, 1 wholly.
 * @param {number} [o.arms=1.16] How many times the arm's girth its sleeves are under the armpit, and `mouth` at their ends: straight between the two.
 * @param {number[][]} [o.open] Open before: [height, half the opening] from the neck down; nothing where that is under 0.
 * @param {number} [o.lap=0] How far to the wearer's right of the middle that opening closes, metres: half the breadth of a strip of buttonholes that lies over
 *   the other side, 0.016 a shirt's. At 0 it closes in the middle.
 * @param {number} [o.crisp=0] How firmly the edges of that opening and of the neck keep the line they are cut in, 0 to 1: at 0 the opening gapes as
 *   soft cloth does, near 1 it is as straight as a pressed strip of buttonholes keeps it.
 * @param {number} [o.drawn=0] How firmly its hem and its cuffs are drawn in, as ribbing is.
 * @param {number} [o.waisted=0] How firmly it is held at the waist.
 * @param {number} [o.deep=0.012] How deep the folds are it falls in, metres.
 * @param {number} [o.lean] How far it comes in again under the fullest place, metres to a metre (cloth-hangs.js); by its shape if it does not say.
 * @param {number} [o.flanks] The same at its sides and behind.
 * @param {number} [o.pressed=0] How far its trunk keeps the form it is cut in, 0 to 1: a lined and padded jacket, which does not crumple at the waist. Its sleeves keep
 *   half as much.
 */
function top({
  fem,
  hem = 0.87,
  curved = 0,
  sleeve = WRIST,
  neck = {},
  wide = 1.05,
  hips = 1.05,
  flare = 1,
  shape = 0.1,
  arms = 1.16,
  mouth = arms,
  long = 1,
  open = null,
  crisp = 0,
  lap = 0,
  drawn = 0,
  waisted = 0,
  deep = 0.012,
  lean = lerp(0.1, 0.5, shape),
  flanks = Math.max(lean, FLANKS),
  pressed = 0,
  ...how
}) {
  // what follows the body is cut on it, and what hangs from the breast on a form that does so
  const tucked = hem > TUCKED,
    form = shape > 0.5 ? 'gown' : 'straight',
    gap = open && gapOf(open),
    lapped = gap && lap ? lappedOpening(open, lap) : null,
    under = neckOf(neck),
    breast = wide * trunkGirth(BREAST, fem, form),
    seat_ = hips * trunkGirth(SEAT, fem, form);
  const straight = y => lerp(breast, seat_, sstep(BREAST, SEAT + 0.06, y)) * (hem < SEAT ? lerp(1, flare, sstep(SEAT + 0.04, hem, y)) : 1);
  // a sleeve runs straight from under the arm to its end, past the hollow of the elbow
  const upper = arms * armGirth(UPPER, fem),
    end = Math.max(sleeve, UPPER + 0.05),
    cuff = mouth * armGirth(end, fem),
    sleeveWide = s =>
      s < UPPER
        ? lerp(1.04, arms, sstep(0, UPPER, s))
        : Math.max(1.05, lerp(upper, cuff, Math.min(1, (s - UPPER) / (end - UPPER))) / armGirth(s, fem));
  const within = (x, y, z, beside) => {
      const arm = armShare(x, y, fem),
        end = sleeve ? (arm > 0.5 ? sleeve - downArm(x, y, fem) : EVER) : (0.4 - arm) * 0.1;
      return Math.min(
        y - hem - curved * sstep(0.06, 0.17, Math.abs(x)),
        end,
        gap && z > -0.02 && arm < 0.5 ? beside(x, y) : EVER,
        under(x, y, z),
      );
    },
    besideGap = (x, y) => {
      const half = gap(y);
      return half > 0 ? Math.abs(x) - half : EVER;
    };
  return {
    form,
    neck: under,
    keep: (x, y, z) => within(x, y, z, lapped?.outside ?? besideGap),
    // where its edges are drawn, which a strip's goes on beneath the opening
    ...(lapped && {
      edge: (x, y, z) => within(x, y, z, (...at) => (lapped.strip(...at) < 0 && y - hem < 0.03 ? EVER : lapped.strip(...at))),
    }),
    ease: (x, y) => {
      if (sleeved(x, y, fem)) return [sleeveWide(downArm(x, y, fem)), long, 1];
      const own = trunkGirth(y, fem, form),
        body = (lerp(wide, hips, sstep(BREAST, SEAT, y)) * trunkGirth(y, fem)) / own;
      // over the shoulders it lies as it is sewn, without fullness
      if (y > BREAST) return [lerp(wide, 1.005, sstep(BREAST, 1.43, y)), 1, 0];
      const hangs = Math.max(form === 'gown' ? 1.01 : 0.7, lerp(straight(y) / own, body, shape));
      // tucked in, it is close to the waist and falls over the band in a little fullness
      return [tucked ? lerp((1.02 * trunkGirth(y, fem)) / own, hangs, sstep(1.085, 1.2, y)) : hangs, 1, 0];
    },
    girt: (x, y) => {
      if (sleeved(x, y, fem)) return sleeve ? drawn * sstep(0.05, 0.02, sleeve - downArm(x, y, fem)) : 0;
      if (tucked) return 0.9 * sstep(1.1, 1.06, y);
      return Math.max(drawn * sstep(0.055, 0.025, y - hem), waisted * sstep(0.03, 0.015, Math.abs(y - BELT_AT)));
    },
    ...(crisp && {
      held: (x, y, z) =>
        armShare(x, y, fem) > 0.3
          ? 0
          : crisp *
            Math.max(
              gap && z > 0
                ? sstep(
                    PRESSED,
                    0.012,
                    lapped ? Math.min(lapped.outside(x, y), Math.abs(lapped.strip(x, y))) : Math.abs(x) - Math.max(0, gap(y)),
                  ) * sstep(shutAt(open) - 0.05, shutAt(open), y)
                : 0,
              sstep(PRESSED, 0.008, under(x, y, z)),
            ),
    }),
    neat: crisp ? 4 : 24,
    thick: 0.0045,
    stiff: 0.2,
    folds: 0.5,
    stands: tucked ? 0.09 : 0.12,
    hangs: { lean, flanks, deep, share: y => hangsAt(y, hem, tucked ? 1 : Math.min(1, drawn * 1.6)) },
    strides: { ...strides(hem), lies: SHORT.lies * sstep(...SHORT.ends, hem) },
    room: 0.008,
    ...(pressed && { held: (x, y) => (sleeved(x, y, fem) ? 0.5 : 1) * pressed }),
    ...how,
  };
}

/**
 * Trousers that fall straight over the shoe, cut on legs that do so already (body-form.js, `legs`).
 * @param {object} o
 * @param {number} [o.hem=0.03] The height they end at.
 * @param {number} [o.wide=1.02] How many times as wide as plain trousers they are at the thigh, `knee` at the knee and `ankle` at the hem.
 * @param {number} [o.rise=1.035] How high they are worn.
 * @param {number} [o.heel] How far behind the leg's middle their back is led over the heel of a shoe, metres (0.09 for those of today); without it they fall as they are cut.
 * @param {number} [o.breaks=0] How much of a break they have over the shoe, 0 to 1: the fold cloth lies in that is a little longer than the leg, and its hem drawn in under that.
 * @param {number} [o.taut=0] How far they keep the form they are cut in all the way down, 0 to 1: pressed cloth, which does not gather at the knee.
 */
function trousers({ fem, hem = 0.03, wide = 1.02, knee = 1, ankle = 1, rise = 1.035, long = 1.004, taut = 0, breaks = 0, ...how }) {
  const bump = (y, at, wide) => Math.exp(-(((y - at) / wide) ** 2)),
    broken = y =>
      1 +
      breaks * (-0.07 * bump(y, 0.015, 0.05) + 0.06 * bump(y, 0.125, 0.026) - 0.075 * bump(y, 0.178, 0.022) + 0.025 * bump(y, 0.23, 0.028));
  return {
    form: 'legs',
    keep: (x, y, z) => Math.min(y - hem - 0.034 * sstep(-0.03, 0.045, z), rise - y, armShare(x, y, fem) > 0.02 ? -1 : EVER),
    ease: (x, y) => [
      y > 0.8
        ? lerp(1.015, wide, sstep(0.98, 0.8, y))
        : y > 0.5
          ? lerp(wide, knee, sstep(0.76, 0.52, y))
          : lerp(knee, ankle, sstep(0.48, 0.12, y)) * broken(y),
      y < 0.52 ? long : 1.002,
      0,
    ],
    girt: (x, y) => 0.9 * sstep(rise - 0.045, rise - 0.02, y),
    // sewn to a band above, and what is under it at the ankle is a shoe and no foot
    held: (x, y) => Math.max(taut, 0.6 * sstep(rise - 0.05, rise - 0.02, y), 0.1 * sstep(0.62, 0.4, y) + 0.2 * sstep(0.2, 0.1, y)),
    neat: 24,
    thick: 0.0035,
    stiff: 0.25,
    folds: 0.9,
    ...how,
  };
}

/** A skirt from the waist: straight, or as wide again at its hem as `flare` says. */
function skirt({ fem, hem = 0.56, hips = 1.04, flare = 1.1, rise = 1.07, ...how }) {
  const seat_ = hips * trunkGirth(SEAT, fem);
  return {
    form: 'gown',
    keep: (x, y) => Math.min(y - hem, rise - y, armShare(x, y, fem) > 0.02 ? -1 : EVER),
    ease: (x, y) => {
      const own = trunkGirth(y, fem);
      if (y > SEAT) return [lerp(hips, 0.94, sstep(SEAT + 0.03, rise - 0.03, y)), 1, 0];
      return [Math.max(1.01, (seat_ / own) * lerp(1, flare, sstep(SEAT, hem, y))), 1, 0];
    },
    girt: (x, y) => 0.9 * sstep(rise - 0.04, rise - 0.015, y),
    held: (x, y) => 0.6 * sstep(rise - 0.05, rise - 0.02, y),
    strides: { ...strides(hem), lies: SHORT.lies },
    neat: 24,
    thick: 0.0035,
    stiff: 0.18,
    folds: 0.6,
    ...how,
  };
}

// The point of a garment nearest to a place before the breast, on the sculpted body.
function pointAt({ base }, x, y) {
  let [best, least] = [-1, Infinity];
  for (let i = 0; i < base.length / 3; i++) {
    if (base[i * 3 + 2] < 0) continue;
    const off = (base[i * 3] - x) ** 2 + (base[i * 3 + 1] - y) ** 2;
    if (off < least) [best, least] = [i, off];
  }
  return best;
}

// One button on its seat, marked as such for the material.
function buttonOn({ body }, on, colour, radius) {
  const first = body.count / 3;
  knob(body, on, {
    radius,
    high: 0.0024,
    sides: 8,
    rings: [
      [1, 0, 0.9, 0.6],
      [0.92, 0.9, 0.3, 1.05],
    ],
    colour: C(colour),
  });
  const count = body.count / 3 - first;
  body.stitch(
    first,
    new Int16Array(count * 4).fill(32000),
    Uint8Array.from({ length: count * 4 }, (_, k) => (k % 4 === 1 ? PART.button : 0)),
  );
}

// Buttons at heights down the front, `x` to one side.
function buttons({ body, made, build, bones, far }, heights, x, colour, radius = 0.0062) {
  if (far) return;
  for (const y of heights) {
    const i = pointAt(made, x, y);
    if (i < 0) continue;
    const on = seat(made, build, bones, i);
    // from the cloth's nearest point to the very place, along the cloth
    const [dx, dy] = [x - made.base[i * 3], y - made.base[i * 3 + 1]],
      dz = -(on.n[0] * dx + on.n[1] * dy) / Math.max(0.3, on.n[2]);
    on.p = [on.p[0] + dx, on.p[1] + dy, on.p[2] + dz];
    buttonOn({ body }, on, colour, radius);
  }
}
// The two buttons of a cuff, on the little finger's side of each wrist, where a sleeve reaches that far.
function cuffButtons(on, colour) {
  const { made, clothing } = on,
    { fem } = on.build,
    ends = clothing.sleeve ?? WRIST;
  if (on.far || ends < 0.5) return;
  for (const side of [-1, 1])
    for (const [up, back] of CUFF_BUTTONS) {
      let [best, least] = [-1, Infinity];
      for (let i = 0; i < made.base.length / 3; i++) {
        const [x, y, z] = [made.base[i * 3], made.base[i * 3 + 1], made.base[i * 3 + 2]];
        if (x * side <= 0 || !sleeved(x, y, fem)) continue;
        const off = (downArm(x, y, fem) - ends + up) ** 2 + 0.4 * (z - back) ** 2 - 0.02 * x * side;
        if (off < least) [best, least] = [i, off];
      }
      if (best >= 0) buttonOn(on, seat(made, on.build, on.bones, best), colour, 0.0052);
    }
}
// What is worn over a waist and closed there: the band under it would only show as a ridge.
const HIDES_WAIST = new Set(['crew tee', 'jersey', 'hoodie', 'buttoned shirt', 'blazer', 'long coat', 'jacket', 'dress']);

// The band trousers and skirts are held by, taut over what is tucked into them, or the belt through it.
function waistband({ body, wearer, clothing, far, colour, over }, rise) {
  if (over.some(({ cut, hem }) => HIDES_WAIST.has(cut) && (hem ?? 0) < 1)) return;
  const belt = clothing.belt !== undefined;
  layStrap(
    body,
    wearer,
    {
      at: [0, (clothing.rise ?? rise) - 0.02, 0],
      tilt: [0, 1, 0],
      wide: belt ? 0.034 : 0.04,
      thick: belt ? 0.005 : 0.0035,
      colour: belt ? C(clothing.belt) : colour,
      tag: garmentTag(0.1, belt ? KIND.leather : (KIND[clothing.cloth] ?? KIND.linen)),
    },
    far,
  );
}
const down = (from, to, step) => Array.from({ length: Math.max(0, Math.floor((from - to) / step) + 1) }, (_, i) => from - i * step);

const PEAKS = u => 0.02 * Math.max(0, 1 - Math.abs(u - 0.3) / 0.24) + 0.015 * Math.max(0, 1 - Math.abs(u - 0.72) / 0.22); // of a handkerchief
const LAPELLED = to => [
  [1.47, 0.058],
  [to, 0.001],
  [to - 0.01, -0.01],
  [0.9, -0.01],
  [0.8, 0.012],
];
// A shirt with its top button undone, and a jacket whose zip is drawn most of the way: [height, half the opening].
const UNDONE = [
    [1.47, 0.027],
    [1.4, 0.001],
    [1.39, -0.01],
  ],
  UNZIPPED = [
    [1.47, 0.042],
    [1.33, 0.002],
    [1.32, -0.01],
  ],
  // a coat's collar goes round a scarf, flat on the shoulders
  roundScarf = ({ over }, how) => (over.some(({ cut }) => cut === 'scarf') ? { ...how, stand: how.stand * 0.4, close: 0.03 } : how),
  TAILORED = { stand: 0.028, falls: 0.045, point: 0.05, close: 0.017 };
const cutBytes = (bits, rib = 0, low = 0, ironed = false) => [bits, rib + (ironed ? IRONED : 0), Math.round(low * 100)];

/** The patterns, by the name a look's `wears` gives as `cut` (wardrobe.js, `PATTERNS`, has what a row means). */
export const GARMENTS_TODAY = Object.freeze({
  'crew tee': {
    cut: top,
    usual: { sleeve: 0.23, arms: 1.18, stiff: 0.26, wide: 1.09, hips: 1.02, hem: 0.89, neck: { loose: -0.005 } },
    cloth: 'linen',
    goes: 'gown',
    sewn: () => cutBytes(0, 20),
    trims: on => addCollar(on, 'rib', { cut: [SEWN.ribbed, PART.collar, 18, 0] }),
  },
  jersey: {
    cut: top,
    usual: {
      arms: 1.17,
      mouth: 1.13,
      wide: 1.07,
      hips: 1.02,
      drawn: 0.25,
      thick: 0.006,
      stiff: 0.32,
      hem: 0.905,
      long: 1,
      neck: { loose: -0.005 },
    },
    cloth: 'knit',
    goes: 'gown',
    sewn: () => cutBytes(SEWN.ribbed, 50),
    trims: on => addCollar(on, on.clothing.neckline ?? 'rib', { cut: [SEWN.ribbed, PART.collar, 60, 0] }),
  },
  hoodie: {
    cut: top,
    usual: {
      arms: 1.22,
      mouth: 1.17,
      wide: 1.09,
      hips: 1.03,
      drawn: 0.3,
      thick: 0.007,
      stiff: 0.34,
      hem: 0.9,
      long: 1.02,
      neck: { loose: 0.004 },
    },
    cloth: 'linen',
    goes: 'gown',
    sewn: () => cutBytes(SEWN.ribbed | SEWN.pockets, 55),
    trims: on => {
      addCollar(on, 'rib');
      addHoodDown(on);
    },
  },
  'buttoned shirt': {
    cut: top,
    usual: { arms: 1.14, mouth: 1.15, stiff: 0.32, hips: 1.02, hem: 0.875, neck: { loose: -0.004 }, open: UNDONE },
    cloth: 'linen',
    goes: 'gown',
    sewn: ({ hem, pocket, ironed, lap }) => cutBytes(SEWN.buttoned | (pocket ? SEWN.pockets : 0), 9, hem + (lap ? LAPS / 100 : 0), ironed),
    trims: on => {
      const { open = UNDONE, hem = 0.875, button = 0xe4e0d6, cuffs, collar, crisp, lap } = on.clothing,
        // (its strip stands where it was cut: the collar runs out to it, and keeps clear of the cloth that rises toward it)
        ends = open && crisp ? { open: neckOpens(on.made, on.piece.cut, on.build.fem), clear: 0.0028 } : {};
      addFoldedCollar(on, {
        ...(open ? { gap: gapOf(open), close: 0.009, spread: 0.7 } : { open: 0.02, close: 0.003 }),
        ...ends,
        ...collar,
      });
      buttons(on, down(open ? shutAt(open) - 0.035 : 1.42, hem + 0.05, 0.085), 0, button, 0.0052);
      // (the undone ones are on the side beneath, a little in from its edge)
      if (open && lap)
        for (const y of down(open[0][0] - 0.06, shutAt(open) + 0.02, 0.085)) buttons(on, [y], gapOf(open)(y) + lap * 1.2, button, 0.0052);
      if (cuffs) cuffButtons(on, button);
    },
  },
  blazer: {
    cut: top,
    usual: {
      arms: 1.16,
      mouth: 1.18,
      wide: 1.05,
      hips: 1.06,
      shape: 0.4,
      hem: 0.8,
      stiff: 0.6,
      thick: 0.006,
      folds: 0.15,
      sleeve: 0.612,
      lean: 0.16,
      deep: 0.004,
      open: LAPELLED(1.1),
    },
    cloth: 'wool',
    goes: 'gown',
    sewn: () => cutBytes(SEWN.lapped | SEWN.pockets, 12, 1.1),
    trims: on => {
      addFoldedCollar(
        on,
        roundScarf(on, { ...TAILORED, gap: gapOf(LAPELLED(1.1)), lapel: { to: 1.1, broad: 0.08 }, ...on.clothing.collar }),
      );
      const { button = 0x15130f, buttonsAt = [1.085, 0.985], flaps, square } = on.clothing;
      buttons(on, buttonsAt, 0.004, button, 0.009);
      if (flaps)
        for (const side of [-1, 1]) layPatch(on, { x: side * 0.12, y: 0.925, wide: 0.145, high: 0.052, tilt: 0.06, thick: 0.0042 });
      if (square === undefined) return;
      // the welt of the breast pocket, and the folded handkerchief that looks out of it
      layPatch(on, { x: -0.128, y: 1.287, wide: 0.098, high: 0.024, tilt: 0.12, thick: 0.003 });
      layPatch(on, { x: -0.128, y: 1.31, wide: 0.076, high: 0.026, tilt: 0.12, thick: 0.0045, top: PEAKS, colour: C(square) });
    },
  },
  'long coat': {
    cut: top,
    usual: {
      arms: 1.23,
      mouth: 1.23,
      wide: 1.1,
      hips: 1.1,
      flare: 1.06,
      shape: 0.2,
      hem: 0.5,
      stiff: 0.5,
      thick: 0.008,
      folds: 0.3,
      sleeve: 0.62,
      lean: 0.06,
      deep: 0.008,
      open: LAPELLED(1.16),
    },
    cloth: 'wool',
    goes: 'gown',
    sewn: ({ open }) => cutBytes(SEWN.lapped | SEWN.pockets, 14, open === false ? 1.42 : 1.16),
    trims: on => {
      // one that is closed to the throat
      if (on.clothing.open === false) {
        addFoldedCollar(on, roundScarf(on, { stand: 0.03, falls: 0.05, point: 0.075, close: 0.014 }));
        buttons(on, down(1.38, 0.86, 0.125), 0.004, on.clothing.button ?? 0x4a4238, 0.01);
        return;
      }
      addFoldedCollar(on, roundScarf(on, { ...TAILORED, close: 0.022, gap: gapOf(LAPELLED(1.16)), lapel: { to: 1.16, broad: 0.09 } }));
      buttons(on, [1.14, 1.0, 0.86], 0.004, on.clothing.button ?? 0x15130f, 0.011);
    },
  },
  // a short jacket that is zipped, to the throat or part of the way
  jacket: {
    cut: top,
    usual: {
      arms: 1.22,
      mouth: 1.16,
      wide: 1.1,
      hips: 1.04,
      drawn: 0.2,
      hem: 0.905,
      stiff: 0.5,
      thick: 0.008,
      folds: 0.3,
      long: 1.015,
      open: UNZIPPED,
    },
    cloth: 'linen',
    goes: 'gown',
    sewn: ({ quilted }) => cutBytes(SEWN.zipped | SEWN.pockets | (quilted ? SEWN.quilted : 0), 12, 0.905),
    trims: on =>
      addFoldedCollar(
        on,
        roundScarf(on, {
          ...(on.clothing.open === false ? { open: 0.04 } : { gap: gapOf(UNZIPPED) }),
          stand: 0.034,
          falls: 0.05,
          point: 0.062,
          spread: 0.3,
          close: 0.018,
        }),
      ),
  },
  dress: {
    cut: top,
    usual: {
      hem: 0.52,
      sleeve: 0.2,
      arms: 1.16,
      wide: 1.06,
      hips: 1.08,
      flare: 1.35,
      shape: 0.85,
      stiff: 0.14,
      folds: 0.8,
      neck: { deep: 0.028, loose: 0.012 },
    },
    cloth: 'linen',
    goes: 'gown',
    sewn: () => cutBytes(0, 12),
    trims: on => addCollar(on, 'rib'),
  },
  skirt: { cut: skirt, usual: {}, cloth: 'wool', goes: 'gown', sewn: () => cutBytes(0, 16) },
  trousers: {
    cut: trousers,
    usual: {},
    cloth: 'wool',
    goes: 'limbs',
    legged: true,
    sewn: () => cutBytes(SEWN.pockets, 0),
    lay: on => waistband(on, 1.035),
  },
  jeans: {
    cut: trousers,
    usual: { wide: 1, knee: 0.94, ankle: 0.92, stiff: 0.4 },
    cloth: 'denim',
    goes: 'limbs',
    legged: true,
    sewn: () => cutBytes(SEWN.jeans, 11),
    lay: on => waistband(on, 1.035),
  },
  // what of a foot is under a shoe is not drawn: a foot is broader than a shoe that fits
  shoes: { lay: addShoes, shod: true },
  ...Object.fromEntries(Object.entries({ ...BAGS_TODAY, ...SCARVES_TODAY }).map(([name, lay]) => [name, { lay, overAll: true }])),
});

/**
 * A list of kinds with the garments of today in it, over the world's own: `createFigureBuilder({ kinds: todaysGarments() })`.
 *
 * @param {import('../../runtime/kinds/kinds.js').KindList} [list] The world's own list, where a page has more than one world. A garment it tells of has its
 *   name before one of these.
 * @returns {import('../../runtime/kinds/kinds.js').KindList}
 */
export function todaysGarments(list) {
  const kinds = kindListOver(list);
  for (const [name, row] of Object.entries(GARMENTS_TODAY))
    if (!toldKind('garment', name, list)) defineKind('garment', name, row, { list: kinds });
  return kinds;
}
