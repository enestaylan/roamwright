/**
 * Pitches a camp: tents round a fire with their doors to it, and about the fire what its people have set down: seats, a woodpile, barrels,
 * crates, sacks, bedrolls. It takes the lie of the land from you, and tells where everything stands.
 *
 * ```js
 * const { flames, solid } = pitchCamp(kit, { x: 40, z: -12, tents: 5, groundAt });
 * ```
 *
 * @level place
 * @need a camp, whole: tents, a fire, seats and goods, on any ground
 * @module
 */
import { mulberry32, pickR } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { kindOf } from '../../runtime/kinds/kinds.js';
import { flamesOf } from './craft.js';
import { standOnGround } from './on-ground.js';
import { roomOf } from './spread.js';
import { THINGS, styled } from './thing-kinds.js';

const SEATED = 2.1, // metres from the fire to who sits at it
  PASSED = 0.9, // metres to walk between two tents, their ropes over the ground
  LEFT_OPEN = 0.9, // radians of the ring where one comes in, to its front
  SAILCLOTH = [0xb8ab8c, 0xa79a7c, 0xc2b699, 0x9c9079];

/** What lies about a camp for each tent of it, the first with the first, if it is not told: `[thing, words]`. */
export const CAMP_GOODS = Object.freeze([
  ['woodpile', {}],
  ['barrel', {}],
  ['crate', {}],
  ['lyingSack', {}],
  ['bedroll', {}],
  ['choppingBlock', {}],
  ['crate', { wide: 0.7, deep: 0.45, high: 0.4 }],
]);

/**
 * Pitches a camp.
 *
 * @param {object} kit A house kit's builders, by stuff.
 * @param {object} [options]
 * @param {number} [options.x=0] The place of its fire, metres, in the kit's frame; `z` likewise.
 * @param {number} [options.z=0]
 * @param {number} [options.yaw=0] Which way one comes in, radians from +z towards +x.
 * @param {(x: number, z: number) => number} [options.groundAt] How high the ground is there; level if not given.
 * @param {number} [options.tents=4] How many tents.
 * @param {string} [options.tent='ridgeTent'] Which thing they are.
 * @param {string} [options.fire='cookfire'] What burns in the middle, or null for none.
 * @param {number} [options.seats=3] How many logs lie about the fire.
 * @param {string} [options.seat='logSeat'] Which thing they are.
 * @param {Array<[string, object]>} [options.goods] What lies between the tents, by turns: `CAMP_GOODS`, or a list of your own.
 * @param {number[]} [options.canvas] The colours of the tents, 0xrrggbb.
 * @param {object} [options.style] What all its things are told, `{ wear: 0.8 }`, and what one kind is, by its name.
 * @param {number} [options.detail=1] How coarse it is made: 0 for one that people walk about in.
 * @param {number} [options.seed=1]
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.list] The world's own list of kinds.
 * @returns {{ reach: number, placed: Array<{ thing: string, x: number, y: number, z: number, yaw: number, joints: object }>, flames: number[][],
 *   seats: Array<{ x: number, y: number, z: number, yaw: number }>, solid: Array<{ x: number, z: number, hx: number, hz: number, rot: number }> }}
 *   How far it goes from its fire, where everything stands, where its fires burn, where people can sit and which way they look, and what bars
 *   the way.
 */
export function pitchCamp(
  kit,
  {
    x = 0,
    z = 0,
    yaw = 0,
    groundAt = () => 0,
    tents = 4,
    tent = 'ridgeTent',
    fire = 'cookfire',
    seats = 3,
    seat = 'logSeat',
    goods = CAMP_GOODS,
    canvas = SAILCLOTH,
    style = {},
    detail = 1,
    seed = 1,
    list,
  } = {},
) {
  const random = mulberry32(seed),
    placed = [],
    solid = [],
    row = thing => kindOf('thing', thing, { builtIn: THINGS, list }),
    told = (thing, words) => ({ ...styled(thing, style, list), ...words }),
    // stands a thing `out` metres from the fire, at an angle from the way in
    stand = (thing, angle, out, turn, words = {}) => {
      const at = yaw + angle,
        place = { x: x + Math.sin(at) * out, z: z + Math.cos(at) * out, yaw: at + turn },
        own = told(thing, words),
        { wide, deep } = roomOf(row(thing), own),
        y = groundAt(place.x, place.z),
        joints = standOnGround(kit, thing, { ...own, ...place, y, detail, seed: 1 + ((random() * 1e6) | 0) }, list);
      placed.push({ thing, ...place, y, joints });
      solid.push({ x: place.x, z: place.z, hx: wide / 2, hz: deep / 2, rot: place.yaw });
      return placed.at(-1);
    },
    size = roomOf(row(tent), told(tent)),
    // a ring wide enough for the tents to stand side by side in it, their doors to the fire
    each = (TAU - LEFT_OPEN) / Math.max(1, tents),
    ring = Math.max(SEATED + 2.2, (size.wide / 2 + PASSED) / Math.tan(Math.min(each / 2, 1.2))),
    middle = ring + size.deep / 2;

  if (fire) stand(fire, 0, 0, 0);
  for (let i = 0; i < seats; i++) stand(seat, ((i + 0.5) / seats) * TAU + (random() - 0.5) * 0.2, SEATED, 0);
  const sitting = placed.slice(fire ? 1 : 0).map(({ x: east, y, z: south, yaw: out }) => ({ x: east, y, z: south, yaw: out + Math.PI }));
  for (let i = 0; i < tents; i++) {
    const angle = LEFT_OPEN / 2 + (i + 0.5) * each;
    // each a little askew and a little out of the ring, as it was pitched by other hands
    stand(tent, angle, middle + random() * 0.7, Math.PI + (random() - 0.5) * 0.16, { canvas: pickR(random, canvas), ...style[tent] });
    if (!goods.length) continue;
    const [thing, words] = goods[i % goods.length],
      beside = roomOf(row(thing), told(thing, words));
    // in the gap to the next tent, at the edge of the trodden ground
    stand(thing, angle + each / 2, ring + Math.max(beside.wide, beside.deep) / 2 - 0.3, Math.PI + (random() - 0.5) * 0.7, words);
  }
  return {
    reach: middle + size.deep / 2,
    placed,
    solid,
    seats: sitting,
    flames: placed.flatMap(({ joints }) => flamesOf(joints)),
  };
}
