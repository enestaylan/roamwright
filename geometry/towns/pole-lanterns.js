/**
 * Lanterns on poles, where no wall is near to hang one on: along a quay, at the end of a landing stage, round a market. They are planned as the rows that
 * `createWorld`'s `lamps` take, and stood as the engine's `poleLantern` under each light. Worker-safe.
 *
 * ```js
 * import { planPoleLanterns, standPoleLanterns } from 'roamwright/geometry/towns/pole-lanterns.js';
 *
 * const lanterns = planPoleLanterns({ line: [[0, 0], [80, 0]], every: 20, back: 2, points: [[40, 12, Math.PI]] });
 * // the light: createWorld({ lamps: { list: lanterns, posts: false } }); and what it hangs on, in the world's `build`:
 * // standPoleLanterns(lanterns, siteAt, { groundAt });
 * ```
 *
 * @level place
 * @need lanterns on poles along a quay, on a landing stage or round a market place
 * @cost some 200 triangles a lantern
 * @module
 */
import { standOnGround } from '../props/on-ground.js';
import { placesBeside } from './beside-line.js';

const FLAME = 2.2, // metres over a pole's foot
  OUT = 0.5, // and before it, under its arm
  USUAL = { high: 2.9, arm: 0.86, hangs: 0.36, bar: 0.033, flame: 0.12 }; // of the thing: its post, how high its arm is, and its flame over the foot of the lantern

/**
 * @param {object} options Metres.
 * @param {number[][]} [options.line] They stand along it, as `placesBeside` has them: on its left, each looking over it.
 * @param {number} [options.every=22] From one to the next.
 * @param {number} [options.back=1] From the line to a pole.
 * @param {number[][]} [options.points=[]] And at these: `[x, z, the way its arm reaches]`.
 * @param {{ x: number, y: number, z: number, turn: number, long: number, wide: number }[]} [options.landings=[]] And at the outer end of each landing stage
 *   (`planLandings`), on its deck.
 * @param {(x: number, z: number) => number} [options.groundAt] The ground's height, for those on a deck.
 * @param {(x: number, z: number) => boolean} [options.but] Where none stands.
 * @param {number} [options.up=2.2] How high each flame is over the foot of its pole.
 * @param {number} [options.out=0.5] How far before its pole.
 * @returns {{ x: number, z: number, up: number, yaw: number, out: number }[]} Where each flame is, `up` over the ground, and the way its arm reaches.
 */
export function planPoleLanterns({
  line,
  every = 22,
  back = 1,
  points = [],
  landings = [],
  groundAt = () => 0,
  but = () => false,
  up = FLAME,
  out = OUT,
}) {
  const under = ([x, z, yaw]) => ({ x: x + Math.sin(yaw) * out, z: z + Math.cos(yaw) * out, up, yaw, out }),
    onDecks = landings.map(({ x, y, z, turn, long, wide }) => {
      const [sine, cosine] = [Math.sin(turn), Math.cos(turn)],
        [aside, ahead] = [wide / 2 - 0.2, long - 0.5],
        row = under([x + sine * ahead + cosine * aside, z + cosine * ahead - sine * aside, turn - Math.PI / 2]);
      return { ...row, up: y + up - groundAt(row.x, row.z) };
    });
  return [...[...(line ? placesBeside(line, back, every) : []), ...points].filter(([x, z]) => !but(x, z)).map(under), ...onDecks];
}

/**
 * Stands a pole with its lantern under each light.
 *
 * @param {{ x: number, z: number, up: number, yaw: number, out: number }[]} rows As {@link planPoleLanterns} gives them.
 * @param {(x: number, z: number) => object} siteAt The house kit's site for a place.
 * @param {object} options
 * @param {(x: number, z: number) => number} options.groundAt The ground's height, metres.
 * @param {number} [options.up=2.2] As it was planned with.
 * @param {object} [options.words] What each is told besides: its wood, its iron.
 * @returns {{ x: number, z: number }[]} Where the poles are.
 */
export function standPoleLanterns(rows, siteAt, { groundAt, up = FLAME, words = {} }) {
  const { arm, hangs, bar, flame } = USUAL,
    high = (up - flame + hangs + bar) / arm; // so high a post that its lantern's flame is there
  return rows.map(({ x, z, yaw, out, up: over }) => {
    const foot = { x: x - Math.sin(yaw) * out, z: z - Math.cos(yaw) * out };
    standOnGround(siteAt(x, z), 'poleLantern', {
      ...foot,
      ...{ y: groundAt(x, z) + over - up, yaw, shade: false, post: { reach: out, high, hangs } },
      ...words,
    });
    return foot;
  });
}
