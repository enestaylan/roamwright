/**
 * A vessel's lines from her spec: how high her deck and rail stand, how broad she is, how deep her keel lies, and where any point
 * of her side is, from the keel to the rail and from the stem to the stern. Her frame: middle at the origin on the waterline,
 * bow to -z, starboard +x, in metres. Plain arithmetic, for workers and the page alike.
 * @module
 */
import { clamp, lerp, sstep } from '../math/scalar.js';

/**
 * A spec's lines, worked out from its numbers (see `createShipKit` for what a spec holds).
 *
 * @param {object} spec - The vessel: `L` half her length, `beam` half her breadth, `draught`, `waist` (her deck's height over the
 *   water), and optionally `rail` (1.05), `fore` and `aft` (`[z, rise]` where a raised deck begins and how much higher it stands),
 *   `sheer` (`[bow, stern]` rise of the rail toward her ends), `rake` (`[bow, stern]` lean of stem and sternpost, as shares of
 *   `L`), and `stern: 'pointed'` for a double-ended hull (a flat transom otherwise). Metres.
 * @returns {{ L: number, deck: (z: number) => number, top: (z: number) => number, half: (z: number) => number,
 *   keel: (z: number) => number, frame: (z: number, u: number, t?: number) => number[], uAt: (z: number, y: number) => number,
 *   inner: (z: number, y: number) => number, rail: number, fore: number[], aft: number[], pointed: boolean }}
 *   deck(z) the deck's height, top(z) the rail's, half(z) half her breadth, keel(z) the keel's depth, frame(z, u) a point
 *   [x, y, z] of her starboard side from the keel (u 0) to the rail (u 1), uAt(z, y) the u of a height, inner(z, y) half her
 *   breadth inside her planking at a height.
 */
function shipLines(spec) {
  const { L, beam, draught, waist } = spec,
    rail = spec.rail ?? 1.05,
    fore = spec.fore ?? [-Infinity, 0],
    aft = spec.aft ?? [Infinity, 0],
    [bowRise, sternRise] = spec.sheer ?? [0, 0],
    [bowRake, sternRake] = spec.rake ?? [0, 0],
    pointed = spec.stern === 'pointed',
    deck = z => waist + (z < fore[0] ? fore[1] : z > aft[0] ? aft[1] : 0),
    rise = z => bowRise * sstep(0.3, 1, -z / L) + sternRise * sstep(0.3, 1, z / L),
    top = z => deck(z) + rail + rise(z),
    // a full bow drawn in to the stem; a stern that narrows to a flat transom, or to a second stem
    half = z => {
      const t = z / L;
      if (t < 0) return beam * Math.pow(Math.max(0, 1 - Math.pow(-t, 2.3)), 0.72);
      return pointed ? beam * Math.pow(Math.max(0, 1 - Math.pow(t, 2.1)), 0.7) : beam * (1 - 0.4 * t * t * t);
    },
    keel = z => -draught * (1 - sstep(0.72, 1, -z / L) * 0.9) * (1 - (pointed ? 0.8 : 0.25) * sstep(0.6, 1, z / L)),
    // the stem leans forward and the sternpost aft as they rise
    lean = z => -bowRake * L * sstep(0.55, 1, -z / L) + sternRake * L * sstep(0.7, 1, z / L),
    frame = (z, u, t = top(z)) => {
      const sharp = 1 + 1.3 * sstep(0.45, 1, -z / L) + (pointed ? 1.1 * sstep(0.5, 1, z / L) : 0), // the ends' frames are V-shaped
        round = Math.pow(Math.sin((Math.min(1, u * 1.85) * Math.PI) / 2), 0.8 * sharp);
      return [half(z) * round * (1 - 0.07 * sstep(0.62, 1, u)), lerp(keel(z), t, u), z + lean(z) * u * u];
    },
    uAt = (z, y) => clamp((y - keel(z)) / (top(z) - keel(z)), 0, 1),
    inner = (z, y) => Math.max(0, frame(z, uAt(z, y))[0] - 0.07);
  return { L, deck, top, half, keel, frame, uAt, inner, rail, fore, aft, pointed };
}

/**
 * The stations a hull's shell is drawn through: `n + 1` evenly from bow to stern, doubled where a deck steps so the rail steps
 * with it.
 *
 * @param {ReturnType<typeof shipLines>} lines - Her lines.
 * @param {number} n - Spans between the even stations.
 * @returns {number[]} Station z values, metres, in order bow to stern.
 */
function stations(lines, n) {
  const { L } = lines,
    zs = [];
  for (let i = 0; i <= n; i++) zs.push(lerp(-L, L, i / n));
  for (const brk of [lines.fore[0], lines.aft[0]]) if (Math.abs(brk) < L * 0.95) zs.push(brk - 0.002, brk + 0.002);
  return zs.sort((a, b) => a - b);
}

export { shipLines, stations as shipStations };
