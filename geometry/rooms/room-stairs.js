/**
 * Stairs inside a room: a straight flight of treads and risers with the balustrade of its open side (stringer, balusters,
 * handrail and newel posts) and the boards that shut in what is under it, and a stair that winds round a newel up a shaft, its steps wedges of stone from the newel to the
 * walls. Each builds into a room started with `startRoom`, in its frame.
 *
 * @level part
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { createHash } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { C, createUnitShapes } from '../builder/primitives.js';
import { barRound, panel, put, shape, wallBox, wallFrame } from './room-frame.js';

const OAK = 0x4a3624,
  STONE = 0x6e6a62,
  TREAD = 0.035, // metres: a tread's thickness, its nosing over the riser
  BALUSTER_EVERY = 0.28, // metres between balusters
  LATCH = [0.06, 0.05, 0.045], // a cupboard's dark iron, linear
  WEDGE_THICK = 0.42; // metres: a winding step's slab under its tread

/**
 * Makes a room's stair builders.
 * @param {object} [options]
 * @param {object} [options.shapes] - The unit shapes (`createUnitShapes`): newel caps and a winding stair's newel.
 * @param {(i: number, j: number, salt: number) => number} [options.hash] - A hash in [0, 1), which gives each tread its tone.
 * @returns {{ stairFlight: Function, stairBalustrade: Function, stairSkirt: Function, levelRail: Function, flightHeight: Function, spiralStair: Function }}
 */
export function createRoomStairs({ shapes = createUnitShapes(), hash = createHash() } = {}) {
  // A flight runs along x (or along z, `along: 'z'`): a box placed with its middle along the run and across it.
  const placer =
    along =>
    (builder, room, alongRun, y, across, long, high, wide, colour, tilt = 0) =>
      along === 'z'
        ? put(builder, room, across, y, alongRun, wide, high, long, colour, 0, tilt, 0)
        : put(builder, room, alongRun, y, across, long, high, wide, colour, 0, 0, -tilt || 0);

  /**
   * The height of a straight flight's slope over a point along it: 0 at its foot, `rise` at its head.
   * @param {{ foot: number, top: number, rise: number }} flight - Where it starts and ends along its run, and its rise, metres.
   * @param {number} a - The point along the run.
   */
  const flightHeight = ({ foot, top, rise }, a) => (rise * (foot - a)) / (foot - top);

  /**
   * A straight flight of treads and risers, from its foot at `foot` along its run to its head at `top` (either way), `rise`
   * metres up in `steps` steps, between `from` and `to` across it.
   * @param {object} room - The room.
   * @param {{ foot: number, top: number, from: number, to: number, rise: number, steps: number, along?: 'x'|'z', tone?: number,
   * seed?: number, base?: number, builder?: object }} o - Along x unless `along` is 'z'; `tone` the oak's sRGB hex, `seed` the hash's
   * salt; `base` the floor its foot stands on (0 if not given); `builder` the batch it is laid in (the room's wood if not given).
   */
  function stairFlight(room, { foot, top, from, to, rise, steps, along = 'x', tone = OAK, seed = 8101, base = 0, builder = room.B.wood }) {
    const place = placer(along),
      run = (foot - top) / steps,
      riseStep = rise / steps,
      oak = C(tone),
      middle = (from + to) / 2,
      width = to - from;
    for (let i = 0; i < steps; i++) {
      const a = foot - (i + 0.5) * run,
        chance = hash(i, 2, seed);
      place(
        builder,
        room,
        a - 0.01 * Math.sign(run),
        base + (i + 1) * riseStep - TREAD,
        middle,
        Math.abs(run) + 0.03,
        TREAD,
        width,
        dim(oak, 0.9 + 0.2 * chance),
      ); // the tread, its nosing over the riser
      place(builder, room, foot - i * run - 0.012 * Math.sign(run), base + i * riseStep, middle, 0.025, riseStep, width, dim(oak, 0.75)); // the riser
    }
  }

  /**
   * The balustrade along a straight flight's open side: a stringer under the treads, balusters every 0.28 m up to a handrail,
   * and a newel post at the foot and at the head, each with a round cap, standing a few centimetres inside the side's line.
   * @param {object} room - The room.
   * @param {{ foot: number, top: number, rise: number, side: number, inward?: number, along?: 'x'|'z', tone?: number }} o - The
   * flight as `stairFlight` took it (`base` its foot's floor), the line of its open side across it, and which way from that line
   * the flight lies (+1 or -1).
   */
  function stairBalustrade(room, { foot, top, rise, side, inward = 1, along = 'x', tone = OAK, base = 0 }) {
    const place = placer(along),
      oak = C(tone),
      ahead = Math.sign(top - foot), // which way the flight climbs along its run
      length = Math.hypot(foot - top, rise),
      pitch = Math.atan2(rise, foot - top),
      middle = (foot + top) / 2,
      short = (a, limit) => (ahead < 0 ? a > limit : a < limit), // a has not yet come to limit, climbing
      rail = side + inward * 0.04; // the line the balusters, the handrail and the newels stand on
    place(room.B.wood, room, middle, base + rise / 2 - 0.18, side + inward * 0.03, length, 0.24, 0.05, dim(oak, 0.8), pitch); // the stringer
    place(room.B.wood, room, middle, base + rise / 2 + 0.88, rail, length, 0.06, 0.07, dim(oak, 1.15), pitch); // the handrail
    for (let a = foot + ahead * 0.25; short(a, top - ahead * 0.1); a += ahead * BALUSTER_EVERY)
      place(room.B.wood, room, a, base + flightHeight({ foot, top, rise }, a), rail, 0.035, 0.9, 0.035, dim(oak, 0.95));
    for (const [a, y, height] of [
      [foot - ahead * 0.05, 0, 1.15],
      [top, rise - 0.6, 1.6],
    ]) {
      place(room.B.wood, room, a, base + y, rail, 0.11, height, 0.11, dim(oak, 0.85));
      const [x, z] = along === 'z' ? [rail, a] : [a, rail];
      shape(room.B.wood, room, shapes.sph, dim(oak, 0.95), x, base + y + height + 0.02, z, 0.13, 0.11, 0.13);
    }
  }

  /**
   * A stair that winds round a newel at (x, z) up a shaft: in each turn `steps` wedges of stone from the newel out to the walls,
   * each split in lengths as wide as the wedge at their outer ends, with a paler nosing along its front edge; those of the lowest
   * turn stand on the floor (except where the floor is left level, from `landing` on), the rest are slabs, each one's underside
   * the ceiling over the one below. It rises anticlockwise seen from above (bearings growing from +x towards +z).
   * @param {object} room - The room.
   * @param {object} o
   * @param {number} [o.x] - The newel's middle in the room's frame (0, 0 if not given); `z` likewise.
   * @param {number} o.newel - The newel's radius, metres.
   * @param {(bearing: number) => number} o.wall - How far the shaft's wall stands from the newel at a bearing, metres.
   * @param {number[]} [o.splits] - The radii at which each step is split (beside the newel's and the wall's).
   * @param {number} o.rise - Metres climbed in one turn.
   * @param {number} o.steps - Steps to a turn.
   * @param {number} o.turns - Turns.
   * @param {number} o.start - The bearing of the stair's foot, radians.
   * @param {number} [o.landing] - The share of the lowest turn after which no step is laid (1: none left out).
   * @param {number} [o.underpass] - Where along the first turn (0–1) the treads become slabs to leave an entrance underneath.
   * @param {{ r: number, long: number }} [o.nosing] - The middle of each nosing's length from the newel, and that length, metres.
   * @param {number} [o.tone] - The stone's sRGB hex. `seed` the hash's salt.
   * @returns {number} The height of the stair's head.
   */
  function spiralStair(
    room,
    { x = 0, z = 0, newel, wall, splits = [], rise, steps, turns, start, landing = 1, underpass = 1, nosing, tone = STONE, seed = 9501 },
  ) {
    const stone = C(tone),
      stepAngle = TAU / steps,
      head = rise * turns,
      nose = nosing ?? { r: (newel + wall(start)) / 2, long: wall(start) - newel };
    for (let n = 0; n < turns; n++)
      for (let k = 0; k < steps; k++) {
        const share = (k + 0.5) / steps;
        if (n === 0 && share > landing) continue;
        const a = start + share * TAU,
          top = (n + (k + 1) / steps) * rise,
          foot = n === 0 && share <= underpass ? 0 : top - WEDGE_THICK,
          radii = [newel, ...splits, wall(a)],
          col = dim(stone, 0.82 + 0.25 * hash(n, k, seed));
        for (let i = 0; i + 1 < radii.length; i++) {
          const inner = radii[i],
            outer = radii[i + 1];
          panel(
            room.B.stone,
            room,
            x + Math.cos(a) * ((inner + outer) / 2),
            foot,
            z + Math.sin(a) * ((inner + outer) / 2),
            2 * outer * Math.sin(stepAngle / 2) + 0.03,
            top - foot,
            outer - inner,
            col,
            a,
            0,
          );
        }
        // the nosing: a lip of paler stone along the tread's front edge, worn where feet go
        const front = a - stepAngle / 2 + 0.01;
        panel(
          room.B.stone,
          room,
          x + Math.cos(front) * nose.r,
          top - 0.05,
          z + Math.sin(front) * nose.r,
          0.06,
          0.06,
          nose.long,
          dim(col, 1.18),
          front,
          0,
        );
      }
    // the newel, a column of stone from the floor to the head
    shape(room.B.stone, room, shapes.cyl16, dim(stone, 0.9), x, 0, z, 2 * newel, head + 0.08, 2 * newel);
    barRound(room, x, z, newel + 0.12);
    return head;
  }

  /**
   * The boards that shut in the space under a flight on its open side, from the floor to its underside, with a low cupboard door in them where one is
   * told.
   *
   * @param {object} room The room.
   * @param {object} told The flight's `foot`, `top`, `rise`, `along`, `tone` and `base`, and its open `side`, as `stairBalustrade` takes them. And:
   * @param {{ from: number, to: number, high: number }} [told.door] The cupboard's door, from one place along the run to another.
   * @param {number} [told.seed=8102] The hash's salt.
   */
  function stairSkirt(room, { foot, top, rise, side, inward = 1, along = 'x', tone = OAK, base = 0, door, seed = 8102 }) {
    const place = placer(along),
      oak = C(tone),
      ahead = Math.sign(top - foot),
      board = 0.14;
    for (let a = foot + ahead * 0.1; ahead < 0 ? a > top : a < top; a += ahead * board) {
      const under = flightHeight({ foot, top, rise }, a) - 0.04,
        isDoor = door && a > Math.min(door.from, door.to) && a < Math.max(door.from, door.to);
      if (under < 0.1) continue;
      const tint = isDoor ? 0.62 : 0.7 + 0.12 * hash(Math.round(a * 10), 5, seed);
      place(room.B.wood, room, a, base, side + inward * 0.02, board - 0.005, isDoor ? door.high : under, 0.03, dim(oak, tint));
    }
    if (!door) return;
    const middle = (door.from + door.to) / 2,
      wide = Math.abs(door.to - door.from);
    for (const share of [0.22, 0.81]) place(room.B.wood, room, middle, base + door.high * share, side - inward * 0.005, wide * 0.88, 0.08, 0.02, dim(oak, 0.5)); // prettier-ignore
    const [x, z] = along === 'z' ? [side - inward * 0.02, middle + wide * 0.35] : [middle + wide * 0.35, side - inward * 0.02];
    shape(
      room.B.metal,
      room,
      shapes.cyl,
      LATCH,
      x,
      base + door.high * 0.55,
      z,
      0.05,
      0.02,
      0.05,
      along === 'z' ? Math.PI / 2 : 0,
      Math.PI / 2,
    );
  }

  /**
   * A level balustrade from one point to another, `[x, z]`: round a stair's well, along a gallery.
   *
   * @param {object} room The room.
   * @param {{ from: number[], to: number[], y?: number, high?: number, tone?: number }} told `y` the floor it stands on, `high` its height, metres.
   */
  function levelRail(room, { from, to, y = 0, high = 0.98, tone = OAK }) {
    const oak = C(tone),
      frame = wallFrame(from, to, y),
      count = Math.max(1, Math.round(frame.len / BALUSTER_EVERY));
    wallBox(room.B.wood, room, frame, frame.len / 2, 0, high - 0.06, frame.len, 0.06, 0.07, dim(oak, 1.15));
    for (let i = 0; i <= count; i++)
      wallBox(room.B.wood, room, frame, (frame.len * i) / count, 0, 0, 0.035, high - 0.06, 0.035, dim(oak, 0.95));
  }

  return { stairFlight, stairBalustrade, stairSkirt, levelRail, flightHeight, spiralStair };
}
