/**
 * Where the landing stages of a town stand along its shore, and where people are at work about them, as numbers alone: each runs straight out from the
 * water's edge wherever that lies, its planks above the water and the ground. `standLandings` builds them (`landingStage`). Worker-safe.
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
import { shoreLine } from '../ground/shore-line.js';
import { landingStage } from './landing-stage.js';

const EITHER_SIDE = 9; // metres along the shore by which the way it runs is told

/**
 * One that stands, with the words of `landingStage` it was given.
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
  return landings.map(({ x, y, z, turn, ...own }, i) =>
    landingStage(siteAt(x, z), {
      ...{ at: new Matrix4().makeRotationY(turn).setPosition(x, y, z), water: y, down: y + 4, onGround: true, seed: seed + i },
      ...{ ashore: 3 + (i % 3), racks: own.goods?.includes('nets') ? 2 : 0 },
      ...words,
      ...own,
    }),
  );
}

/**
 * Who is about them, as rows for a world's people (`planPeople`): porters between each and the gate nearest to it, and some of the others at every one.
 *
 * @param {Landing[]} landings
 * @param {object} options
 * @param {number[][]} options.gates `[x, z]` of the ways into the town.
 * @param {string | string[]} [options.porter] The look of those who carry, or several in turn; the crowd's own unless given.
 * @param {{ aside: number, ahead: number, faces: number, look?: string, does?: string }[]} [options.about=[]] The others, from the middle of a shore end:
 *   metres to its right and out along it, and which way they face, radians from the way it runs.
 * @param {number} [options.kept=0.67] The share of those that each stage has, in turn.
 * @returns {object[]}
 */
export function aboutLandings(landings, { gates, porter, about = [], kept = 0.67 }) {
  return landings.flatMap((landing, i) => {
    const { x, z, turn } = landing,
      beside = (aside, ahead) => [x + Math.cos(turn) * aside + Math.sin(turn) * ahead, z - Math.sin(turn) * aside + Math.cos(turn) * ahead],
      away = ([gx, gz]) => Math.hypot(gx - x, gz - z),
      gate = gates.reduce((best, one) => (away(one) < away(best) ? one : best)),
      [out, back] = [beside(0.6, -1.2), beside(-1.2, -2.6)],
      looks = [porter ?? []].flat(),
      lookOf = nth => looks.length && { look: looks[nth % looks.length] };
    return [
      { x: out[0], z: out[1], ...lookOf(i * 2), walk: [gate] },
      { x: gate[0] + 1, z: gate[1] + 1, ...lookOf(i * 2 + 1), walk: [back] },
      ...about
        .filter((_, k) => ((i + k) * 0.381966) % 1 < kept)
        .map(({ aside, ahead, faces, ...own }) => {
          const [px, pz] = beside(aside, ahead);
          return { x: px, z: pz, rot: turn + faces, ...own };
        }),
    ];
  });
}
