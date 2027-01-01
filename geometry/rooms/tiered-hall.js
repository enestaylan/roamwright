/**
 * A hall whose seats rise in rows before a stage: a lecture hall with desks and sliding boards, a cinema or a theatre with stuffed seats round its front, a
 * council's or a court's. Whoever speaks stands at +z of the first row; the rows climb away to -z.
 *
 * ```js
 * import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
 * import { tieredHall } from 'roamwright/geometry/rooms/tiered-hall.js';
 *
 * const room = startRoom('hall', { x: 0, z: 0 });
 * const { heightAt, seats } = tieredHall(room, { wide: 12, rows: 11, rise: 0.3 }); // 11 rows with desks, and two pairs of boards
 * tieredHall(room, { kind: 'auditorium', wide: 14, rows: 12, radius: 14, stage: { high: 0.9, deep: 6 }, boards: null }); // a theatre
 * ```
 *
 * `seats` are where people sit, each with its height and the way it looks; `heightAt(x, z)` is the floor under whoever walks up an aisle.
 *
 * @level place
 * @need a lecture hall, a cinema or a theatre: rising rows of seats, a stage and what stands on it
 * @module
 */
import { Vector3 } from 'three';
import { rowsPlan } from '../props/raised-rows.js';
import { rowsToWalls, wallFloor, waysRound } from '../props/rows-to-walls.js';
import { shellPlan } from '../props/stand-shell.js';
import { standing } from '../props/craft.js';
import { alongRow } from '../props/hall-seat-parts.js';
import { plankTop } from '../props/plank-top.js';
import { panelling } from '../props/shelf-parts.js';
import { THINGS } from '../props/thing-kinds.js';
import { kindOf } from '../../runtime/kinds/kinds.js';
import { furnish } from './furnish.js';
import { bar } from './room-frame.js';

const FLOOR_WORDS = ['wide', 'rows', 'deep', 'rise', 'base', 'radius', 'aisles', 'steps'],
  BOARDS_UP = 0.9, // metres from the stage to what is written on
  STAGE_FLOOR = 0.04, // metres of the boards one stands on
  A_PLACE = 0.55, // metres of a bare row to each who sits on it
  SAT_ON = 0.3, // metres of rise from which a bare row is a bench
  LEAST_BAR = 0.24; // metres to either side: what of a row stops a walker, its desk and its seats together

/**
 * Hangs what is written on at the back wall of a hall, for one who builds the hall without (`boards: null`).
 *
 * @param {object} room As of `startRoom`.
 * @param {{ x: number, y: number, z: number }} wall The foot of that wall, as {@link tieredHall} tells it.
 * @param {object} [boards] Its `boards`.
 */
export function hangBoards(room, { x, y, z }, boards = {}) {
  const { thing = 'slidingBoards', ...words } = boards;
  furnish(room, thing, { x, y: y + BOARDS_UP, z, yaw: Math.PI, ...words });
}

/**
 * Lays the hall in a room.
 *
 * @param {object} room The room, as `startRoom` gives it.
 * @param {object} [told] The words of the floor, as `raisedRows` takes them (`wide`, `rows`, `deep`, `rise`, `radius`, `aisles`), and:
 * @param {string} [told.kind='lectureRows'] Which rows: a thing with a part `floor` and one `seats`: `lectureRows`, `auditorium`, `grandstand` (a `shell`, whose high end one walks under), `openStand` (no `seats`: one sits on the rows), or a world's own.
 * @param {number} [told.x=0] The middle of the first row's front in the room, metres; `z` likewise.
 * @param {number} [told.z=0]
 * @param {number} [told.gap=2.4] Metres of level floor between the first row and the stage.
 * @param {{ high?: number, deep?: number, wide?: number, wood?: number, wear?: number } | null} [told.stage] The stage: 0.2 high and 2.6 deep, as wide as the rows, unless told; null for none.
 * @param {object | null} [told.boards] What stands at its back wall: a thing by its `thing` name, `slidingBoards` unless told, with that thing's words, `y` its height over the floor; null for a bare wall.
 * @param {object} [told.floor] Words for the rows' floor alone, as its colours; `desks` and `seats` likewise.
 * @param {object} [told.desks]
 * @param {object} [told.seats]
 * @param {object} [told.shell] Words for what carries a `grandstand`, as `standShell` takes them.
 * @param {{ walls: number[][][], doors?: object[] }} [told.round] The room it stands in, in the frame of its rows: the floor goes on to these `walls` on both sides and behind, and ways stay down for its `doors` (`waysRound`), behind rails. Not for rows that are open underneath.
 * @param {object} [told.rails] Words for those rails, as `wallFloor` takes them: `rail`, `hand`.
 * @param {number} [told.seed=1]
 * @param {number} [told.detail]
 * @returns {{ heightAt: (x: number, z: number) => number, rowsAt: (x: number, z: number) => number, terraces: { points: number[][], high: number }[], underAt: (x: number, z: number) => number, seats: { x: number, y: number, z: number, yaw: number, tipped: boolean }[],
 *   speaker: { x: number, y: number, z: number, yaw: number }, wall: { x: number, y: number, z: number }, stage: { x: number, z: number, wide: number, deep: number, high: number } | null, back: number }} In the room's
 *   own metres: the floor's height, that of the rows alone, the pieces of floor from there to the walls, how high over the ground it is open underneath (0 where it is solid), the seats, where whoever speaks stands, the foot of the wall behind them, where `hangBoards` hangs what is written on, the stage with its front edge at `z` and centre across at `x`, and `back`, how far behind the first row's front the last one ends.
 */
export function tieredHall(
  room,
  {
    kind = 'lectureRows',
    x = 0,
    z = 0,
    gap = 2.4,
    stage = {},
    boards = {},
    floor = {},
    desks,
    seats,
    shell,
    round,
    rails,
    seed = 1,
    detail,
    ...told
  } = {},
) {
  const { usual, recipe } = kindOf('thing', kind, { builtIn: THINGS }),
    row = { ...usual, ...recipe.floor },
    shape = Object.fromEntries(
      FLOOR_WORDS.map(word => [word, told[word] ?? floor[word] ?? row[word]]).filter(([, value]) => value !== undefined),
    ),
    plan = rowsPlan(shape),
    // what carries the rows is as wide and as steep as they are, and one may go under them
    carried = recipe.shell && {
      ...Object.fromEntries(Object.entries(shape).filter(([word]) => word in recipe.shell.part.takes)),
      ...shell,
    },
    around = round && !carried && !row.open ? { walls: round.walls, ...waysRound(shape, round.doors ?? []) } : null,
    beyond = around && rowsToWalls({ ...shape, detail }, around),
    under = carried && shellPlan({ ...carried, thick: carried.thick ?? recipe.shell.thick }),
    shut = room.occluders.length,
    joints = furnish(room, kind, {
      x,
      z,
      seed,
      ...(detail === undefined ? {} : { detail }),
      floor: { ...floor, ...shape },
      ...(desks === undefined ? {} : { desks }),
      ...(seats === undefined ? {} : { seats }),
      ...(carried ? { shell: carried } : {}),
      bars: false,
    }),
    spot = new Vector3(),
    ahead = new Vector3(),
    placeOf = ({ at }) => {
      spot.setFromMatrixPosition(at);
      ahead.set(0, 0, 1).transformDirection(at);
      return { x: spot.x - room.O.x, y: spot.y, z: spot.z - room.O.z, yaw: Math.atan2(ahead.x, ahead.z) };
    };
  if (around) {
    room.occluders.length = shut; // no block that shades what lies beside it: the floor goes on there
    const { floor: colour, riser, edge, nosing } = { ...row, ...floor },
      words = Object.fromEntries(
        Object.entries({ floor: colour, riser, edge, nosing, detail, ...rails }).filter(([, value]) => value !== undefined),
      ),
      { bars } = wallFloor(room.B, { at: standing(room.O.x + x, 0, room.O.z + z), seed, ...shape, ...around, ...words });
    for (const { x: px, z: pz, ...size } of bars) room.solid.push({ x: px + x + room.O.x, z: pz + z + room.O.z, ...size });
  }
  if (carried) {
    room.occluders.length = shut; // light comes in under it
    for (const { at, bone: _, wide: __, deep: ___, ...size } of joints.shell.bars) {
      const { x: px, z: pz, yaw } = placeOf({ at });
      room.solid.push({ x: px + room.O.x, z: pz + room.O.z, rot: yaw, ...size });
    }
  }
  // rows without seats are sat on themselves, along their front edge, where one sits high enough
  const sitsOn = stretch => {
    const count = shape.rise >= SAT_ON ? Math.floor(stretch.wide / A_PLACE) : 0;
    return Array.from({ length: count }, (_, i) => {
      const { x: across, z: before, turn } = alongRow(stretch.radius ?? 0, (i - (count - 1) / 2) * A_PLACE);
      return { ...placeOf({ at: stretch.at.clone().multiply(standing(across, 0, before + stretch.deep * 0.3, turn)) }), tipped: false };
    });
  };
  // each stretch stops a walker as a whole, bent ones piece by piece
  for (const stretch of [joints.floor.rows].flat()) {
    const pieces = stretch.radius ? Math.max(1, Math.ceil(stretch.wide / 1.5)) : 1,
      at = placeOf(stretch);
    for (let i = 0; i < pieces; i++) {
      const along = ((i + 0.5) / pieces - 0.5) * stretch.wide,
        angle = stretch.radius ? along / stretch.radius : 0,
        out = stretch.radius ? stretch.radius * (1 - Math.cos(angle)) : 0,
        side = stretch.radius ? stretch.radius * Math.sin(angle) : along,
        [cos, sin] = [Math.cos(at.yaw), Math.sin(at.yaw)];
      bar(
        room,
        at.x + side * cos + out * sin,
        at.z - side * sin + out * cos,
        stretch.wide / pieces / 2,
        Math.max(LEAST_BAR, stretch.deep * 0.32),
        at.yaw - angle,
      );
      if (carried) room.solid.at(-1).foot = at.y; // and not whoever walks under it
    }
  }
  const { high = 0.2, deep: stageDeep = 2.6, wide: stageWide = shape.wide ?? 10, ...plank } = stage ?? {},
    from = z + gap,
    raised = stage && high > 0;
  if (raised) {
    const thick = Math.min(STAGE_FLOOR, high / 2),
      frame = (px, pz, yaw) => standing(room.O.x + px, 0, room.O.z + pz, yaw),
      skirt = { high: high - thick, panelled: high > 0.5, kick: 0, ...plank };
    plankTop(room.B, {
      at: standing(room.O.x + x, high, room.O.z + from + stageDeep / 2),
      wide: stageWide,
      deep: stageDeep,
      thick,
      ...plank,
    });
    panelling(room.B, { at: frame(x, from + 0.03, Math.PI), wide: stageWide - 0.04, ...skirt });
    for (const side of [-1, 1])
      panelling(room.B, {
        at: frame(x + side * (stageWide / 2 - 0.03), from + stageDeep / 2, (side * Math.PI) / 2),
        wide: stageDeep - 0.04,
        ...skirt,
      });
  }
  const level = raised ? high : 0,
    wall = from + stageDeep,
    isOnStage = (px, pz) => raised && Math.abs(px - x) <= stageWide / 2 && pz >= from && pz <= wall;
  if (boards) hangBoards(room, { x, y: level, z: wall }, { seed: seed + 1, ...boards });
  return {
    wall: { x, y: level, z: wall },
    heightAt: (px, pz) => (isOnStage(px, pz) ? high : (beyond ?? plan).heightAt(px - x, pz - z)),
    rowsAt: (px, pz) => plan.heightAt(px - x, pz - z),
    terraces: (beyond?.terraces ?? []).map(({ points, high: top }) => ({ points: points.map(([px, pz]) => [px + x, pz + z]), high: top })),
    underAt: (px, pz) => under?.underAt(px - x, pz - z) ?? 0,
    seats: joints.seats
      ? [joints.seats].flat().flatMap(part => part.seats.map(seat => ({ ...placeOf(seat), tipped: seat.tipped })))
      : [joints.floor.rows].flat().flatMap(sitsOn),
    speaker: { x, y: level, z: from + stageDeep * 0.45, yaw: Math.PI },
    stage: raised ? { x, wide: stageWide, deep: stageDeep, high, z: from } : null,
    back: plan.deep * (shape.rows ?? 8),
  };
}
