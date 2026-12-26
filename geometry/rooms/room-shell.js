/**
 * The shell of a room from rows of data: its floors, its walls with their windows and doors, panelling and posts, its ceilings, and its hearth with what
 * is on the mantel. A room of any plan is told once, as values, and the kit's builders lay it.
 *
 * ```js
 * import { createRoomKit } from 'roamwright/geometry/rooms/room-kit.js';
 * import { createRoomShell } from 'roamwright/geometry/rooms/room-shell.js';
 *
 * const kit = createRoomKit(),
 *   { shell } = createRoomShell(kit), // the kit has it too, as kit.shell
 *   room = kit.startRoom('study', { x: 0, z: 0 });
 * shell(room, {
 *   high: 3,
 *   look: { tone: 0xb9aa8c },
 *   walls: [
 *     { from: [-3, -2], to: [3, -2], panels: { high: 1 } },
 *     { from: [3, -2], to: [3, 2], gaps: [{ at: 2, wide: 1.2, high: 1.4, sill: 0.9, window: { panes: [3, 4] } }] },
 *     { from: [3, 2], to: [-3, 2], gaps: [{ at: 1.5, wide: 1, high: 2.1, door: { open: 0.4 } }] },
 *     { from: [-3, 2], to: [-3, -2] },
 *   ],
 *   floors: [{ x: [-3, 3], z: [-2, 2] }],
 *   ceilings: [{ x: [-3, 3], z: [-2, 2], beams: { every: 1.1 } }],
 *   hearth: { wall: 0, at: 3, wide: 2, mantel: [{ thing: 'candlestick', x: -0.7, burns: true }, { thing: 'jug', x: 0.6 }] },
 * });
 * ```
 *
 * @level place
 * @need a room's walls, windows, doors, panelling, floor, ceiling and hearth, told as rows of data
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { C } from '../builder/primitives.js';
import { segmentDistance } from '../ground/path-field.js';
import { standing } from '../props/craft.js';
import { furnish } from './furnish.js';
import { occludeRoom, onWall, put, wallBox } from './room-frame.js';

// The colour of each tile, by its column and row: a border of one, rings of others round the middle, and two in turn, or one.
function tilePattern({ x, z, size, chequer: [even, odd = even], border, rings }) {
  const [across, down] = [x, z].map(([from, to]) => Math.max(1, Math.round((to - from) / size))),
    middle = ([from, to], i, count) => from + ((i + 0.5) * (to - from)) / count;
  return (i, j) => {
    if (border !== undefined && (!i || !j || i === across - 1 || j === down - 1)) return border;
    const reach = rings ? Math.hypot(middle(x, i, across), middle(z, j, down)) : Infinity;
    if (rings && reach < rings.radius) return rings.tones[Math.floor((reach / rings.radius) * rings.tones.length)];
    return (i + j) % 2 ? odd : even;
  };
}

// How worn boards are at a point by the ways people take over them.
const wornBy = ways => (px, pz) =>
  Math.max(...ways.map(({ from, to, broad = 1 }) => Math.exp(-((segmentDistance(px, pz, from, to) / broad) ** 2))));

// Flat piers proud of a wall from its foot to its head, each between a base and a capital.
function pilasters(room, frame, high, { at, wide = 0.7, deep = 0.24, of = 'stone', tone = 0xbcb29c }) {
  const color = C(tone),
    piece = (along, y, across, tall, out, shade) =>
      wallBox(room.B[of], room, frame, along, out / 2, y, across, tall, out, dim(color, shade));
  for (const along of at) {
    piece(along, 0, wide, high, deep, 1);
    piece(along, 0, wide * 1.23, wide * 0.57, deep * 1.2, 0.9);
    piece(along, high - wide * 0.79, wide * 1.29, wide * 0.43, deep * 1.26, 1.05);
  }
}

// Courses of stone stepping in from the four walls, each over the one below, to a flat cap.
function corbelled(room, { x: [x0, x1], z: [z0, z1], y, courses = 5, step = 0.34, high = 0.5, tone = 0x7a766c, of = 'stone' }) {
  const stone = C(tone),
    [midX, midZ, wide, deep] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0],
    lay = (x, up, z, across, tall, along, shade) => put(room.B[of], room, x, up, z, across, tall, along, dim(stone, shade));
  for (let i = 0; i < courses; i++) {
    const [inset, up, shade] = [step * (i + 1), y + i * high, 0.9 - i * 0.04];
    for (const side of [-1, 1]) {
      lay(midX, up, side < 0 ? z0 + inset / 2 : z1 - inset / 2, wide, high, inset, shade);
      lay(side < 0 ? x0 + inset / 2 : x1 - inset / 2, up, midZ, inset, high, deep, shade);
    }
  }
  lay(midX, y + courses * high, midZ, wide, 0.4, deep, 0.62);
  room.maxTopY = Math.max(room.maxTopY, y + courses * high + 0.4);
}

const TOWARDS = { east: [1, 0], west: [-1, 0], south: [0, 1], north: [0, -1] };

// A raised floor, and the steps up to it on the sides that have them.
function platform(room, { x: [x0, x1], z: [z0, z1], high, of = 'polished', tone = 0xa8a08c, steps = {}, tread = 0.4 }) {
  const color = C(tone),
    lay = (left, right, back, front, top, shade) =>
      put(room.B[of], room, (left + right) / 2, 0, (back + front) / 2, right - left, top, front - back, dim(color, shade));
  lay(x0, x1, z0, z1, high, 1);
  occludeRoom(room, (x0 + x1) / 2, 0, (z0 + z1) / 2, (x1 - x0) * 0.96, high - 0.03, (z1 - z0) * 0.96);
  for (const [side, count] of Object.entries(steps)) {
    const [dx, dz] = TOWARDS[side];
    for (let i = 1; i <= count; i++) {
      const [out, inset] = [i * tread, 0.2 * i];
      lay(
        dx > 0 ? x1 : dx ? x0 - out : x0 + inset,
        dx > 0 ? x1 + out : dx ? x0 : x1 - inset,
        dz > 0 ? z1 : dz ? z0 - out : z0 + inset,
        dz > 0 ? z1 + out : dz ? z0 : z1 - inset,
        high * (1 - i / (count + 1)),
        0.9,
      );
    }
  }
}

/**
 * Makes the builder of a room's shell.
 *
 * @param {object} kit The room kit's `boards`, `tiles`, `wallRun`, `wainscot`, `posts`, `beamedCeiling`, `plainCeiling`,
 *   `cofferedCeiling`, `glazed`, `doorLeaf`, `hearth` and `lamp`.
 * @returns {{ shell: Function }}
 */
export function createRoomShell(kit) {
  // What closes a gap: a window's lights, a door's leaf, or nothing.
  const filling = ({ window, door, fill }) => fill ?? (window ? kit.glazed(window) : door ? kit.doorLeaf(door) : undefined);

  function wall(room, row, { high, look }) {
    const { from, to, gaps = [], panels = [], posts, pilasters: piers, inner = false, high: own = high, ...rest } = row,
      lit = room.windows.length,
      holes = gaps.map(gap => ({ at: gap.at, w: gap.wide, h: gap.high, sill: gap.sill ?? 0, fill: filling(gap) })),
      frame = kit.wallRun(room, from, to, own, holes, { ...look, ...rest, ...(rest.of && { gb: room.B[rest.of] }) });
    if (inner) room.windows.length = lit;
    for (const { along: [start, end] = [0, frame.len], high: up = 1, wood } of [panels].flat())
      kit.wainscot(room, frame, start, end, up, holes, wood);
    if (posts) kit.posts(room, frame, posts.at, own, posts.wood);
    if (piers) pilasters(room, frame, own, piers);
    return frame;
  }

  function ceiling(room, { x, z, y, beams, coffers, corbels, tone, of }, high) {
    const at = [...x, ...z, y ?? high];
    if (corbels) corbelled(room, { x, z, y: y ?? high, tone, ...corbels });
    else if (beams) kit.beamedCeiling(room, ...at, beams);
    else if (coffers) kit.cofferedCeiling(room, ...at, { tone, ...coffers });
    else if (of) {
      const [[x0, x1], [z0, z1]] = [x, z];
      put(room.B[of], room, (x0 + x1) / 2, at[4], (z0 + z1) / 2, x1 - x0, 0.3, z1 - z0, C(tone));
      room.maxTopY = Math.max(room.maxTopY, at[4]);
    } else kit.plainCeiling(room, ...at, tone);
  }

  function floor(room, { x, z, y = 0, wood, chequer, trodden, ...laid }) {
    if (!chequer) return kit.boards(room, ...x, ...z, y, wood, trodden ? { ...laid, worn: wornBy(trodden) } : laid);
    const { of = 'polished', size = 0.6, border, rings, ...grouted } = laid;
    kit.tiles(room, room.B[of], ...x, ...z, y, size, tilePattern({ x, z, size, chequer, border, rings }), grouted);
  }

  function hearth(room, frame, high, { at, mantel = [], wall: _wall, ...built }) {
    const { y, d: deep } = kit.hearth(room, frame, at, high, built),
      [x, z] = onWall(frame, at, deep / 2),
      on = { at: standing(room.O.x + x, y, room.O.z + z, Math.atan2(frame.nx, frame.nz)) };
    for (const { thing, burns, ...told } of mantel) (burns ? kit.lamp : furnish)(room, thing, { on, ...told });
  }

  /**
   * Lays a room's shell.
   *
   * @param {object} room The room, as `startRoom` gives it.
   * @param {object} told
   * @param {number} told.high How high its walls stand and where its ceilings lie, metres, where a row does not say otherwise.
   * @param {object} [told.look] What every wall takes of `wallRun`: `tone`, `low`, `dado`, `rail`, `trim`, `cornice`, `thick`; and `of`, the room's
   *   surface it is built of, `'stone'` for masonry.
   * @param {object[]} [told.walls] Each `{ from: [x, z], to: [x, z] }`, the room on its right, with a look of its own where it has one, its `high`
   *   and `base`; its `gaps`: `{ at, wide, high, sill, window | door }`, `at` the metres along it of the gap's middle, `window` as `glazed` and `door`
   *   as `doorLeaf` take them, or a `fill` of the caller's; its `panels`, one or several of `{ along: [start, end], high, wood }`; its `posts`: `{ at: [...], wood }`;
   *   its `pilasters`: `{ at: [...], wide, deep, of, tone }`; and `inner`, where no daylight comes in by its gaps: what lies behind has windows of its own.
   * @param {object[]} [told.floors] Each `{ x: [from, to], z: [from, to], y }`: boards, of a `wood`, with what else `boards` takes, and `trodden`: the
   *   ways they are worn pale along, `{ from: [x, z], to: [x, z], broad }`; or tiles of one or two
   *   colours in turn (`chequer: [a, b]`), `size` metres each, `of` a surface of the room's, with a `border` and `rings: { radius, tones }` round the middle.
   * @param {object[]} [told.platforms] Raised floors, a dais or a stage: `{ x: [from, to], z: [from, to], high, of, tone }`, with `steps` up to it, how many on
   *   which side: `{ west: 1 }`.
   * @param {object[]} [told.ceilings] Each `{ x, z, y }`, with `beams` as `beamedCeiling` takes them, `coffers` as `cofferedCeiling`;
   *   `corbels: { courses, step, high }`, stone stepping in to a flat cap from `y` up; or plain, of a `tone`, a slab of a surface where one is
   *   told (`of: 'stone'`).
   * @param {object} [told.hearth] The number of its `wall`, `at` how many metres along it, what `hearth` takes, and what stands on its `mantel`: rows of
   *   `{ thing, x }`, `x` from its middle, with `burns` where it is lit.
   * @returns {object[]} The walls' frames, in their order: a ledge or a banner is hung on one.
   */
  function shell(room, { high, look = {}, walls = [], floors = [], ceilings = [], platforms = [], hearth: fire }) {
    for (const row of floors) floor(room, row);
    const { of, ...all } = look,
      frames = walls.map(row => wall(room, row, { high, look: of ? { ...all, gb: room.B[of] } : all }));
    for (const row of platforms) platform(room, row);
    for (const row of ceilings) ceiling(room, row, high);
    if (fire) hearth(room, frames[fire.wall], high, fire);
    return frames;
  }

  return { shell };
}
