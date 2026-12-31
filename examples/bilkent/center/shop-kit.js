/**
 * What the shops of Bilkent Center share: how one is told, the stuffs of their floors, walls and ceilings, and their lamps. Colours are read off the photographs with the light of the place taken out.
 *
 * @module
 */
import { restaurant, spots } from './dining-kit.js';

// the rows of shops, plan metres
const ROWS = {
  south: { z: [80, 94], towards: '+z' },
  north: { z: [56.5, 68], towards: '-z' },
  far: { z: [22, 36], towards: '-z' },
  near: { z: [45, 56.5], towards: '+z' },
  corner: { z: [102, 116], towards: '+z' },
};

/**
 * Glossy squares, as most of these shops have them on the floor.
 *
 * @param {number} colour @param {number} [tile=0.6] The side of one, metres.
 * @returns {object} A stuff, as a plan tells it.
 */
export const gloss = (colour, tile = 0.6) => ({ surface: 'tile', tile, colour, wear: 0.12 });
/**
 * Large polished slabs with hardly a joint.
 *
 * @param {number} colour
 * @returns {object} A stuff.
 */
export const slabs = colour => ({ surface: 'granite', colour, wear: 0.08 });
/**
 * Many small lamps let into the ceiling, white unless told.
 *
 * @param {number} [every=2.2] Metres from one to the next. @param {number} [power=1.05] Of each. @param {number} [colour=0xfff4e6]
 * @returns {object} The lamps of a room.
 */
export const inset = (every = 2.2, power = 1.05, colour = 0xfff4e6) => spots(every, power, colour);

/**
 * Where a shop stands by the row it is in: `south` and `north` of the glazed street, `far` and `near` the striped walk, north and south of it, `corner` by the glass walk.
 *
 * @param {'south' | 'north' | 'far' | 'near' | 'corner'} row @param {number} from @param {number} to Its two side walls, plan metres along x.
 * @returns {{ area: number[], towards: string, size: { wide: number, deep: number } }} Its floor, the way one goes in, and how large it is within.
 */
export function along(row, from, to) {
  const { z, towards } = ROWS[row];
  return { area: [from, z[0], to, z[1]], towards, size: { wide: to - from, deep: z[1] - z[0] } };
}

/**
 * One shop.
 *
 * @param {object} shop As `shopArcade` is told one: its sign, how broad, its floor, walls and lamps.
 * @param {ReturnType<typeof along>} at Where it stands.
 * @param {object[]} things What stands in it, metres from the left and metres in.
 * @returns {object} The shop with its `room`.
 */
export const shop = (shop, { area, towards }, things) => restaurant({ lamps: inset(), ...shop }, area, towards, things).shop;
