/**
 * The spurs of a limb's flank: the lines the crest sends down each side, laid out once and sorted into bins along the crest so
 * that a place asks only the few that could lie near it, and the distance from a place to the nearest of them.
 *
 * @level part
 * @module
 */
import { clamp, lerp, sstep } from '../numbers/scalar.js';

const SPUR_NUMBERS = 9; // numbers to a spur: its ends (u, v), the metres along it at each, its flanks' width at each, its ribs' phase

/**
 * What {@link RangeSpurs.near} found at the place it was last asked about.
 * @typedef {object} SpurReading
 * @property {number} best - How far the place lies on the nearest spur: 1 on its line, 0 a flank's width off it.
 * @property {number} next - The same for the next nearest spur.
 * @property {number} tau - Metres along the nearest spur, from where it leaves its crest (or its parent spur).
 * @property {number} phase - The nearest spur's ribs' phase, a hash of 0 to 1.
 * @property {number} side - 0.37 on one side of the spur, 0 on the other: the gullies of its two sides do not meet across it.
 */

/**
 * The spur arithmetic of one mountain field.
 * @typedef {object} RangeSpurs
 * @property {SpurReading} at - What `near` found at the place it was asked about last.
 * @property {(limbData: import('./mountain-ranges-crest.js').RangeLimb, side: 1 | -1) => Float64Array[]} limbSpurs - The spurs
 *   that run down one side of a limb, sorted into bins a peak spacing long along its crest.
 * @property {(list: Float64Array[], u: number, v: number) => void} near - Finds the spurs of one limb's `list` that lie nearest
 *   to (u, v) in its frame, and writes what it found into `at`.
 */

/**
 * Make the spur arithmetic of one mountain field.
 * @param {import('./mountain-ranges-shape.js').RangeShape} shape - The field's shape figures.
 * @param {ReturnType<import('../numbers/random.js').createHash>} hash - The field's seeded hash.
 * @param {import('./mountain-ranges-crest.js').RangeCrest} crest - The field's crest arithmetic.
 * @returns {RangeSpurs}
 */
export function createRangeSpurs(shape, hash, crest) {
  const { spurLeast: SPUR_LEAST, shoulder: SHOULDER, foot: FOOT } = shape,
    { crestShare, flankWidth, crestOffset } = crest,
    hash2 = hash;
  const spurAt = { best: 0, next: 0, tau: 0, phase: 0, side: 0 }; // what near found: the nearest spur's share and the next one's, how far along the nearest, its phase and which side of it

  // The spurs that run down one side of a limb: one from each peak, with a branch or two that leave it lower down, and a short
  // one from the shoulder of most saddles. A spur is a straight line: the range's warp bends it.
  function limbSpurs(limbData, side) {
    const out = [],
      spur = (u0, v0, angle, long, tau, wide0, wide1, seed) =>
        out.push(
          u0,
          v0,
          u0 + long * Math.sin(angle),
          v0 + side * long * Math.cos(angle),
          tau,
          tau + long,
          wide0,
          wide1,
          hash2(seed, 9, limbData.seed),
        );
    for (let k = 0; k < limbData.knots.length; k += 2) {
      const u = limbData.knots[k],
        crestFraction = crestShare(limbData, u),
        id = k + (side > 0 ? 1 : 0),
        chance = n => hash2(id, n, limbData.seed + 1),
        peak = k % 4 === 0;
      if (crestFraction < SPUR_LEAST || (!peak && chance(0) > SHOULDER)) continue;
      const buttress = limbData.face === side, // an escarpment's face is buttressed, not spurred
        long =
          flankWidth(limbData, crestFraction, side, u) * FOOT * (buttress ? 0.75 : peak ? 0.45 + 0.7 * chance(1) : 0.3 + 0.35 * chance(1)),
        splay = u < 0 ? -sstep(0, 1, -u / limbData.tail0) : u > limbData.len ? sstep(0, 1, (u - limbData.len) / limbData.tail1) : 0, // round a crest's end they fan out
        lean = (chance(2) - 0.5) * 1.1 + 0.9 * splay,
        v = crestOffset(limbData, u),
        girth = limbData.step * (0.8 + 0.4 * chance(7));
      spur(u, v, lean, long, 0, 0.42 * girth, 0.64 * girth, id);
      if (buttress || !peak) continue;
      for (let branchIndex = 0; branchIndex < 2; branchIndex++) {
        const at = (branchIndex ? 0.6 : 0.38) + 0.14 * chance(3 + branchIndex),
          turn = lean + (branchIndex ? -1 : 1) * (chance(5) < 0.5 ? -1 : 1) * (0.6 + 0.4 * chance(6 + branchIndex));
        spur(
          u + at * long * Math.sin(lean),
          v + side * at * long * Math.cos(lean),
          turn,
          (1 - at) * long * 0.85,
          at * long,
          0.3 * girth,
          0.42 * girth,
          id + 1000 * (branchIndex + 1),
        );
      }
    }
    // where a crest ends, a long spur runs out and away on either side of its fall, so that the end of a range is no cone
    for (const [u, away, free] of [
      [0, -1, limbData.free0],
      [limbData.len, 1, limbData.free1],
    ]) {
      if (!free) continue;
      const id = 5000 + (away > 0 ? 2 : 0) + (side > 0 ? 1 : 0),
        long = flankWidth(limbData, crestShare(limbData, u), side, u) * FOOT * (0.7 + 0.6 * hash2(id, 1, limbData.seed + 1)),
        girth = limbData.step * (1 + 0.4 * hash2(id, 2, limbData.seed + 1));
      spur(u, crestOffset(limbData, u), away * (0.6 + 0.7 * hash2(id, 3, limbData.seed + 1)), long, 0, 0.42 * girth, 0.64 * girth, id);
    }
    return binned(limbData, out);
  }
  // The spurs of `list` sorted into bins along a limb's crest, a peak spacing long each: every bin holds the spurs that reach into
  // its stretch, so a place asks only the few that could lie near it.
  function binned(limbData, list) {
    const bins = Array.from({ length: Math.ceil((limbData.to - limbData.from) / limbData.step) }, () => []);
    for (let i = 0; i < list.length; i += SPUR_NUMBERS) {
      const reach = Math.max(list[i + 6], list[i + 7]),
        first = Math.floor((Math.min(list[i], list[i + 2]) - reach - limbData.from) / limbData.step),
        last = Math.floor((Math.max(list[i], list[i + 2]) + reach - limbData.from) / limbData.step);
      for (let binIndex = Math.max(first, 0); binIndex <= Math.min(last, bins.length - 1); binIndex++)
        bins[binIndex].push(...list.slice(i, i + SPUR_NUMBERS));
    }
    return bins.map(bin => Float64Array.from(bin));
  }
  // How far (u, v) lies on the spurs of `list`: 1 on a spur's line, 0 a flank's width off it.
  function near(list, u, v) {
    let best = 0,
      next = 0;
    for (let i = 0; i < list.length; i += SPUR_NUMBERS) {
      const au = list[i],
        av = list[i + 1],
        spanU = list[i + 2] - au,
        spanV = list[i + 3] - av,
        t = clamp(((u - au) * spanU + (v - av) * spanV) / (spanU * spanU + spanV * spanV), 0, 1),
        du = u - au - t * spanU,
        dv = v - av - t * spanV,
        share = 1 - Math.hypot(du, dv) / lerp(list[i + 6], list[i + 7], t);
      if (share > best) {
        next = best;
        best = share;
        spurAt.tau = lerp(list[i + 4], list[i + 5], t);
        spurAt.phase = list[i + 8];
        spurAt.side = spanU * dv - spanV * du > 0 ? 0.37 : 0; // the gullies of its two sides do not meet across it
      } else if (share > next) next = share;
    }
    spurAt.best = best;
    spurAt.next = next;
  }
  return { at: spurAt, limbSpurs, near };
}
