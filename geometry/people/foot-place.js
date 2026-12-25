/**
 * The sculpted foot (foot-form.js) as one person's: of its size and breadth, on its side, its toes bent, its end in the form of the leg above.
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { unit } from '../../math/numbers/vectors.js';
import { ANKLE, footForm } from './foot-form.js';
import { handColour } from './limb-colour.js';
import { farOut, outAt } from './limb-end.js';

/** The shin where the foot is cut from it: how broad and how deep (metres, of a grown man's). */
const SHIN = { wide: 0.063, deep: 0.083 };
const MIDDLE = -0.004, // how far before the shin's line the middle of that is
  JOINED = 0.055, // over how much of its height under the cut it takes on the form of the leg above
  LIT = 0.035, // and over how much of it the leg's light
  BALL = { up: 0.014, on: 0.13, eases: 0.012 }, // where the toes bend
  FLAT = 0.25; // how much of its breadth a heavy foot gains in height

const highOf = broad => 1 + (broad - 1) * FLAT;
// How far a place is bent with the toes.
const bent = z => sstep(BALL.on - BALL.eases, BALL.on + BALL.eases, z);

/**
 * How high over the ground a foot's ankle is, where the leg's end takes over.
 *
 * @param {number} size Times a grown man's.
 * @param {number} broad How broad it is for its length, times a middling one.
 * @returns {number} Metres.
 */
const ankleHeight = (size, broad) => ANKLE * size * highOf(broad);

/**
 * How much of the skin at a place of the sculpted foot goes with the shin, and with the toes.
 *
 * @param {number[]} rest The place: x, y and z, metres.
 * @returns {number[]} Two shares; the rest is the foot's.
 */
const footShares = ([, y, z]) => [sstep(ANKLE - JOINED, ANKLE, y), bent(z)];

/**
 * A foot's skin, from its ankle at nought.
 *
 * @param {object} o
 * @param {number} o.toes How many it has.
 * @param {0 | 1 | 2} o.detail
 * @param {1 | -1} o.way Which way along x its great toe is.
 * @param {number} o.size Times a grown man's.
 * @param {number} o.broad How broad it is for its length, times a middling one.
 * @param {number} [o.bend] How far its toes are lifted, radians.
 * @param {?ArrayLike<number>} [o.round] The form of the leg's end (limb-end.js), from the great toe's side round toward the toes: then the
 *   middle of its own end is over the ankle, and not a little behind it.
 * @returns {object} `at`, `normal` and `index`; `rest`, where each point is on the sculpted foot, and `flush`, how red it is; `nails`, each with the
 *   first three; `lines`, the sculpted toes'; and `placed`, which brings a place of the sculpted foot to where it is on this one.
 */
function placedFoot({ toes, detail, way, size, broad, bend = 0, round = null }) {
  const form = footForm(toes, detail),
    high = highOf(broad),
    turned = z => {
      const turn = bend * bent(z);
      return [Math.cos(turn), Math.sin(turn)];
    },
    placed = ([x, y, z]) => {
      const [cos, sin] = turned(z),
        [up, on] = [y - BALL.up, z - BALL.on];
      let [across, along] = [x * size * broad, (bend ? BALL.on + on * cos - up * sin : z) * size];
      if (round) {
        along -= MIDDLE * size;
        const joined = sstep(ANKLE - JOINED, ANKLE, y),
          grown = joined && lerp(1, farOut(round, across, along) / (Math.hypot(across, along) || 1), joined);
        if (joined) [across, along] = [across * grown, along * grown];
      }
      return [way * across, ((bend ? BALL.up + up * cos + on * sin : y) - ANKLE) * size * high, along];
    },
    faced = ([x, y, z], [, , on]) => {
      const [cos, sin] = turned(on);
      return unit([(way * x) / broad, (y * cos + z * sin) / high, z * cos - y * sin]);
    },
    // toward the leg it takes its light as the leg's round does
    lit = (facing, [x, , z], [, y]) => {
      const share = round && sstep(ANKLE - LIT, ANKLE, y);
      if (!share) return facing;
      const [across, along] = outAt(round, way * x, z);
      return unit([way * across, 0, along].map((v, k) => lerp(facing[k], v, share)));
    },
    row = (list, i) => [list[i * 3], list[i * 3 + 1], list[i * 3 + 2]],
    // a left foot is the right one's mirror image, so its triangles go round the other way
    own = ({ at, normal, index }) => {
      const out = { at: new Float64Array(at.length), normal: new Float64Array(at.length), index: Uint32Array.from(index) };
      for (let i = 0; i < at.length / 3; i++) {
        const rest = row(at, i);
        const point = placed(rest);
        out.at.set(point, i * 3);
        out.normal.set(lit(faced(row(normal, i), rest), point, rest), i * 3);
      }
      if (way < 0) for (let t = 0; t < index.length; t += 3) [out.index[t + 1], out.index[t + 2]] = [index[t + 2], index[t + 1]];
      return out;
    };
  return { ...own(form), rest: form.at, facing: form.normal, flush: form.flush, nails: form.nails.map(own), lines: form.lines, placed };
}

/**
 * The colour of a foot's skin at one of its points: redder where it is pressed, paler under it.
 *
 * @param {number[]} skin Its owner's.
 * @param {object} made `placedFoot`'s.
 * @param {number} i The point.
 * @param {number[]} out
 * @returns {number[]} `out`.
 */
const footColour = (skin, made, i, out) =>
  handColour(skin, made.flush[i], lerp(-1, -made.facing[i * 3 + 1], sstep(0.03, 0.005, made.rest[i * 3 + 1])), -1, out);

export { SHIN, ankleHeight, footColour, footShares, placedFoot };
