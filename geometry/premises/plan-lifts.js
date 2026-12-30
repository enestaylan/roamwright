/**
 * The lifts of a plan: a shaft cut out of the rooms of every storey it goes through, one over another without a floor between them, with a sliding door to each. Worker-safe.
 *
 * @level part
 * @module
 */
import { cutBy } from '../../math/plane/polygon-cut.js';
import { insidePolygon, polygonArea } from '../../math/plane/polygon.js';
import { outlineRound, overlapsOf } from '../../math/plane/shared-edges.js';

const WAYS = { '+x': [1, 0], '-x': [-1, 0], '+z': [0, 1], '-z': [0, -1] },
  BEFORE = 0.4, // metres before its door at which the room it opens to is asked for
  LEAST = 1.2, // metres of a shaft's side: in less nobody turns round
  AIR = 0.05, // metres round the cabin
  SILL = 0.065, // metres from the inside of the landing wall to the car, clear of the cabin's sliding leaves
  SHAFT = { surface: 'concrete', colour: 0x8d8b86, wear: 0.4 },
  WIDEST = 0.9, // metres of a door, where the shaft leaves it room
  // a landing's leaves: bare steel, whatever the house's other doors have on them
  LANDING = { color: 0xb4b8ba, of: 'iron', handle: 'none', panes: null, peep: null, grille: 0, kick: 0, closer: false, light: 0 };

/**
 * Reads one lift.
 *
 * @param {object} told Its row in the plan: `area`, `[x0, z0, x1, z1]`, all its shaft takes with the walls to their middle; `door`, the side one goes in by; `wide` and `high` of that door; `from`
 *   and `to`, the names of the storeys it goes between, from the lowest to the highest if not said; `look`, that of its landing doors; `cabin`, what `liftCabin` is told.
 *   The shaft takes the building's windows if `blind: false`.
 * @param {{ index: number, names: string[], who: string }} o Its number, the names of the storeys and the building's, for an error.
 * @returns {object} The shaft's `name`, `outline`, `way`, `first` and `last` storey and the original `told` for the cabin.
 * @throws {TypeError | RangeError}
 */
export function readLift(told, { index, names, who }) {
  const { area, door = '+z', from = names[0], to = names.at(-1) } = told,
    way = WAYS[door],
    where = `${who}, lift ${index + 1}`;
  if (!way) throw new TypeError(`${where}: its door is to ${Object.keys(WAYS).join(', ')} (it is ${JSON.stringify(door)})`);
  if (!(area?.length === 4)) throw new TypeError(`${where} needs its \`area\`, [x0, z0, x1, z1]`);
  const [first, last] = [from, to].map(name => names.indexOf(String(name)));
  if (first < 0 || last <= first) throw new RangeError(`${where} goes from storey "${from}" up to "${to}"; there are ${names.join(', ')}`);
  const [x0, x1] = [area[0], area[2]].sort((a, b) => a - b),
    [z0, z1] = [area[1], area[3]].sort((a, b) => a - b),
    outline = [
      [x0, z0],
      [x0, z1],
      [x1, z1],
      [x1, z0],
    ];
  if (Math.min(x1 - x0, z1 - z0) < LEAST) throw new RangeError(`${where}: its shaft is ${LEAST} m each way at the least`);
  return { name: `lift${index + 1}`, where, first, last, way, outline, told };
}

/**
 * Sizes the cabin and places the doors in the shaft once the outer walls are known. A car must clear the thickest wall it passes, even if only one landing faces a court.
 *
 * @param {ReturnType<typeof readLift>} shaft
 * @param {{ storeys: object[], fronts: object[], thick: number }} building The storeys with their shafts cut, the outer walls and the inner wall thickness in metres.
 * @returns {object} The lift with its door dimensions, centre, sill and cabin, ready for `stopsOf`.
 */
export function fitLift(shaft, { storeys, fronts, thick }) {
  const { name, where, first, last, way, outline, told } = shaft,
    { high = 2.1, look = {}, cabin = {} } = told,
    [[x0, z0], , [x1, z1]] = outline,
    [across, along] = way[0] ? [z1 - z0, x1 - x0] : [x1 - x0, z1 - z0],
    // A partition is shared. A front lies wholly inside the shaft.
    [atX, toZ, toX, atZ] = outline.map((a, i) => {
      let inset = thick / 2;
      const edge = [a, outline[(i + 1) % 4]];
      for (const front of fronts) {
        if (front.storeys[0] > last || front.storeys.at(-1) < first || front.words.thick <= inset) continue;
        if (overlapsOf(edge, [front.from, front.to]).length) inset = front.words.thick;
      }
      return inset;
    }),
    [midX, midZ] = [(x0 + x1) / 2, (z0 + z1) / 2],
    [low, highEnd] = way[0] ? [atX, toX] : [atZ, toZ],
    [behind, ahead] = way[0] + way[1] > 0 ? [low, highEnd] : [highEnd, low],
    [near, far] = way[0] ? [atZ, toZ] : [atX, toX];
  const deep = along - behind - AIR - ahead - SILL,
    most = (across - near - far) / 2, // its leaves draw back beside it, within the shaft
    wide = told.wide ?? Math.min(WIDEST, most);
  if (deep <= 0 || most <= AIR) throw new RangeError(`${where}: no room for a cabin between its walls`);
  if (wide > most) throw new RangeError(`${where}: a door ${wide} m wide needs a shaft ${(wide * 2 + near + far).toFixed(2)} m across`);
  const middle = way[0] ? [midX, midZ + (near - far) / 2] : [midX + (near - far) / 2, midZ],
    sill = along / 2,
    at = middle.map((v, axis) => v + way[axis] * sill),
    before = at.map((v, axis) => v + way[axis] * BEFORE);
  for (let i = first; i <= last; i++) {
    const storey = storeys[i],
      to = storey.rooms.find(({ parts, isShaft }) => !isShaft && parts.some(part => insidePolygon(part, ...before))),
      room = storey.rooms.find(each => each.name === name);
    if (!to || (to.isSky && to.over)) throw new RangeError(`${where}: its door on storey ${storey.name} opens to no room`);
    room.told.doors = [{ to: to.name, at, kind: 'sliding', leaves: 2, wide, high, look: { ...LANDING, ...look }, lift: name }];
  }
  return {
    ...{ name, where, first, last, way, wide, high, look, outline, middle, sill },
    cabin: { wide: across - near - far - 2 * AIR, deep, high: high + 0.12, back: along / 2 - ahead - SILL - deep / 2, told: cabin },
  };
}

/**
 * Cuts the shafts out of the rooms of one storey.
 *
 * @param {object[]} rooms Of `cutRooms`.
 * @param {ReturnType<typeof readLift>[]} lifts
 * @param {{ index: number, name: string }} storey
 * @returns {object[]} The rooms without them, and then a room for each shaft, open to the one under it, ready for its landing door.
 * @throws {RangeError} Where a shaft stands out of the storey.
 */
export function withShafts(rooms, lifts, { index, name: storey }) {
  let left = rooms;
  const shafts = [];
  for (const { outline, first, last, where, name, told } of lifts) {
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
    shafts.push({
      isShaft: true,
      ...{ name, parts: [outline], round: outlineRound([outline]), area: size },
      told: {
        ...{ name, lamps: null, dressing: [], blind: told.blind ?? true, floor: SHAFT, wall: SHAFT, ceiling: SHAFT },
        ...(index > first && { over: name }),
      },
    });
  }
  return [...left, ...shafts];
}

/**
 * The lifts of a building once its doors hang: where each stops.
 *
 * @param {ReturnType<typeof fitLift>[]} lifts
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
