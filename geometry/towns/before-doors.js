/**
 * What the people of a street keep before their houses, as places alone: a bench, jars, a barrel, a stack of baskets, in a row along the foot of the front, the
 * door left free and no two fronts alike. `standOnGround` stands each. Worker-safe.
 *
 * ```js
 * import { planBeforeDoors } from 'roamwright/geometry/towns/before-doors.js';
 *
 * const plots = [{ x: 0, z: -7, wide: 8, deep: 8, turn: 0 }, { x: 9, z: -7, wide: 7, deep: 8, turn: 0 }]; // as `planCloseRows` gives them
 * const rows = planBeforeDoors({ plots, things: ['bench', 'jars', { thing: 'barrel', words: { wide: 0.5 } }], share: 0.8, seed: 3 });
 * rows[0]; // { thing, x, z, yaw, words, wide, deep }: its back to the wall
 * ```
 *
 * @level place
 * @need benches, jars and barrels before the houses of an old street, the doors left free
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { roomOf } from '../props/spread.js';
import { THINGS } from '../props/thing-kinds.js';

const ASKEW = 0.12, // radians a thing stands out of line at most
  CORNER = 0.25; // metres kept free at a front's ends

/**
 * @param {object} options Metres.
 * @param {{ x: number, z: number, wide: number, deep: number, turn: number }[]} options.plots The houses, each with its door in the middle of its front.
 * @param {(string | { thing: string, words?: object })[]} options.things What there may be, by its name in `THINGS`, with what it is told; one named
 *   twice is there twice as often.
 * @param {number} [options.share=0.5] Of the two sides of each door, how many have something, 0 to 1.
 * @param {number} [options.most=3] How many things stand at one side at the most.
 * @param {number} [options.door=1.5] How broad the way to the door is that stays free.
 * @param {number} [options.deep=0.75] How far into the street a thing may reach; a deeper one is never taken.
 * @param {number} [options.off=0.1] Between a thing's back and the wall.
 * @param {[number, number]} [options.gap=[0.06, 0.5]] Between two of them.
 * @param {(x: number, z: number) => boolean} [options.but] Where nothing may stand.
 * @param {number} [options.seed=0]
 * @returns {{ thing: string, x: number, z: number, yaw: number, words: object, wide: number, deep: number }[]}
 */
export function planBeforeDoors({
  plots,
  things,
  share = 0.5,
  most = 3,
  door = 1.5,
  deep = 0.75,
  off = 0.1,
  gap = [0.06, 0.5],
  but,
  seed = 0,
}) {
  const chance = mulberry32(seed * 61 + 5),
    kinds = things
      .map(one => (typeof one === 'string' ? { thing: one, words: {} } : { words: {}, ...one }))
      .map(one => {
        if (!Object.hasOwn(THINGS, one.thing)) throw new Error(`planBeforeDoors: there is no thing "${one.thing}"`);
        return { ...one, ...roomOf(THINGS[one.thing], one.words) };
      })
      .filter(one => one.deep <= deep),
    rows = [];
  if (!kinds.length) return rows;
  for (const plot of plots) {
    const [sine, cosine] = [Math.sin(plot.turn), Math.cos(plot.turn)],
      end = plot.wide / 2 - CORNER;
    for (const side of [-1, 1]) {
      const count = chance() < share ? 1 + Math.floor(chance() * most) : 0;
      let from = door / 2;
      for (let i = 0; i < count; i++) {
        const { thing, words, wide, deep: thick } = kinds[Math.floor(chance() * kinds.length)],
          space = gap[0] + (gap[1] - gap[0]) * chance(),
          askew = (chance() * 2 - 1) * ASKEW;
        if (from + space + wide > end) continue;
        const across = side * (from + space + wide / 2),
          out = plot.deep / 2 + off + thick / 2 + (wide / 2) * Math.abs(Math.sin(askew)),
          [x, z] = [plot.x + sine * out + cosine * across, plot.z + cosine * out - sine * across];
        from += space + wide;
        if (!but?.(x, z)) rows.push({ thing, x, z, yaw: plot.turn + askew, words, wide, deep: thick });
      }
    }
  }
  return rows;
}
