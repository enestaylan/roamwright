/**
 * A gateway under a round arch, shut from inside: its two leaves of heavy planks, one leaning in on a broken hinge, a bar across them in iron brackets,
 * boards nailed over the worst of the splits, planks closing the arch over them and the arch's stones round it. It is the fill of a wall's opening as
 * high as the arch's crown.
 *
 * ```js
 * import { createRoomKit } from 'roamwright/geometry/rooms/room-kit.js';
 * import { barredGate } from 'roamwright/geometry/rooms/barred-gate.js';
 *
 * const { startRoom, shell } = createRoomKit(),
 *   wide = 3.2,
 *   spring = 3.4;
 * shell(startRoom('gatehouse', { x: 0, z: 0 }), {
 *   high: 8,
 *   look: { of: 'stone' },
 *   walls: [{ from: [-4, -4], to: [4, -4], gaps: [{ at: 4, wide, high: spring + wide / 2, fill: barredGate({ spring, battered: 0.3 }) }] }],
 * });
 * ```
 *
 * @level part
 * @need a palace's or a fort's gate barred from inside, whole or battered
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { C } from '../builder/primitives.js';
import { plankLeaf } from '../props/door-leaf.js';
import { standing } from '../props/craft.js';
import { onWall, put, wallBox } from './room-frame.js';

const COURSES = 9, // the arch's shoulders and its head are laid in so many steps
  STONES = 13,
  BEFORE = 0.16; // metres from the wall's face back to the leaves

/**
 * Makes what fills the opening.
 *
 * @param {object} told
 * @param {number} told.spring The height its arch springs from, metres; it rises half the opening's width over that.
 * @param {number} [told.battered=0] How far it is broken: 0, sound, to 1.
 * @param {number} [told.wood=0x4a3420] sRGB hex; `stone`, 0x7a766c, of the arch, and `iron`, 0x2e2b28.
 * @param {number} [told.stone=0x7a766c]
 * @param {number} [told.iron=0x2e2b28]
 * @param {number} [told.seed=1]
 * @returns {(room: object, wall: object, hole: object, thick: number) => void} The fill, for `wallRun` or a row of `shell`.
 */
export function barredGate({ spring, battered = 0, wood = 0x4a3420, stone = 0x7a766c, iron = 0x2e2b28, seed = 1 }) {
  return (room, wall, { at, w: wide }, thick) => {
    const radius = wide / 2,
      chance = mulberry32(seed),
      [oak, rock, metal] = [wood, stone, iron].map(color => C(color)),
      lay = (surface, along, out, y, across, tall, deep, color, tilt) =>
        wallBox(room.B[surface], room, wall, at + along, out, y, across, tall, deep, color, tilt);
    for (let i = 0; i < COURSES; i++) {
      const [low, up] = [i, i + 1].map(step => spring + (step / COURSES) * radius),
        half = Math.sqrt(Math.max(0, radius ** 2 - ((low + up) / 2 - spring) ** 2));
      for (const side of [-1, 1])
        lay('stone', (side * (half + radius + 0.02)) / 2, -thick / 2, low, radius + 0.02 - half, up - low, thick, dim(rock, 0.86));
      lay('wood', 0, -BEFORE, low, 2 * half + 0.02, up - low - 0.008, 0.07, dim(oak, 0.8 + 0.2 * chance()));
    }
    for (let i = 0; i < STONES; i++) {
      const bearing = (Math.PI * (i + 0.5)) / STONES,
        [x, z] = onWall(wall, at - Math.cos(bearing) * radius, 0.03),
        wedge = ((Math.PI * (radius + 0.25)) / STONES) * 0.98,
        color = dim(rock, 0.92 + 0.14 * chance());
      put(
        room.B.stone,
        room,
        x,
        wall.y + spring + Math.sin(bearing) * radius,
        z,
        wedge,
        0.5,
        0.14,
        color,
        wall.ry,
        0,
        Math.PI / 2 - bearing,
      );
    }
    for (const side of [-1, 1]) {
      const [x, z] = onWall(wall, at + side * radius, -BEFORE + 0.05),
        // hinged on its own jamb and reaching to the middle: a battered one has sunk a little inward
        turn = Math.atan2(wall.nx, wall.nz) + (side > 0 ? Math.PI : 0) + (side > 0 ? 1 : -1) * battered * 0.12 * chance();
      plankLeaf(room.B, {
        at: standing(room.O.x + x, wall.y, room.O.z + z, turn),
        wide: radius - 0.01,
        high: spring - 0.02,
        thick: 0.09,
        planks: Math.max(5, Math.round(radius / 0.19)),
        straps: 3,
        ledges: 3,
        split: side > 0 ? battered * 0.5 : 0,
        hangs: side > 0 ? battered * 0.03 : 0,
        wood,
        iron,
        detail: room.detail,
        seed: seed + side + 1,
      });
    }
    lay('wood', 0, 0.06, 1.25, wide + 0.5, 0.2, 0.16, dim(oak, 0.9)); // the bar across them
    for (const side of [-1, 1]) lay('metal', side * (radius + 0.12), 0.06, 1.18, 0.08, 0.34, 0.24, metal);
    for (let i = 0, boards = Math.round(battered * 6); i < boards; i++)
      lay('wood', (chance() - 0.5) * wide * 0.5, 0.01, 1.65 + ((spring - 2) * i) / boards, 0.9, 0.16, 0.04, dim(oak, 1.12));
  };
}
