/**
 * A market place of old as rows of data: stalls under awnings of undyed and faded cloth, a few who have nothing but a cloth on the ground, what each sells, who
 * sells and who looks at it. Give the lines they stand along; the rest comes of a seed. Worker-safe.
 *
 * ```js
 * import { planMarket } from 'roamwright/geometry/towns/market-rows.js';
 *
 * const { things, sellers, buyers } = planMarket({
 *   lines: [{ line: [[0, 0], [30, 0]], every: 4 }, { line: [[30, 9], [0, 9]], every: 4 }],
 *   goods: ['fruit', 'fish', 'cloth'],
 *   sellers: ['greek', 'armenian'], // looks of the world's people
 * });
 * // `things` for `standOnGround`, `sellers` and `buyers` for `createWorld({ people: { list } })`
 * ```
 *
 * @level place
 * @need a market place with stalls, sellers and buyers, or goods laid out on the ground
 * @cost some 3,000 triangles a stall with its goods
 * @module
 */
import { mulberry32, pickR } from '../../math/numbers/random.js';
import { MARKET_GOODS } from '../props/index.js';
import { placesBeside } from './beside-line.js';

/** Cloths of awnings, `[every other breadth, those between]`: undyed linen and wool, brown, and what the sun has left of madder and indigo. */
export const AWNINGS_OF_OLD = Object.freeze([[0xc6b48e, 0xbca985], [0xb29d78, 0xaa9571], [0x86705a, 0x7c6750], [0xa1866c, 0xb09a7e], [0x828682, 0x9a9684], [0x9c7a66, 0xb39c80]]); // prettier-ignore

const STALL = { wide: [1.9, 2.6], deep: 1.05 }, // metres
  LAID = { fruit: 'laidFruit', greens: 'laidGreens', pots: 'laidPots' }, // what may lie on the ground
  CLOTH = { wide: 1.7, deep: 1.2 },
  BEHIND = 0.55, // metres from the counter's back to who sells
  BEFORE = 0.75, // and from its front to who buys
  AWRY = 0.16; // radians a stall stands out of line at most

/**
 * @param {object} options Metres.
 * @param {{ line: number[][], every?: number, back?: number, of?: string[] }[]} options.lines Along what the stalls stand: on the left of each line, looking over it, one every 3.6 m
 *   and 1 m behind it unless told; `of`, what is sold there, else `goods`.
 * @param {string[]} [options.goods] Names of `MARKET_GOODS` in turn; all of them unless given.
 * @param {number[][]} [options.awnings=AWNINGS_OF_OLD] The cloths, `[canvas, stripe]`.
 * @param {number} [options.laid=0.2] The share that sells off a cloth on the ground, of what may lie there.
 * @param {number} [options.seated=0] The share of those behind a stall who sit there, each on a stool.
 * @param {number} [options.busy=0.7] The share of the stalls somebody stands before.
 * @param {string[]} [options.sellers=[]] Looks of those who sell, by chance; the crowd's own unless given.
 * @param {string[]} [options.buyers=[]] And of those who buy.
 * @param {(x: number, z: number) => boolean} [options.but] Where none stands.
 * @param {number} [options.seed=0]
 * @returns {{ things: { thing: string, x: number, z: number, yaw: number, words: object, wide: number, deep: number }[], sellers: object[], buyers: object[] }}
 */
export function planMarket({
  lines,
  goods = Object.keys(MARKET_GOODS),
  awnings = AWNINGS_OF_OLD,
  laid = 0.2,
  seated = 0,
  busy = 0.7,
  sellers = [],
  buyers = [],
  but = () => false,
  seed = 0,
}) {
  const chance = mulberry32(seed * 71 + 11),
    unknown = [goods, ...lines.map(({ of = [] }) => of)].flat().find(name => !Object.hasOwn(MARKET_GOODS, name));
  if (unknown) throw new Error(`planMarket: nobody sells "${unknown}": ${Object.keys(MARKET_GOODS).join(', ')}`);
  const market = { things: [], sellers: [], buyers: [] },
    who = looks => looks.length && { look: pickR(chance, looks) };
  let nth = 0;
  for (const { line, every = 3.6, back = 1, of = goods } of lines)
    for (const [x, z, looks] of placesBeside(line, back, every)) {
      const sold = of[nth++ % of.length],
        yaw = looks + (chance() - 0.5) * 2 * AWRY,
        isLaid = chance() < laid && LAID[sold],
        wide = isLaid ? CLOTH.wide : STALL.wide[0] + (STALL.wide[1] - STALL.wide[0]) * chance(),
        { deep } = isLaid ? CLOTH : STALL,
        at = (aside, ahead) => ({
          x: x + Math.cos(yaw) * aside + Math.sin(yaw) * ahead,
          z: z - Math.sin(yaw) * aside + Math.cos(yaw) * ahead,
        }),
        [canvas, stripe] = pickR(chance, awnings),
        words = isLaid ? {} : stallOf(sold, { wide, deep, canvas, stripe }, chance);
      if (but(x, z)) continue;
      market.things.push({ thing: isLaid ? LAID[sold] : 'stall', x, z, yaw, words, wide, deep });
      if (!isLaid)
        MARKET_GOODS[sold].before.forEach(
          ({ thing, words: told = {} }, i) =>
          market.things.push({ thing, ...at((i % 2 ? -1 : 1) * (wide / 2 + 0.36), 0.25 - 0.5 * Math.floor(i / 2) + chance() * 0.2), yaw: yaw + chance() * 2, words: told, wide: 0.5, deep: 0.5 }), // prettier-ignore
        );
      const behind = at((chance() - 0.5) * wide * 0.4, -deep / 2 - BEHIND),
        sits = !isLaid && seated > 0 && chance() < seated;
      if (sits) market.things.push({ thing: 'stool', ...behind, yaw, words: {}, wide: 0.4, deep: 0.4 });
      market.sellers.push({
        ...behind,
        rot: yaw,
        does: isLaid ? 'ground' : sits ? 'sit' : 'sell',
        ...who(sellers),
      });
      const count = chance() < busy ? 1 + Math.floor(chance() * 2) : 0;
      for (let i = 0; i < count; i++)
        market.buyers.push({ ...at((i - (count - 1) / 2) * 0.85 + (chance() - 0.5) * 0.3, deep / 2 + BEFORE + chance() * 0.25), rot: yaw + Math.PI + (chance() - 0.5) * 0.5, does: i ? 'talk' : 'buy', ...who(buyers) }); // prettier-ignore
    }
  return market;
}

// The words of one stall: its goods, its cloth, and no two of a height.
function stallOf(sold, { wide, deep, canvas, stripe }, chance) {
  const { counter, count } = MARKET_GOODS[sold],
    from = Math.floor(chance() * counter.length);
  return {
    ...{ wide, deep, frame: { high: 1.95 + chance() * 0.25, rise: 0.25 + chance() * 0.3 }, barrel: null, sack: null },
    goods: { things: counter.map((_, i) => counter[(i + from) % counter.length]), count, gap: 0.05 },
    awning: { canvas, stripe, stripes: 5, sag: 0.1 + chance() * 0.12, fringe: chance() < 0.4 ? 0.16 : 0, over: 0.12 + chance() * 0.16 },
  };
}
