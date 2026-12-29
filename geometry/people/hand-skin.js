/**
 * A hand's skin on a figure's body: the sculpted hand (hand-form.js) in its pose, on the bones of the arm it ends, in its owner's skin.
 * Everybody's hand is this one: a known person's, in living flesh beside their head's (person-flesh.js), and that of a body of the plain
 * kind (figure-hands.js), near by and far off.
 *
 * ```js
 * const depth = handLines({ age: 0.8, weather: 0.6 }); // 0 smooth to 1 deeply lined
 * ```
 *
 * @level part
 * @need what a hand looks like by age, weather and work
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { HAND_CHART } from '../../math/people/hand-chart.js';
import { FOREARM, FORE_L, FORE_R, HAND_L, HAND_R, SHOULDERS, UPPER_ARM } from '../bodies/figure-bones.js';
import { posedHand } from './hand-form.js';
import { ROUND, farOut, outAt } from './limb-end.js';

// Between which heights the hand takes on the form of the arm it ends, when that is bare; and in a sleeve, whose cuff lies over the wrist: so far over
// the cuff's end, over that much, and so far down at most, however long the sleeve is
const JOINED = { bare: [-0.666, -0.636], sleeved: { over: 0.003, within: 0.035, lowest: 0.671 } },
  BESIDE = 0.012, // how far below the bare one's a place no longer has any part in it, wherever a pose brings it
  ENDS = -0.631, // how high the hand goes that ends a bare arm
  UNDER = 0.003, // how far inside the arm's skin it lies further up
  OVER = 0.0015, // how far outside it a far hand does, whose arm is built coarsely and ends open
  DIPS = [0.0013, -0.626, -0.633], // how far a bare arm's own end goes in under the hand's skin, and between which heights, so that the two cross without a lip
  LIT = [-0.664, -0.638], // between which heights the hand comes to take its light as the round of the wrist does, like the arm it meets
  CUFFED = 0.9, //   and how much slimmer it is in a cuff
  STUB = [0.88, -0.618, -0.604], // and how much slimmer again toward its end up the sleeve, whose cloth may dip in there: between which heights that comes
  GIVES = 0.022; // half the way over which the wrist's skin passes from the forearm to the hand
/** The wrist's joint, down the arm: how high it lies in the arm's own frame, whose shoulder is at 0 (metres). */
const JOINT = -(UPPER_ARM + FOREARM);

/**
 * How much of the skin at a height goes with the hand and not with the forearm, as an arm's does (body-build.js): the wrist bends there.
 * @param {number} v - In the arm's frame.
 * @returns {number} 0 to 1.
 */
const wristShare = v => sstep(JOINT + GIVES, JOINT - GIVES, v);

// How much smaller the skin about a wrist is made, so that it is as broad as it should be once the skeleton has made the hand of a broad body
// larger: about the arm's middle, and along the arm from the wrist's joint.
const unlarged = (v, larger) => 1 / lerp(1, larger, wristShare(v));

/**
 * Moves a point of an arm's skin to where it has to be bound, so that the arm's end, which goes with the hand, is as broad as it was sculpted once
 * the skeleton has made a broad body's hand larger.
 * @param {number[]} point - In the bound figure; it is changed.
 * @param {number} sx - How far out the arm's middle is.
 * @param {number} larger - How many times a common hand's size the skeleton makes its owner's (figure-limbs.js, handSizeOf).
 * @param {boolean} [dips] - Whether its end goes in under the hand, as that of a finely built arm does; a coarse one ends over it.
 * @returns {number[]} `point`.
 */
function narrowedArm(point, sx, larger, dips = true) {
  const down = point[1] - SHOULDERS,
    middle = Math.sign(point[0]) * sx,
    round = Math.hypot(point[0] - middle, point[2]) || 1,
    less = unlarged(down, larger) * (dips ? 1 - (DIPS[0] * sstep(DIPS[1], DIPS[2], down)) / round : 1);
  point[0] = middle + (point[0] - middle) * less;
  point[1] = SHOULDERS + JOINT + (down - JOINT) * unlarged(down, larger);
  point[2] *= less;
  return point;
}

/**
 * What a person's hand is like. (How broadly its owner is built, the skeleton says, which makes the whole hand larger: figure-skeleton.js.)
 * @param {object} o
 * @param {boolean} [o.fem]
 * @param {number} [o.age] - 0 in youth to 1 in great age.
 * @param {boolean|number} [o.child] - Whether it is a child's, or how much of one it still has, 0 to 1.
 * @returns {import('./hand-form.js').HandKind}
 */
function handKind({ fem = false, age = 0, child = false }) {
  return {
    broad: lerp(fem ? 0.9 : 1, 1.05, +child),
    bony: lerp(clamp(age, 0, 1) - (fem ? 0.25 : 0), -1.3, +child),
  };
}

/**
 * How deep the lines of a hand lie and how far its veins stand out, by years, weather and build: hardly in a child, little in a young woman or
 * in who is full of flesh.
 * @param {object} o
 * @param {number} [o.age] - 0 in youth to 1 in great age.
 * @param {number} [o.weather] - How much their skin has seen of sun and wind, 0 to 1.
 * @param {boolean} [o.fem]
 * @param {number} [o.stout] - How broadly they are built, 1 for most.
 * @param {boolean} [o.child]
 * @returns {number} 0 to 1.
 */
function handLines({ age = 0, weather = 0, fem = false, stout = 1, child = false }) {
  if (child) return 0.05;
  const work = 0.75 * weather * (fem ? 0.55 : 1) * lerp(1, 0.6, sstep(1, 1.25, stout));
  return clamp(0.12 + 0.78 * Math.max(age, work), 0.05, 0.9);
}

/**
 * The form of an arm's skin about the wrist, by which way round it is.
 * @param {{ at: ArrayLike<number>, normal: ArrayLike<number>, bones: number[][] }} skin - Of the bound figure, with the bones each point follows.
 * @param {number} s - The arm's side, -1 or 1.
 * @param {number} sx - How far out its middle is.
 * @returns {?Float64Array} How far out it is, from the palm's side round toward the thumb; null where there is no skin there.
 */
function wristOf({ at, bones }, s, sx) {
  const fore = s < 0 ? FORE_L : FORE_R, // (a bare thigh is as near to a slim arm's middle as the arm's own far side)
    sum = new Float64Array(ROUND),
    count = new Uint16Array(ROUND);
  for (let i = 0; i < at.length; i += 3) {
    const v = at[i + 1] - SHOULDERS,
      u = -s * at[i] + sx;
    if (v < -0.645 || v > -0.618 || Math.abs(u) > 0.05 || !bones[i / 3].includes(fore)) continue;
    const place = Math.floor(((Math.atan2(at[i + 2], u) / (2 * Math.PI) + 1) % 1) * ROUND);
    sum[place] += Math.hypot(u, at[i + 2]);
    count[place]++;
  }
  const known = count.reduce((n, c) => n + (c ? 1 : 0), 0);
  if (known < ROUND / 4) return null;
  // the places nothing was found at take on what those beside them have
  return Float64Array.from({ length: ROUND }, (_, k) => {
    let [far, shares] = [0, 0];
    for (let n = 0; n < ROUND; n++) {
      if (!count[n]) continue;
      const off = Math.min((n - k + ROUND) % ROUND, (k - n + ROUND) % ROUND),
        share = Math.exp(-(off * off) / 1.5);
      far += (sum[n] / count[n]) * share;
      shares += share;
    }
    return far / shares;
  });
}

// Where the hand of an arm whose sleeve ends so far down it takes on the arm's form.
function inCuff(down) {
  const { over, within, lowest } = JOINED.sleeved,
    to = -clamp(down - over, -JOINED.bare[1], lowest);
  return [to - within, to];
}

/**
 * A hand's skin in its pose, joined to the arm it ends, in the arm's frame: u toward the palm's way, v up the arm from the shoulder, z toward
 * the thumb (hand-bones.js).
 * @param {object} of - Which hand it is (motion/people/figure-fingers.js, handOf).
 * @param {object} hand
 * @param {number} hand.palm - The bone it hangs on.
 * @param {number} [hand.first] - The first of its fingers' bones, where they have any.
 * @param {?number} [hand.fore] - The arm's bone, which the skin above the wrist follows; without one it all goes with the palm.
 * @param {object} hand.pose - One of figure-fingers.js's.
 * @param {object} o
 * @param {'close'|'few'|'near'|'crowd'|'far'|'light'} o.fineness
 * @param {import('./hand-form.js').HandKind} [o.kind]
 * @param {?Float64Array} [o.wrist] - The form of the arm it ends (wristOf).
 * @param {number} [o.tapers] - How much that arm narrows toward the hand, metres a metre.
 * @param {?number} [o.sleeved] - Of an arm in a sleeve, how far down it that ends (metres from the shoulder).
 * @param {number} [o.ends] - The height (metres, below nought) above which a sleeve hides the hand, and nothing of it is made.
 * @param {number} [o.larger] - How many times a common hand's size its skeleton makes the whole hand, from the wrist on, and the arm not.
 * @param {number} [o.scale] - How many times larger the whole of this skin is drawn, which the arm it is fitted to already is.
 * @returns {object} Its arrays: `at`, `normal`, `index`, `bones`, `rest`, `facing` (the way out as sculpted, whose first number is how far it faces the palm's way), `chart`, `flush`, `nails`.
 */
function handSkin(
  of,
  { palm, first, fore = null, pose },
  { fineness, kind, wrist = null, tapers = 0, sleeved = null, ends = sleeved ? Infinity : ENDS, larger = 1, scale = 1 },
) {
  const under = fineness === 'far' || fineness === 'light' ? -OVER : UNDER,
    [from, to] = sleeved ? inCuff(sleeved) : JOINED.bare,
    made = posedHand(of, pose, fineness, kind),
    // the normals: those of the hand, and toward the arm those of the wrist's round
    lit = (list, at) => {
      if (!wrist || sleeved) return list;
      for (let i = 0; i < list.length; i += 3) {
        const share = sstep(LIT[0], LIT[1], at[i + 1]);
        if (!share) continue;
        const [u, z] = outAt(wrist, at[i], at[i + 2]),
          mixed = [u, -tapers, z].map((v, k) => lerp(list[i + k], v, share)),
          size = Math.hypot(...mixed) || 1;
        mixed.forEach((v, k) => (list[i + k] = v / size));
      }
      return list;
    },
    // how much a place takes on the arm's form: what a pose has brought up beside the wrist, as a thumb held out to the side, is no part of
    // it. (A cuff's stretch goes down over the ball of the thumb, which comes out of it with the thumb.)
    joinedAt = (v, was) => (sleeved ? sstep(from, to, Math.min(v, was)) : sstep(from, to, v) * sstep(from - BESIDE, from, was)),
    joinedOn = (list, rest) => {
      if (!wrist) return list;
      for (let i = 0; i < list.length; i += 3) {
        const [u, v, z] = [list[i], list[i + 1], list[i + 2]],
          joined = joinedAt(v, rest[i + 1]);
        if (!joined) continue;
        const own = Math.hypot(u, z) || 1,
          arm = farOut(wrist, u, z),
          size = lerp(
            1,
            (sleeved ? arm * CUFFED * lerp(1, STUB[0], sstep(STUB[1], STUB[2], v)) : arm - under * sstep(-0.637, -0.624, v)) / own,
            joined,
          ),
          less = lerp(1, (fore === null ? 1 / larger : unlarged(v, larger)) / scale, joined);
        list[i] = u * (size * less);
        list[i + 1] = JOINT + (v - JOINT) * less;
        list[i + 2] = z * (size * less);
      }
      return list;
    },
    // a bare arm ends just within the hand: what of the hand goes further up it would show where the wrist bends
    seen = index => {
      if (!wrist || ends === Infinity) return Array.from(index);
      const out = [];
      for (let t = 0; t < index.length; t += 3)
        if ([0, 1, 2].some(k => made.rest[index[t + k] * 3 + 1] < ends)) out.push(index[t], index[t + 1], index[t + 2]);
      return out;
    },
    on = bone => (bone < 0 || first === undefined ? palm : first + bone),
    follow = (list, i) => {
      const v = made.rest[i * 3 + 1],
        own = fore === null ? 1 : wristShare(v);
      if (own < 1) return own > 0 ? [palm, own, fore, 1 - own] : [fore, 1];
      const out = [];
      for (let n = 0; n < list.length; n += 2) {
        const bone = on(list[n]),
          k = out.indexOf(bone);
        if (k >= 0 && k % 2 === 0) out[k + 1] += list[n + 1];
        else out.push(bone, list[n + 1]);
      }
      return out;
    },
    normal = lit(made.normal, made.at); // (by where it was sculpted, so before it is moved)
  return {
    at: joinedOn(made.at, made.rest),
    normal,
    index: seen(made.index),
    rest: made.rest,
    facing: made.facing,
    chart: made.chart,
    flush: made.flush,
    bones: made.shares.map(follow),
    nails: made.nails.map(nail => ({
      at: nail.at,
      normal: nail.normal,
      index: Array.from(nail.index),
      bones: [on(nail.bone), 1],
    })),
  };
}

/**
 * Turns the triangles of a mesh round, as they have to be in its mirror's picture.
 * @param {number[]} index - It is changed.
 * @returns {number[]} `index`.
 */
function turnedRound(index) {
  for (let t = 0; t < index.length; t += 3) [index[t + 1], index[t + 2]] = [index[t + 2], index[t + 1]];
  return index;
}

/**
 * One hand's mesh in the bound figure: mirrored for the left, its fingers' bones by their numbers in the skeleton.
 * @param {object} of - Which hand it is (motion/people/figure-fingers.js, handOf).
 * @param {object} hand
 * @param {-1|1} hand.s - Which arm of the figure it ends: -1 the bones called left, 1 those called right.
 * @param {number} hand.palm - The bone that moves it.
 * @param {number} [hand.first] - The first of its fingers' bones, where they have any.
 * @param {object} hand.pose - How its fingers lie (motion/people/figure-fingers.js).
 * @param {object} o - As handSkin takes it, and `sx`, how far out the arm hangs.
 * @returns {object} As handSkin gives it.
 */
function placedHand(of, { s: side, palm, first, pose }, { sx, ...o }) {
  // (the fingers about a thing that is put away are on a bone of their own, which nothing above the wrist follows)
  const fore = palm === HAND_L || palm === HAND_R ? (side < 0 ? FORE_L : FORE_R) : null,
    made = handSkin(of, { palm, first, fore, pose }, o);
  for (const { at, normal, index } of [made, ...made.nails]) {
    for (let i = 0; i < at.length; i += 3) {
      at[i] = side * (sx - at[i]);
      at[i + 1] += SHOULDERS;
      normal[i] *= -side;
    }
    if (side > 0) turnedRound(index);
  }
  return made;
}

/** Where a hand's places in its chart begin among the four whole numbers of a point of flesh, which side of it is how far on, and the steps to a millimetre. */
const CHART_CODE = { from: 4000, side: 4000, fine: 16 };
/**
 * A point's place in the chart as the flesh's material reads it (rendering/materials/person-skin.js).
 * @param {Float32Array} chart
 * @param {number} i
 * @returns {[number, number]}
 */
const chartCode = (chart, i) => [
  CHART_CODE.from + chart[i * 3 + 2] * CHART_CODE.side + (chart[i * 3] - HAND_CHART.left) * CHART_CODE.fine,
  chart[i * 3 + 1] * CHART_CODE.fine,
];

export { CHART_CODE, JOINT, chartCode, handKind, handLines, handSkin, narrowedArm, placedHand, turnedRound, wristOf, wristShare };
