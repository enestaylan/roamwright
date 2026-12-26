/**
 * What a fight leaves in a house: a door barred with whatever came to hand, splintered boards over the floor, and blood soaked into it.
 *
 * ```js
 * import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
 * import { barricade, soakedStains, splinters } from 'roamwright/geometry/rooms/room-wreck.js';
 *
 * const room = startRoom('hallway', { x: 0, z: 0 });
 * barricade(room, { x: -4, yaw: Math.PI / 2, wide: 2.6 });
 * splinters(room, { x: [-3, 3], z: [-1, 1], count: 14 });
 * soakedStains(room, { x: [-2, 2], z: [-1, 1], count: 5 });
 * ```
 *
 * @level place
 * @need a room or a hallway that was fought over: a barricaded door, splinters, blood soaked into the boards
 * @module
 */
import { lerp, TAU } from '../../math/numbers/scalar.js';
import { joinersBench, standing, within } from '../props/craft.js';
import { roundOutline } from '../props/timber.js';
import { bar, occludeRoom } from './room-frame.js';

const BROAD = 0.17; // metres: a beam's side

/**
 * Beams heaped across a doorway, one on another, each at a slant of its own, with planks nailed over them.
 *
 * @param {object} room The room.
 * @param {object} [told]
 * @param {number} [told.x=0] The middle of its foot, metres in the room's frame; `z` likewise.
 * @param {number} [told.z=0]
 * @param {number} [told.yaw=0] Which way its face looks, into the room: radians from south towards east.
 * @param {number} [told.wide=2.6] How long its beams are.
 * @param {number} [told.high=2] How high it is heaped.
 * @param {number} [told.planks=3] Boards nailed across the beams, up and down.
 * @param {number} [told.wood=0x4e3a28] Its sRGB hex.
 * @param {number} [told.seed=1]
 */
export function barricade(room, { x = 0, z = 0, yaw = 0, wide = 2.6, high = 2, planks = 3, wood = 0x4e3a28, seed = 1 } = {}) {
  within(room.B, 'wood', { at: standing(room.O.x + x, 0, room.O.z + z, yaw) }, builder => {
    const { board, chance } = joinersBench(builder, { seed, detail: room.detail, wear: 0.8 }, wood),
      beams = Math.max(2, Math.round(high / (BROAD * 1.6)));
    for (let i = 0; i < beams; i++) {
      const slant = i ? (chance() - 0.5) * 0.36 : 0, // the lowest lies on the floor
        y = BROAD / 2 + ((high - BROAD) * i) / (beams - 1),
        half = (wide / 2) * (0.86 + 0.14 * chance()),
        out = (i % 2) * BROAD * 0.95,
        aside = (chance() - 0.5) * 0.3,
        ends = [-1, 1].map(side => [aside + side * half, Math.max(BROAD / 2, y + side * slant), out]);
      board(...ends, BROAD, BROAD, { tone: 0.8 + 0.3 * chance() });
    }
    for (let i = 0; i < planks; i++) {
      const at = lerp(-wide * 0.3, wide * 0.3, planks === 1 ? 0.5 : i / (planks - 1)) + (chance() - 0.5) * 0.2,
        lean = (chance() - 0.5) * 0.5,
        head = high * (0.7 + 0.25 * chance());
      board([at - lean, 0.02, BROAD * 1.65], [at + lean, head, BROAD * 1.65], 0.2, 0.035, { tone: 1.05, across: [1, 0, 0] });
    }
  });
  bar(room, x, z, wide / 2, BROAD * 1.5, yaw);
  occludeRoom(room, x, 0, z, wide * 0.94, high * 0.9, BROAD, yaw);
}

/**
 * Splintered boards strewn over a floor, lying flat.
 *
 * @param {object} room The room.
 * @param {object} told
 * @param {number[]} told.x From where to where they lie, metres; `z` likewise.
 * @param {number[]} told.z
 * @param {number} [told.count=12]
 * @param {number} [told.y=0] The floor's height.
 * @param {number} [told.wood=0x5a4430]
 * @param {(x: number, z: number) => boolean} [told.keepOff] Says where none lies: a stair's foot, a well.
 * @param {number} [told.seed=1]
 */
export function splinters(room, { x: [x0, x1], z: [z0, z1], count = 12, y = 0, wood = 0x5a4430, keepOff, seed = 1 }) {
  const { flat, chance } = joinersBench(room.B.wood, { seed, detail: room.detail, wear: 0.6 }, wood);
  for (let i = 0; i < count; i++) {
    const [x, z] = [lerp(x0, x1, chance()), lerp(z0, z1, chance())],
      half = 0.15 + 0.42 * chance(),
      wide = 0.035 + 0.04 * chance(),
      turn = chance() * TAU,
      [torn, sharp] = [half * (0.1 + 0.35 * chance()), half * (0.1 + 0.35 * chance())];
    if (keepOff?.(x, z)) continue;
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)],
      outline = [
        [-half + torn, -wide],
        [-half, -wide * 0.2],
        [-half + torn * 0.5, wide],
        [half - sharp, wide],
        [half, wide * 0.3],
        [half - sharp * 0.6, -wide],
      ].map(([along, across]) => [room.O.x + x + along * cos + across * sin, room.O.z + z - along * sin + across * cos]);
    flat(outline, y + 0.002, y + 0.022 + 0.012 * chance());
  }
}

/**
 * Blood soaked into a floor and dried: each stain a few blots over one another, never a mat.
 *
 * @param {object} room The room.
 * @param {object} told `x`, `z`, `y`, `count`, `keepOff` and `seed` as `splinters` takes them. And:
 * @param {number} [told.color=0x2e120e] Its sRGB hex.
 * @param {number[]} [told.wide=[0.3, 0.75]] How broad a blot is, metres, from the least to the most.
 */
export function soakedStains(
  room,
  { x: [x0, x1], z: [z0, z1], y = 0, count = 6, color = 0x2e120e, wide: [least, most] = [0.3, 0.75], keepOff, seed = 1 },
) {
  const { flat, chance } = joinersBench(room.B.cloth, { seed, detail: 1, wear: 0 }, color);
  for (let i = 0; i < count; i++) {
    const [x, z] = [lerp(x0, x1, chance()), lerp(z0, z1, chance())];
    for (let blot = 0; blot < 3; blot++) {
      const wide = lerp(least, most, chance()),
        deep = wide * (0.55 + 0.4 * chance()),
        turn = chance() * TAU,
        [atX, atZ] = [room.O.x + x + Math.cos(turn) * wide * 0.4, room.O.z + z + Math.sin(turn) * wide * 0.3],
        edge = roundOutline(wide, deep, 14).map(([a, b]) => {
          const reach = 0.86 + 0.2 * chance();
          return [atX + a * reach, atZ + b * reach];
        });
      if (!keepOff?.(x, z)) flat(edge, y, y + 0.0025 + (i * 3 + blot) * 0.0003);
    }
  }
}
