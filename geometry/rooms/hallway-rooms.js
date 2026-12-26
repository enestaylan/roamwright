/**
 * The rooms down both sides of a hallway, as in an inn's upper floor, a tenement, a barracks or a prison: from where the doors are, how far each room
 * runs, and the shell of each with its window in the outer wall. The hallway's own walls close them on the near side.
 *
 * ```js
 * import { createRoomKit } from 'roamwright/geometry/rooms/room-kit.js';
 * import { hallwayRooms, sideRoomShell } from 'roamwright/geometry/rooms/hallway-rooms.js';
 *
 * const { startRoom, shell } = createRoomKit(),
 *   room = startRoom('inn', { x: 0, z: 0 });
 * for (const each of hallwayRooms({ doors: [{ x: -3, side: -1 }, { x: 0, side: -1 }], half: [5, 1], high: 2.8 })) {
 *   shell(room, sideRoomShell(each, { window: { wide: 0.6, high: 0.8, sill: 1.1, window: { panes: [2, 2] } } }));
 * }
 * ```
 *
 * @level place
 * @need the small rooms down both sides of a hallway, one behind each door
 * @module
 */
import { createHash } from '../../math/numbers/random.js';

/**
 * Tells which rooms lie behind a hallway's doors. The hallway runs along x, its middle at the origin.
 *
 * @param {object} told
 * @param {{ x: number, side: number }[]} told.doors Where each door is, and on which side: -1 north, 1 south.
 * @param {[number, number]} told.half Half the hallway's length and half its breadth, metres.
 * @param {number} told.high How high the rooms are.
 * @param {number} [told.deep=2.8] How deep, from the hallway's wall to the outer one.
 * @param {number} [told.wall=0.6] How thick the hallway's walls are.
 * @param {number} [told.reach=1.6] How far past its door the last room of a row goes, if the building does not end there.
 * @returns {object[]} Each `{ lo, hi, side, near, deep, h, seed, west, east, wall, door }`: from where to where it runs along x, how far off the
 *   hallway's middle it begins, its height, a seed of its own, whether the building ends to its west or east, and the door it was told by.
 */
export function hallwayRooms({ doors, half: [long, broad], high, deep = 2.8, wall = 0.6, reach = 1.6 }) {
  return [-1, 1].flatMap(side => {
    const row = doors.filter(door => door.side === side).sort((a, b) => a.x - b.x);
    return row.map((door, i) => {
      const { x } = door,
        last = i === row.length - 1,
        end = x + reach > long - 1 ? long : x + reach;
      return {
        lo: i ? (row[i - 1].x + x) / 2 : -long,
        hi: last ? end : (x + row[i + 1].x) / 2,
        side,
        near: broad + wall,
        deep,
        h: high,
        seed: Math.round(x * 10) + side * 7,
        west: !i,
        east: last,
        wall,
        door,
      };
    });
  });
}

/**
 * The shell of one of them, for a room kit's `shell`: its outer wall with the window, its partition from the next room east, and its floor and ceiling.
 *
 * @param {object} cell One of `hallwayRooms`.
 * @param {object} [told]
 * @param {object} [told.look] The walls' look, as `shell` takes it.
 * @param {object} [told.window] The window: a gap's `wide`, `high`, `sill` and what closes it; it stands near the one or the other end of the wall.
 * @param {number} [told.partition=0.16] How thick the wall between two rooms is, metres.
 * @param {object} [told.boards] What the floor's boards take; `beams` the ceiling's.
 * @param {object} [told.beams]
 * @param {(i: number, j: number, salt: number) => number} [told.hash] The world's seeded hash.
 * @returns {object} What `shell` takes.
 */
export function sideRoomShell(cell, { look = {}, window: pane, partition = 0.16, boards = {}, beams = {}, hash = createHash() } = {}) {
  const { lo: left, hi: right, side, near, deep, h, seed, west, east, wall } = cell,
    far = side * (near + deep),
    close = side * near,
    // each wall has the room on its right
    run = (from, to, more = {}) => ({ ...(side < 0 ? { from, to } : { from: to, to: from }), ...more }),
    at = pane && (hash(seed, 1, 9901) < 0.5 ? 0.9 : right - left - 0.9),
    ends = [Math.min(close, far), Math.max(close, far)];
  return {
    high: h,
    look,
    walls: [
      run([left, far], [right, far], { gaps: pane ? [{ ...pane, at: side < 0 ? at : right - left - at }] : [] }),
      east ? run([right, far], [right, close]) : { ...run([right, close], [right, far]), thick: partition },
      ...(west ? [run([left, close], [left, far])] : []),
    ],
    floors: [{ x: [left, right], z: side < 0 ? [ends[0], ends[1] + wall] : [ends[0] - wall, ends[1]], ...boards }],
    ceilings: [{ x: [left, right], z: ends, beams }],
  };
}
