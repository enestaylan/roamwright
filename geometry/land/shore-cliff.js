/**
 * A sea cliff along a shore: one creased rock sheet from under the water up to the land's edge, following a line along the
 * cliff's foot, its face broken back and forth by noise, leaning a little inland as it rises, banded in beds and dark and weedy
 * below the high-tide line. It stands over the steep slope a land's ground makes at a cliff (a terrain's cells are too coarse
 * for a sheer face), reading the land's height just inland of each column for its top, and ending where the land falls low.
 * Worker-safe; deterministic for a seed.
 *
 * ```js
 * buildShoreCliff(into, [[0, 0], [60, 8], [120, 0]], { top: () => 18, water: 0 });
 * ```
 *
 * @level part
 * @need a sea cliff all along a high coast, down into the water
 * @module
 */

import { lerp, sstep as smooth } from '../../math/numbers/scalar.js';
import { rockSheetWork } from '../shapes/creased-sheet.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { defaultValueNoise } from '../builder/defaults.js';
import { C as defaultColor } from '../builder/primitives.js';

const CLEAR = 0.5; // metres: the steps in which a hollow of the face is brought out until the land behind it is covered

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
export const buildShoreCliff = (builder, line, options) => atOnce(shoreCliffWork(builder, line, options));

/**
 * {@link buildShoreCliff} in steps (runtime/frames/in-steps.js), for a page that must not be held while a long cliff is shaped.
 * @param {object} builder - As buildShoreCliff's.
 * @param {[number, number][]} line - As buildShoreCliff's.
 * @param {object} options - As buildShoreCliff's.
 * @returns {Generator<void, number>} Its value is how many columns of face were built.
 */
export function* shoreCliffWork(builder, line, options) {
  const { top, water, look = {}, skip = () => false, noise = defaultValueNoise(), color = defaultColor } = options;
  const settings = { ...SHORE_CLIFF_DEFAULTS, ...look },
    cols = [];
  // the line resampled every `step` metres, each point with the way out to sea (its left)
  for (let i = 0; i + 1 < line.length; i++) {
    const [ax, az] = line[i],
      [bx, bz] = line[i + 1],
      len = Math.hypot(bx - ax, bz - az);
    if (len < 1e-6) continue;
    const n = Math.max(1, Math.round(len / settings.step)),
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
  yield;
  const waterAt = typeof water === 'function' ? water : () => water;
  for (const c of cols) {
    c.top = top(c.x - c.sx * settings.read, c.z - c.sz * settings.read);
    c.water = waterAt(c.x, c.z);
    c.up = c.top >= c.water + settings.least && !skip(c.x, c.z);
  }
  yield;
  // a column's weathering streak: darker in runs down the face, the same at every height (about a third of the face streaked)
  const streakOf = i => (settings.streaks ? 1 - settings.streaks * smooth(0.45, 0.62, noise(i * 0.37 + settings.seed * 2.9, 0.5, 814)) : 1);
  let built = 0,
    from = -1;
  for (let i = 0; i <= cols.length; i++) {
    const up = i < cols.length && cols[i].up;
    if (up && from < 0) from = i;
    if (!up && from >= 0) {
      if (i - from > 1) built += yield* face(from, i - 1);
      from = -1;
    }
  }
  return built;

  // How far out a hollow of the face lies at height `y`: as far back as it was broken, or, where the land itself would stand out
  // there before it, brought out until it is clear of the land. Never out past the line, which is drawn before the land.
  function clearOfLand(column, out, y) {
    const landAt = aside => top(column.x + column.sx * aside, column.z + column.sz * aside);
    for (let aside = out; aside <= 0; aside += CLEAR) if (landAt(aside) <= y) return aside;
    return out;
  }

  // The face over columns from..to: its foot under the water, the tide line, the beds to the top, and the lip on the land.
  function* face(from, to) {
    const rows = [],
      tones = [],
      weed = color(settings.weed),
      bed = k => color(settings.tones[k % settings.tones.length]),
      span = settings.rows;
    for (let row = 0; row <= span + 2; row++) {
      const points = [],
        colours = [];
      for (let i = from; i <= to; i++) {
        const column = cols[i],
          back = 1 - settings.proud, // the noise under which the face falls back behind its line
          bulge = (noise(i * 0.13 + settings.seed * 3.3, row * 0.12, 813) - back) * 2 * settings.bulge,
          jag = (noise(i * 0.43 + settings.seed * 7.1, row * settings.grain, 811) - back) * 2 * settings.jag + bulge;
        const water = column.water;
        let y, out, tone;
        if (row === 0) {
          y = water - settings.depth;
          out = 1.2;
          tone = weed.map(v => v * 0.6);
        } else if (row === 1) {
          y = water + settings.tide;
          out = clearOfLand(column, jag * 0.5, water);
          tone = weed;
        } else if (row <= span + 1) {
          const f = (row - 1) / span;
          y = lerp(water + settings.tide, column.top, f);
          out = jag * (row === span + 1 ? 0.3 : 1) - settings.lean * (y - water);
          let shade = (0.88 + 0.24 * noise(i * 0.21, row * 1.3 + settings.seed, 812)) * streakOf(i);
          if (
            settings.pocks &&
            row <= span &&
            smooth(0.25, 0.85, noise(i * 0.93 + settings.seed * 5.7, row * 1.71, 815)) > 1 - settings.pocks
          ) {
            out -= settings.pit;
            shade *= 0.62;
          }
          if (row <= span) out = clearOfLand(column, out, y); // the top row lies on the land's edge
          tone = bed(row + (settings.shift ? (i / settings.shift) | 0 : 0)).map(v => v * shade);
        } else {
          // the lip, back on the land's edge
          y = column.top - 0.3;
          out = -settings.lip - settings.lean * (column.top - water);
          tone = bed(row).map(v => v * 0.9);
        }
        points.push([column.x + column.sx * out, y, column.z + column.sz * out]);
        colours.push(tone);
      }
      rows.push(points);
      tones.push(colours);
      yield;
    }
    yield* rockSheetWork(builder, rows, tones, { crease: 0.55, inside: true });
    return to - from + 1;
  }
}
