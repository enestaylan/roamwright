/**
 * Where boulders, stones and driftwood lie along a stream.
 *
 * ```js
 * const fine = Array.from({ length: 60 }, (_, i) => [i * 3, 0]), // it runs along x, 24 m down
 *   bed = Float32Array.from(fine, ([x]) => 30 - x * 0.13);
 * const river = { fine, bed, level: bed.map(y => y + 0.4), w: 6 };
 * const [{ stones, logs }] = planStreamBanks({ rivers: [river], waterLevel: 0, ground: (x, z) => 28 - x * 0.13 + Math.abs(z) * 0.6, random: mulberry32(3) });
 * ```
 *
 * @level part
 * @need boulders in a mountain torrent and driftwood along a slow river
 * @module
 */

import { clamp, lerp, sstep, TAU } from '../../math/numbers/scalar.js';

/**
 * The look of a stream's banks, in metres: how steep a reach must be to be a torrent among boulders and how many boulders it
 * carries, the stones along a quiet reach's margins, the shingle bars a slow outflow lays on the inside of its bends with
 * driftwood stranded on them, and how far a stone's middle may stand over the bed.
 */
export const STREAM_BANKS = Object.freeze({
  /** A bed's fall over `run` of its points: a torrent from `from`, whole at `to` (as white water is graded). */
  steep: { from: 0.015, to: 0.32, reach: 3, run: 9 },
  /** Boulders to a point of a torrent at its steepest, the share that stand in the water, and their sizes in metres. */
  boulders: { each: 1.5, in: 0.55, small: 0.3, large: 1.7 },
  /** Stones along a quiet reach: the chance of one at a point, and their sizes in metres. */
  margin: { chance: 0.22, small: 0.16, large: 0.6 },
  /** The signed curvature that puts a bar on a bend's inside, the points between bars on a straight reach (they alternate
   *  sides), a bar's length in points, its stones, and how often driftwood lies on it. */
  bar: { bend: 0.004, every: 84, length: 30, stones: 60, logs: 0.6 },
  /** How far out from a river's middle its water is looked for: the step and the longest reach in metres, and how far past a
   *  slow outflow's own width its water may lie where no bank rises. */
  edge: { step: 0.5, reach: 24, open: 5 },
  /** A stone lies on the bed: its middle no higher over the ground than this share of its size, however deep the water. */
  afloat: 0.5,
  /** The stones of a bank: `long` times as long as they are across, and `tall[0]` plus up to `tall[1]` times as tall. */
  long: 1.25,
  tall: [0.6, 0.3],
});

/**
 * Plan where a stream meets its bed and banks. A steep reach is a torrent among boulders: blocks that break the surface, the
 * largest at the edges where the water has undercut them, with stretches of quieter water between. A gentle reach has stones
 * along its margins. A slow outflow (a river with no bed of its own, lying at the water's level) lays shingle on the inside of
 * each bend, the stones sorted by the current, with driftwood stranded on the bars. Pure arithmetic, for the page or a worker.
 *
 * @param {object} options
 * @param {{ fine: number[][], bed?: Float32Array, level?: Float32Array, w: number }[]} options.rivers - Each river's line as
 *   `[x, z]` points in metres, its bed's height and its water's level at each point (a stream's own), and its width; a river
 *   without a bed is an outflow at the water's level.
 * @param {number} options.waterLevel - The water's level in metres, which an outflow lies at and a stream ends under.
 * @param {(x: number, z: number) => number} options.ground - The terrain's height at a place, in metres.
 * @param {Function} [options.random=Math.random] - A repeatable stream, drawn from for every river in turn.
 * @param {Partial<typeof STREAM_BANKS>} [options.shape] - Changes to {@link STREAM_BANKS}.
 * @returns {{ stones: number[], logs: number[] }[]} One entry for each river with a line, in their order. `stones`: rows of
 *   `[x, y, z, size, turn, tilt, wetness, shade, tall]` (its middle in metres, its size in metres, its turn and tilt in radians,
 *   how wet it is 0..1, its shade, and how tall it stands as a share of its size); `logs`: rows of
 *   `[x, y, z, length, turn, thick, shade]` (a bleached trunk lying along a bar). A river with no stones and no logs has empty rows.
 */
export function planStreamBanks({ rivers, waterLevel, ground, random = Math.random, shape = {} }) {
  const {
    steep: STEEP,
    boulders: BOULDERS,
    margin: MARGIN,
    bar: BAR,
    edge: EDGE,
    afloat: AFLOAT,
    tall: TALL,
  } = {
    ...STREAM_BANKS,
    ...shape,
  };
  const rng = random;
  const between = (a, b) => a + rng() * (b - a);
  // How far from a river's middle the water reaches towards (nx, nz): where the ground first stands above its surface.
  function waterEdge(x, z, nx, nz, level, reach) {
    for (let d = EDGE.step; d < reach; d += EDGE.step) if (ground(x + nx * d, z + nz * d) > level) return d;
    return reach;
  }
  // A bed's fall over `run` of its points, as white water is graded for a torrent.
  const gradeAt = (bed, i) => {
    const n = bed.length;
    return sstep(STEEP.from, STEEP.to, (bed[Math.max(i - STEEP.reach, 0)] - bed[Math.min(i + STEEP.reach, n - 1)]) / STEEP.run);
  };

  // One river's stones into `stones` and its driftwood into `logs`.
  function scatter(river, stones, logs) {
    const pts = river.fine,
      n = pts.length,
      outflow = !river.bed,
      half = river.w / 2 + EDGE.open;
    let bar = 0, // points of the current bar still to lay
      side = 1; // and the bank it lies against
    for (let i = 2; i < n - 2; i++) {
      const y = outflow ? waterLevel : river.level[i];
      if (!outflow && y <= waterLevel + 0.05) continue; // a stream's last reach, under the water
      const [x, z] = pts[i],
        dx = pts[i + 1][0] - pts[i - 1][0],
        dz = pts[i + 1][1] - pts[i - 1][1],
        len = Math.hypot(dx, dz) || 1,
        nx = -dz / len, // across the stream, to its left
        nz = dx / len,
        grade = outflow ? 0 : gradeAt(river.bed, i);
      // how far the water reaches towards a bank: an outflow's over its whole reach, a stream's a little past its own width
      const reachOf = bank => waterEdge(x, z, nx * bank, nz * bank, y, outflow ? EDGE.reach : half);
      // one stone: on which bank, how far across as a share of the water's half width there, and how deep it sits
      const at = (bank, across, size, wet, sink) => {
        const reach = across * reachOf(bank),
          px = x + nx * bank * reach,
          pz = z + nz * bank * reach,
          groundHere = ground(px, pz);
        stones.push(
          px,
          Math.min(Math.max(y, groundHere), groundHere + size * AFLOAT) - size * sink,
          pz,
          size,
          rng() * TAU,
          between(-0.5, 0.5),
          wet,
        );
      };
      const eitherBank = () => (rng() < 0.5 ? -1 : 1);
      // a torrent's boulders: in the water and wedged along its edges
      for (let k = grade * BOULDERS.each + rng(); k >= 1; k--) {
        const inStream = rng() < BOULDERS.in,
          size = lerp(BOULDERS.small, BOULDERS.large, rng() ** (inStream ? 2.6 : 1.5));
        at(eitherBank(), inStream ? between(0, 0.8) : between(0.82, 1.35), size, inStream ? 1 : 0.5, inStream ? 0.32 : 0.22);
      }
      // a quiet reach: stones along the margins
      if (grade < 0.3 && rng() < MARGIN.chance) at(eitherBank(), between(0.92, 1.12), between(MARGIN.small, MARGIN.large), 0.7, 0.25);
      if (!outflow) continue;
      // the outflow's shingle bars
      if (bar <= 0 && i % BAR.every === 0) {
        // a new bar: on the inside of a bend, or on a straight reach the bank opposite the last one
        const ax = x - pts[i - 2][0],
          az = z - pts[i - 2][1],
          bx = pts[i + 2][0] - x,
          bz = pts[i + 2][1] - z,
          bend = (ax * bz - az * bx) / ((Math.hypot(ax, az) * Math.hypot(bx, bz) || 1) * Math.hypot(ax, az)); // signed curvature
        bar = BAR.length;
        side = Math.abs(bend) > BAR.bend ? Math.sign(bend) : -side;
      }
      if (bar-- <= 0) continue;
      const along = 1 - Math.abs(bar / BAR.length - 0.5) * 2; // a bar is fullest at its middle
      for (let k = (BAR.stones / BAR.length) * (0.4 + along); k > rng(); k--) {
        const across = between(1 - 0.5 * (0.3 + along), 1.04), // the bar reaches furthest into the water at its middle
          size = lerp(0.1, 0.42, clamp((across - 0.5) / 0.54, 0, 1)) * between(0.6, 1.3); // and its stones grow finer towards the current
        at(side, across, size, 0.75, 0.38);
      }
      if (bar === BAR.length >> 1 && rng() < BAR.logs) {
        const reach = between(0.72, 0.95) * reachOf(side);
        logs.push(
          x + nx * side * reach,
          y + 0.1,
          z + nz * side * reach,
          between(2.6, 5.2),
          Math.atan2(dx, dz) + between(-0.5, 0.5),
          between(0.12, 0.22),
        );
      }
    }
  }

  // Every river in turn, from the one stream: each one's scatter, then the shade and height the mesher would have drawn for
  // its stones, and the shade of its driftwood, in the order the mesher met them.
  return rivers.map(river => {
    const stones = [],
      logs = [];
    if (!river.fine) return { stones, logs };
    scatter(river, stones, logs);
    const rows = [];
    for (let i = 0; i < stones.length; i += 7) rows.push(...stones.slice(i, i + 7), 0.8 + rng() * 0.4, TALL[0] + TALL[1] * rng());
    const trunks = [];
    for (let i = 0; i < logs.length; i += 6) trunks.push(...logs.slice(i, i + 6), 0.85 + rng() * 0.3);
    return { stones: rows, logs: trunks };
  });
}
