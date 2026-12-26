/**
 * How far nature moves a shore from the line it was drawn as: headlands where the rock is hard and wide bays between them, smaller
 * bays and points on those, the long arcs no straight reach outlasts, and the coves of a rocky coast.
 *
 * {@link createCoastWander} is the measure itself, which `coastline.js` lays on the outline of a whole land. {@link createShoreBend}
 * bends any ground by it: a place whose ground is a formula, with a shore that would run dead straight for as far as it is
 * asked, is asked a little to one side of where one stands, and its shore, its beach and the colours along it wander together.
 * {@link createHeldWander} wears any drawn rim the same way, a scarp's or a terrace's, but near what must keep its ground.
 *
 * ```js
 * const wander = createCoastWander({ noise: createNoise(7), hard: 0.6 });
 * ```
 *
 * @level part
 * @need a drawn shore that strays into headlands, bays and coves
 * @module
 */

import { spacedCurve } from '../../math/plane/curve.js';
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { createClearings } from './land-clearings.js';

/** How far a coast strays from its outline, in metres unless said. */
export const COAST_WANDER = {
  /** Headlands and the wide bays between them: the length of one, and how far either stands from the outline. */
  headland: [1450, 400],
  /** The bays within those: their length, and their depth on a sandy coast and on a rocky one. */
  bay: [340, 30, 190],
  /** The long arcs every shore swings in, which no straight reach outlasts: their length there and back, and their depth. */
  arc: [420, 40],
  /** Coves and points: their length, and their depth on a rocky coast (none on a sandy one). */
  cove: [130, 90],
};

/**
 * The wander of a coast, as three measures a caller puts together.
 *
 * @param {object} options
 * @param {{ vnoise: (x: number, z: number, seed: number) => number, fbm: (x: number, z: number, octaves: number, seed: number) => number }} options.noise - Smooth noise, 0 to 1.
 * @param {number | ((x: number, z: number) => number)} [options.hard=0.45] - How hard the coast's rock is, 0 (sand) to 1 (cliffs), before chance varies it along the shore.
 * @param {number} [options.seed=0] - Another coast from the same outline.
 * @param {typeof COAST_WANDER} [options.shape] - The measures, whole: {@link COAST_WANDER} when omitted.
 * @returns {{ swingAt: (x: number, z: number) => number, rockAt: (x: number, z: number, swing: number) => number, detailAt: (x: number, z: number, rock: number) => number }}
 * `swingAt`: the headlands and wide bays, about -1 to 1 and to be multiplied by `headland[1]`; `rockAt`: how rocky the shore is, 0 to
 * 1, on a headland (its `swing`) more than in a bay; `detailAt`: metres the shore's finer shape moves it, for that rock.
 */
export function createCoastWander({ noise: { vnoise, fbm }, hard = 0.45, seed = 0, shape = COAST_WANDER }) {
  const swingAt = (x, z) =>
    2 * (fbm(x / shape.headland[0], z / shape.headland[0], 2, seed + 71) - 0.5) + 0.7 * (vnoise(x / 610, z / 610, seed + 72) - 0.5);
  const rockAt = (x, z, swing) => {
    const base = typeof hard === 'function' ? hard(x, z) : hard;
    // a headland stands because its rock is hard, so the rock goes with it
    return sstep(0.12, 0.88, base + 0.55 * swing + 0.5 * (vnoise(x / 900, z / 900, seed + 73) - 0.5));
  };
  function detailAt(x, z, rock) {
    const [bayLength, sandyBay, rockyBay] = shape.bay,
      [coveLength, coveDepth] = shape.cove,
      // the folds of a noise are narrow and what lies between them round: points and bays
      fold = Math.abs(2 * vnoise(x / bayLength + 0.7 * vnoise(x / 700, z / 700, seed + 75), z / bayLength, seed + 74) - 1);
    // chance leaves a noise level for half a kilometre here and there; two slow waves whose beat wanders never are
    const turn = (2 * Math.PI) / shape.arc[0],
      drift = 2.4 * vnoise(x / 1300, z / 1300, seed + 80),
      arcs = Math.sin(x * turn + drift) + Math.sin(z * turn * 0.93 - 1.3 * drift);
    let out = lerp(sandyBay, rockyBay, rock) * (0.42 - fold) * 1.6 + shape.arc[1] * arcs;
    if (rock > 0.05) {
      const cove = Math.abs(2 * vnoise(x / coveLength, z / coveLength, seed + 76) - 1);
      out += coveDepth * rock * rock * (0.4 - cove) + 12 * rock * (vnoise(x / 62, z / 62, seed + 77) - 0.5);
    }
    return out;
  }
  return { swingAt, rockAt, detailAt };
}

/**
 * How {@link createShoreBend} differs from a coast laid on an outline: it has no outline, whose own turns would keep a shore from
 * running straight for miles, so the whole shore sweeps besides.
 */
export const SHORE_BEND = {
  /** The sweep of the whole shore: its length, and how far it stands out or in at the most, in metres. */
  sweep: [5200, 900],
  /** A place is moved along two ways at once, each by this share of a coast's wander. */
  share: 0.8,
  /** How far each way's own measure is turned (radians), so that its waves run along no axis and not with the other's. */
  turns: [0.5, 1.9],
};

const ACROSS_SEED = 4001, // seeds between the two ways,
  SWEEP_SEED = 82; //        and the sweep's

/**
 * Bends a ground so that its shores wander: where to ask it for what lies at a place.
 *
 * @param {object} options
 * @param {{ vnoise: Function, fbm: Function }} options.noise - Smooth noise, 0 to 1, as {@link createCoastWander} takes it.
 * @param {(x: number, z: number) => number} options.freeAt - How freely the shore may wander at a place, 0 (as drawn: where something
 * stands) to 1. It should rise over some hundreds of metres, or the shore is drawn out along its edge.
 * @param {number} [options.finest=0] - Metres between the points the ground is read at: coves narrower than a few of them are left out.
 * @param {number | ((x: number, z: number) => number)} [options.hard=0.45] - How hard the coast's rock is, 0 to 1.
 * @param {number} [options.seed=0] - Another coast.
 * @param {Partial<typeof COAST_WANDER>} [options.shape] - Changes to {@link COAST_WANDER}.
 * @returns {(x: number, z: number, out: [number, number]) => [number, number]} Writes to `out` the place to ask for (x, z), and returns it.
 */
export function createShoreBend({ noise, freeAt, finest = 0, hard = 0.45, seed = 0, shape = {} }) {
  const measures = { ...COAST_WANDER, ...shape },
    [sweepLength, sweepDepth] = SHORE_BEND.sweep,
    rockiest = finest * 4 > measures.cove[0] ? 0.05 : 1, // the bays stay, the coves go
    ways = SHORE_BEND.turns.map((turn, i) => ({
      seed: seed + i * ACROSS_SEED,
      cos: Math.cos(turn),
      sin: Math.sin(turn),
      coast: createCoastWander({ noise, hard, seed: seed + i * ACROSS_SEED, shape: measures }),
    }));
  // Metres a place is moved along one of the two ways.
  function moved(way, x, z, free) {
    const along = x * way.cos - z * way.sin,
      across = x * way.sin + z * way.cos,
      swing = way.coast.swingAt(along, across),
      detail = way.coast.detailAt(along, across, Math.min(rockiest, way.coast.rockAt(along, across, swing))),
      sweep = 2 * sweepDepth * (noise.vnoise(along / sweepLength, across / sweepLength, way.seed + SWEEP_SEED) - 0.5);
    return free * (SHORE_BEND.share * (measures.headland[1] * swing + detail) + free * sweep);
  }
  return function bend(x, z, out) {
    const free = freeAt(x, z);
    out[0] = x;
    out[1] = z;
    if (free > 0) {
      out[0] += moved(ways[0], x, z, free);
      out[1] += moved(ways[1], x, z, free);
    }
    return out;
  };
}

/**
 * The wander of a coast for a rim that was drawn, held back near what stands: the rim runs in spurs and coves where it is free and
 * as drawn by the roads and places it must not touch.
 *
 * @param {object} options
 * @param {{ vnoise: (x: number, z: number, seed: number) => number, fbm: (x: number, z: number, octaves: number, seed: number) => number }} options.noise - Smooth noise, 0 to 1.
 * @param {typeof COAST_WANDER} [options.shape] - The measures, whole: {@link COAST_WANDER} when omitted.
 * @param {number} [options.seed=0] - Another rim from the same drawing.
 * @param {number | ((x: number, z: number) => number)} [options.hard=0.45] - How hard the rock is, 0 to 1, as {@link createCoastWander} takes it.
 * @param {{ line: [number, number][], clear: number }[]} [options.lines=[]] - Lines [x, z] to keep off, and within how many metres of each the rim is as drawn.
 * @param {[number, number, number][]} [options.spots=[]] - Places to keep off: x, z and that distance in metres.
 * @param {number} [options.fade=150] - Metres past those distances over which the rim comes free.
 * @param {number} [options.spacing=60] - Metres between the points a line is kept at; well under twice the least `clear`.
 * @returns {(x: number, z: number) => number} Metres the rim moves at a point, 0 where it is held.
 */
export function createHeldWander({ noise, shape = COAST_WANDER, seed = 0, hard = 0.45, lines = [], spots = [], fade = 150, spacing = 60 }) {
  const wander = createCoastWander({ noise, hard, seed, shape }),
    held = createClearings({ fade });
  held.set([...lines.flatMap(({ line, clear }) => spacedCurve(line, spacing).map(([x, z]) => [x, z, clear])), ...spots]);
  return (x, z) => {
    const free = held.clearOf(x, z);
    if (free === 0) return 0;
    const swing = wander.swingAt(x, z);
    return free * (shape.headland[1] * swing + wander.detailAt(x, z, wander.rockAt(x, z, swing)));
  };
}
