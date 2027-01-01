/**
 * All of a building that is seen from out of doors, as one batch of faces: its fronts, its roof, the undersides of what stands out over the street;
 * and where its panes are, with the rooms that lie behind each. Worker-safe.
 *
 * ```js
 * const plan = {
 *   name: 'Reading room',
 *   outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
 *   storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8], wide: 1.8 }] } }],
 * };
 * const { faces, panes } = buildOutside(readBuilding(plan));
 * scene.add(cityMesh(faces, createCityMaterial(cityUniforms())));
 * ```
 *
 * @level part
 * @need the outside of a building whose rooms are walked into
 * @module
 */
import { CityFaces, OPEN_SKY, ROOM, SURFACE, wallFrame } from '../builder/city-surface.js';
import { stuffOver, stuffSeed } from '../builder/stuff-seeds.js';
import { C } from '../builder/primitives.js';
import { addPane } from '../towns/city-window.js';
import { convexParts, cutBy } from '../../math/plane/polygon-cut.js';
import { insidePolygon } from '../../math/plane/polygon.js';
import { FRONT_DEFAULTS } from './front-plan.js';
import { gabledRoof } from './gabled-roof.js';
import { FOOTING, SLAB } from './plan-rooms.js';
import { layBarrelRoof } from './barrel-roof.js';
import { openTop } from './building-solids.js';
import { layFlight } from '../ground/outdoor-flight.js';
import { laidFloor } from './floor-stripes.js';
import { buildFoldedRoof } from './folded-roof.js';
import { buildFront } from './front-faces.js';
import { buildHallLanternOutside } from './hall-lantern.js';
import { leanFaces, leanStrip, leansOf } from './leaning-fronts.js';
import { lay } from './level-faces.js';
import { layRoofHouses } from './roof-houses.js';
import { higherThan } from './houses-beside.js';
import { EDGE, buildChimneys, pitchRoof, roofBehind, standsOverRoof } from './pitched-roof.js';
import { buildLanternOutside } from './roof-lantern.js';
import { endUnder, seamsOf } from './roof-seams.js';
import { buildSlopes, raisedWalls, roofHeight } from './sloped-roof.js';
import { wallRound } from './wall-round.js';
import { buildRoofLightFrame, roofLightsOver, roundRoofLights } from './roof-lights.js';

const FELT = 0x77736b,
  FAR_ROOM = 3.2, // metres a painted room is broad at the least
  CURTAIN = 0x8f8a80,
  HALL = 120, // square metres from which a room whose use tells nothing is lit as a hall
  GATHER = /hall|refectory|servery|kitchen|gym|studio|theatre|library/i, // uses of rooms full of light while the house is open
  UNDERSIDE = Object.freeze({ surface: 'render', colour: 0xd9d5ca, wear: 0.3 }); // of a storey that stands out over the one below

const use = (faces, { surface = 'felt', colour = FELT, wear = 0.4, seed = 9, slab }) =>
  faces.use(SURFACE[surface], C(colour), wear, stuffSeed({ surface, slab }, seed));

// What a pane shows of the room behind it: that of its front's own word, else by the room's use and size.
function shownBy(told, rooms) {
  if (told) return told;
  const isHall = rooms.some(({ told: { use: by }, area }) => (typeof by === 'string' ? GATHER.test(by) : area >= HALL));
  return isHall ? 'hall' : 'office';
}

/**
 * Builds it.
 *
 * @param {ReturnType<import('./building-plan.js').readBuilding>} building With `grounded`, each wing has a footing at its own lowest floor. Of it are read `fronts`, `storeys`, `walls`, `rooms`, `roof` and `base`, how deep it goes down.
 * @param {object} [o]
 * @param {boolean} [o.closed=false] All windows keep their painted panes. Omit the hidden faces of their frames.
 * @returns {{ faces: CityFaces, painted: CityFaces, panes: { cells: number[], isDoor: boolean, first: number }[], lids: { cell: number, faces: CityFaces }[] }} In the plan's frame. `painted` has one face for each of
 *   `panes`, in their order, with a painted room behind it (`createCityGlass`); `cells` are the rooms that are really there, `isDoor` marks one that stands behind a door
 *   or in the open side of a gallery and is not of glass. `lids` are the roof lights as they look from above while the room under them, `cell`, is not there.
 */
export function buildOutside(building, { closed = false } = {}) {
  const { fronts, storeys, walls, rooms, roof, beside } = building,
    faces = new CityFaces(),
    painted = new CityFaces({ panes: true }),
    panes = [],
    last = storeys.length - 1,
    { hasPitches } = roof,
    isSloped = roof.kind === 'sloped',
    // a wall ends at the underside of the slope over it
    underRoof = (x, z) => {
      const over = roofHeight(roof, x, z);
      return over === null ? null : over - roof.thick;
    },
    seams = isSloped ? seamsOf(roof) : [],
    leans = leansOf(fronts),
    strips = []; // of the flat roof over walls that lean out: where it lies and how high
  for (const front of fronts) {
    const begins = faces.faces,
      paneBegins = painted.faces,
      { frame } = wallFrame(front.from, front.to, 0),
      own = walls.filter(wall => wall.front === front),
      isTop = front.storeys.includes(last),
      { raised, ...bounds } = frontBounds(building, front);
    buildFront(faces, front, { fronts, closed, ...bounds, painted });
    for (let first = paneBegins; first < painted.faces; first++) panes.push({ cells: [], isDoor: false, first }); // of balconies glazed in
    const ways = leans.get(front);
    if (ways) {
      const foot = front.levels[front.lowest] ?? front.levels[0],
        top = front.levels.at(-1),
        thick = Math.min(front.words.thick / 2, ...front.holes.map(({ sunk = Infinity }) => sunk || Infinity));
      leanFaces(faces, begins, front, ways, { foot, thick });
      const piece = leanStrip(front, ways, top - foot);
      if (piece) strips.push({ piece, top });
    }
    painted.place(frame, OPEN_SKY);
    // in the wall behind a loggia are windows too
    for (const hole of front.holes.flatMap(each => each.inner?.map(inner => ({ ...inner, sunk: inner.sunk + each.deep })) ?? each)) {
      const { u0, u1, v0, v1, storey, sunk = 0.18, room } = hole,
        isDoor = hole.kind !== 'window', // nor has a gallery that is open to a court any glass
        // Until the room supplies the rest of the reveal, its painted face must meet the outside jambs.
        // A gallery has half a wall of them, an open passage none. A leaf needs the space behind it.
        back = hole.kind === 'way' ? front.words.thick / 2 : hole.door?.kind === 'open' ? 0 : front.words.thick,
        wide = Math.max(u1 - u0, FAR_ROOM),
        floor = front.levels[storey],
        high = Math.max(2.4, Math.min(25, Math.max(front.levels[storey + 1], v1) - floor)),
        seed = (front.number * 31 + Math.round(u0 * 7) + storey * 53) & 255,
        behind = own.filter(
          wall => wall.u0 < u1 - 0.05 && wall.u0 + wall.length > u0 + 0.05 && wall.y < v1 - 0.05 && wall.y + wall.height > v0 + 0.05,
        );
      addPane(painted, [u0, u1], [v0, v1], isDoor ? -back : -sunk, {
        ...{
          kind: ROOM[
            isDoor
              ? 'lobby'
              : shownBy(
                  room,
                  behind.map(wall => rooms[wall.a]),
                )
          ],
          u: (u0 + u1 - wide) / 2,
          v: floor,
          width: Math.min(25, wide),
          height: high,
          seed,
        },
        colour: C(CURTAIN),
      });
      panes.push({ cells: hole.backed ? [] : [...new Set(behind.map(wall => rooms[wall.a].cell))], isDoor, first: panes.length });
    }
    if (isSloped && isTop) {
      endUnder(faces, begins, underRoof, seams);
      endUnder(painted, paneBegins, underRoof); // whole: each is one pane
    }
    for (const { from, to, high } of raised) {
      const last = faces.faces;
      faces.place(frame, OPEN_SKY);
      use(
        faces,
        stuffOver(stuffOver({ ...FRONT_DEFAULTS.wall, seed: (front.number * 17 + 5) & 255 }, front.words.wall), front.own?.at(-1)?.wall),
      );
      wallRound(faces, { across: [from, to], up: [front.levels.at(-1), high] });
      endUnder(faces, last, underRoof, seams);
    }
  }
  faces.place(wallFrame([0, 0], [1, 0], 0).frame, OPEN_SKY);
  for (const room of rooms) {
    if (!room.isSky || room.over) continue;
    const { court } = room,
      pave = (pieces, height) => {
        for (const { stuff, parts } of laidFloor(pieces, { surface: 'flags', ...room.floor })) {
          use(faces, stuff);
          for (const piece of parts) lay(faces, piece, () => height);
        }
      };
    pave(court?.rim ?? room.parts, room.y + (court ? 0 : 0.01));
    if (court) {
      pave([court.bottom], court.floors[0].y1);
      for (const flight of court.flights) layFlight(flight).build(faces);
      faces.place(wallFrame([0, 0], [1, 0], 0).frame, OPEN_SKY);
    }
    if (room.approaches) {
      for (const approach of room.approaches) layFlight(approach.flight).build(faces);
      faces.place(wallFrame([0, 0], [1, 0], 0).frame, OPEN_SKY);
    }
  }
  if (isSloped) buildSlopes(faces, roof, convexParts(storeys[last].outline));
  use(faces, roof.kind === 'flat' ? roof : { surface: 'felt', ...roof.flat });
  for (const { piece, top } of strips) lay(faces, piece, () => top + 0.01);
  if (roof.kind === 'folded') {
    const { outline, y, height } = storeys[last];
    buildFoldedRoof(faces, { outline, y: y + height, ...roof });
  }
  const lids = [];
  if (roof.lantern) {
    const under = storeys[last].rooms.find(({ parts }) => parts.some(part => insidePolygon(part, ...roof.lantern.middle))),
      lid = { cell: under?.cell ?? -1, faces: new CityFaces() };
    buildLanternOutside(faces, lid.faces, roof.lantern);
    lids.push(lid);
  }
  storeys.forEach((storey, i) => {
    const top = storey.y + storey.height,
      below = storeys[i - 1],
      lights = roofLightsOver(storey);
    const pitches = i === last && hasPitches ? roof.parts : [],
      pitched = pitches.length && roof.kind === 'pitched',
      isCovered = pitched ? roofBehind(fronts.filter(front => front.storeys.includes(last))) : null,
      neighbours = pitched ? higherThan(beside, top) : null;
    for (const piece of pitches) {
      if (pitched)
        pitchRoof(faces, piece, {
          top,
          roof: { ...roof, gable: stuffOver(fronts[0].words.wall ?? {}, roof.gable) },
          within: storey.outline,
          isCovered,
          beside: neighbours,
        });
      else if (roof.kind === 'gabled') {
        gabledRoof(faces, piece, { top, roof: { ...roof, gable: stuffOver(fronts[0].words.wall ?? {}, roof.gable) } });
      } else {
        const { surface = 'render', colour = UNDERSIDE.colour, wear = 0.3, slab } = roof.ends ?? {};
        use(faces, roof);
        layBarrelRoof(faces, piece, {
          ...roof,
          top,
          ends: { surface: SURFACE[surface], colour: C(colour), wear, seed: stuffSeed({ surface, slab }) },
        });
      }
    }
    if (pitches.length) faces.place(wallFrame([0, 0], [1, 0], 0).frame, OPEN_SKY);
    if (pitches.length && roof.chimneys && roof.kind === 'pitched') buildChimneys(faces, { top, roof, pieces: pitches });
    // flat felt over the rest, but where a room says its ceiling is open
    use(faces, roof.kind === 'flat' ? roof : { surface: 'felt', ...roof.flat });
    for (const piece of pitches.reduce(
      (list, by) => list.flatMap(part => cutBy(part, by).outside),
      isSloped && i === last ? [] : roundRoofLights(openTop(storey, storeys[i + 1]), lights, 'rim'),
    ))
      lay(faces, piece, () => top + 0.01);
    for (const light of lights) {
      const lid = lids.find(({ cell }) => cell === light.cell) ?? lids[lids.push({ cell: light.cell, faces: new CityFaces() }) - 1];
      buildRoofLightFrame(faces, lid.faces, light, top, use);
    }
    for (const { lantern } of storey.rooms) if (lantern) buildHallLanternOutside(faces, lantern);
    faces.place(wallFrame([0, 0], [1, 0], 0).frame, OPEN_SKY);
    if (!below) return;
    // the underside of what stands out over the storey below
    const cover = below.rooms.filter(room => !room.isSky).flatMap(room => room.parts);
    use(faces, UNDERSIDE);
    for (const room of storey.rooms) {
      if (room.isSky) continue;
      const out = cover.reduce((list, by) => list.flatMap(part => cutBy(part, by).outside), room.parts);
      for (const piece of out) lay(faces, piece, () => storey.y - SLAB, -1);
    }
  });
  if (roof.houses?.length) layRoofHouses(faces, roof.houses, { top: building.top, wall: fronts[0]?.words.wall ?? {} });
  return { faces, painted, panes, lids };
}

/**
 * The limits of a front between its footing and the roof, shared by the wall and its fittings.
 *
 * @param {ReturnType<import('./building-plan.js').readBuilding>} building The house.
 * @param {object} front One of its fronts.
 * @returns {object} `foot`, `pierTop` and `crowned` for buildFront, with the lengths raised to meet a slope.
 */
export function frontBounds({ storeys, roof, base, grounded }, front) {
  const first = front.storeys[0],
    last = storeys.length - 1,
    raised = raisedWalls(roof, front),
    isUnder =
      (front.storeys.includes(last) &&
        !roof.parapet &&
        (roof.hasPitches || roof.kind === 'sloped') &&
        !(roof.kind === 'pitched' && standsOverRoof(front))) ||
      raised.length > 0;
  return {
    raised,
    foot: first ? storeys[first].y - (grounded ? FOOTING : SLAB) : base - FOOTING,
    crowned: !isUnder,
    pierTop:
      isUnder && roof.hasPitches
        ? storeys[last].y + storeys[last].height - roof.eave * (roof.kind === 'pitched' ? roof.slope : 0.5) - EDGE
        : undefined,
  };
}
