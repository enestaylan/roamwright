/**
 * The lifts of a plan: a shaft cut out of the rooms of every storey it goes through, one over another without a floor between them, with a sliding door to each. Worker-safe.
 *
 * @level part
 * @module
 */
import { cutBy } from '../../math/plane/polygon-cut.js';
import { insidePolygon, polygonArea } from '../../math/plane/polygon.js';
import { FRONT_DEFAULTS } from './front-plan.js';
import { outlineRound } from '../../math/plane/shared-edges.js';

const WAYS = { '+x': [1, 0], '-x': [-1, 0], '+z': [0, 1], '-z': [0, -1] },
  BEFORE = 0.4, // metres before its door at which the room it opens to is asked for
  LEAST = 1.2, // metres of a shaft's side: in less nobody turns round
  AIR = 0.05, // metres round the cabin
  ON_LINE = 0.1, // metres at which a side of a shaft is the house's own outer wall
  SILL = 0.14, // metres from the wall's line to the cabin's own door, which goes clear of the wall between two storeys
  SHAFT = { surface: 'concrete', colour: 0x8d8b86, wear: 0.4 },
  WIDEST = 0.9, // metres of a door, where the shaft leaves it room
  // a landing's leaves: bare steel, whatever the house's other doors have on them
  LANDING = { color: 0xb4b8ba, of: 'iron', handle: 'none', panes: null, peep: null, grille: 0, kick: 0, closer: false, light: 0 };

// Whether a point lies on the line of an outline.
const isOnLine = (outline, [x, z]) =>
  outline.some(([ax, az], i) => {
    const [bx, bz] = outline[(i + 1) % outline.length],
      long = Math.hypot(bx - ax, bz - az) || 1,
      along = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / long;
    return along > 0 && along < long && Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / long < ON_LINE;
  });

/**
 * Reads one lift.
 *
 * @param {object} told Its row in the plan: `area`, `[x0, z0, x1, z1]`, all its shaft takes with the walls to their middle; `door`, the side one goes in by; `wide` and `high` of that door; `from`
 *   and `to`, the names of the storeys it goes between, from the lowest to the highest if not said; `look`, that of its landing doors; `cabin`, what `liftCabin` is told.
 * @param {{ index: number, names: string[], who: string, outline: number[][], thick: number, outer?: number }} o Its number, the names of the storeys and the building's, for an error; the house's
 *   outline, and metres its inner and its outer walls are thick.
 * @returns {object} `name`, `outline`, `middle`, `way`, the `first` and `last` storey, what its `cabin` measures within (`wide`, `deep`, `high`, and how far its middle stands `back` from the shaft's) and
 *   is `told`, and `sill`, metres from the shaft's middle to the line of the wall its doors stand in.
 * @throws {TypeError | RangeError}
 */
export function readLift(told, { index, names, who, outline, thick, outer = FRONT_DEFAULTS.thick }) {
  const { area, door = '+z', high = 2.1, look = {}, cabin = {}, from = names[0], to = names.at(-1) } = told,
    way = WAYS[door],
    where = `${who}, lift ${index + 1}`;
  if (!way) throw new TypeError(`${where}: its door is to ${Object.keys(WAYS).join(', ')} (it is ${JSON.stringify(door)})`);
  if (!(area?.length === 4)) throw new TypeError(`${where} needs its \`area\`, [x0, z0, x1, z1]`);
  const [first, last] = [from, to].map(name => names.indexOf(String(name)));
  if (first < 0 || last <= first) throw new RangeError(`${where} goes from storey "${from}" up to "${to}"; there are ${names.join(', ')}`);
  const [x0, x1] = [area[0], area[2]].sort((a, b) => a - b),
    [z0, z1] = [area[1], area[3]].sort((a, b) => a - b),
    [across, along] = way[0] ? [z1 - z0, x1 - x0] : [x1 - x0, z1 - z0];
  // an outer wall stands whole within the house's outline, one between two rooms half in each
  const inset = (x, z) => (isOnLine(outline, [x, z]) ? outer : thick / 2),
    [midX, midZ] = [(x0 + x1) / 2, (z0 + z1) / 2],
    [atX, toX, atZ, toZ] = [inset(x0, midZ), inset(x1, midZ), inset(midX, z0), inset(midX, z1)],
    behind = way[0] ? (way[0] > 0 ? atX : toX) : way[1] > 0 ? atZ : toZ,
    [near, far] = way[0] ? [atZ, toZ] : [atX, toX];
  if (Math.min(across, along) < LEAST) throw new RangeError(`${where}: its shaft is ${LEAST} m each way at the least`);
  const deep = along - behind - AIR - SILL,
    most = (across - near - far) / 2, // its leaves draw back beside it, within the shaft
    wide = told.wide ?? Math.min(WIDEST, most);
  if (wide > most) throw new RangeError(`${where}: a door ${wide} m wide needs a shaft ${(wide * 2 + near + far).toFixed(2)} m across`);
  return {
    ...{ name: `lift${index + 1}`, where, first, last, way, wide, high, look },
    outline: [[x0, z0], [x0, z1], [x1, z1], [x1, z0]], // prettier-ignore
    middle: way[0] ? [midX, midZ + (near - far) / 2] : [midX + (near - far) / 2, midZ],
    cabin: { wide: across - near - far - 2 * AIR, deep, high: high + 0.12, back: along / 2 - SILL - deep / 2, told: cabin },
    sill: along / 2,
  };
}

/**
 * Cuts the shafts out of the rooms of one storey.
 *
 * @param {object[]} rooms Of `cutRooms`.
 * @param {ReturnType<typeof readLift>[]} lifts
 * @param {{ index: number, name: string }} storey
 * @returns {object[]} The rooms without them, and then a room for each shaft, open to the one under it, with its door as any room has one.
 * @throws {RangeError} Where a shaft stands out of the storey, or its door opens to nothing.
 */
export function withShafts(rooms, lifts, { index, name: storey }) {
  let left = rooms;
  const shafts = [];
  for (const { outline, first, last, middle, way, sill, wide, high, look, where, name } of lifts) {
    if (index < first || index > last) continue;
    const size = polygonArea(outline);
    let taken = 0;
    left = left.map(room => {
      const cut = room.parts.map(part => cutBy(part, outline)),
        inside = cut.reduce((sum, { inside: part }) => sum + (part ? polygonArea(part) : 0), 0);
      if (inside < 1e-6) return room;
      taken += inside;
      const parts = cut.flatMap(({ outside }) => outside).filter(part => polygonArea(part) > 1e-6);
      if (!parts.length) throw new RangeError(`${where} leaves nothing of the room "${room.name}" on storey ${storey}`);
      return { ...room, parts, round: outlineRound(parts), area: room.area - inside };
    });
    if (taken < size * 0.99) throw new RangeError(`${where} stands out of the rooms of storey ${storey}`);
    const at = [0, 1].map(axis => middle[axis] + way[axis] * sill),
      before = at.map((value, axis) => value + way[axis] * BEFORE),
      to = left.find(({ parts }) => parts.some(part => insidePolygon(part, ...before)));
    if (!to) throw new RangeError(`${where}: its door on storey ${storey} opens to no room`);
    shafts.push({
      ...{ name, parts: [outline], round: outlineRound([outline]), area: size },
      told: {
        ...{ name, lamps: null, dressing: [], blind: true, floor: SHAFT, wall: SHAFT, ceiling: SHAFT },
        ...(index > first && { over: name }),
        doors: [{ to: to.name, at, kind: 'sliding', leaves: 2, wide, high, look: { ...LANDING, ...look }, lift: name }],
      },
    });
  }
  return [...left, ...shafts];
}

/**
 * The lifts of a building once its doors hang: where each stops.
 *
 * @param {ReturnType<typeof readLift>[]} lifts
 * @param {{ storeys: object[], doors: object[] }} building
 * @returns {object[]} Each with its `stops`, from the lowest: `{ storey, name, y, door }`, the door one of the building's.
 */
export const stopsOf = (lifts, { storeys, doors }) =>
  lifts.map(lift => ({
    ...lift,
    stops: storeys.slice(lift.first, lift.last + 1).map(({ index, name, y }) => ({
      storey: index,
      name,
      y,
      door: doors.find(door => door.lift === lift.name && door.storey === index),
    })),
  }));
