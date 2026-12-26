/**
 * A river's line carried on past the ground it was drawn for. A land draws a river to its edge; the country past that edge goes on
 * (`land-edge.js`), and so does the river: upstream to a source in rising ground, downstream to the sea or out of sight, in bends
 * as wide as its water makes them, its level following the ground.
 *
 * ```js
 * const river = {
 *     id: 'beck',
 *     width: 12,
 *     pts: [
 *       [0, 0],
 *       [300, 40],
 *     ],
 *     level: [40, 30],
 *   },
 *   mouth = { metres: 900, toward: [1, 0] },
 *   long = runRiverOn(river, { mouth, ground: () => 20, sea: 0, vnoise: createNoise(7).vnoise });
 * ```
 *
 * @level part
 * @need a river that goes on past the edge of the ground it was drawn for
 * @module
 */

import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { spacedCurve } from '../../math/plane/curve.js';

/** The shape of a river's run past its drawn line, in metres unless said. */
export const RIVER_RUN_SHAPE = {
  /** One bend and the next together, in widths of the river, at the least and the most: what rivers have. */
  bend: [9, 26],
  /** How far a bend turns the river out of its way, in radians, at the least and the most. */
  turn: [0.1, 1],
  /** How far the way itself wanders, in radians either side, and over how many metres. */
  stray: 0.7,
  strayOver: 1700,
  /** Over how many metres from the drawn line the bends and the wandering come in. */
  ease: 500,
  /** Metres from point to point of the longer river's line, */
  step: 8,
  /** and to how many points of a run one mark of its water's level. */
  marked: 12,
  /** The water lies this far under the ground it runs over, */
  under: 1.4,
  /** but falls at the most so many metres to a metre of its run, and at the least so many. */
  falls: [0.12, 0.0004],
  /** Upstream it springs where the ground falls this far below its water. */
  spring: 3,
};

/**
 * @typedef {object} RiverRun
 * @property {number} metres - How long the run is, at the most.
 * @property {[number, number]} toward - The direction it makes for, X and Z, away from the drawn line.
 */

/**
 * A river with its line carried on from its source, its mouth or both.
 * @param {import('./land-waters-shape.js').River} river - The river as drawn.
 * @param {object} options
 * @param {RiverRun | null} [options.source] - The run upstream from its source.
 * @param {RiverRun | null} [options.mouth] - The run downstream from its mouth; it ends where it comes to the sea.
 * @param {(x: number, z: number) => number} options.ground - The ground past the drawn line, without the river.
 * @param {number} options.sea - The sea's level.
 * @param {(x: number, z: number, channel: number) => number} options.vnoise - Seeded value noise, 0 to 1.
 * @param {number} [options.seed=0] - The noise's channel: another for each river, or two bend alike.
 * @param {Partial<typeof RIVER_RUN_SHAPE>} [options.shape] - Changes to {@link RIVER_RUN_SHAPE}.
 * @returns {import('./land-waters-shape.js').River & { own: [number, number] }} The longer river: its levels are marks
 * along its `line`, `own` is the stretch of it (fractions of its length) that was drawn, whose water, width and `dryBank` stay as they
 * were, and with a run from its mouth that does not come to the sea it `dies` on dry land.
 */
export function runRiverOn(river, { source = null, mouth = null, ground, sea, vnoise, seed = 0, shape = {} }) {
  const settings = { ...RIVER_RUN_SHAPE, ...shape },
    { pts, level } = river,
    course = spacedCurve(pts, settings.step), // the drawn line, and the runs at its own even steps
    step = Math.hypot(course[1][0] - course[0][0], course[1][1] - course[0][1]);
  // The points of a run from `end`, whose neighbour within the drawn line is `inner`, each with its water's level: `up` is 1
  // upstream, -1 downstream.
  function run(end, inner, from, { metres, toward }, up, channel) {
    const way = Math.atan2(toward[1], toward[0]),
      turn = angle => Math.atan2(Math.sin(angle), Math.cos(angle)),
      leaves = turn(Math.atan2(end[1] - inner[1], end[0] - inner[0]) - way), // the drawn line's own heading, let go as the run goes on
      out = [];
    let [x, z] = end,
      y = from,
      phase = 0; // of the bend it is in
    for (let s = step; s <= metres; s += step) {
      const eased = sstep(0, settings.ease, s),
        stray = 2 * settings.stray * (vnoise(s / settings.strayOver, 0.5, channel) - 0.5),
        // no two bends are of one length, or turn as far
        bend = river.width * lerp(settings.bend[0], settings.bend[1], vnoise(s / (20 * river.width), 7.5, channel) ** 1.5),
        strength = lerp(settings.turn[0], settings.turn[1], vnoise(s / (13 * river.width), 3.5, channel)),
        heading = way + leaves * (1 - eased) + eased * (stray + strength * Math.sin((phase += (2 * Math.PI * step) / bend)));
      x += Math.cos(heading) * step;
      z += Math.sin(heading) * step;
      const h = ground(x, z);
      if (up < 0 && h < sea) {
        out.push([x, z, sea]);
        return { out, toSea: true };
      }
      if (up > 0 && h < y - settings.spring) break;
      const least = y + up * settings.falls[1] * step,
        most = y + up * settings.falls[0] * step;
      y = Math.max(clamp(h - settings.under, Math.min(least, most), Math.max(least, most)), sea);
      out.push([x, z, y]);
    }
    return { out, toSea: false };
  }
  const head = source ? run(course[0], course[1], level[0], source, 1, seed).out.reverse() : [],
    { out: tail, toSea } = mouth ? run(course.at(-1), course.at(-2), level[1], mouth, -1, seed + 1) : { out: [], toSea: false },
    drawnSteps = course.length - 1,
    count = head.length + drawnSteps + tail.length, // steps from point to point
    ownFrom = head.length / count,
    ownTo = (head.length + drawnSteps) / count,
    along = t => lerp(ownFrom, ownTo, t),
    drawn = river.marks?.length
      ? river.marks
      : // the eased fall of a river without marks (land-waters.js), as marks
        Array.from({ length: 31 }, (_, i) => [(i + 1) / 32, lerp(level[0], level[1], 1 - (1 - (i + 1) / 32) ** 2)]),
    spaced = (_, i, all) => i % settings.marked === 0 || i === all.length - 1,
    marks = [
      ...head.map(([, , y], i) => [i / count, y]).filter(spaced),
      [ownFrom, level[0]],
      ...drawn.map(([t, y]) => [along(t), y]),
      [ownTo, level[1]],
      ...tail.map(([, , y], i) => [(head.length + drawnSteps + i + 1) / count, y]).filter(spaced),
    ],
    place = ([x, z]) => [x, z];
  return {
    ...river,
    pts: [...head.map(place), ...pts, ...tail.map(place)],
    line: [...head.map(place), ...course, ...tail.map(place)],
    level: [marks[0][1], marks.at(-1)[1]],
    marks: marks.filter(([t]) => t > 0 && t < 1),
    own: [ownFrom, ownTo],
    ...(mouth && !toSea ? { dies: true } : {}),
    ...(river.dryBank ? { dryBank: { ...river.dryBank, t: river.dryBank.t.map(along) } } : {}),
  };
}
