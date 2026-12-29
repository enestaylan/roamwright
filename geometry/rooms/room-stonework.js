/**
 * Heavy stone cut by hand inside a room: rough-hewn sheets for its walls, floors and roofs, walls of great blocks with a
 * round-headed arch through them, plates with worn signs etched in them, and heaps of dust and rubble. Each builds into a room
 * started with `startRoom`, in its frame. It stands apart from the room kit, so that only a room that wants it loads it.
 *
 * ```js
 * const { archedWall, dustHeap } = createRoomStonework({ stone: 0xc8b090 });
 * archedWall(room, { x: 0, z: 0, yaw: 0, width: 2, height: 3, past: 3, top: 4.5, thick: 0.6 });
 * dustHeap(room, { x: 1, z: 1, r: 0.8, high: 0.3, seed: 4 });
 * ```
 *
 * @level part
 * @need a cellar, a tomb or a cell of rough-hewn stone with an arch
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { createNoise } from '../../math/numbers/noise.js';
import { createHash } from '../../math/numbers/random.js';
import { lerp, sstep, TAU } from '../../math/numbers/scalar.js';
import { creasedSheet, rockSheet } from '../shapes/creased-sheet.js';
import { C } from '../builder/primitives.js';
import { occludeRoom, put } from './room-frame.js';

const JOINT = 0.014; // metres between two blocks
const WEDGES = 13; // stones in an arch's ring

/**
 * Makes the builders of one kind of stone.
 *
 * @param {object} [options]
 * @param {number} [options.stone=0x8b857a] Its colour, sRGB hex, as every colour here unless said otherwise.
 * @param {number} [options.dust=0x9a948a] The dust that settles on it.
 * @param {(x: number, y: number, salt: number) => number} [options.hash] The world's hash (`createHash`): the sizes of blocks and
 * what the signs are.
 * @param {{ fbm: Function }} [options.noise] The world's noise (`createNoise`): the beds in the stone and the lie of the heaps.
 * @returns {{ stoneTone: Function, stoneSheet: Function, archedWall: Function, etchedPlate: Function, dustHeap: Function }}
 *
 * `stoneTone(x, y, z, dust, gain)`: the stone's linear colour at a point.
 *
 * `stoneSheet(room, across, up, at, options)`: a rough sheet through the points `at` gives.
 *
 * `archedWall(room, wall)`: a wall of blocks with an arch.
 *
 * `etchedPlate(room, plate)`: a smoothed plate with signs in it.
 *
 * `dustHeap(room, heap)`: a low mound.
 */
export function createRoomStonework({ stone = 0x8b857a, dust = 0x9a948a, hash = createHash(), noise = createNoise() } = {}) {
  const { fbm } = noise,
    ownStone = C(stone),
    ownDust = C(dust);

  /**
   * The stone's colour at a point: broken into darker and paler beds, with dust lying on it where asked.
   * @param {number} x Metres, as `y` and `z`.
   * @param {number} y
   * @param {number} z
   * @param {number} [dusty=0] How much of it dust may cover, 0 to 1.
   * @param {number} [gain=1] How bright it is.
   * @returns {number[]} Linear.
   */
  function stoneTone(x, y, z, dusty = 0, gain = 1) {
    const bed = 0.62 + 0.75 * fbm(x * 0.21 + z * 0.17, y * 0.3 + z * 0.09, 3, 611),
      covered = dusty * sstep(0.35, 0.8, fbm(x * 0.6, z * 0.6 + y, 2, 612));
    return ownStone.map((channel, i) => lerp(channel * bed, ownDust[i], covered) * gain);
  }

  /**
   * A sheet of rough stone.
   * @param {object} room The room.
   * @param {number} across How many cells it has along u, and `up` along v.
   * @param {number} up
   * @param {(u: number, v: number) => number[]} at The point `[x, y, z]` at u and v, 0 to 1, in the room's frame.
   * @param {object} options
   * @param {number[]} options.toward A point it is seen from.
   * @param {(x: number, y: number, z: number, u: number, v: number) => number[]} [options.tone] Its linear colour at a point;
   * `stoneTone` if left out.
   * @param {boolean} [options.wrap=false] Whether u comes round to where it began.
   * @param {number[] | null} [options.hole=null] What is left open, `[u0, u1, v0, v1]`, to the nearest cell.
   * @param {object} [options.builder=room.B.rock] The builder it goes into.
   * @param {number} [options.crease=0.55] The turn past which two cells meet in an edge, radians.
   * @param {boolean} [options.soft=false] A smooth sheet, of dust or worn stone, rather than one broken by the chisel.
   */
  function stoneSheet(
    room,
    across,
    up,
    at,
    { tone = stoneTone, toward, wrap = false, hole = null, builder = room.B.rock, crease = 0.55, soft = false } = {},
  ) {
    const rows = [],
      tones = [];
    for (let j = 0; j <= up; j++) {
      const row = [],
        shades = [];
      for (let i = 0; i <= across; i++) {
        const [x, y, z] = at(i / across, j / up);
        row.push([room.O.x + x, y, room.O.z + z]);
        shades.push(tone === stoneTone ? stoneTone(x, y, z) : tone(x, y, z, i / across, j / up));
      }
      rows.push(row);
      tones.push(shades);
    }
    const inside = facesAway(rows, [room.O.x + toward[0], toward[1], room.O.z + toward[2]]),
      sheet = soft ? creasedSheet : rockSheet,
      lay = (from, till, columns) =>
        sheet(builder, rows.slice(from, till + 1), tones.slice(from, till + 1), { wrap, inside, crease, columns });
    if (!hole) return lay(0, up, undefined);
    const [u0, u1, v0, v1] = [hole[0] * across, hole[1] * across, hole[2] * up, hole[3] * up].map(Math.round);
    if (u0 > 0) lay(0, up, [0, u0]);
    if (u1 < across) lay(0, up, [u1, across]);
    if (v0 > 0) lay(0, v0, [u0, u1]);
    if (v1 < up) lay(v1, up, [u0, u1]);
  }

  /**
   * A wall of great blocks in courses, with a round-headed arch through it whose jambs and ring stand proud. It bars the way and
   * the light either side of the arch.
   * @param {object} room The room.
   * @param {object} wall Metres and radians.
   * @param {number} wall.x The arch's middle, on the ground; `z` likewise.
   * @param {number} wall.z
   * @param {number} wall.yaw The way the wall faces.
   * @param {number} wall.width The arch's width; `height` to its crown.
   * @param {number} wall.height
   * @param {number} wall.past How far the wall runs past the arch on either side.
   * @param {number} wall.top How high it stands; `thick` through.
   * @param {number} wall.thick
   * @param {number} [wall.tone] Its colour; the stone's own if left out.
   * @param {number} [wall.proud=0.14] How far the ring and the jambs stand out of it.
   * @param {number} [wall.seed=1] Which blocks it is laid of.
   */
  function archedWall(room, wall) {
    const { x, z, yaw, width, height, past, top, thick, tone = stone, proud = 0.14, seed = 1 } = wall,
      sin = Math.sin(yaw),
      cos = Math.cos(yaw),
      half = width / 2,
      spring = height - half,
      colour = C(tone),
      deep = thick + 2 * proud,
      point = (along, y) => [x + along * cos, y, z - along * sin],
      block = (along, y, [wide, high, through], shade) =>
        put(room.B.stone, room, ...point(along, y), wide, high, through, dim(colour, shade), yaw);
    // How far from the arch's middle a course begins: in the head of the arch it is cut back to the ring.
    const courseFrom = middle => {
      const up = Math.max(0, middle - spring),
        cut = middle >= height || up >= half ? 0 : Math.sqrt(half * half - up * up);
      return cut ? cut + 0.06 : 0;
    };
    for (const side of [-1, 1]) {
      for (let y = 0, row = 0, high; y < top - 0.02; row++, y += high) {
        high = Math.min(top - y, 0.62 + 0.5 * hash(row, seed, 811));
        for (let k = 0, along = courseFrom(y + high * 0.5), wide; along < half + past - 0.03; k++, along += wide) {
          wide = Math.min(half + past - along, 0.9 + 1.1 * hash(row + 31 * k, seed + side, 812));
          const through = thick + 0.05 * hash(k, row + seed, 813),
            shade = 0.72 + 0.42 * hash(k + 9, row * 3 + seed + side, 814);
          block(side * (along + wide / 2), y, [wide - JOINT, high - JOINT, through], shade);
        }
      }
      const [middleX, , middleZ] = point(side * (half + past / 2), 0);
      occludeRoom(room, middleX, 0, middleZ, past, top, thick * 0.6, yaw);
      room.solid.push({ x: room.O.x + middleX, z: room.O.z + middleZ, hx: past / 2, hz: thick / 2 + 0.05, rot: yaw });
      for (let k = 0, y = 0, high; y < spring - 0.01; k++, y += high) {
        high = Math.min(spring - y, 1.15);
        block(side * (half + 0.17), y, [0.36, high - 0.012, deep], 1.05 + 0.25 * hash(k, seed + side, 815));
      }
    }
    // the ring: long wedges of dressed stone about the arch's centre, each turned about the wall's own normal
    const long = (Math.PI * (half + 0.4)) / WEDGES - JOINT;
    for (let k = 0; k < WEDGES; k++) {
      const angle = ((k + 0.5) / WEDGES) * Math.PI,
        [atX, atY, atZ] = point(Math.cos(angle) * (half + 0.2), spring + Math.sin(angle) * (half + 0.2)),
        shade = dim(colour, 1.05 + 0.3 * hash(k, seed, 816));
      room.B.stone.box(room.O.x + atX, atY - 0.21, room.O.z + atZ, long, 0.42, deep, shade, yaw, 0, angle - Math.PI / 2);
    }
  }

  /**
   * A smoothed plate let into a wall, etched with signs nobody reads now: two or three groups of strokes and pits, old dust in
   * the cuts.
   * @param {object} room The room.
   * @param {object} plate Metres and radians.
   * @param {number} plate.x Its middle; `y` and `z` likewise.
   * @param {number} plate.y
   * @param {number} plate.z
   * @param {number} plate.yaw The way it faces.
   * @param {number} plate.seed Which signs it bears.
   * @param {number} [plate.wide=1.1] Its width; `high` 0.62.
   * @param {number} [plate.tone=0x2f3337] The plate's colour; `cut` that of the dust in the signs.
   */
  function etchedPlate(room, { x, y, z, yaw, seed, wide = 1.1, high = 0.62, tone = 0x2f3337, cut = 0x5d666a }) {
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw),
      { plaster } = room.B,
      inCut = C(cut),
      mark = (along, up, [width, tall], turned, out = 0.069) => {
        const markX = room.O.x + x + along * cos + out * sin,
          markZ = room.O.z + z - along * sin + out * cos;
        plaster.box(markX, y + up - tall / 2, markZ, width, tall, 0.012, inCut, yaw, 0, turned);
      };
    plaster.box(room.O.x + x + 0.02 * sin, y - high / 2, room.O.z + z + 0.02 * cos, wide, high, 0.09, C(tone), yaw);
    const groups = 2 + (hash(seed, 1, 821) > 0.5 ? 1 : 0);
    for (let group = 0; group < groups; group++) {
      const middle = ((group + 0.5) / groups - 0.5) * wide * 0.84,
        strokes = 1 + Math.floor(hash(seed, group, 822) * 4),
        pits = Math.floor(hash(seed, group, 823) * 4);
      for (let k = 0; k < strokes; k++)
        mark(middle + (k - (strokes - 1) / 2) * 0.062, 0.05, [0.017, 0.26], 0.12 * (hash(seed + k, group, 824) - 0.5));
      if (hash(seed, group, 825) > 0.4) mark(middle, 0.05, [0.27, 0.017], 0.5 * (hash(seed, group, 826) - 0.5), 0.07);
      for (let k = 0; k < pits; k++) mark(middle + (k - (pits - 1) / 2) * 0.07, -0.17, [0.028, 0.028], Math.PI / 4);
    }
  }

  /**
   * Dust and rubble lying in a heap: a low mound of no even outline.
   * @param {object} room The room.
   * @param {object} heap Metres.
   * @param {number} heap.x Its middle; `z` likewise.
   * @param {number} heap.z
   * @param {number} heap.r How far it reaches; `high` how high it stands.
   * @param {number} heap.high
   * @param {number} heap.seed Which heap it is.
   * @param {number} [heap.tone] Its colour; the dust's own if left out.
   * @param {number} [heap.floor=0] The floor it lies on.
   */
  function dustHeap(room, { x, z, r, high, seed, tone = dust, floor = 0 }) {
    const colour = C(tone);
    const at = (u, v) => {
      const angle = u * TAU,
        reach = r * (1 - v) * (0.8 + 0.4 * fbm(Math.cos(angle) * 1.4 + seed, Math.sin(angle) * 1.4, 2, 631)),
        atX = x + Math.cos(angle) * reach,
        atZ = z + Math.sin(angle) * reach;
      return [atX, floor - 0.02 + high * sstep(0, 1, v) * (0.75 + 0.5 * fbm(atX * 2.1, atZ * 2.1 + seed, 2, 632)), atZ];
    };
    stoneSheet(room, 18, 5, at, {
      wrap: true,
      toward: [x, floor + 9, z],
      soft: true,
      crease: 0.2,
      builder: room.B.stone,
      tone: (atX, _y, atZ) => dim(colour, 0.62 + 0.5 * fbm(atX * 3, atZ * 3, 2, 633)),
    });
  }

  return { stoneTone, stoneSheet, archedWall, etchedPlate, dustHeap };
}

// Whether a sheet of points is wound to be seen from the other side than `eye`: the cell in its middle tells.
function facesAway(rows, eye) {
  const j = (rows.length - 1) >> 1,
    i = (rows[0].length - 1) >> 1,
    here = rows[j][i],
    along = rows[j][i + 1].map((value, axis) => value - here[axis]),
    up = rows[j + 1][i].map((value, axis) => value - here[axis]),
    normal = [along[1] * up[2] - along[2] * up[1], along[2] * up[0] - along[0] * up[2], along[0] * up[1] - along[1] * up[0]];
  return normal[0] * (eye[0] - here[0]) + normal[1] * (eye[1] - here[1]) + normal[2] * (eye[2] - here[2]) < 0;
}
