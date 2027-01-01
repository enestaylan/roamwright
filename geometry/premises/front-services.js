/**
 * What a house of today carries outside because it is in use, set where its windows and doors leave room: drainpipes down the walls, boxes of air conditioners
 * under some windows, a lamp and a camera at a door, the boxes of the network, the alarm and the meters; on a flat roof the house of a lift over its shaft, the head of the stairs, ventilation units
 * and hoods, roof lights, aerials, panels to the sun. A house has it by the word `services` of what stands `around` it. Worker-safe.
 *
 * ```js
 * const plan = { name: 'house', outline: [[0, 0], [0, 12], [30, 12], [30, 0]], storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [9, 0] }] } }] };
 * const { things, build } = houseServices(readBuilding(plan), { pipes: 12, boxes: 0.2, units: 2, hoods: 3 }); // `things` as a room's
 * build(new CityFaces(), new CityFaces()); // the small ones and the roof's, into the faces of the house
 * ```
 *
 * @level part
 * @need the back and the roof of a large house that do not look new from the box
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { insidePolygon } from '../../math/plane/polygon.js';
import { frontBounds } from './building-outside.js';
import { frontTrim } from './front-faces.js';
import { nearestSide } from './level-faces.js';
import { roofHeight } from './sloped-roof.js';
import { FOOTING } from './plan-rooms.js';
import { layWallService, wallServiceRoom } from './wall-services.js';
import { SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { buildRoofThing } from '../towns/city-roof-things.js';
import { LEVEL } from '../towns/city-window.js';

const BOX = { wide: 1.1, high: 0.56, under: 0.16 }, // metres: the room a cooling box takes under its window
  PIPE = 0.24, // metres free to either side of a drainpipe's middle
  SHIFTS = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6, 2, -2], // metres a pipe goes aside to pass the windows
  OVER_DOOR = 0.24, // metres from a door's head to the lamp over it
  ASIDE = 0.75, // metres from a door's edge to the camera, the meters or the alarm
  NETWORK = { every: 24, up: 3.1 }, // metres of wall to one box, and how high it hangs
  KEPT = 0.9, // metres round what is told to stand or hang at a wall that nothing else hangs in
  // The radius includes the farthest corner, in any quarter turn, and the step or canopy before a door.
  ON_ROOF = { stairs: ['stairHead', 2.6], lights: ['roofLight', 3.2], panels: ['sunPanels', 2.6], aerials: ['aerial', 0.8] },
  LIFT_HOUSE = 3.2,
  RENDER = C(0xc9c1b0),
  EDGE = 2.6, // metres from the edge of a roof to what stands on it
  APART = 1.7, // metres: half of what lies between two things on a roof
  TRIES = 24;

const overlaps = (hole, u0, u1, v0, v1) => hole.u1 > u0 && hole.u0 < u1 && hole.v1 > v0 && hole.v0 < v1;

// Use the spans the wall builder actually lays. A door cuts the whole band, even above its head.
function supports(building, front) {
  const { words } = front;
  if (!words.bands && !words.piers && !words.fins) return [];
  const { piers, fins, bands } = frontTrim(front, { ...frontBounds(building, front), fronts: building.fronts });
  return [...piers, ...fins, ...bands].sort((a, b) => b.out - a.out);
}

const SEAM = 0.01; // metres clear of a step when moving a case to one side

// Bring either edge onto the flat, or slip just past the side. Keep the fitting within one
// case width or height of its intended place before trying another spot by the door.
function shiftsAlong(low, high, start, end, flatStart, flatEnd) {
  return [flatStart - low + SEAM, flatEnd - high - SEAM, start - high - SEAM, end - low + SEAM].filter(
    by => Math.abs(by) <= high - low + SEAM,
  );
}

// Try the desired centre first. At a change of depth, try the nearest flat face on either side.
// A shifted case still has to clear the door, other fittings and the eave.
function mount(name, spot, pieces, clear) {
  const [u, v] = spot,
    shifts = [],
    tryAt = (at, first) => {
      const room = wallServiceRoom(name, at);
      if (!pieces.length) return clear(at[0], room, 0) ? { spot: at, room, out: 0 } : null;
      const { u0, u1, v0, v1 } = wallServiceRoom(name, at, true),
        round = 4 * Number.EPSILON * Math.max(1, Math.abs(u1), Math.abs(v0), Math.abs(v1));
      for (const piece of pieces) {
        if (!overlaps(piece, u0, u1, v0, v1)) continue;
        const left = piece.u0 + (piece.slants?.[0] ?? piece.slant),
          right = piece.u1 - (piece.slants?.[1] ?? piece.slant),
          top = piece.v1 - (piece.band?.fall ?? 0);
        if (u0 >= left - round && u1 <= right + round && v0 >= piece.v0 - round && v1 <= top + round)
          return clear(at[0], room, piece.out) ? { spot: at, room, out: piece.out } : null;
        if (first) {
          for (const du of shiftsAlong(u0, u1, piece.u0, piece.u1, left, right)) shifts.push([du, 0]);
          for (const dv of shiftsAlong(v0, v1, piece.v0, piece.v1, piece.v0, top)) shifts.push([0, dv]);
        }
        return null;
      }
      return clear(at[0], room, 0) ? { spot: at, room, out: 0 } : null;
    };
  const here = tryAt(spot, true);
  if (here || !shifts.length) return here;
  shifts.sort(([x, y], [a, b]) => Math.hypot(x, y) - Math.hypot(a, b));
  for (const [du, dv] of shifts) {
    const nearby = tryAt([u + du, v + dv], false);
    if (nearby) return nearby;
  }
  return null;
}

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
 * @param {boolean} [told.atDoors=true] Whether each outer door has its lamp and a camera beside it, the first the alarm's box and the second the meters.
 * @param {boolean} [told.networks=true] Whether boxes of the network hang along the walls.
 * @param {number} [told.stairs=1] How many heads of stairs a flat roof has, if there are storeys under it; the house of a lift stands over each shaft that comes to the top,
 * @param {number} [told.lights=2] how many roof lights,
 * @param {number} [told.panels=0] how many frames with panels to the sun,
 * @param {number} [told.aerials=1] and how many aerials.
 * @param {number} [told.wall] What the houses on the roof are rendered in, sRGB; a pale stone's colour unless given.
 * @param {object[]} [beside=[]] Rows of things told to stand or hang there: nothing hangs among them.
 * @returns {{ things: object[], build: (faces: import('../builder/city-surface.js').CityFaces, panes: import('../builder/city-surface.js').CityFaces) => void }} `things`: rows as a room's, heights over the
 *   ground floor; `build` adds what is of faces.
 */
export function houseServices(building, told = {}, beside = []) {
  const { pipes = 16, boxes = 0.1, units = 2, hoods = 4, colour, bare = [], seed = 1 } = told,
    { atDoors = true, networks = true, stairs = 1, lights = 2, panels = 0, aerials = 1, wall } = told,
    { fronts, roof, base, top, outline, storeys } = building,
    chance = mulberry32(seed * 6101 + 5),
    pick = mulberry32(seed * 7331 + 3), // for what came later, so that the pipes and boxes stay where they are
    keep = [],
    standing = [],
    onWalls = [],
    onRoof = [],
    seen = { doors: 0 },
    bareSides = bare.map(point => nearestSide(outline, point).side),
    isBare = ({ from, to }) => bareSides.includes(nearestSide(outline, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]).side),
    eave = roof.hasPitches ? roof.eave * 0.85 : 0,
    found = { pipes: [], boxes: [], units: [], hoods: [] };
  // A place can override the row's coordinates and level, as in furnishRows.
  for (const { thing, places = [{}], x, z, y = 0 } of beside)
    for (const place of places) {
      const [px = x, pz = z] = Array.isArray(place) ? place : [place.x, place.z];
      if (!Number.isFinite(px) || !Number.isFinite(pz)) continue;
      if (!/Canopy|doormat/.test(thing)) keep.push([px, pz]);
      if ((place.y ?? y) > top - 1) standing.push([px, pz, APART]);
    }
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
      used.push({ u0: u - BOX.wide / 2, u1: u + BOX.wide / 2, v0: y, v1: y + BOX.high });
    }
    // Only walls that actually take fittings need the cut list.
    let pieces;
    const way = isLeft ? [ax, az] : [-ax, -az];
    const clear = (u, { u0, u1, v0, v1 }, out) => {
      // Check both the reserved place on the wall and the actual face of a projecting pier.
      const x = from[0] + ax * u,
        z = from[1] + az * u;
      return (
        u0 > 0.05 &&
        u1 < length - 0.05 &&
        v0 >= levels[0] &&
        v1 < topOver(u) - 0.1 &&
        !holes.some(each => overlaps(each, u0, u1, v0, v1)) &&
        !used.some(each => overlaps(each, u0, u1, v0, v1)) &&
        !keep.some(
          ([px, pz]) => Math.hypot(px - x, pz - z) < KEPT || (out && Math.hypot(px - x + way[1] * out, pz - z - way[0] * out) < KEPT),
        )
      );
    };
    const hang = (name, spots) => {
      pieces ??= supports(building, front);
      for (const at of spots) {
        const fit = mount(name, at, pieces, clear);
        if (!fit) continue;
        const { spot, room, out } = fit,
          foot = out ? [from[0] - way[1] * out, from[1] + way[0] * out] : from;
        used.push(room);
        onWalls.push({ name, spot, foot, way, isLeft });
        return;
      }
    };
    if (atDoors)
      for (const { kind, u0, u1, v0, v1 } of holes) {
        if (kind !== 'door') continue;
        const number = seen.doors++,
          sides = [u1 + ASIDE, u0 - ASIDE, u1 + ASIDE * 2, u0 - ASIDE * 2];
        hang('doorLamp', [[(u0 + u1) / 2, v1 + OVER_DOOR]]);
        hang('camera', sides.map(u => [u, v1 + 0.45])); // prettier-ignore
        if (number === 0) hang('alarm', sides.flatMap(u => [[u, v1 + 1.1], [u, v1 + 0.5]])); // prettier-ignore
        if (number === 1) hang('meters', sides.map(u => [u, v0 + 0.62])); // prettier-ignore
      }
    if (networks && !own[0])
      for (let u = NETWORK.every * 0.5; u < length; u += NETWORK.every) hang('network', SHIFTS.map(by => [u + by, NETWORK.up])); // prettier-ignore
  }
  if (roof.kind === 'flat') {
    const line = storeys.at(-1).outline ?? outline,
      [low, high] = [Math.min, Math.max].map(most => [0, 1].map(axis => most(...line.map(point => point[axis])))),
      taken = storeys
        .at(-1)
        .rooms.flatMap(({ rooflights = [], isSky, parts, lantern }) =>
          isSky || rooflights.length ? parts : lantern?.barrel ? [lantern.hole] : [],
        ),
      isFree = (x, z, radius = APART) => {
        // A terrace cuts another edge into the roof, with a parapet of its own.
        const clearance = Math.max(EDGE, radius + 0.6);
        return (
          insidePolygon(line, x, z) &&
          nearestSide(line, [x, z]).off > clearance &&
          !taken.some(part => insidePolygon(part, x, z) || nearestSide(part, [x, z]).off < clearance) &&
          !standing.some(([u, w, half]) => Math.hypot(u - x, w - z) < half + radius)
        );
      };
    // a lift's engine stands over its shaft, if that is far enough from the edge of the roof and from a light
    for (const { middle, last } of building.lifts) {
      if (last < storeys.length - 1 || !isFree(...middle, LIFT_HOUSE)) continue;
      onRoof.push({ name: 'liftHouse', at: middle, turn: 0, size: 0.1 });
      standing.push([...middle, LIFT_HOUSE]);
    }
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
          standing.push([x, z, APART]);
          break;
        }
    for (const [word, many] of Object.entries({ stairs: storeys.length > 1 ? stairs : 0, panels, lights, aerials })) {
      const [name, half] = ON_ROOF[word];
      for (let i = 0; i < many; i++)
        for (let tries = 0; tries < TRIES; tries++) {
          const [x, z] = [0, 1].map(axis => low[axis] + pick() * (high[axis] - low[axis]));
          if (!isFree(x, z, half)) continue;
          onRoof.push({ name, at: [x, z], turn: word === 'panels' ? 0 : Math.floor(pick() * 4), size: pick() });
          standing.push([x, z, half]);
          break;
        }
    }
  }
  const things = [
    ...found.pipes.map(({ high, place }) => ({
      ...{ thing: 'drainpipe', high, hopper: !eave, reach: eave, spills: false, y: base - FOOTING + 0.5, places: [place] },
      ...(colour !== undefined && { color: colour }),
    })),
    ...found.boxes.map(({ y, place }) => ({ thing: 'coolingBox', y, places: [place] })),
    { thing: 'roofUnit', y: top, duct: 1.2, places: found.units },
    { thing: 'ventHood', y: top, places: found.hoods },
  ].filter(({ places }) => places.length);
  return {
    things,
    build(walls, glass) {
      for (const {
        name,
        spot,
        foot,
        way: [ax, az],
        isLeft,
      } of onWalls) {
        // (a wall told against the way it is seen has its places counted from its other end)
        walls.place({ x: foot[0], y: 0, z: foot[1], ax, az, nx: -az, nz: ax });
        layWallService(walls, name, [isLeft ? spot[0] : -spot[0], spot[1]]);
      }
      for (const {
        name,
        at: [x, z],
        turn,
        size,
      } of onRoof) {
        const [ax, az] = [[1, 0], [0, 1], [-1, 0], [0, -1]][turn], // prettier-ignore
          frame = { x, y: top, z, ax, az, nx: -az, nz: ax },
          dress = {
            seed: (seed * 37 + Math.floor(size * 50)) & 255,
            wear: 0.5,
            wall: { surface: SURFACE.render, colour: wall === undefined ? RENDER : C(wall) },
          };
        walls.place(frame);
        glass.place(frame);
        buildRoofThing({ walls, glass, dress, level: LEVEL.near }, name, size);
      }
    },
  };
}
