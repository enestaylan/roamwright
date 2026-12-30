/**
 * The houses of the staff's quarter as they look from outside: rough white plaster under broad eaves and red tiles, brown windows on pale sills, loggias and balconies with what people keep on them,
 * the open stairs, the number on a blank flank, the porch with its bells, rain pipes and slack cables; and at 1600. Cadde the four in travertine under dark roofs on slanting timbers.
 * Nobody goes in. Which wall is what stands in `data/lojman-kinds.js`.
 * @module
 */
import { houseBody } from 'roamwright/geometry/premises/house-body.js';
import { HOUSE_GROUND, groundBySpots, onWall, outerWalls, stepsDrop } from 'roamwright/geometry/premises/house-ground.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { LOJMAN_KINDS } from '../data/lojman-kinds.js';
import { HOUSE_PATHS } from './house-paths.js';

const FROM = { x: [-60, 330], z: [-960, -470] }, // the quarter
  STOREY = 2.85, // metres
  EAVE = 0.85,
  WHITE = 0xe0ded6,
  SILL = 0xd6d0c0,
  BROWN = 0x4a3122,
  BLIND = { windows: null },
  WINDOW = {
    ...{ every: 3, width: 1.45, sill: 0.92, head: 2.3, sunk: 0.16, panes: [2, 1], bar: 0.07, frame: BROWN, room: 'home', stain: 0.35 },
    ledge: { out: 0.07, high: 0.07, colour: SILL },
  },
  SMALL = { width: 0.62, sill: 1.45, head: 2.07, panes: [1, 1], bar: 0.06 },
  KEPT = { washing: 0.28, plants: 0.4, cooler: 0.12 },
  LOGGIA = {
    ...{ from: 0, deep: 1.55, head: 2.45, parapet: 1, coping: SILL, things: KEPT },
    ...{ door: { wide: 0.95, off: -0.8 }, window: { wide: 1.35, sill: 0.92, head: 2.2, off: 0.65 } },
  },
  // of a stair no wall behind it has a window, only the way to the flats
  STAIR = { from: 0, deep: 1.7, head: 2.5, parapet: 1, post: 0.22, shade: 0.5, door: { wide: 0.95, high: 2.1, off: 0.55, room: 'stair' } },
  BOWED = {
    ...{ every: 20, wide: 5.2, depth: 1.95, from: 0, things: { washing: 0.2, plants: 0.6 } },
    ...{ rail: { colour: 0xe9e8e3, over: 0.16 }, columns: { at: [], radius: 0.075 } },
    ...{ door: { wide: 1.7, off: -0.9 }, window: { wide: 1.3, sill: 0.92, head: 2.3, off: 1.3 } },
  };

/** What a wall can be, by the words of `LOJMAN_KINDS`. */
const LOOKS = {
  blank: BLIND,
  small: { windows: { ...WINDOW, ...SMALL, every: 9 } },
  rooms: { windows: WINDOW },
  upstairs: { windows: WINDOW, only: [1] },
  broad: { windows: { ...WINDOW, every: 9, width: 2.05, panes: [3, 1] } },
  tall: { windows: { ...WINDOW, every: 2.35, width: 0.95, sill: 0.62, head: 2.4, panes: [1, 2] } },
  loggia: { windows: { ...WINDOW, at: [-1.15], width: 1.2 }, loggias: { ...LOGGIA, at: [2.35], wide: 3.7, least: 5 } },
  broadLoggia: { windows: { ...WINDOW, at: [-1.6] }, loggias: { ...LOGGIA, at: [3.4], wide: 4.2 } },
  stair: { windows: { ...WINDOW, ...SMALL, at: [5.1] }, loggias: { ...STAIR, at: [2.4], wide: 2.7 } },
  openStair: {
    windows: { ...WINDOW, ...SMALL, at: [{ at: 1.7, ...WINDOW, width: 1.2 }, 4.7, 10.8, { at: 13.8, ...WINDOW, width: 1.2 }] },
    loggias: { ...STAIR, at: [7.75], wide: 2.9 },
  },
  roundLeft: { windows: null, balconies: { ...BOWED, round: [1.5, 0], columns: { at: [-1.35], radius: 0.075 } } },
  roundRight: { windows: null, balconies: { ...BOWED, round: [0, 1.5], columns: { at: [1.35], radius: 0.075 } } },
  // the four in stone: rows of windows over panels of brown wood, white boxes for balconies at one end
  boxes: {
    windows: { ...WINDOW, every: 2.75, width: 1.35 },
    balconies: { at: [2.1], wide: 3.4, depth: 1.45, from: 0, wear: 0.2, colour: 0xe6e3da, things: KEPT, door: { wide: 1.6, off: -0.5 } },
  },
};

const DOOR = { wide: 1.55, high: 2.2, leaves: 2, look: { frame: 0x3d3a36 } },
  MADE = {
    plaster: {
      ...{ colour: WHITE, wall: { surface: 'render', wear: 0.24 }, storeys: 3 },
      roof: {
        ...{ kind: 'pitched', parts: 'wings', least: 1, slope: 0.36, eave: EAVE, surface: 'pantiles', colour: 0xb08468, wear: 0.5 },
        ...{ soffit: { surface: 'wood', colour: 0x6b4a35, wear: 0.4 }, gutter: { surface: 'metal', colour: 0xc9c6bd, wear: 0.4 } },
        stack: { wide: 0.95, deep: 0.8, high: 1.05, colour: 0xdedad0, cap: 0xb9b4a8, pots: null, aerial: { high: 2.3, dish: true } },
      },
    },
    travertine: {
      ...{ colour: 0xcfc2a8, wall: { surface: 'stone', wear: 0.3 }, storeys: 4, struts: { every: 2.7, out: 0.8, colour: 0x4d3222 } },
      roof: {
        ...{ kind: 'pitched', parts: 'wings', least: 1, slope: 0.24, eave: 0.95, surface: 'metal', colour: 0x4b443f, wear: 0.4 },
        soffit: { surface: 'wood', colour: 0x5a3b28, wear: 0.4 },
        stack: { wide: 0.9, deep: 0.9, high: 0.9, colour: 0xd9d4c8, cap: 0xb9b4a8, pots: null },
      },
    },
    villa: {
      ...{
        colour: 0xdbcfbc,
        wall: { surface: 'render', wear: 0.16 },
        storeys: 2,
        porch: { kind: 'tiledPorch', wide: 6, deep: 2.6, rise: 0.85, colour: 0xb08468, plaster: 0xdcd0bd },
        door: { ...DOOR, look: { frame: 0x96602f, surface: 'wood', stile: 0.2, foot: 1.9, middle: null } },
        bars: { panes: [4, 3], bar: 0.045, frame: 0x7d5130 },
      },
      roof: {
        ...{ kind: 'pitched', parts: 'wings', least: 1.4, slope: 0.3, eave: 1.15, surface: 'pantiles', colour: 0xb08468, wear: 0.35 },
        ...{ soffit: { surface: 'render', colour: 0xe0d6c5, wear: 0.2 }, gutter: { surface: 'metal', colour: 0xb9bdbf, wear: 0.3 } },
        stack: { wide: 0.8, deep: 0.8, high: 0.8, colour: 0xd5c5a8, cap: 0x6a4a3c, pots: null },
      },
    },
  },
  VILLAS = ['flats', 'school'], // what the map calls them
  PLINTH = { high: 0.24, out: 0.04, surface: 'concrete', colour: 0x9f9b92, wear: 0.5 },
  NUMBER = 0xcf5a34,
  BELLS = 0xffb45a;

/** What the four houses in travertine are of: `colour`, `wall` and `roof`. */
export const { travertine: TRAVERTINE } = MADE;

// The looks with the bars its windows have.
const looksIn = ({ bars }) =>
  bars
    ? Object.fromEntries(
        Object.entries(LOOKS).map(([name, look]) => [name, look.windows ? { ...look, windows: { ...look.windows, ...bars } } : look]),
      )
    : LOOKS;

const farApart = ([ax, az], [bx, bz]) => Math.hypot(bx - ax, bz - az),
  isIn = ([x, z], { x: [x0, x1], z: [z0, z1] }) => x > x0 && x < x1 && z > z0 && z < z1;

// The drawing a house is of: by its corners, and where two have as many by the length of its first two walls.
const kindOf = points =>
  LOJMAN_KINDS.find(
    ({ corners, like }) =>
      corners === points.length && (!like || like.every((far, i) => Math.abs(farApart(points[i], points[i + 1]) - far) < 0.6)),
  );

const BESIDE = 0.85; // of the way from a door that goes along the wall, from which on its steps do so too
// Its door: where a way of `HOUSE_PATHS` begins at one of its walls; else in the longest one towards the hill. `side`, the way its steps go along the wall, -1 or 1.
function doorOf(walls, { isShut, groundAt, told }) {
  if (told !== undefined) return { i: told, wall: walls[told], u: walls[told].far / 2 };
  for (const { line } of HOUSE_PATHS) {
    const [[x, z], [toX, toZ]] = readMapLine(line);
    for (const [i, wall] of walls.entries()) {
      const u = (x - wall.from[0]) * wall.ax + (z - wall.from[1]) * wall.az,
        out = Math.abs((x - wall.from[0]) * -wall.az + (z - wall.from[1]) * wall.ax);
      // its porch, its bells and its letter boxes want their room beside it
      if (out < 0.6 && u > 0 && u < wall.far) {
        const along = ((toX - x) * wall.ax + (toZ - z) * wall.az) / farApart([x, z], [toX, toZ]);
        return { i, wall, u: Math.min(wall.far - 1.7, Math.max(1.9, u)), side: Math.abs(along) > BESIDE ? Math.sign(along) : 0 };
      }
    }
  }
  const free = walls.filter(wall => !isShut(wall)),
    longest = Math.max(...free.map(({ far }) => far)),
    heightOf = wall => groundAt(...onWall(wall, wall.far / 2, 1)),
    wall = free.filter(({ far }) => far > longest * 0.62).reduce((best, each) => (heightOf(each) > heightOf(best) ? each : best));
  return { i: walls.indexOf(wall), wall, u: wall.far / 2 };
}

const { before: BEFORE } = HOUSE_GROUND;

/**
 * Where one of them stands: its drawing, its walls, and in which of them its door is.
 *
 * @param {{ kind: string, points: number[][] }} row As {@link lojmanPlan} takes it. @param {(x: number, z: number) => number} groundAt The bare land.
 * @param {number[][][]} all The outlines of all houses.
 * @returns {{ kind: object, walls: object[], isShut: (wall: object) => boolean, door: { i: number, wall: object, u: number } } | null} Null for a house that is none of them.
 */
export function lojmanPlace({ kind: use, points }, groundAt, all) {
  if (!VILLAS.includes(use) || !isIn(points[0], FROM)) return null;
  const kind = kindOf(points);
  if (!kind) return null;
  const walls = outerWalls(points),
    others = all.filter(outline => outline !== points && farApart(outline[0], points[0]) < 60),
    isShut = wall => [0.2, 0.5, 0.8].some(share => others.some(outline => insidePolygon(outline, ...onWall(wall, wall.far * share, 0.6))));
  return { kind, walls, isShut, door: doorOf(walls, { isShut, groundAt, told: kind.door }) };
}

/**
 * One of them.
 *
 * @param {{ way: number, name?: string, kind: string, points: number[][] }} row A row of `PLAIN`, its outline read.
 * @param {ReturnType<typeof lojmanPlace>} place Where it stands.
 * @param {number[]} heights The finished ground at its `groundSpots`, metres.
 * @returns {object} A plan as `closedSquares` takes it.
 */
export function lojmanPlan({ way, name = 'Lojman', points }, place, heights) {
  const { kind, walls, isShut, door } = place,
    { groundAt, before, lowest } = groundBySpots(heights, walls),
    made = MADE[kind.made],
    looks = kind.walls.split(' ').map((look, i) => (isShut(walls[i]) ? 'blank' : look)),
    deep = made.porch?.deep ?? 1.5,
    wide = made.porch?.wide ?? 2.9,
    beside = [-0.5, -0.25, 0.25, 0.5].map(share => groundAt(...onWall(door.wall, door.u + share * wide, BEFORE))),
    // no ground comes through its landing
    y = Math.max(...beside, ...[0, 0.35, 0.7, 1].map(share => before(share * deep))) + kind.rise,
    cellars = Math.max(0, Math.min(2, Math.round((y - lowest) / STOREY + 0.1))),
    top = y + made.storeys * STOREY,
    random = mulberry32(way),
    { roof } = made,
    drop = door.side
      ? stepsDrop(far => groundAt(...onWall(door.wall, door.u + door.side * far, BEFORE)), y, wide / 2)
      : stepsDrop(before, y, deep),
    underEave = top - roof.slope * roof.eave;
  const row = (wall, u, more) => {
      const [x, z] = onWall(wall, u, more.off ?? 0);
      return { x, z, ax: wall.ax, az: wall.az, pick: random(), ...more };
    },
    fittings = [
      made.porch
        ? row(door.wall, door.u, { ...made.porch, y })
        : row(door.wall, door.u, { kind: 'stairDoor', y, flats: 6, wide: DOOR.wide, up: DOOR.high + 0.18, lit: BELLS }),
      row(door.wall, door.u, { kind: 'doorSteps', y, drop, wide, deep, side: door.side ?? 0, isHigh: y - Math.min(...beside) > 0.6 }),
    ];
  const number = /^(\d+)\./.exec(name)?.[1];
  if (number) {
    const isAtDoor = door.i === kind.number,
      wall = walls[kind.number],
      u = isAtDoor && Math.abs(door.u - wall.far * 0.3) < 2.4 ? wall.far * 0.75 : wall.far * 0.3;
    if (looks[kind.number] === 'blank') fittings.push(row(wall, u, { kind: 'houseNumber', y: y + 3.35, text: number, colour: NUMBER }));
    if (door)
      fittings.push(
        row(door.wall, door.u, { kind: 'houseNumber', y: y + DOOR.high + 0.62, text: number, high: 0.34, colour: NUMBER, off: 0 }),
      );
  }
  walls.forEach((wall, i) => {
    if (wall.far < 5 || isShut(wall)) return;
    const foot = Math.min(groundAt(...onWall(wall, 0.4, 0.3)), y);
    if (random() < 0.75 && !(door.i === i && door.u < 2.6))
      fittings.push(row(wall, 0.28, { kind: 'rainPipe', y: foot + 0.04, high: underEave - foot - 0.1, reach: roof.eave - 0.05 }));
    if (made.struts) fittings.push(row(wall, 0, { kind: 'eaveStruts', y: underEave - 0.16, long: wall.far, ...made.struts }));
    if (looks[i] === 'blank' && random() < 0.6 && kind.made === 'plaster')
      fittings.push(row(wall, 0.4, { kind: 'wallCables', y: y + STOREY + 0.1, long: wall.far * 0.8, down: 2 }));
  });
  return {
    ...houseBody(
      {
        ...{ points, name, y, cellars, isInSlope: true, colour: made.colour, look: 'made', door: made.door ?? DOOR },
        storeys: Array.from({ length: cellars + made.storeys }, () => STOREY),
        roof: { ...roof, chimneys: kind.chimneys },
        doors: [onWall(door.wall, door.u)],
        fronts: points.map((from, i) => ({ from, to: points[(i + 1) % points.length], look: looks[i] })),
      },
      { looks: { made: { ...BLIND, wall: made.wall, base: cellars ? null : PLINTH }, ...looksIn(made) }, groundAt },
    ),
    fittings,
  };
}
