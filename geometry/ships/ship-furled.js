/**
 * A vessel's canvas when it is not set: gathered in folds along its yard and tied there with gaskets, or what is left of a sail that has
 * been torn and has rotted where it hung. Used by the rig (ship-rig.js, ship-lateen.js). Bow to -z.
 *
 * @level part
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { createHash } from '../../math/numbers/random.js';
import { TAU, clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { CLOTH_HOLD, clothTag, sailTag } from '../cloth/cloth-tags.js';
import { sampleSurface as surf } from '../shapes/sampled-surface.js';
import { hangRope, sweepRound } from './ship-ropes.js';
import { CLOTH, HEMP } from './ship-sails.js';

const GASKET_GAP = 0.95, // metres between the ties round a furled sail
  FOLD_ROWS = 3, // the rings it is drawn in between one tie and the next
  FOLD_SIDES = 11, // the places round it
  YARD_TOP = 0.13, // metres over a yard's middle its furled sail lies
  TORN_ROWS = 7, // the rows a torn cloth is drawn in
  TORN_THREADS = 2, // and the pieces across it
  FAR_CLOTHS = 3; // cloths to one strip of a torn sail seen from afar

/**
 * Makes the builders of furled and torn canvas, with the seeded hash that lays its folds and tears it.
 *
 * @param {object} [options]
 * @param {(x: number, y: number, salt: number) => number} [options.hash] - A seeded hash to [0, 1), as `createHash(seed)` makes.
 * @returns {{ bundled: Function, furledSquare: Function, tornSail: Function }} Each below.
 */
export function createFurledSails({ hash = createHash() } = {}) {
  // A value that wanders smoothly along x, 0 to 1, a new one at each whole number.
  const wander = (x, seed, salt) => {
    const from = Math.floor(x);
    return lerp(hash(from, seed, salt), hash(from + 1, seed, salt), sstep(0, 1, x - from));
  };

  /**
   * A sail gathered up along a spar: thickest at its bunt, thin where it runs out, its folds running lengthwise and never quite straight,
   * drawn in at each gasket and hanging a little between them.
   * @param {object} roll - The builder of furled canvas.
   * @param {number[]} from - One end of the roll, metres.
   * @param {number[]} to - The other.
   * @param {object} shape
   * @param {number[]} shape.girth - Its radius at its bunt and at its ends, metres.
   * @param {number} [shape.bunt=0.5] - The share of the way from `from` to `to` where it is thickest.
   * @param {number[]} shape.tone - Linear.
   * @param {number} [shape.seat] - How far under its middle that of the spar it lies on is, metres: its under side goes down to there
   *   without folds, for one that is folded comes out through the spar in jags. Without it, it hangs free.
   * @param {boolean} [shape.far] - The light roll seen from afar.
   */
  function bundled(roll, from, to, { girth: [thick, thin], bunt = 0.5, tone, seat, far }) {
    const run = [to[0] - from[0], to[1] - from[1], to[2] - from[2]],
      length = Math.hypot(...run),
      seed = Math.round(length * 10),
      ties = Math.max(3, Math.round(length / GASKET_GAP)),
      point = t => [from[0] + run[0] * t, from[1] + run[1] * t, from[2] + run[2] * t],
      girthAt = t => lerp(thick, thin, Math.pow(Math.min(1, Math.abs(t - bunt) / Math.max(bunt, 1 - bunt)), 0.75));
    if (far) return void sweepRound(roll, [0, 0.5, 1].map(point), share => girthAt(share) * 0.72, tone, { sides: 5 });
    // level, across the spar, and up: the two ways its rings are drawn in
    const level = Math.hypot(run[0], run[2]) || 1,
      side = [-run[2] / level, 0, run[0] / level],
      up = [(-run[0] * run[1]) / (level * length), level / length, (-run[2] * run[1]) / (level * length)],
      // how far a fold stands out there, -1 in a crease to 1 on a ridge
      fold = (turn, along) =>
        0.62 * Math.sin(turn * 3 + 5 * wander(along * 0.7, seed, 233)) + 0.38 * Math.sin(turn * 5 - 7 * wander(along * 0.9, seed, 234));
    surf(
      roll,
      FOLD_SIDES,
      ties * FOLD_ROWS,
      (u, v) => {
        const turn = u * TAU,
          along = v * ties,
          loose = Math.pow(Math.sin(Math.PI * (along % 1)), 0.6) * (0.55 + 0.45 * hash(Math.floor(along), seed, 235)),
          under = Math.max(0, -Math.cos(turn)),
          folded = seat === undefined ? 1 : 1 - sstep(0, 0.5, under),
          size = girthAt(v) * (0.74 + 0.4 * loose) * (1 + (0.1 + 0.16 * loose) * fold(turn, along) * folded),
          out = Math.sin(turn) * size,
          slack = 0.035 * loose, // slack canvas sinks to its under side
          high =
            under && seat !== undefined
              ? -under * seat - slack * (1 - under)
              : Math.cos(turn) * size * (under ? 1 + 0.35 * loose : 1) - slack,
          middle = point(v);
        return [0, 1, 2].map(axis => middle[axis] + side[axis] * out + up[axis] * high);
      },
      (u, v) => dim(tone, 0.86 + 0.2 * fold(u * TAU, v * ties) - (Math.round(v * ties * FOLD_ROWS) % FOLD_ROWS ? 0 : 0.12)),
      { blend: true, flip: true },
    );
  }

  /**
   * A square sail gathered up on top of its yard, tied with gaskets.
   * @param {object} parts - `furl` the builder of furled canvas, `rig` the ropes'.
   * @param {object} yard
   * @param {(across: number, y: number, ahead?: number) => number[]} yard.place - Where a point along it lies (yardTrim).
   * @param {number} yard.y - Its height, metres.
   * @param {number} yard.ahead - How far before the mast's middle it lies.
   * @param {number} yard.halfWidth - Half the breadth of the sail's head.
   * @param {number[]} yard.tone - Linear.
   * @param {boolean} [yard.far] - The light roll seen from afar.
   */
  function furledSquare(parts, { place, y, ahead, halfWidth, tone, far }) {
    const half = halfWidth * 0.98,
      thick = clamp(halfWidth * 0.048, 0.13, 0.32),
      thin = 0.08,
      on = (across, up, before) => place(across, y + YARD_TOP + up, ahead + 0.03 + before);
    bundled(parts.furl, on(-half, 0, 0), on(half, 0, 0), { girth: [thick, thin], tone, seat: YARD_TOP, far });
    if (far) return;
    const ties = Math.max(3, Math.round((half * 2) / GASKET_GAP));
    for (let k = 1; k < ties; k++) {
      const reach = lerp(thick, thin, Math.pow(Math.abs(k / ties - 0.5) * 2, 0.75)) * 0.8 + 0.012,
        loop = Array.from({ length: 7 }, (_, i) => {
          const turn = (i / 6) * TAU;
          return on(lerp(-half, half, k / ties), Math.cos(turn) * reach - 0.06 * (1 - Math.cos(turn)), -Math.sin(turn) * (reach + 0.03));
        });
      sweepRound(parts.rig, loop, 0.012, HEMP, { sides: 3 });
    }
  }

  /**
   * What is left of a sail that was torn on its yard and has rotted there: its cloths still sewn to one another under the yard, parted
   * at their seams further down, each torn off at a length and in points of its own, some gone altogether; and the bolt-rope of one
   * edge, hanging. The furled canvas takes it (a ship in rags has no other).
   * @param {object} canvas - The builder it goes into.
   * @param {object} sail
   * @param {(u: number) => number[]} sail.head - The point of its head at the share u along its yard, metres.
   * @param {number[]} sail.lee - The level way it was blown when it tore, [x, z], a metre long.
   * @param {number} sail.breadth - Its breadth along the yard, metres.
   * @param {number} sail.drop - How deep it was, metres.
   * @param {number[]} sail.tone - Linear.
   * @param {number} sail.seed - Tears it.
   * @param {boolean} [sail.far] - A few whole strips, for a ship seen from afar.
   * @param {(give: number, way: number) => number} [sail.tagOf=sailTag] - How the wind moves the hanging rope.
   */
  function tornSail(canvas, { head, lee, breadth, drop, tone, seed, far, tagOf = sailTag }) {
    const cloths = clamp(Math.round(breadth / CLOTH), 4, 22),
      each = far ? FAR_CLOTHS : 1,
      // the share of the drop left of cloth k: long and short by turns of several cloths together, and each a little its own
      left = k => {
        if (hash(k, seed, 983) < 0.1) return 0.05 + 0.08 * hash(k, seed, 984);
        return clamp(1.3 * Math.pow(wander(k * 0.42, seed, 985), 1.3) + 0.25 * (hash(k, seed, 986) - 0.35), 0.07, 1);
      },
      // how far down the seam between cloth k - 1 and cloth k still holds
      sewn = k =>
        k <= 0 || k >= cloths ? 1 : Math.min(left(k - 1), left(k)) * (hash(k, seed, 987) < 0.6 ? 0.92 : 0.2 + 0.6 * hash(k, seed, 992));
    for (let k = 0; k < cloths; k += each) {
      const long = left(k),
        [before, after] = [sewn(k), sewn(k + each)],
        fray = (u, v) => 0.12 * hash(Math.round(u * TORN_THREADS) + k * 3, Math.round(v * TORN_ROWS), 990) - 0.06,
        worn = dim(tone, 0.78 + 0.4 * hash(k, seed, 988)),
        // the shares of the drop its foot is torn off at, thread by thread
        torn = u => long * (1 - 0.4 * hash(Math.round(u * TORN_THREADS), seed + k * 7, 989)),
        at = (u, v) => {
          const down = v * torn(u),
            parted = u < 0.5 ? sstep(before, before + 0.25, down) : sstep(after, after + 0.25, down), // past the seam's end it narrows and curls
            across = lerp(u, 0.5, parted * 0.55) + fray(u, v) * parted,
            [x, y, z] = head(clamp((k + across * each) / cloths, 0, 1)),
            curl = parted * 0.22 * Math.sin(down * 7 + k * 2.1),
            out =
              drop * 0.1 * Math.sin(Math.PI * Math.min(1, down * 1.1)) +
              0.05 * Math.sin((k + u) * 1.9 + down * 5) * Math.min(1, down * 6) +
              curl;
          return [x + lee[0] * out, y - down * drop, z + lee[1] * out];
        };
      surf(canvas, far ? 1 : TORN_THREADS, far ? 2 : TORN_ROWS, at, worn, {
        back: dim(worn, 0.8),
        tag: (u, v) => clothTag(CLOTH_HOLD.hung, v * torn(u) * drop),
      });
    }
    if (far) return;
    const end = hash(seed, 3, 991) < 0.5 ? 0 : 1,
      top = head(end),
      length = drop * (0.45 + 0.4 * hash(seed, 4, 991));
    hangRope(canvas, top, [top[0] + lee[0] * 0.3, top[1] - length, top[2] + lee[1] * 0.3], {
      radius: 0.02,
      colour: HEMP,
      slack: 0.3,
      // a rope moves whole: hung cloth swings by the way its face looks, and a rope's looks every way
      tag: share => tagOf(0.12 * share * length, Math.atan2(lee[0], -lee[1])),
    });
  }

  return { bundled, furledSquare, tornSail };
}
