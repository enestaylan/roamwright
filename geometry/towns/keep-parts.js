/**
 * The parts of a keep, the great tower of an old stronghold: thick walls between buttresses with few openings set deep in them, a battered
 * foot, a crenellated head on corbels, a walk of leads, and a great arched door over low steps. Parts of a house as those of house-parts.js;
 * a wall or a gatehouse of your own takes the head and the door as well. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { crenellatedHead, deepWall } from 'roamwright/geometry/towns/keep-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 9 });
 * const { eaves } = deepWall(into, { wide: 12, deep: 9, high: 14, doorway: false, wall: 0x8f8a7e });
 * crenellatedHead(into, { at: eaves.at, fits: eaves, broken: 0.2 }); // a fifth of its merlons have fallen
 * ```
 *
 * @level part
 * @need the walls, the battlements or the great door of a castle
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { definePart, inFrame } from '../builder/assemble.js';
import { C, TRS } from '../builder/primitives.js';
import { facePut } from './house-kit-frame.js';
import { litAt } from './house-kit-openings.js';
import { colorOf, PLAIN_ROOF, PLAIN_WALL, SUNK, uprightJoint } from './house-parts.js';

const BELOW_GROUND = 1.2, // metres the walls go below the lowest ground under them, so that a slope never shows a gap
  BREAST = 1.0, // the parapet's wall under its merlons
  PARAPET_THICK = 0.6,
  MERLON_WIDE = 1.25,
  MERLON_STEP = 2.4, // metres from merlon to merlon
  CORBEL_STEP = 1.1,
  CORBEL_HIGH = 0.75,
  SILL_OVER = 0.9, // from the top of the battered foot to the first openings
  HEAD_ROOM = 1.2, // kept between the top openings and the head of the wall
  PORTAL_OUT = 1.3, // how far the door's portal stands out
  PORTAL_PIER = 1.4, // the width of its piers
  PORTAL_OVER = 1.6, // and of its wall over the arch's crown
  STEP_RISE = 0.17,
  STEP_TREAD = 0.45,
  STEP_SPREAD = 1.2, // each step is this much wider than the one above it
  DOOR = [2.6, 3.4], // metres: a great door's width, and the height its arch springs from
  OAK = 0x2e2720; // sRGB

// Half the width of the portal round a door, 0 for a keep without one.
const portalHalf = doorway => (doorway ? doorway[0] / 2 + PORTAL_PIER : 0);

// Whether a merlon has fallen: a number from 0 to 1, the same for the same face, merlon and keep.
function fallen(face, k, wide, deep) {
  const t = Math.sin(face * 12.9898 + k * 78.233 + wide * 3.17 + deep * 1.37) * 43758.5453;
  return t - Math.floor(t);
}

// The rows of openings up a wall whose foot is battered to `top`: arrow slits, and windows in the top row where there are two or more.
function openingRows({ high, slit, window, level }, top) {
  const rows = [];
  for (let y = top + SILL_OVER; y + slit[1] <= high - HEAD_ROOM; y += level) rows.push({ y, wide: slit[0], high: slit[1] });
  const last = rows.at(-1);
  if (rows.length > 1 && last.y + window[1] <= high - HEAD_ROOM / 2)
    Object.assign(last, { wide: window[0], high: window[1], window: true });
  return rows;
}

/** Four thick walls of dressed stone between buttresses, pierced sparely by slits and windows, each a true recess. */
export const deepWall = definePart(
  'deepWall',
  {
    wide: [20, 3, 400, 'm'],
    deep: [18, 3, 400, 'm'],
    high: [18, 3, 400, 'm'],
    found: [0, -50, 200, 'm'],
    foot: [0.2, 0, 0.9, 'of its height'], // how high its battered foot reaches, below its openings
    bay: [7, 1, 60, 'm'], // from buttress to buttress, about
    buttress: [[1.6, 0.8]], // how wide one is, and how far out it stands
    level: [4.5, 1, 40, 'm'], // from one row of openings to the next
    slit: [[0.24, 1.7]], // an arrow slit's width and height
    window: [[0.7, 1.9]], // a window's, in the top row
    reveal: [0.55, 0.05, 3, 'm'], // how deep the openings are set
    doorway: [DOOR], // the great door they leave room for, `[wide, spring]`, or false for none
    wall: [null],
  },
  (into, own) => {
    const house = into.houseOf(own.seed),
      { R: random, trim } = house,
      { wide, deep, high, found, reveal, doorway } = own,
      wall = colorOf(into, own.wall, house.col, PLAIN_WALL),
      skin = dim(wall, 1.03),
      sunk = -found - BELOW_GROUND,
      top = own.foot * high,
      rows = openingRows(own, top),
      half = portalHalf(doorway),
      [buttressWide, buttressOut] = own.buttress;

    // Where a face's openings are: every other bay of a row, turned from row to row and from face to face; none behind the portal.
    const cutsOf = (face, along, bays) =>
      rows.map((row, i) => {
        const cuts = [];
        for (let j = 0; j < bays; j++) {
          const u = -along / 2 + ((j + 0.5) * along) / bays;
          if ((i + j + (face >> 1)) % 2) continue;
          if (face === 0 && doorway && Math.abs(u) < half + row.wide && row.y < doorway[1] + doorway[0] / 2 + PORTAL_OVER) continue;
          cuts.push(u);
        }
        return cuts;
      });

    // One face: its skin laid round each opening, a course over the foot, and its buttresses, one at each corner and between its bays.
    function buildFace(face) {
      const { shapes, stone, glass } = into,
        { lamplight, dark } = into.tools,
        along = face < 2 ? wide : deep,
        reach = face < 2 ? wide / 2 : deep / 2 - reveal, // the side faces' skin runs between the front's and the back's
        put = facePut(face, wide / 2, deep / 2),
        bays = Math.max(1, Math.round(along / own.bay)),
        cuts = cutsOf(face, along, bays);
      const piece = (u0, u1, y0, y1) => {
        if (u1 - u0 > 0.01 && y1 - y0 > 0.01) put(stone, shapes.box, skin, (u0 + u1) / 2, y0, -reveal / 2, u1 - u0, y1 - y0, reveal);
      };
      let laid = sunk;
      rows.forEach((row, i) => {
        if (!cuts[i].length) return;
        piece(-reach, reach, laid, row.y);
        let from = -reach;
        for (const u of cuts[i]) {
          piece(from, u - row.wide / 2, row.y, row.y + row.high);
          from = u + row.wide / 2;
          const lit = row.window && random() < house.litP ? litAt(lamplight[(random() * lamplight.length) | 0], random()) : null;
          put(glass, shapes.quad, lit || dark, u, row.y, 0.03 - reveal, row.wide, row.high, 1);
          put(stone, shapes.boxF, trim, u, row.y + row.high, 0.03, row.wide + 0.5, 0.3, 0.1);
          if (row.window) put(stone, shapes.boxF, trim, u, row.y - 0.14, 0.06, row.wide + 0.3, 0.14, 0.18);
        }
        piece(from, reach, row.y, row.y + row.high);
        laid = row.y + row.high;
      });
      piece(-reach, reach, laid, high);
      put(stone, shapes.boxF, trim, 0, top - 0.15, 0.02, along + 0.2, 0.3, 0.22);
      const setOff = top + (high - top) * 0.55;
      for (let k = 0; k <= bays; k++) {
        const end = along / 2 - buttressWide / 2,
          u = k === 0 ? -end : k === bays ? end : -along / 2 + (k * along) / bays;
        if (face === 0 && doorway && Math.abs(u) < half + buttressWide / 2) continue;
        put(stone, shapes.boxF, skin, u, sunk, buttressOut / 2, buttressWide, setOff - sunk, buttressOut);
        put(stone, shapes.boxF, skin, u, setOff, buttressOut * 0.3, buttressWide, high - setOff, buttressOut * 0.6);
      }
    }
    inFrame(into, own, () => {
      if (own.detail === 2 && into.far) {
        const under = SUNK + found;
        return into.far.add('box', { y: -under, wide, high: high + under, deep, color: wall });
      }
      // the core behind the openings, of which only what lies at their backs is ever seen
      into.stone.box(0, sunk, 0, wide - 2 * reveal, high - sunk, deep - 2 * reveal, dim(wall, 0.7));
      for (let face = 0; face < 4; face++) buildFace(face);
    });
    return {
      eaves: uprightJoint(own, [0, high, 0], { wide, deep, wall }),
      front: uprightJoint(own, [0, 0, deep / 2], { wide, deep: high, wall, sunk, doorway }),
      floor: uprightJoint(own, [0, 0, 0], { wide, deep, wall, sunk, top, doorway }),
    };
  },
);

/** The battered foot of a wall: stone sloping out from it all round, broken where a portal stands. */
export const batteredFoot = definePart(
  'batteredFoot',
  {
    wide: [null, 1, 400, 'm'], // null: the walls'
    deep: [null, 1, 400, 'm'],
    high: [null, 0.1, 200, 'm'],
    lean: [0.3, 0, 3, 'm out for each up'],
    doorway: [null], // the door it leaves room for, as `deepWall`'s; null, the walls'
    wall: [null],
  },
  (into, own) => {
    const { fits } = own,
      wide = own.wide ?? fits?.wide ?? 20,
      deep = own.deep ?? fits?.deep ?? wide,
      top = own.high ?? fits?.top ?? 3,
      sunk = fits?.sunk ?? -BELOW_GROUND,
      color = dim(colorOf(into, own.wall, fits?.wall ?? into.house.col, PLAIN_WALL), 0.9),
      gap = 2 * portalHalf(own.doorway ?? fits?.doorway),
      out = 2 * own.lean * (top - sunk),
      high = top - sunk,
      { stone, shapes } = into;
    if (own.detail < 2 || !into.far)
      inFrame(into, own, () => {
        for (const side of [-1, 1]) {
          stone.add(shapes.prism, color, TRS(side * (wide / 2), sunk, 0, out, high, deep, 0));
          if (side < 0 || !gap) stone.add(shapes.prism, color, TRS(0, sunk, side * (deep / 2), out, high, wide, Math.PI / 2));
          else
            for (const half of [-1, 1]) {
              const x = (half * (wide / 2 + gap / 2)) / 2;
              stone.add(shapes.prism, color, TRS(x, sunk, deep / 2, out, high, wide / 2 - gap / 2, Math.PI / 2));
            }
          for (const end of [-1, 1]) stone.add(shapes.pyr, color, TRS(side * (wide / 2), sunk, end * (deep / 2), out, high, out, 0));
        }
      });
    return { top: uprightJoint(own, [0, top, 0], { wide, deep }) };
  },
);

/** The fighting head of a wall: a breast wall and merlons, standing out over a row of corbels. */
export const crenellatedHead = definePart(
  'crenellatedHead',
  {
    wide: [null, 1, 400, 'm'], // null: the walls'
    deep: [null, 1, 400, 'm'],
    high: [1.9, 1.2, 10, 'm'], // to the tops of the merlons
    out: [0.45, 0, 3, 'm'], // how far it stands out over the walls
    broken: [0, 0, 1, 'share'], // of its merlons fallen
    wall: [null],
  },
  (into, own) => {
    const { house, stone, shapes } = into,
      { fits, high, out } = own,
      wide = own.wide ?? fits?.wide ?? 20,
      deep = own.deep ?? fits?.deep ?? wide,
      wall = colorOf(into, own.wall, fits?.wall ?? house.col, PLAIN_WALL),
      skin = dim(wall, 1.03),
      base = dim(wall, 0.9),
      coping = 0.08,
      middle = out - PARAPET_THICK / 2;
    function buildFace(face) {
      const put = facePut(face, wide / 2, deep / 2),
        along = face < 2 ? wide : deep,
        corbels = Math.max(2, Math.round(along / CORBEL_STEP)),
        long = along + 2 * out - (face < 2 ? 0 : 2 * PARAPET_THICK),
        merlons = Math.max(2, Math.floor(long / MERLON_STEP));
      for (let k = 0; k < corbels; k++)
        put(stone, shapes.boxF, base, ((k + 0.5) / corbels - 0.5) * along, -CORBEL_HIGH, out / 2, 0.4, CORBEL_HIGH, out);
      put(stone, shapes.box, skin, 0, 0, middle, long, BREAST, PARAPET_THICK);
      put(stone, shapes.box, house.trim, 0, BREAST, middle, long + 0.04, coping, PARAPET_THICK + 0.06);
      for (let k = 0; k < merlons; k++) {
        if (own.broken && fallen(face, k, wide, deep) < own.broken) continue;
        const u = (k + 0.5 - merlons / 2) * (long / merlons);
        put(stone, shapes.box, skin, u, BREAST + coping, middle, MERLON_WIDE, high - BREAST - coping, PARAPET_THICK);
      }
    }
    inFrame(into, own, () => {
      if (own.detail === 2 && into.far)
        return into.far.add('box', {
          y: -CORBEL_HIGH,
          wide: wide + 2 * out,
          high: BREAST + CORBEL_HIGH,
          deep: deep + 2 * out,
          color: wall,
        });
      for (let face = 0; face < 4; face++) buildFace(face);
    });
    const inside = { wide: wide - 0.2, deep: deep - 0.2, wall };
    return { deck: uprightJoint(own, [0, 0, 0], inside), top: uprightJoint(own, [0, BREAST, 0], inside) };
  },
);

/** A flat roof of leads to walk on, inside a parapet; or of stone, under a dome. */
export const leadWalk = definePart(
  'leadWalk',
  { wide: [null, 1, 400, 'm'], deep: [null, 1, 400, 'm'], laidStone: [false], roof: [null], wall: [null] },
  (into, own) => {
    const { fits } = own,
      wide = own.wide ?? fits?.wide ?? 8,
      deep = own.deep ?? fits?.deep ?? wide;
    if (own.detail < 2 || !into.far)
      inFrame(into, own, () => {
        const stone = () => dim(colorOf(into, own.wall, fits?.wall ?? into.house.col, PLAIN_WALL), 0.8);
        if (own.laidStone) into.stone.box(0, -0.06, 0, wide, 0.14, deep, stone());
        else into.roof.box(0, -0.06, 0, wide, 0.14, deep, colorOf(into, own.roof, into.house.rc, PLAIN_ROOF));
      });
    return { deck: uprightJoint(own, [0, 0.08, 0], { wide, deep }) };
  },
);

/** A great door: two leaves of dark oak under a round arch, in a portal that stands out of the wall, over wide low steps. */
export const greatDoor = definePart(
  'greatDoor',
  {
    doorway: [null], // `[wide, spring]`, metres: its width, and the height its arch springs from; null, the walls', or a door of 2.6 by 3.4
    steps: [3, 0, 30, 'steps'],
    wall: [null],
    wood: [null], // its leaves; null, dark oak that differs a little from door to door
  },
  (into, own) => {
    const house = into.houseOf(own.seed),
      { fits, steps } = own,
      [wide, spring] = own.doorway ?? (fits?.doorway || DOOR),
      sunk = fits?.sunk ?? -BELOW_GROUND,
      wall = colorOf(into, own.wall, fits?.wall ?? house.col, PLAIN_WALL),
      skin = dim(wall, 1.03),
      { trim } = house,
      radius = wide / 2,
      half = radius + PORTAL_PIER,
      sill = steps * STEP_RISE,
      put = facePut(0, 0, 0),
      { stone, shapes } = into;
    if (own.detail < 2 || !into.far)
      inFrame(into, own, () => {
        const pier = [PORTAL_PIER, sill + spring - sunk, PORTAL_OUT],
          crown = sill + spring + radius + PORTAL_OVER;
        for (const side of [-1, 1]) put(stone, shapes.box, skin, side * (radius + PORTAL_PIER / 2), sunk, PORTAL_OUT / 2, ...pier);
        into.tools.archOpening(stone, stone, put, skin, trim, 0, sill + spring, radius, PORTAL_OUT / 2, PORTAL_OUT, 0, half, crown);
        put(stone, shapes.boxF, dim(wall, 0.5), 0, sill + spring - 0.05, 0.02, wide, radius + 0.1, 0.04); // the dark within the arch
        const oak = own.wood === null ? C(OAK, 0.12, house.R) : colorOf(into, own.wood);
        for (const side of [-1, 1])
          put(into.trim, shapes.boxF, dim(oak, side < 0 ? 1 : 0.92), (side * wide) / 4, sill, 0.04, wide / 2 - 0.03, spring, 0.08);
        for (const y of [0.25, 0.55, 0.85]) // iron straps
          put(into.trim, shapes.boxF, [0.03, 0.03, 0.032], 0, sill + spring * y, 0.09, wide - 0.1, 0.08, 0.03);
        for (let k = 0; k < steps; k++) {
          const out = PORTAL_OUT + (k + 1) * STEP_TREAD,
            size = [2 * half + 2 + k * STEP_SPREAD, sill - k * STEP_RISE - sunk, out];
          put(stone, shapes.box, dim(trim, 0.92 - k * 0.03), 0, sunk, out / 2, ...size);
        }
      });
    return { head: uprightJoint(own, [0, sill + spring + radius + PORTAL_OVER, PORTAL_OUT], { wide: 2 * half }) };
  },
);
