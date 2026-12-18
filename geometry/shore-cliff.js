/**
 * A sea cliff along a shore: one creased rock sheet from under the water up to the land's edge, following a line along the
 * cliff's foot, its face broken back and forth by noise, leaning a little inland as it rises, banded in beds and dark and weedy
 * below the high-tide line. It stands over the steep slope a land's ground makes at a cliff (a terrain's cells are too coarse
 * for a sheer face), reading the land's height just inland of each column for its top, and ending where the land falls low.
 * Worker-safe; deterministic for a seed.
 * @module
 */

import { lerp, sstep as smooth } from '../math/scalar.js';
import { defaultRockNoise, rockSheet } from './creased-sheet.js';
import { C as defaultColor } from './primitives.js';

/** Defaults of a shore cliff: metres, shares and sRGB hex colours. */
export const SHORE_CLIFF_DEFAULTS = Object.freeze({
  /** Metres between the face's columns along the shore. */
  step: 3,
  /** How far under the water the face runs on, so its foot never shows. */
  depth: 7,
  /** Rows of the face from the high-tide line to the top. */
  rows: 10,
  /** How far each point of the face is pushed in or out by noise, and how far whole buttresses of it stand out or fall back. */
  jag: 1.5,
  bulge: 3,
  /** The share of that breaking that stands out of the face's line rather than falls back behind it: 0.5 breaks the face in
   * and out evenly; 1 only stands it out, for a face that must not fall back behind the ground it stands in front of. */
  proud: 0.5,
  /** Metres the face leans back inland for each metre it rises. */
  lean: 0.06,
  /** How far inland of the line the face's top edge meets the land, and where the land's height is read for it. */
  lip: 1.5,
  read: 4,
  /** Where the land stands less than this over the water the face is left out. */
  least: 3,
  /** Metres over the water of the high-tide line. */
  tide: 1.6,
  /** The beds' tones, bottom to top in turn; the weed below the tide. */
  tones: Object.freeze([0x4a4843, 0x524f49, 0x45433e, 0x56534c, 0x4d4b45]),
  weed: 0x2f3a30,
  /** How fast the face's breaking changes from row to row (against 0.43 from column to column): low, and the face is fluted
   * in upright ribs and runnels; high, and it is broken in ledges. */
  grain: 0.71,
  /** Columns along the face over which the beds' tones keep their order before shifting one bed on (0: never shifting). */
  shift: 11,
  /** How dark the weathering streaks running down the face go (0: none): darker columns, the same from foot to top. */
  streaks: 0,
  /** The share of the face pitted (0: none): pits dented into it and darkened, as a face battered or rotted out. */
  pocks: 0,
  /** How deep a pit is dented, metres. */
  pit: 0.9,
  seed: 1,
});

/**
 * Builds a sea cliff into a geometry builder, in the builder's space.
 * @param {object} builder - A geometry builder with `raw(x, y, z, nx, ny, nz, r, g, b)` (GeometryBuilder).
 * @param {[number, number][]} line - The cliff's foot as [x, z] points, the sea on its left going along it (looking down on the
 *   land from above with x east and z south, the sea lies to the line's left).
 * @param {object} options
 * @param {(x: number, z: number) => number} options.top - The land's height at (x, z).
 * @param {number | ((x: number, z: number) => number)} options.water - The water's level, or its level at a place along the line (a
 *   river's, which falls toward its mouth).
 * @param {Partial<typeof SHORE_CLIFF_DEFAULTS>} [options.look] - Changes to {@link SHORE_CLIFF_DEFAULTS}.
 * @param {(x: number, z: number) => boolean} [options.skip] - Where along the line no cliff stands (a harbour's mouth).
 * @param {(x: number, z: number, salt: number) => number} [options.noise] - Value noise in [0, 1).
 * @param {(hex: number, jitter?: number, random?: () => number) => number[]} [options.color] - sRGB hex to linear colour.
 * @returns {number} How many columns of face were built.
 */
export function buildShoreCliff(
  builder,
  line,
  { top, water, look = {}, skip = () => false, noise = defaultRockNoise(), color = defaultColor },
) {
  const o = { ...SHORE_CLIFF_DEFAULTS, ...look },
    cols = [];
  // the line resampled every `step` metres, each point with the way out to sea (its left)
  for (let i = 0; i + 1 < line.length; i++) {
    const [ax, az] = line[i],
      [bx, bz] = line[i + 1],
      len = Math.hypot(bx - ax, bz - az);
    if (len < 1e-6) continue;
    const n = Math.max(1, Math.round(len / o.step)),
      sx = (bz - az) / len,
      sz = -(bx - ax) / len;
    for (let k = i ? 1 : 0; k <= n; k++) cols.push({ x: lerp(ax, bx, k / n), z: lerp(az, bz, k / n), sx, sz });
  }
  // a corner's columns take the mean of their legs' ways out
  for (let i = 1; i + 1 < cols.length; i++) {
    const a = cols[i - 1],
      c = cols[i + 1];
    if (a.sx !== c.sx || a.sz !== c.sz) {
      const mx = a.sx + c.sx,
        mz = a.sz + c.sz,
        l = Math.hypot(mx, mz) || 1;
      cols[i] = { ...cols[i], sx: mx / l, sz: mz / l };
    }
  }
  const waterAt = typeof water === 'function' ? water : () => water;
  for (const c of cols) {
    c.top = top(c.x - c.sx * o.read, c.z - c.sz * o.read);
    c.water = waterAt(c.x, c.z);
    c.up = c.top >= c.water + o.least && !skip(c.x, c.z);
  }
  // a column's weathering streak: darker in runs down the face, the same at every height (about a third of the face streaked)
  const streakOf = i => (o.streaks ? 1 - o.streaks * smooth(0.45, 0.62, noise(i * 0.37 + o.seed * 2.9, 0.5, 814)) : 1);
  let built = 0,
    from = -1;
  for (let i = 0; i <= cols.length; i++) {
    const up = i < cols.length && cols[i].up;
    if (up && from < 0) from = i;
    if (!up && from >= 0) {
      if (i - from > 1) built += face(from, i - 1);
      from = -1;
    }
  }
  return built;

  // The face over columns from..to: its foot under the water, the tide line, the beds to the top, and the lip on the land.
  function face(from, to) {
    const rows = [],
      tones = [],
      weed = color(o.weed),
      bed = k => color(o.tones[k % o.tones.length]),
      span = o.rows;
    for (let r = 0; r <= span + 2; r++) {
      const points = [],
        colours = [];
      for (let i = from; i <= to; i++) {
        const c = cols[i],
          back = 1 - o.proud, // the noise under which the face falls back behind its line
          bulge = (noise(i * 0.13 + o.seed * 3.3, r * 0.12, 813) - back) * 2 * o.bulge,
          jag = (noise(i * 0.43 + o.seed * 7.1, r * o.grain, 811) - back) * 2 * o.jag + bulge;
        const water = c.water;
        let y, out, tone;
        if (r === 0) {
          y = water - o.depth;
          out = 1.2;
          tone = weed.map(v => v * 0.6);
        } else if (r === 1) {
          y = water + o.tide;
          out = jag * 0.5;
          tone = weed;
        } else if (r <= span + 1) {
          const f = (r - 1) / span;
          y = lerp(water + o.tide, c.top, f);
          out = jag * (r === span + 1 ? 0.3 : 1) - o.lean * (y - water);
          let shade = (0.88 + 0.24 * noise(i * 0.21, r * 1.3 + o.seed, 812)) * streakOf(i);
          if (o.pocks && r <= span && smooth(0.25, 0.85, noise(i * 0.93 + o.seed * 5.7, r * 1.71, 815)) > 1 - o.pocks) {
            out -= o.pit;
            shade *= 0.62;
          }
          tone = bed(r + (o.shift ? (i / o.shift) | 0 : 0)).map(v => v * shade);
        } else {
          // the lip, back on the land's edge
          y = c.top - 0.3;
          out = -o.lip - o.lean * (c.top - water);
          tone = bed(r).map(v => v * 0.9);
        }
        points.push([c.x + c.sx * out, y, c.z + c.sz * out]);
        colours.push(tone);
      }
      rows.push(points);
      tones.push(colours);
    }
    rockSheet(builder, rows, tones, { crease: 0.55, inside: true });
    return to - from + 1;
  }
}
