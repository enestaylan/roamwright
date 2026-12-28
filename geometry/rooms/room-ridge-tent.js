/**
 * The inside of a ridge tent as a room: two slopes of canvas over a ridge pole, walls to stand up beside, and a doorway off its middle in the
 * wall toward +z, both its flaps tied back. The cloth is darker inside and takes the baked light of the room's lamps, its seams show, and it
 * stops that light, which a tent built to be seen from outside (`ridgeCanvas`, `geometry/props/tent-parts.js`) does not. A square marquee
 * to go into is `room-tent.js`'s.
 *
 * ```js
 * import { pitchRidgeTent } from 'roamwright/geometry/rooms/room-ridge-tent.js';
 * import { furnish } from 'roamwright/geometry/rooms/furnish.js';
 * import { finishRoom } from 'roamwright/rendering/rooms/room-space.js';
 *
 * const shell = pitchRidgeTent(room, { wide: 7.2, long: 6, eaves: 1.9, peak: 3.1, door: { at: 2, wide: 1.2, high: 1.8 } }); // `room`, just started
 * furnish(room, 'cot', { x: -2.4, z: -1 });
 * finishRoom(room, { ...shell, name: 'A tent' });
 * ```
 *
 * @level place
 * @need a tent of canvas to go into, a soldier's or an officer's
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { catenaryCanvas } from '../cloth/catenary-canvas.js';
import { C, createUnitShapes, stick } from '../builder/primitives.js';
import { occludeRoom, put, shape } from './room-frame.js';

const CLOTH = 0.06, // metres: how thick a wall of it counts to the light
  OVER = 0.08, // how far the slopes come out over the walls
  STAY = 1.7, // how far before and behind it the ridge is roped down
  INNER = 0.6, // how bright the inside of the cloth is, of its outside
  TIED = [0.36, 0.3]; // how far aside and out a flap is tied

let shapes = null;

/**
 * Pitches it round a room's middle.
 *
 * @param {object} room The room, just started (`startRoom` of `room-frame.js`), its builders `cloth` and `wood`.
 * @param {object} [tent] Metres, and colours in sRGB hex.
 * @param {number} [tent.wide=7.2] Its width, along x; `long` 6 along z.
 * @param {number} [tent.eaves=1.9] How high its walls are; `peak` 3.1 its ridge.
 * @param {{ at?: number, wide?: number, high?: number }} [tent.door] Its doorway: `at` 0 metres from the middle of that wall, 1.2 wide, 1.8 high.
 * @param {number} [tent.canvas=0xa18b6c] Its cloth; `pole` its timber, `rope` its ropes, `sheet` what is sewn for a floor, null for the bare earth.
 * @param {number} [tent.seed=41] What its panels' tones are drawn from.
 * @returns {{ half: [number, number], doorway: [number, number], linen: boolean, ceiling: (x: number, z: number) => number }} `half` its width and
 * length, `doorway` the middle of its door, and what `finishRoom` takes of a shell: `ceiling` is the canvas overhead, in the room's frame.
 */
export function pitchRidgeTent(room, tent = {}) {
  const { wide = 7.2, long = 6, eaves = 1.9, peak = 3.1, pole = 0x4a3a2a, rope = 0x6f6048, sheet = 0x5c4e3c, seed = 41 } = tent,
    door = { at: 0, wide: 1.2, high: 1.8, ...tent.door },
    unit = (shapes ??= createUnitShapes()),
    canvas = C(tent.canvas ?? 0xa18b6c),
    timber = C(pole),
    { x: ox, z: oz } = room.O,
    { cloth, wood } = room.B,
    hx = wide / 2,
    hz = long / 2,
    left = door.at - door.wide / 2,
    right = door.at + door.wide / 2;
  const panel = (corners, more) =>
    catenaryCanvas(
      cloth,
      corners.map(([x, y, z]) => [ox + x, y, oz + z]),
      {
        columns: 6,
        rows: 4,
        sag: 0.025,
        edgeSagU: 0.12,
        edgeSagV: 0.12,
        panelsU: 3,
        seamDarken: 0.13,
        panelVariation: 0.045,
        hemDarken: 0.09,
        seed,
        color: canvas,
        flip: true,
        back: dim(canvas, INNER),
        ...more,
      },
    );
  const upright = ([x0, z0], [x1, z1], foot, top, more) => panel([[x0, foot, z0], [x1, foot, z1], [x1, top, z1], [x0, top, z0]], more); // prettier-ignore

  for (const side of [-1, 1]) {
    const [x, z] = [side * (hx + OVER), side * (hz + OVER)];
    panel([[0, peak, -z], [0, peak, z], [x, eaves, z], [x, eaves, -z]]); // prettier-ignore
    upright([side * hx, -hz], [side * hx, hz], 0, eaves);
    occludeRoom(room, side * hx, 0, 0, CLOTH, eaves, long);
  }
  upright([-hx, -hz], [hx, -hz], 0, eaves);
  occludeRoom(room, 0, 0, -hz, wide, eaves, CLOTH);
  for (const [from, to] of [[-hx, left], [right, hx]]) {
    if (to - from < CLOTH) continue;
    upright([from, hz], [to, hz], 0, eaves);
    occludeRoom(room, (from + to) / 2, 0, hz, to - from, eaves, CLOTH);
  } // prettier-ignore
  if (eaves > door.high) upright([left, hz], [right, hz], door.high, eaves, { columns: 2, rows: 1 });
  for (const [x, side] of [[left, -1], [right, 1]]) upright([x, hz], [x + side * TIED[0], hz + TIED[1]], 0, door.high); // prettier-ignore

  for (const side of [-1, 1]) {
    const z = side * hz,
      peg = z + side * STAY;
    shape(cloth, room, unit.prism, dim(canvas, 0.86), 0, eaves, z, wide, peak - eaves, 0.03);
    shape(wood, room, unit.cyl6, timber, 0, -0.12, z, 0.075, peak + 0.12, 0.075);
    shape(wood, room, unit.cyl6, timber, 0, -0.12, peg, 0.045, 0.34, 0.045, 0, 0, side * 0.3);
    stick(wood, [ox, peak + 0.05, oz + z], [ox, 0.08, oz + peg], 0.018, C(rope));
  }
  put(wood, room, 0, peak - 0.04, 0, 0.065, 0.065, long + 0.3, timber);
  if (sheet !== null) put(cloth, room, 0, -0.012, 0, wide - 0.08, 0.024, long - 0.08, C(sheet));
  occludeRoom(room, 0, -0.04, 0, wide, 0.04, long); // its floor gives the lamps' light back
  occludeRoom(room, 0, peak, 0, wide, 0.08, long);
  room.windows.push({ x: ox + door.at, y: door.high / 2, z: oz + hz, w: door.wide, h: door.high, nx: 0, ny: 0, nz: -1, weight: 0.7 }); // the day at the door
  return {
    half: [hx, hz],
    doorway: [door.at, hz],
    linen: true,
    ceiling: x => peak - ((peak - eaves) * Math.min(hx, Math.abs(x))) / hx,
  };
}
