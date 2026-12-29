/**
 * Where the landing stages of a town stand along its shore, which vessel lies alongside to be unloaded, and where people are at work about them, as numbers
 * alone: each runs straight out from the water's edge wherever that lies, its planks above the water and the ground. `standLandings` builds them
 * (`landingStage`), and the planks to the vessels. Worker-safe.
 *
 * ```js
 * import { aboutLandings, planLandings } from 'roamwright/geometry/towns/landing-plan.js';
 *
 * const stages = planLandings({
 *   stages: [{ x: -40, long: 12, wide: 2.4 }, { x: 10, long: 20, wide: 4, goods: ['casks'] }],
 *   shoreAt: (x, z) => 50 + x / 10 - z, // land to the north
 *   heightAt: (x, z) => (50 + x / 10 - z) / 8,
 *   out: () => 200, isNorth: true,
 * });
 * aboutLandings(stages, { gates: [[0, 20]], about: [{ aside: -4, ahead: -5, faces: 1.2, look: 'merchant', does: 'talk' }] }); // rows of people
 * ```
 *
 * @level whole
 * @need landing stages along a town's shore, and porters between them and the gates
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { hullDimensions } from '../../motion/ships/hull-hydrostatics.js';
import { shoreLine } from '../ground/shore-line.js';
import { gangplank } from '../props/boarding-parts.js';
import { shipNumbers } from '../ships/ship-kinds.js';
import { landingStage } from './landing-stage.js';

const EITHER_SIDE = 9, // metres along the shore by which the way it runs is told
  ALONGSIDE = { gap: 0.9, out: 0.62, apart: 3.4, over: 0.45 }, // metres of water between a stage and a hull, how far out her middle lies (a share of the stage),
  // from one plank to the next, and how far one reaches in over her rail
  FILE = { inland: 9, aside: 0.55, out: 0.55 }; // metres a file of porters goes on past its gate, keeps to its side of the way, and how far out on the stage it turns

/**
 * One that stands, with the words of `landingStage` it was given, and `berth`, the vessel that lies alongside: `{ ship, side }`, a kind's name and 1 for the side its
 * `aside` runs to (its left as one looks out along it), -1 for the other.
 * @typedef {{ x: number, y: number, z: number, turn: number, long: number, wide: number }} Landing `x`, `y`, `z` the middle of its shore end on the
 *   planks, `turn` the way it runs out, radians from +z.
 */

/**
 * @param {object} options Metres.
 * @param {{ x: number, long: number, wide: number }[]} options.stages Each by how far to the east it is, with words for `landingStage`.
 * @param {(x: number, z: number) => number} options.shoreAt How far in from the water's edge, less than 0 out on it.
 * @param {(x: number, z: number) => number} options.heightAt The ground over the water.
 * @param {(x: number) => number} options.out A place on the water at an `x`, from where the shore is looked for.
 * @param {boolean} [options.isNorth=false] The land lies to the north of the water.
 * @param {number} [options.foot=8] How far in from the edge their shore ends lie.
 * @param {number} [options.over=1.25] How high over the water their planks lie at least.
 * @returns {Landing[]}
 */
export function planLandings({ stages, shoreAt, heightAt, out, isNorth = false, foot = 8, over = 1.25 }) {
  return stages.map(stage => {
    const { x } = stage,
      [[ax, az], [, z], [bx, bz]] = shoreLine({
        shoreAt,
        span: [x - EITHER_SIDE, x + EITHER_SIDE],
        away: foot,
        out,
        isNorth,
        every: EITHER_SIDE,
      });
    return { ...stage, z, y: Math.max(over, heightAt(x, z) + 0.12), turn: Math.atan2(az - bz, bx - ax) + (isNorth ? 0 : Math.PI) };
  });
}

/**
 * Builds them.
 *
 * @param {Landing[]} landings
 * @param {(x: number, z: number) => object} siteAt The house kit's site for a place, its ground known.
 * @param {object} [words] For all of them: what `landingStage` takes; the seed of each is one more.
 * @returns {ReturnType<typeof landingStage>[]}
 */
export function standLandings(landings, siteAt, { seed = 0, ...words } = {}) {
  return landings.map(({ x, y, z, turn, berth: _berth, ...own }, i) => {
    const site = siteAt(x, z),
      up = y - (site.groundAt?.(x, z) ?? 0); // what stands `onGround` is counted from there
    return landingStage(site, {
      ...{ at: new Matrix4().makeRotationY(turn).setPosition(x, up, z), water: y, down: y + 4, onGround: true, seed: seed + i },
      ...{ ashore: 3 + (i % 3), racks: own.goods?.includes('nets') ? 2 : 0 },
      ...words,
      ...own,
    });
  });
}

/**
 * The vessels that lie alongside the stages with a `berth`, their bows to the land, and the planks that go up to each over her rail.
 *
 * @param {Landing[]} landings
 * @returns {{ moored: [string, number, number, number][], planks: { x: number, y: number, z: number, turn: number, rise: number, long: number }[] }} `moored`, rows for
 *   `raiseShips`; `planks`, each from its foot on the deck the way it `turn`s, for {@link standPlanks}.
 */
export function planBerths(landings) {
  const moored = [],
    planks = [];
  for (const { x, y, z, turn, long, wide, berth } of landings) {
    if (!berth) continue;
    const { ship, side = 1 } = berth,
      { waist, rail } = shipNumbers(ship),
      half = hullDimensions(shipNumbers(ship), 1).beam / 2,
      beside = (aside, ahead) => [x + Math.cos(turn) * aside + Math.sin(turn) * ahead, z - Math.sin(turn) * aside + Math.cos(turn) * ahead],
      middle = long * ALONGSIDE.out;
    moored.push([ship, ...beside(side * (wide / 2 + ALONGSIDE.gap + half), middle), turn + Math.PI]);
    for (const along of [-0.5, 0.5]) {
      const [px, pz] = beside(side * (wide / 2 - 0.5), middle + along * ALONGSIDE.apart);
      planks.push({ x: px, y: y + 0.03, z: pz, turn: turn + (side * Math.PI) / 2, rise: waist + rail + 0.05 - y, long: 0.5 + ALONGSIDE.gap + ALONGSIDE.over });
    }
  }
  return { moored, planks };
} // prettier-ignore

/**
 * Lays the planks.
 *
 * @param {ReturnType<typeof planBerths>['planks']} planks
 * @param {(x: number, z: number) => object} siteAt The house kit's site for a place.
 * @param {object} [words] What `gangplank` is told besides.
 */
export function standPlanks(planks, siteAt, words = {}) {
  planks.forEach(({ x, y, z, turn, rise, long }, i) =>
    gangplank(siteAt(x, z), { at: new Matrix4().makeRotationY(turn).setPosition(x, y, z), to: [0, rise, long], wide: 0.6, cleats: 4, seed: i, ...words }),
  );
} // prettier-ignore

/**
 * Who is about them, as rows for a world's people (`planPeople`): porters between each and the gate nearest to it, and some of the others at every one.
 *
 * @param {Landing[]} landings
 * @param {object} options
 * @param {number[][]} options.gates `[x, z]` of the ways into the town.
 * @param {string | string[]} [options.porter] The look of those who carry, or several in turn; the crowd's own unless given.
 * @param {{ aside: number, ahead: number, faces: number, look?: string, does?: string }[]} [options.about=[]] The others, from the middle of a shore end:
 *   metres to its right and out along it, and which way they face, radians from the way it runs.
 * @param {number} [options.file=0] How many carry one behind another between a stage and its gate, out on the one side of the way and back on the other; 0 for one who goes
 *   to and fro from either end.
 * @param {number} [options.seed=0]
 * @param {number} [options.kept=0.67] The share of those that each stage has, in turn.
 * @returns {object[]}
 */
export function aboutLandings(landings, { gates, porter, about = [], file = 0, kept = 0.67, seed = 0 }) {
  const chance = mulberry32(seed * 29 + 7);
  return landings.flatMap((landing, i) => {
    const { x, z, turn, long, wide } = landing,
      beside = (aside, ahead) => [x + Math.cos(turn) * aside + Math.sin(turn) * ahead, z - Math.sin(turn) * aside + Math.cos(turn) * ahead],
      away = ([gx, gz]) => Math.hypot(gx - x, gz - z),
      gate = gates.reduce((best, one) => (away(one) < away(best) ? one : best)),
      [out, back] = [beside(0.6, -1.2), beside(-1.2, -2.6)],
      looks = [porter ?? []].flat(),
      lookOf = nth => looks.length && { look: looks[nth % looks.length] };
    // round: out of the town on the right of the way, up to the vessel, and home on the other side
    function inFile() {
      const far = away(gate) || 1,
        [ix, iz] = [(gate[0] - x) / far, (gate[1] - z) / far],
        keep = Math.min(FILE.aside, wide / 2 - 0.35),
        atGate = (side, past) => [gate[0] + ix * past - iz * side * FILE.aside, gate[1] + iz * past + ix * side * FILE.aside],
        points = [atGate(-1, FILE.inland), atGate(-1, 0), beside(keep, -0.6), beside(keep, long * FILE.out), beside(-keep, long * FILE.out), beside(-keep, -0.6), atGate(1, 0), atGate(1, FILE.inland)],
        first = chance();
      return Array.from({ length: file }, (_, k) => ({
        ...{ x: points[0][0], z: points[0][1], walk: points.slice(1), round: true, ...lookOf(i * 2 + k) },
        phase: (first + (k + (chance() - 0.5) * 0.5) / file) % 1,
      }));
    } // prettier-ignore
    const toAndFro = () => [
      { x: out[0], z: out[1], ...lookOf(i * 2), walk: [gate] },
      { x: gate[0] + 1, z: gate[1] + 1, ...lookOf(i * 2 + 1), walk: [back] },
    ];
    return [
      ...(file ? inFile() : toAndFro()),
      ...about
        .filter((_, k) => ((i + k) * 0.381966) % 1 < kept)
        .map(({ aside, ahead, faces, ...own }) => {
          const [px, pz] = beside(aside, ahead);
          return { x: px, z: pz, rot: turn + faces, ...own };
        }),
    ];
  });
}
