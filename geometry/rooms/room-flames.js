/**
 * What gives a room its light: a lamp of any kind that burns (a candle, a hanging lamp, a torch on the wall, a brazier: `LIGHTS` in
 * geometry/props/light-kinds.js), a bare flame, and light with nothing to see. Each flame is drawn as a small glow in the room's `flame`
 * builder, is an emitter of the room's baked light (`R.lamps`), and is handed to the world as a light site (`addSite`, in the shape
 * `createFlameSources` reads), so the world can give the nearest of them a real light.
 *
 * ```js
 * const room = startRoom('vault', { x: 0, z: 0 });
 * lightReaching(room, [0, 3.2, 0], { far: 4, light: 0.5 }); // as through a rift: half a lit room's light four metres off
 * ```
 *
 * @level place
 * @need candles, lamps and torches in a room, and light from nowhere to be seen
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { kindOf } from '../../runtime/kinds/kinds.js';
import { burningIn } from '../props/craft.js';
import { fireOnCoals } from '../../runtime/towns/effect-sites.js';
import { THINGS } from '../props/thing-kinds.js';
import { C, createUnitShapes } from '../builder/primitives.js';
import { furnish } from './furnish.js';
import { shape, wallBox } from './room-frame.js';

/** A flame's linear colour. */
export const ROOM_FLAME = [1, 0.62, 0.24];
const SOOT = [0.05, 0.045, 0.04],
  BLAZE = 200, // small fires: more light than any fire in a room gives
  PLAIN = { size: 0.06, light: 0.3 }; // the flame of a thing that does not say how it burns

/**
 * Adds light to a room by what it does rather than by its power: a lamp of the baked light, with nothing to see where it hangs,
 * that lights what is `far` metres from it by `light`. For daylight through a rift, stones that glow, a hall's far reaches.
 * @param {object} room The room.
 * @param {number[]} at Where it is, `[x, y, z]` in the room's frame, metres.
 * @param {object} reach
 * @param {number} reach.far How far off its light is measured, metres.
 * @param {number} reach.light How bright it is there, as a share of a lit room.
 * @param {number[]} [reach.tint=[1, 1, 1]] Its linear colour.
 * @param {number} [reach.range] Where its light ends, metres; 2.4 times `far` if left out.
 */
export function lightReaching(room, [x, y, z], { far, light, tint = [1, 1, 1], range = far * 2.4 }) {
  const [r, g, b] = tint,
    power = light * (0.38 + 0.55 * far * far); // the bake lets a lamp's light fall off so (math/light/interior-bake.js)
  room.lamps.push({ x: room.O.x + x, y, z: room.O.z + z, r, g, b, power, range });
}

/**
 * Makes the builders of a room's lights.
 * @param {object} [options]
 * @param {object} [options.shapes] - The unit shapes (`createUnitShapes`).
 * @param {(site: object) => void} [options.addSite] - Takes each light site a flame makes: `{ space, type: 'light', x, y, z,
 * light, lift, tint }` in world coordinates (the room's id its space), and the fire of what burns on coals (`fireOnCoals`), which is drawn
 * by the world's effects alone. Nothing is done with them if not given.
 * @returns {{ flame: Function, lamp: Function, candleLedge: Function }}
 */
export function createRoomFlames({ shapes: unitShapes = createUnitShapes(), addSite = () => {} } = {}) {
  /**
   * A flame that lights the room: drawn as a small glow, an emitter of the baked light whose reach grows with its power, and a
   * light site.
   * @param {object} room - The room.
   * @param {number} x - Where it burns, in the room's frame (y its height, metres).
   * @param {number} size - Its glow’s height in metres, zero for a light with its own lens.
   * @param {number} power - Its light, in units of a small fire.
   * @param {{ round?: boolean, tint?: number[], siteLight?: number, lift?: number, out?: number[], clear?: number, bed?: object }} [options] - A round globe
   * rather than a tall flame, its linear colour, an optional override for its live point-light strength, its light-site lift in metres (0.04 m),
   * how far that light stands from the flame over the floor (`out`, `[x, z]` metres),
   * how far the lamp's own case reaches round it (`clear`, metres), which throws no shadow, and the bed of coals it stands on (`bed`,
   * `burningIn`): then it is a fire of several tongues seated on them, which the world's effects keep alight as they do a hearth's.
   */
  function flame(room, x, y, z, size, power, options = {}) {
    if (!(power >= 0)) throw new Error(`A flame in ${room.id} has no power: ${power}`); // a colour in its place would light nothing, and say nothing
    // and a colour told as a number would burn the room, and the street before its windows, out to white
    if (power > BLAZE)
      throw new Error(`A flame in ${room.id} has the power of ${power} small fires. If that is its colour, it is \`tint\`.`);
    const wide = options.round ? size : size * 0.42; // a flame is tall and narrow, a glowing globe round
    const tint = options.tint ?? ROOM_FLAME;
    if (!options.bed && size > 0) shape(room.B.flame, room, unitShapes.sph, tint, x, y - size * 0.3, z, wide, size, wide);
    room.lamps.push({
      x: room.O.x + x,
      y,
      z: room.O.z + z,
      r: tint[0],
      g: tint[1],
      b: tint[2],
      power: power * 1.35,
      range: 3.6 + 5.2 * Math.sqrt(Math.max(0.05, power)),
    });
    const site = { space: room.id, x: room.O.x + x, y, z: room.O.z + z, light: options.siteLight ?? power, tint: options.tint };
    const lift = options.lift ?? 0.04;
    if (options.bed) {
      const { wide: across, heap, under } = options.bed;
      return void addSite(fireOnCoals({ ...site, y: y - under, wide: across, heap, pool: false, lift: under + lift }));
    }
    addSite({
      ...site,
      type: 'light',
      lift,
      ...(options.out && { out: options.out }),
      ...(options.clear && { clear: options.clear + lift }),
    });
  }

  /**
   * Sets down what burns, as `furnish` sets any thing down, and lights the room from its flame. What hangs has its foot at `y` and its chain
   * up to the `ceiling`; what is on a wall has the wall behind it, so `yaw` 0 is for a wall to the north.
   *
   * @example
   * const { startRoom, lamp } = createRoomKit(),
   *   room = startRoom('cellar', { x: 0, z: 0 });
   * lamp(room, 'hangingLamp', { y: 2.3, ceiling: 3.2 });
   * lamp(room, 'wallTorch', { x: 2, y: 1.8, z: -4 });
   * lamp(room, 'brazier', { x: -2, lit: false });
   *
   * @param {object} room - The room.
   * @param {string} name - One of `LIGHTS`, a `candle`, `dishCandle` or `candlestick`, or a world's own kind with a joint `flame`.
   * @param {object} [options] - As `furnish` takes them. And:
   * @param {boolean} [options.lit] - Whether it burns: it does, if its kind does not say otherwise.
   * @param {number} [options.light] - Its light in units of a small fire, of each flame where it has several; `siteLight` as a light of the moving world, where that is another.
   * @param {number} [options.siteLight]
   * @param {number} [options.lift] - How far over the flame that light stands, metres.
   * @param {number} [options.out] - How far before the flame it stands, metres, the way the thing faces: for a flame so near a wall that the light would burn
   *   the wall out to white.
   * @param {number[]} [options.tint] - Its flame's linear colour.
   * @param {number} [options.flameSize] - Its flame's height, metres.
   * @param {import('../../runtime/kinds/kinds.js').KindList} [list] - The world's own list, where a page has more than one world.
   * @returns {object} The joints of its parts.
   */
  function lamp(room, name, { lit, light, siteLight, lift, out, tint, flameSize, ...options } = {}, list) {
    const { recipe, flame: own = PLAIN } = kindOf('thing', name, { builtIn: THINGS, list }),
      burns = lit ?? own.lit ?? true,
      glows = Object.values(recipe).some(({ part }) => 'lit' in part.takes),
      { yaw = 0 } = options,
      shades = room.occluders.length,
      joints = furnish(room, name, { ...(glows && { lit: burns }), ...options }, list);
    if (!burns) return joints;
    room.occluders.length = shades; // its own body does not stand in its light
    for (const {
      place: [x, y, z],
      clear,
      bed,
    } of burningIn(joints))
      flame(room, x - room.O.x, y, z - room.O.z, flameSize ?? own.size, light ?? own.light, {
        tint: tint ?? own.tint,
        siteLight: siteLight ?? light ?? own.siteLight,
        lift: lift ?? own.lift,
        out: out && [Math.sin(yaw) * out, Math.cos(yaw) * out],
        clear,
        bed,
      });
    return joints;
  }

  /**
   * A small stone wall ledge for a candle, with an optional soot streak blackened onto the wall above it.
   *
   * @param {object} R - The room.
   * @param {object} W - The wall frame (`wallFrame`).
   * @param {number} s - Offset along the wall, metres.
   * @param {number} y - Ledge underside height, metres.
   * @param {object} [o] - `{ tone, soot, gb }`.
   */
  function candleLedge(R, W, s, y, o = {}) {
    const col = Array.isArray(o.tone) ? o.tone : C(o.tone ?? 0x6e6a62),
      gb = o.gb ?? R.B.stone;
    wallBox(gb, R, W, s, 0.18, y, 0.36, 0.04, 0.36, dim(col, 0.8));
    if (o.soot !== false) wallBox(gb, R, W, s, 0.01, y + 0.04, 0.36, 0.5, 0.02, SOOT);
  }

  return { flame, lamp, candleLedge };
}
