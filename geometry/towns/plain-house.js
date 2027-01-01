/**
 * A house that is only looked at, from its outline and its storeys: every wall one face, whose windows the panes' shader divides (`frontKind`) and lights by night, on a blind foot;
 * a flat roof behind a parapet with its plant, or a hipped one with eaves; and a door that is shut, under a canopy. A few dozen faces, so that a real town of a thousand can stand by
 * the map's outlines. Solid from its foot to its roof. Worker-safe; `closedSquares` (closed-squares.js) takes such houses among its plans.
 *
 * ```js
 * const walls = new CityFaces(),
 *   panes = new CityFaces();
 * buildPlainHouse({ walls, panes }, { points: [[0, 0], [0, 12], [20, 12], [20, 0]], y: 0, storeys: 6 });
 * buildPlainHouse({ walls, panes }, { points: [[40, 0], [40, 9], [60, 9], [60, 0]], y: 0, storeys: 2, roof: { form: 'hipped', colour: 0xa85f45 }, door: true });
 * console.log(walls.faces, panes.faces);
 * ```
 *
 * @level part
 * @need the real houses of a town round a place, by their outlines, seen from there and from the air
 * @module
 */
import { polygonArea, polygonDepth, insetPolygon } from '../../math/plane/polygon.js';
import { convexParts } from '../../math/plane/polygon-cut.js';
import { OPEN_SKY, SURFACE, wallFrame } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { OFFICE_FRONT, addRoomGrid, frontKind } from './city-far-front.js';
import { sunFields } from './sun-fields.js';

const FOOT = 4, // metres its walls go down into the ground
  BASE = 0.7, // of blind wall under the lowest windows
  SHORT = 2.2, // metres of a wall too short for windows
  DOOR = { wide: 2.2, high: 2.3, colour: 0x3b3f43, canopy: 1.5 },
  PLANT = 220; // square metres of flat roof from which on something stands on it

/** What a roof is unless a house says otherwise: `slope` is its rise over its run, `eave` how far it stands out, metres; a flat one has a `parapet`. */
export const PLAIN_ROOF = Object.freeze({ form: 'flat', colour: 0x9c968b, slope: 0.42, eave: 0.6, parapet: 0.9, plantColour: 0xa8a9a6 });

function lid(faces, points, y) {
  for (const part of convexParts(points))
    for (let i = 1; i + 1 < part.length; i += 2) {
      const corners = [part[0], part[i], part[Math.min(i + 2, part.length - 1)], part[i + 1]];
      faces.ground(corners.map(([x, z]) => [x, y, z]), corners); // prettier-ignore
    }
}

// A roof that rises from every side, to its ridge or as far as its sides leave room.
function hipped(faces, points, y, { slope, eave }, round) {
  const deep = 0.96 * Math.min(polygonDepth(points), Math.abs(polygonArea(points)) / round),
    ridge = insetPolygon(points, deep),
    edge = (eave && insetPolygon(points, -eave)) || points;
  if (!ridge) return lid(faces, points, y);
  const [low, high] = [y - (edge === points ? 0 : eave * slope), y + deep * slope];
  edge.forEach((from, i) => {
    const next = (i + 1) % edge.length,
      { frame, length } = wallFrame(from, edge[next], 0),
      into = ([x, z]) => [(x - frame.x) * frame.ax + (z - frame.z) * frame.az, high, (x - frame.x) * frame.nx + (z - frame.z) * frame.nz];
    faces.place(frame, OPEN_SKY);
    faces.face([[0, low, 0], [length, low, 0], into(ridge[i]), into(ridge[next])]); // prettier-ignore
    if (edge !== points) faces.panel(0, low - 0.18, length, low);
  });
  if (edge !== points) {
    // its underside, seen from the street
    const under = wallFrame([0, 0], [1, 0], 0).frame;
    faces.place(under, OPEN_SKY);
    edge.forEach((from, i) => {
      const next = (i + 1) % edge.length,
        at = ([x, z], up) => [x, up, z];
      faces.face([at(edge[next], low - 0.18), at(from, low - 0.18), at(points[next], low - 0.18), at(points[i], low - 0.18)]);
    });
  }
  return lid(faces, ridge, high);
}

/**
 * @param {{ walls: import('../builder/city-surface.js').CityFaces, panes: import('../builder/city-surface.js').CityFaces }} faces What it is added to; `panes` is drawn by
 *   `createCityGlass`.
 * @param {object} house
 * @param {number[][]} house.points Its outline, `[x, z]`. @param {number} house.y The ground it stands on.
 * @param {number} house.storeys @param {number} [house.storey=3.1] How high one is, metres.
 * @param {number} [house.colour] Its walls, 0xrrggbb. @param {number[]} [house.window=[0.55, 0.5]] The share of its bay and of its storey that a window takes; 1 across is a band of glass, 1 and
 *   1 a wall of it.
 * @param {number} [house.bay=3.4] How broad a bay is. @param {boolean} [house.isOffice=false] Lit by storeys till evening, not by rooms.
 * @param {Partial<typeof PLAIN_ROOF>} [house.roof] `form` 'flat' or 'hipped'. `plantColour` sets the colour of the rooftop equipment.
 *   With `panels: true` a flat one carries rows of panels to the sun instead.
 * @param {boolean} [house.door=false] A shut door in the middle of its longest wall. @param {number} [house.seed=1]
 * @returns {{ points: number[][], y0: number, y1: number }} The house as a solid, for `addHouses`.
 */
export function buildPlainHouse(
  { walls, panes },
  {
    points: told,
    y,
    storeys,
    storey = 3.1,
    colour = 0xd8ccb2,
    window: [across, up] = [0.55, 0.5],
    bay = 3.4,
    isOffice = false,
    roof: roofed = {},
    door = false,
    seed = 1,
  },
) {
  const roof = { ...PLAIN_ROOF, ...roofed },
    isFlat = roof.form === 'flat',
    points = polygonArea(told) > 0 ? told : [...told].reverse(),
    wall = C(colour),
    head = storeys * storey + BASE,
    top = head + (isFlat ? roof.parapet : 0.3),
    sides = points.map((from, i) => wallFrame(from, points[(i + 1) % points.length], y)),
    longest = sides.reduce((best, side) => (side.length > best.length ? side : best));
  sides.forEach(({ frame, length }, i) => {
    walls.place(frame, OPEN_SKY);
    walls.use(SURFACE.render, wall, 0.35, seed & 7);
    if (length < SHORT) return walls.panel(0, -FOOT, length, top);
    walls.panel(0, -FOOT, length, BASE);
    walls.panel(0, head, length, top);
    panes.place(frame, OPEN_SKY);
    addRoomGrid(panes, [0, length], [BASE, head], 0, {
      ...{ kind: frontKind(across, up), width: length / Math.max(1, Math.round(length / bay)), height: storey },
      ...{ seed: ((seed + i * 29) & 63) + (isOffice ? OFFICE_FRONT : 0), colour: wall },
    });
  });
  if (door && longest.length > DOOR.wide * 2) {
    const [from, to] = [longest.length / 2 - DOOR.wide / 2, longest.length / 2 + DOOR.wide / 2];
    walls.place(longest.frame, OPEN_SKY);
    walls.use(SURFACE.metal, C(DOOR.colour), 0.3, seed & 7);
    walls.slab([from, to], [-0.6, DOOR.high], [0, 0.08]);
    walls.use(SURFACE.concrete, wall, 0.4, seed & 7);
    walls.slab([from - 0.5, to + 0.5], [-0.8, 0], [0, 1.3]); // its step
    walls.slab([from - 0.6, to + 0.6], [DOOR.high + 0.25, DOOR.high + 0.42], [0, DOOR.canopy]);
  }
  if (isFlat) {
    walls.use(SURFACE.felt, C(roof.colour), 0.45, seed & 7);
    lid(walls, points, y + top - 0.4);
    if (roof.panels) sunFields(walls, { points, y: y + top - 0.4 });
    else if (Math.abs(polygonArea(points)) > PLANT) {
      const { frame, length } = longest,
        middle = length * (0.3 + 0.05 * (seed % 8));
      walls.place(frame, OPEN_SKY);
      walls.use(SURFACE.metal, C(roof.plantColour), 0.5, seed & 7);
      walls.slab([middle - 2.4, middle + 2.4], [top - 0.4, top + 1.6], [-7, -3.6]);
    }
  } else {
    walls.use(SURFACE.pantiles, C(roof.colour), 0.4, seed & 7);
    hipped(walls, points, y + top, roof, sides.reduce((sum, { length }) => sum + length, 0)); // prettier-ignore
  }
  return { points, y0: y - FOOT, y1: y + top + (isFlat ? 0 : 1) };
}
