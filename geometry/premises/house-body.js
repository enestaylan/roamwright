/**
 * The plan of a house nobody walks into, from what a map knows of it: its outline, its storeys and the kind of its fronts. It stands with its feet deep in a slope, may
 * have cellars the slope leaves open, stretches of wall with a front of their own, and shut doors.
 *
 * ```js
 * import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
 * import { houseBody } from 'roamwright/geometry/premises/house-body.js';
 *
 * const looks = { flats: { windows: { every: 3.6, width: 1.5, sill: 0.9, head: 2.3 }, crown: { kind: 'parapet', high: 0.4 } } },
 *   plan = houseBody({ points: [[0, 0], [0, 12], [30, 12], [30, 0]], storeys: [3, 3, 3], colour: 0xd8cfba, look: 'flats' }, { looks, groundAt: (x, z) => z * 0.05 });
 * readBuilding(plan); // as `standClosedHouses` builds it
 * ```
 *
 * @level part
 * @need a closed house of today on its true outline, told in one row
 * @module
 */
import { bentOutline } from '../../math/plane/curve.js';
import { onWall, outerWalls } from './house-ground.js';

const FOOT = 5, // metres its walls go down under its lowest floor, unless told
  LOW = 0.6, // where on a slope a floor lies that nobody has told, between the lowest corner of the house and the highest
  AT_CORNER = 0.05, // metres within which a point is a corner of the outline
  DOOR = { wide: 1.8, leaves: 2, barred: true };

/**
 * The height of a house's ground floor by the land under its corners.
 *
 * @param {number[][]} points Its outline, `[x, z]`. @param {(x: number, z: number) => number} groundAt The land.
 * @returns {number} Metres.
 */
export function floorOnSlope(points, groundAt) {
  const heights = points.map(([x, z]) => groundAt(x, z)),
    [low, high] = [Math.min(...heights), Math.max(...heights)];
  return low + (high - low) * LOW;
}

// A coat in the sun of a picture: lighter than the stone it was matched to, and a little warmer.
const paler = colour =>
  [16, 8, 0].reduce((all, at, i) => all | (Math.round(((colour >> at) & 255) * 0.86 + 255 * [0.14, 0.13, 0.11][i]) << at), 0);

function middleOfLongest(outline) {
  let best = { long: 0 };
  outline.forEach(([bx, bz], i) => {
    const [ax, az] = outline.at(i - 1),
      long = Math.hypot(bx - ax, bz - az);
    if (long > best.long) best = { long, at: [(ax + bx) / 2, (az + bz) / 2] };
  });
  return best.at;
}

// A stretch of its wall from one corner on to another, side by side, each as a row of a plan's `fronts`.
function stretchOf({ from, to, look }, outline, { looks, cellars, count }) {
  const [first, last] = [from, to].map(([x, z]) => outline.findIndex(([ox, oz]) => Math.hypot(ox - x, oz - z) < AT_CORNER)),
    rows = [];
  if (first < 0 || last < 0) throw new RangeError(`no corner of the house at ${first < 0 ? from : to}`);
  const { windows, only, isBelow, upper, ...words } = looks[look],
    storeys = isBelow ? Array.from({ length: cellars }, (_, k) => k + 1) : only?.map(storey => cellars + 1 + storey);
  for (let i = first; i !== last; i = (i + 1) % outline.length) {
    const [a, b] = [outline[i], outline[(i + 1) % outline.length]],
      near = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    rows.push({ near, ...words, windows: only ? null : windows });
    if (storeys) rows.push({ near, storeys, windows });
    if (upper) {
      const { from: lowest, ...own } = upper;
      rows.push({ near, storeys: Array.from({ length: count - lowest }, (_, k) => cellars + 1 + lowest + k), ...own });
    }
  }
  return rows;
}

// A roof whose parts, gables and chimneys are told in the world, in the frame of the plan.
const roofFrom = (roof, here) =>
  roof && {
    ...roof,
    ...(Array.isArray(roof.parts) && { parts: roof.parts.map(points => points.map(here)) }),
    ...(roof.gables && { gables: roof.gables.map(here) }),
    ...(Array.isArray(roof.chimneys) && { chimneys: roof.chimneys.map(here) }),
  };

// What hangs on the walls that `fronts` tell: rain pipes from the eave to the ground, and rows of panels on the roof over them. Rows of `buildFitting` in the world.
function hangingsOf(fronts, points, { top, level, roof, pipe, groundAt }) {
  const walls = outerWalls(points),
    under = top - (roof?.slope ?? 0) * (roof?.eave ?? 0);
  return fronts.flatMap(({ from, pipes = [], panels }) => {
    if (!pipes.length && !panels) return [];
    const wall = walls[points.findIndex(([x, z]) => Math.hypot(x - from[0], z - from[1]) < AT_CORNER)],
      row = u => {
        const [x, z] = onWall(wall, u);
        return { x, z, ax: wall.ax, az: wall.az, pick: 0.5 };
      };
    return [
      ...pipes.map(u => {
        const foot = Math.max(level, groundAt(...onWall(wall, u, 0.3))) + 0.04;
        return { ...row(u), ...pipe, kind: 'rainPipe', y: foot, high: under - foot - 0.06, reach: (roof?.eave ?? 0) - 0.05 };
      }),
      ...(panels ? [{ ...row(0), kind: 'slopePanels', y: top, slope: roof.slope, rows: panels }] : []),
    ];
  });
}

/**
 * @param {object} house
 * @param {number[][]} house.points Its outline in the world, `[x, z]`, metres. @param {string} [house.name='House'] What it is called.
 * @param {number[]} house.storeys How high each is, from the lowest. @param {number} [house.cellars=0] How many of them lie under the ground floor: with windows, for a slope leaves them open.
 * @param {number} house.colour Its walls. @param {object} [house.roof] As a plan's; the `parts` it is made of and the places of its `gables` and `chimneys`, where they are told one by one, in the world as the outline is.
 * @param {string} house.look Which of `looks` its fronts are of.
 * @param {{ from: number[], to: number[], look: string, pipes?: number[], panels?: { along: number, up: number, count: number }[] }[]} [house.fronts=[]] Stretches of its wall, from one corner on to
 *   another in the order of its outline, that have a front of their own. On the first wall of one hang its `pipes`, where rain comes down, metres from that wall's left end as seen from outside; over it
 *   lie its `panels` to the sun, on the slope of a pitched roof, as the `rows` of `slopePanels` (house-fittings.js). `closedSquares` builds both, as the plan's `fittings`.
 * @param {{ colour?: number, thick?: number }} [house.pipe] What the rain pipes are like.
 * @param {number} [house.bent] Metres between the points of its round walls, where its outline has too few.
 * @param {number} [house.y] Its ground floor, metres; by the land under it (`floorOnSlope`) unless told.
 * @param {boolean} [house.isInSlope=false] Whether it has no window where the land stands against its wall: a cellar then looks out only where the slope leaves it open.
 * @param {number[][]} [house.doors] Where its shut doors are, in the world, on its ground floor; one in the middle of its longest wall unless told. A third number tells how many storeys over it one is
 *   (below nought, under it): on a slope each stair of a long house has its door where the land is.
 * @param {{ wide?: number, high?: number, leaves?: number, look?: object }} [house.door] What they are like, 1.8 m wide with two leaves unless told; `look` as `buildShutDoor` has it.
 * @param {object} o
 * @param {Record<string, object>} o.looks The kinds of fronts there are, each as `front` of a plan has it, with `ground`, the front of the ground floor alone, if that is another. An `entrance` gives a shut glazed door its `wide` and `high` in metres, `panes`, `bar` and `frame` as for a window. For a stretch
 *   also: `only`, the storeys that have its windows, 0 the ground floor, `isBelow`, whether they go on down into the cellars, and `upper`, what its storeys have instead `from` that one up: a wall
 *   faced with stone as far as the third storey and plastered over it is `{ wall: stone, upper: { from: 3, wall: plaster } }`.
 * @param {(x: number, z: number) => number} o.groundAt The land. @param {number} [o.foot=5] Metres its walls go down under its lowest floor.
 * @returns {object} A plan for `readBuilding`.
 */
export function houseBody(
  { points: told, name = 'House', storeys, cellars = 0, colour, roof, look, fronts = [], pipe, bent, y, doors, door, isInSlope = false },
  { looks, groundAt, foot = FOOT },
) {
  const level = y ?? floorOnSlope(told, groundAt),
    points = bent ? bentOutline(told, { spacing: bent, straight: 9, corner: 0.45 }) : told,
    [x0, z0] = points[0],
    here = ([x, z]) => [x - x0, z - z0],
    outline = points.map(here),
    { windows, wall, ground, ...front } = looks[look],
    // a storey under the lowest, blind, for its feet in the slope
    levels = [
      { height: foot, front: null },
      ...storeys.map((height, i) => ({
        height,
        ...(i < cellars && { front: { windows } }),
        ...(i === cellars && ground && { front: ground }),
      })),
    ],
    top = level + storeys.slice(cellars).reduce((sum, height) => sum + height, 0),
    fittings = hangingsOf(fronts, told, { top, level, roof, pipe, groundAt }),
    places = (doors?.length ? doors : [middleOfLongest(points)]).map(([x, z, up = 0]) => ({ at: here([x, z]), storey: cellars + 1 + up }));
  return {
    ...{ name, at: [x0, z0], y: level, outline, cellars: cellars + 1, roof: roofFrom(roof, here) },
    ...(fittings.length && { fittings }),
    ...(isInSlope && { landAt: (x, z) => groundAt(x + x0, z + z0) - level }),
    front: { ...front, windows, wall: { surface: 'render', wear: 0.12, ...wall, colour: paler(colour) } },
    fronts: fronts.flatMap(({ from, to, ...stretch }) =>
      stretchOf({ ...stretch, from: here(from), to: here(to) }, outline, { looks, cellars, count: storeys.length - cellars }),
    ),
    storeys: levels.map((level, i) => ({
      ...level,
      rooms: {
        name: 'rooms',
        ...(places.some(({ storey }) => storey === i) && {
          doors: places
            .filter(({ storey }) => storey === i)
            .map(({ at }) => ({
              ...DOOR,
              wide: front.entrance?.wide ?? DOOR.wide,
              ...(front.entrance?.high && { high: front.entrance.high }),
              ...door,
              at,
            })),
        }),
      },
    })),
  };
}
