/**
 * The hedges, walls, ditches and orchard trees that part a farm's fields.
 *
 * ```js
 * const survey = createFieldSurvey({ noise: createNoise(3).vnoise, road: () => 40, river: () => 50, height: () => 15, clear: () => true, stamp() {}, random: mulberry32 }),
 *   fields = { ...{ x: -160, z: -160, w: 320, d: 320, scale: 2 }, parcels: [], yards: [], tracks: [], ditches: [] };
 * survey.plan(fields, { seed: 55, areas: [{ x: -120, z: -120, dx: [60, 60, 60, 60], dz: [60, 60, 60, 60], slant: 0.02 }], yards: [], roads: [] }, [], 64);
 * survey.layOut(fields);
 * survey.draw(fields);
 * const { cells, trees } = planFieldBoundaries({ fields, survey, ground: groundAt, hash: createHash(3), random: mulberry32(9) }); // for a farm's fields, once they are mapped
 * ```
 *
 * @level place
 * @need hedges, walls, ditches and orchards between the fields of a farm
 * @module
 */

import { lerp } from '../../math/numbers/scalar.js';
import { C } from '../builder/primitives.js';
import { createWallCells } from './wall-cells.js';

/**
 * What stands on a farm's parcels, in metres: the boundary a survey gave each side of a parcel (0 a ditch; 1 to 3 a hedge, 4 and 5
 * a wall; 6 and above an open balk of grass) with a hedge's lengths every so far, a few missing and a few grown out to trees; the
 * length of drystone wall laid at a time so it follows a boundary's bends, and the share of hedges and walls with a gap left for
 * a gate; an orchard's trees along and across the rows; the cells the stones and strips are gathered into; a drain's strip (four
 * points across, tapering at both ends, its wet silt and its waterlogged gravel); and the kinds a hedge length and a fruit tree
 * are to the caller's cover.
 */
export const FARM_BOUNDARIES = Object.freeze({
  bound: { hedge: [1, 3], wall: [4, 5] },
  hedge: { step: 2, size: [0.85, 1.25], gaps: 0.05, trees: 0.04 },
  wallStep: 4,
  gateShare: 0.45,
  gateSeed: 359,
  orchard: { along: 6.4, across: 6.2, shake: 0.42, kept: 0.92 },
  cell: 140,
  wallHeight: [0.84, 0.16],
  ditch: {
    across: [-1, -0.45, 0.35, 1],
    width: [1.25, 0.35],
    over: 0.08,
    lift: 0.035,
    taper: 0.22,
    colours: [0x52442d, 0x73654d],
    jitter: 0.14,
  },
});

/**
 * Plan what stands on a farm's parcels from the field map: fruit trees in the orchards and hedge lengths (with a tree now and
 * then) along the hedges, each as a row for the caller's cover; drystone walls along the walled sides, with here and there a gap
 * for a gate, as copies of one stone gathered into cells with the box each cell's walls are drawn as from afar; and a carved
 * strip of silt and gravel along every drain. The wall the plan lays is kept for the caller to lay a farmyard's walls with, from
 * the same stream. Pure arithmetic over the caller's readers.
 *
 * @param {object} options
 * @param {object} options.fields - The survey's record (`createFieldSurvey`): its parcels with their uses and sides, and its drains.
 * @param {ReturnType<import('./field-survey.js').createFieldSurvey>} options.survey - The survey, for a parcel's sides and points.
 * @param {(x: number, z: number) => number} options.ground - The terrain's height at a place, metres.
 * @param {(x: number, z: number) => boolean} options.valid - Whether a tree or wall may stand at a place: the caller keeps them off
 *   its roads, its drains, its farmyards and their tracks, and off ground it keeps clear.
 * @param {(ix: number, iz: number, seed: number) => number} options.hash - Seeded coordinate hash (`createHash`), for the gates.
 * @param {Function} options.random - A repeatable stream, drawn from for every tree, wall and drain.
 * @param {{ hedge: number, tree: number }} [options.kinds] - What a hedge length and a fruit tree are to the caller's cover.
 * @param {(foot: { x: number, z: number, halfLength: number, halfDepth: number, yaw: number }) => void} [options.collide] - Called with each wall segment's collider footprint.
 * @param {number[]} [options.stonePalette] - Optional field-stone colours (sRGB) forwarded to `planDrystoneWall`.
 * @param {Partial<typeof import('./drystone-wall.js').DRYSTONE_WALL>} [options.wallShape] - Optional wall overrides forwarded to `planDrystoneWall`.
 * @param {Partial<typeof FARM_BOUNDARIES>} [options.shape] - Changes to {@link FARM_BOUNDARIES}.
 * @returns {{ cells: Map<string, { stones: number[], tints: number[], far: import('../builder/builder.js').GB, ditches: import('../builder/builder.js').GB }>, trees: number[], wall: Function }}
 *   `cells`: by 140 m square, the stones of its walls (a matrix to a stone, and a linear colour to a stone), their far boxes as
 *   parts, and its drains' strips as parts; `trees`: rows `[x, z, kind, scale, shade]`, a hedge's with its heading after;
 *   `wall(a, b, height)`: lays a wall from `a` to `b` and returns its foot for the caller's walker to collide with.
 */
export function planFieldBoundaries({
  fields,
  survey,
  ground,
  valid = () => true,
  hash,
  random,
  kinds = { hedge: 3, tree: 4 },
  collide = () => {},
  stonePalette,
  wallShape,
  shape = {},
}) {
  const {
    bound: BOUND,
    hedge: HEDGE,
    wallStep: WALL_STEP,
    gateShare: GATE_SHARE,
    gateSeed: GATE_SEED,
    orchard: ORCHARD,
    cell: CELL,
    wallHeight: WALL_HEIGHT,
    ditch: DITCH,
  } = { ...FARM_BOUNDARIES, ...shape };
  const rng = random,
    USE = survey.USE;
  const { cells, batch, wall } = createWallCells({ ground, random: rng, cell: CELL, palette: stonePalette, shape: wallShape, collide }),
    trees = [];

  for (const parcel of fields.parcels) {
    if (parcel.use === USE.orchard)
      survey.points(fields, parcel, ORCHARD.along, ORCHARD.across, ORCHARD.shake, rng, (x, z, lot) => {
        if (lot[1] > 0.9 && valid(x, z) && rng() < ORCHARD.kept) trees.push([x, z, kinds.tree, 0.36 + rng() * 0.18, 0.88]);
      });
    for (let e = 0; e < 4; e++) {
      const bound = parcel.edges[e];
      if (bound < BOUND.hedge[0] || bound > BOUND.wall[1]) continue;
      const hedge = bound <= BOUND.hedge[1],
        line = survey.boundary(parcel, e, hedge ? HEDGE.step : WALL_STEP);
      const [cx, cz] = parcel.ring[e * 2],
        gate = hash(e, Math.floor(cx) + 14 * Math.floor(cz), GATE_SEED) < GATE_SHARE ? Math.floor(line.length * 0.57) : -1;
      for (let i = 0; i + 1 < line.length; i++) {
        const a = line[i],
          b = line[i + 1];
        if (i === gate || !valid(...a) || !valid(...b)) continue;
        if (!hedge) wall(a, b, WALL_HEIGHT[0] + rng() * WALL_HEIGHT[1]);
        else if (rng() > HEDGE.gaps) {
          const along = Math.atan2(-(b[1] - a[1]), b[0] - a[0]) + (rng() - 0.5) * 0.3;
          trees.push([a[0], a[1], kinds.hedge, lerp(HEDGE.size[0], HEDGE.size[1], rng()), 0.8 + rng() * 0.2, along]);
          if (rng() < HEDGE.trees) trees.push([a[0], a[1], kinds.tree, 0.72 + 0.48 * rng(), 0.94]);
        }
      }
    }
  }
  // the drains: a carved bed with a seam of exposed silt and waterlogged gravel, four points across, tapering to nothing at both ends
  for (const path of fields.ditches) {
    const strip = [];
    for (let i = 0; i < path.length; i++) {
      const [x, z] = path[i],
        a = path[Math.max(0, i - 1)],
        b = path[Math.min(path.length - 1, i + 1)];
      const dx = b[0] - a[0],
        dz = b[1] - a[1],
        d = Math.hypot(dx, dz) || 1,
        taper = Math.min(1, (i + 1) * DITCH.taper, (path.length - i) * DITCH.taper);
      const row = DITCH.across.map(v => {
        const w = v * taper * (DITCH.width[0] + rng() * DITCH.width[1]),
          px = x - (dz / d) * w,
          pz = z + (dx / d) * w;
        return [px, ground(px, pz) + DITCH.over + Math.abs(v) * DITCH.lift, pz];
      });
      if (i > 0) {
        const prev = strip[i - 1],
          gb = batch(x, z).ditches;
        for (let j = 0; j < 3; j++) {
          const color = C(DITCH.colours[j === 1 ? 0 : 1], DITCH.jitter, rng);
          for (const v of [prev[j], prev[j + 1], row[j], row[j], prev[j + 1], row[j + 1]]) gb.raw(...v, 0, 1, 0, ...color);
        }
      }
      strip.push(row);
    }
  }
  return { cells, trees, wall };
}
