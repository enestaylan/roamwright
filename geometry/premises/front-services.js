/**
 * What a house of today carries outside because it is in use, set where its windows and doors leave room: drainpipes down the walls, boxes of air conditioners
 * under some windows, ventilation units and hoods on a flat roof. A house has it by the word `services` of what stands `around` it. Worker-safe.
 *
 * ```js
 * const plan = { name: 'house', outline: [[0, 0], [0, 12], [30, 12], [30, 0]], storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [9, 0] }] } }] };
 * const rows = serviceRows(readBuilding(plan), { pipes: 12, boxes: 0.2, units: 2, hoods: 3 }); // as a room's `things`
 * ```
 *
 * @level part
 * @need the back and the roof of a large house that do not look new from the box
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { insidePolygon } from '../../math/plane/polygon.js';
import { nearestSide } from './level-faces.js';
import { roofHeight } from './sloped-roof.js';
import { FOOTING } from './plan-rooms.js';

const BOX = { wide: 1.1, high: 0.56, under: 0.16 }, // metres: the room a cooling box takes under its window
  PIPE = 0.24, // metres free to either side of a drainpipe's middle
  SHIFTS = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6, 2, -2], // metres a pipe goes aside to pass the windows
  EDGE = 2.6, // metres from the edge of a roof to what stands on it
  APART = 3.4, // metres between two things on a roof
  TRIES = 24;

const overlaps = (hole, u0, u1, v0, v1) => hole.u1 > u0 && hole.u0 < u1 && hole.v1 > v0 && hole.v0 < v1;

/**
 * Finds the places on the walls and the roof of a house.
 *
 * @param {ReturnType<import('./building-plan.js').readBuilding>} building Of it are read `outline`, `fronts` with their windows, `storeys`, `roof`, and `base` and `top`, the heights its walls go from and to.
 * @param {object} [told]
 * @param {number} [told.pipes=16] Metres from one drainpipe to the next; 0 for none.
 * @param {number} [told.boxes=0.1] The share of the windows with an air conditioner's box under them, 0 to 1.
 * @param {number} [told.units=2] How many ventilation units stand on a flat roof,
 * @param {number} [told.hoods=4] and how many hoods.
 * @param {number} [told.colour] The pipes' colour, sRGB; zinc unless given.
 * @param {number[][]} [told.bare=[]] `[x, z]` in the plan's frame: the wall nearest to each keeps nothing, as one that another house stands against.
 * @param {number} [told.seed=1]
 * @returns {object[]} Rows as a room's `things`, heights over the ground floor.
 */
export function serviceRows(building, { pipes = 16, boxes = 0.1, units = 2, hoods = 4, colour, bare = [], seed = 1 } = {}) {
  const { fronts, roof, base, top, outline, storeys } = building,
    chance = mulberry32(seed * 6101 + 5),
    bareSides = bare.map(point => nearestSide(outline, point).side),
    isBare = ({ from, to }) => bareSides.includes(nearestSide(outline, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]).side),
    eave = ['pitched', 'gabled', 'barrel'].includes(roof.kind) ? roof.eave * 0.85 : 0,
    found = { pipes: [], boxes: [], units: [], hoods: [] };
  for (const front of fronts) {
    const { from, to, holes, levels, storeys: own } = front,
      length = Math.hypot(to[0] - from[0], to[1] - from[1]),
      [ax, az] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length],
      line = own[0] ? (storeys[own[0]].outline ?? outline) : outline,
      isLeft = insidePolygon(line, (from[0] + to[0]) / 2 + az * 0.05, (from[1] + to[1]) / 2 - ax * 0.05),
      yaw = isLeft ? Math.atan2(-az, ax) : Math.atan2(az, -ax),
      place = u => [from[0] + ax * u, from[1] + az * u, yaw],
      topOver = u => (roof.kind === 'sloped' ? Math.min(levels.at(-1), (roofHeight(roof, ...place(u).slice(0, 2)) ?? Infinity) - roof.thick) : levels.at(-1)), // prettier-ignore
      used = [];
    if (length < 3 || isBare(front)) continue;
    if (pipes && !own[0])
      for (let u = 0.45; u < length - PIPE; u += pipes) {
        const shift = SHIFTS.find(
          by =>
            u + by > PIPE &&
            u + by < length - PIPE &&
            !holes.some(hole => overlaps(hole, u + by - PIPE, u + by + PIPE, -Infinity, Infinity)),
        );
        if (shift === undefined) continue;
        used.push({ u0: u + shift - PIPE, u1: u + shift + PIPE, v0: -Infinity, v1: Infinity });
        found.pipes.push({ high: topOver(u + shift) - base + FOOTING - 0.55, place: place(u + shift) });
      }
    for (const hole of holes) {
      if (hole.kind !== 'window' || chance() >= boxes) continue;
      const u = (hole.u0 + hole.u1) / 2,
        y = hole.v0 - BOX.under - BOX.high;
      if (y < 0.4 || [...holes, ...used].some(each => each !== hole && overlaps(each, u - BOX.wide / 2, u + BOX.wide / 2, y, y + BOX.high)))
        continue;
      found.boxes.push({ y, place: place(u) });
    }
  }
  if (roof.kind === 'flat') {
    const line = storeys.at(-1).outline ?? outline,
      [low, high] = [Math.min, Math.max].map(most => [0, 1].map(axis => most(...line.map(point => point[axis])))),
      taken = building.rooms.flatMap(({ rooflights = [], isSky, parts }) => (isSky || rooflights.length ? parts : [])),
      isFree = (x, z) =>
        insidePolygon(line, x, z) &&
        nearestSide(line, [x, z]).off > EDGE &&
        !taken.some(part => insidePolygon(part, x, z)) &&
        ![...found.units, ...found.hoods].some(([u, w]) => Math.hypot(u - x, w - z) < APART);
    for (const [list, many] of [
      [found.units, units],
      [found.hoods, hoods],
    ])
      // prettier-ignore
      for (let i = 0; i < many; i++)
        for (let tries = 0; tries < TRIES; tries++) {
          const [x, z] = [0, 1].map(axis => low[axis] + chance() * (high[axis] - low[axis]));
          if (!isFree(x, z)) continue;
          list.push([x, z, Math.floor(chance() * 4) * (Math.PI / 2)]);
          break;
        }
  }
  return [
    ...found.pipes.map(({ high, place }) => ({
      ...{ thing: 'drainpipe', high, hopper: !eave, reach: eave, spills: false, y: base - FOOTING + 0.5, places: [place] },
      ...(colour !== undefined && { color: colour }),
    })),
    ...found.boxes.map(({ y, place }) => ({ thing: 'coolingBox', y, places: [place] })),
    { thing: 'roofUnit', y: top, duct: 1.2, places: found.units },
    { thing: 'ventHood', y: top, places: found.hoods },
  ].filter(({ places }) => places.length);
}
