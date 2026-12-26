/**
 * A limb's crest line: how high it stands along its length, how far it strays from straight, how its two flanks differ in width,
 * and the peaks and saddles along it. A limb is one straight stretch of a range's crest (laid out by
 * `mountain-ranges-limbs.js`), in its own frame: u metres along it from its start and v metres across it, before the range's
 * warp moves the whole shape.
 *
 * @level part
 * @module
 */
import { clamp, lerp, sstep } from '../numbers/scalar.js';

/**
 * One straight stretch of a range's crest, with what is worked out from it. Positions are metres in the world, and in the
 * limb's own frame along (`u`) and across (`v`) its crest.
 * @typedef {object} RangeLimb
 * @property {number} x - Start X in metres.
 * @property {number} z - Start Z in metres.
 * @property {number} ax - Unit vector along the crest, X.
 * @property {number} az - Unit vector along the crest, Z.
 * @property {number} len - Length in metres.
 * @property {number} tail0 - Metres past the start over which the crest falls away.
 * @property {number} tail1 - Metres past the far end over which the crest falls away.
 * @property {number} k0 - Height at the start, as a share of `h`.
 * @property {number} k1 - Height at the far end, as a share of `h`.
 * @property {number} b - Flank half-width in metres.
 * @property {number} h - Height in metres.
 * @property {number} rough - Relief roughness from 0 to 1.
 * @property {number} face - The side of an escarpment's steep face (the sign of v); 0 for a range.
 * @property {boolean} line - Whether the limb is a stretch of a line the data gave.
 * @property {boolean} free0 - Whether the crest ends at the limb's start, or another limb carries it on.
 * @property {boolean} free1 - Whether the crest ends at the limb's far end, or another limb carries it on.
 * @property {object | null} swell - The ellipse the limb is the range of, whose swell stands where it is not broken enough to
 *   be one; none for a swell about its own crest.
 * @property {number} seed - The limb's seed, fixed by its landform's place in the layout.
 * @property {number} sharp - How far the limb is a range rather than a swell, 0 to 1.
 * @property {number} fall - How fast the crest falls away past its ends.
 * @property {number} rim - How far an escarpment's rim stands off the middle toward its face, in metres.
 * @property {number} wander - How far the crest strays from its straight line, in metres.
 * @property {number} strayAt - The crest's stray at the point the data puts its summit, which it does not stray at.
 * @property {Float64Array} knots - Its peaks and saddles, as `[u, share of the height]` in turn.
 * @property {number} step - Metres from one peak to the next.
 * @property {number} wave - Metres of crest over which the crest's stray turns.
 * @property {number} warp - How far the range's whole shape is pulled about, in metres.
 * @property {number} warpOver - One over the metres the warp is pulled about over.
 * @property {number} rib - Metres from one gully in a spur's side to the next.
 * @property {number} from - Where the limb's frame begins, in u: nothing is raised before it, however the shape is pulled.
 * @property {number} to - Where the limb's frame ends, in u.
 * @property {number} far - How far across its crest the limb reaches, in metres.
 * @property {number[][]} pin - What the warp and the notch are at the limb's summits, held so a summit stays where the data put it.
 * @property {Record<1 | -1, Float64Array[]>} spurs - The spurs that run down each side, sorted into bins a peak spacing long.
 */

/**
 * The crest arithmetic of one mountain field, closed over its shape and its seed.
 * @typedef {object} RangeCrest
 * @property {(limbData: RangeLimb, u: number) => number} crestShare - How high a limb's crest stands at u, as a share of its own.
 * @property {(limbData: RangeLimb, u: number) => number} crestOffset - How far a limb's crest stands off its straight line at u, in metres.
 * @property {(limbData: RangeLimb, u: number, seed: number) => number} leanAt - How far a range leans to one side at u, -1..1.
 * @property {(limbData: RangeLimb, crestFraction: number, side: 1 | -1, u: number) => number} flankWidth - The width of a limb's flank on `side` at u, in metres.
 * @property {(limbData: RangeLimb, x: number, z: number, turn: 0 | 1) => number} warpAt - How far the range's shape is pulled off its place at (x, z), as a share of the most.
 * @property {(limbData: RangeLimb, u: number) => number} notchAt - How far a crest is notched at u, as a share of the most.
 * @property {(limbData: RangeLimb, spacing: number) => Float64Array} crestKnots - The peaks and saddles of a limb's crest.
 * @property {(limbData: RangeLimb, u: number) => number} knotShare - How high a limb's crest stands at u between its peaks and saddles, as a share.
 */

/**
 * Make the crest arithmetic of one mountain field.
 * @param {import('./mountain-ranges-shape.js').RangeShape} shape - The field's shape figures.
 * @param {ReturnType<import('../numbers/noise.js').createNoise>} noise - The field's seeded noise samplers.
 * @param {ReturnType<import('../numbers/random.js').createHash>} hash - The field's seeded hash.
 * @returns {RangeCrest}
 */
export function createRangeCrest(shape, noise, hash) {
  const {
      narrow: NARROW,
      peakPoint: PEAK_POINT,
      peakDrop: PEAK_DROP,
      saddleDrop: SADDLE_DROP,
      pass: PASS,
      lop: LOP,
      scarp: SCARP,
      steps: STEPS,
      crestFall: CREST_FALL,
      broken: BROKEN,
    } = shape,
    { vnoise, fbm } = noise,
    hash2 = hash;

  // The height of a limb's crest at u, as a share of its own: 1 along its length, falling away past each end.
  function crestShare(limbData, u) {
    const over = u < 0 ? -u / limbData.tail0 : u > limbData.len ? (u - limbData.len) / limbData.tail1 : 0;
    return (over > 0 ? Math.exp(-1.5 * over ** limbData.fall) : 1) * lerp(limbData.k0, limbData.k1, clamp(u / (limbData.len || 1), 0, 1));
  }
  // The most a crest may fall, as a share of its height, over one of the short lengths it is broken into: more, and it is all teeth.
  const shortFall = ({ step, h: high }) => (CREST_FALL * BROKEN.long * step) / (1.2 * high);
  // How far a limb's crest stands off its straight line at u: it wanders, and an escarpment's rim stands toward its face.
  function crestOffset(limbData, u) {
    const stray = 2 * (vnoise(u / limbData.wave + 7.3, 0, limbData.seed) - limbData.strayAt);
    return (
      limbData.rim +
      (limbData.wander * stray +
        limbData.sharp *
          Math.min(BROKEN.strays, shortFall(limbData)) *
          limbData.b *
          (2 * fbm(u / (BROKEN.long * limbData.step), 3.7, 2, limbData.seed + 17) - 1)) *
        (limbData.line
          ? sstep(0, limbData.step, u) * sstep(limbData.len, limbData.len - limbData.step, u) // the stretches of a line meet end to end
          : sstep(0, limbData.step, Math.abs(u - limbData.len / 2))) // and an ellipse's summit stays in its middle
    );
  }
  // How far a range leans to one side at u, -1..1: no range's two flanks are alike, and which is the steeper changes along it.
  const leanAt = (limbData, u, seed) => 2 * vnoise(u / (4 * limbData.step) + 3.1, 0, limbData.seed + seed) - 1;
  // The width of a limb's flank on `side` of its crest at u, where the crest stands at fraction crestFraction of its height: a range narrows as
  // its crest falls, so its flanks keep their slope, and the flank it leans toward is the narrower and steeper.
  const flankWidth = (limbData, crestFraction, side, u) =>
    limbData.b *
    (NARROW + (1 - NARROW) * crestFraction) *
    (limbData.face ? (limbData.face === side ? SCARP.face : SCARP.back) : 1 - side * LOP * limbData.rough * leanAt(limbData, u, 9));
  // How far a range's shape is pulled off its place at (x, z), along x (`turn` 0) or z (1), as a share of the most: at two scales.
  const warpAt = (limbData, x, z, turn) =>
    2 * fbm(x * limbData.warpOver + 31.7 * turn, z * limbData.warpOver + 11.3 * turn, 2, limbData.seed + 3 + turn) - 1;
  // How far a crest is notched at u, as a share of the most.
  const notchAt = (limbData, u) => 2 * fbm(u / (0.7 * limbData.step), 0, 3, limbData.seed + 6) - 1;

  // The peaks and saddles of a limb's crest, as [u, share of the height] in turn from a peak to a peak: a peak stands where the
  // data puts the upland (the middle of an ellipse, the points of a line), the rest a spacing apart.
  function crestKnots(limbData, spacing) {
    const first = limbData.line ? 0 : limbData.len / 2,
      step = limbData.line ? limbData.len / Math.max(1, Math.round(limbData.len / spacing)) : spacing,
      last = limbData.line ? Math.round(limbData.len / step) : 0, // the peak at a line's far point
      from = -Math.ceil((first + 1.3 * limbData.tail0) / step),
      to = Math.ceil((limbData.len + 1.3 * limbData.tail1 - first) / step),
      level = limbData.rough * (limbData.face ? SCARP.level : 1),
      knots = [];
    let before = 0;
    for (let k = from; k <= to; k++) {
      const given = k === 0 || (limbData.line && k === last),
        u = first + (k + (given ? 0 : 0.6 * (hash2(k, 1, limbData.seed) - 0.5))) * step,
        peak = given ? 1 : 1 - level * PEAK_DROP * Math.sqrt(hash2(k, 2, limbData.seed)); // a few stand near the highest, most well under it
      if (k > from) {
        const drop =
            lerp(SADDLE_DROP[0], SADDLE_DROP[1], hash2(k, 4, limbData.seed)) + (hash2(k, 5, limbData.seed) < PASS[0] ? PASS[1] : 0),
          part = 0.35 + 0.3 * hash2(k, 3, limbData.seed),
          near = Math.min(part, 1 - part) * (u - knots[knots.length - 2]), // metres from the saddle to the nearer peak
          deepest = (CREST_FALL * near) / limbData.h; // or a high, narrow range stands in needles
        knots.push(lerp(knots[knots.length - 2], u, part), Math.min(before, peak) - Math.min(level * drop, deepest));
      }
      knots.push(u, peak);
      before = peak;
    }
    limbData.step = step;
    return Float64Array.from(knots);
  }
  // How high a limb's crest stands at u between its peaks and saddles, as a share: pointed at a peak, level across a saddle.
  function knotShare(limbData, u) {
    const knots = limbData.knots,
      n = knots.length / 2;
    if (u <= knots[0]) return knots[1];
    if (u >= knots[2 * n - 2]) return knots[2 * n - 1];
    let i = clamp(Math.floor(((u - knots[0]) / limbData.step) * 2), 0, n - 2);
    while (knots[2 * i] > u) i--;
    while (knots[2 * i + 2] < u) i++;
    const far = (u - knots[2 * i]) / (knots[2 * i + 2] - knots[2 * i]),
      // it goes down in steps, no two alike and none at the peak or the saddle
      stair = STEPS.each * far + 0.8 * vnoise(u / (0.21 * limbData.step), 5, limbData.seed + 12),
      tread = stair - Math.floor(stair),
      long = knots[2 * i + 2] - knots[2 * i],
      falls = (limbData.h * Math.abs(knots[2 * i + 3] - knots[2 * i + 1])) / long,
      // a step falls 3.3 times as fast as the crest it is cut in
      holds =
        sstep(...STEPS.least, long / STEPS.each) * Math.min(STEPS.hold, Math.max(0, STEPS.steepest / Math.max(falls, 0.01) - 1) / 2.3),
      t = clamp(
        far +
          (holds * limbData.sharp * limbData.rough * (sstep(0.35, 0.8, tread) - tread) * sstep(0, 0.2, far) * sstep(1, 0.8, far)) /
            STEPS.each,
        0,
        1,
      ),
      startHeight = knots[2 * i + 1],
      endHeight = knots[2 * i + 3];
    // worn round at the peak, over a length of its own
    const down = startHeight >= endHeight ? t : 1 - t,
      wears =
        limbData.sharp *
        (0.3 + 0.6 * vnoise(Math.round((startHeight >= endHeight ? knots[2 * i] : knots[2 * i + 2]) * 0.1) * 3.7, 9, limbData.seed + 13)),
      off = Math.min(1, (Math.hypot(down, wears) - wears) / (Math.hypot(1, wears) - wears)),
      high = Math.max(startHeight, endHeight),
      low = Math.min(startHeight, endHeight),
      dips =
        limbData.sharp *
        Math.min(BROKEN.dips, shortFall(limbData)) *
        sstep(0.05, 0.3, down) *
        sstep(1, 0.8, down) *
        (fbm(u / (BROKEN.long * limbData.step), 8.1, 3, limbData.seed + 18) - 0.45);
    return low + (high - low) * (1 - off) ** PEAK_POINT + dips;
  }
  return { crestShare, crestOffset, leanAt, flankWidth, warpAt, notchAt, crestKnots, knotShare };
}
