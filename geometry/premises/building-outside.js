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
import { CityFaces, OPEN_SKY, ROOM, SIDE, SURFACE, wallFrame } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { addPane } from '../towns/city-window.js';
import { cleanOutline, convexParts, cutBy } from '../../math/plane/polygon-cut.js';
import { insetPolygon, insidePolygon } from '../../math/plane/polygon.js';
import { gabledRoof } from './gabled-roof.js';
import { FOOTING, SLAB } from './plan-rooms.js';
import { openTop } from './building-solids.js';
import { layFlight } from '../ground/outdoor-flight.js';
import { laidFloor } from './floor-stripes.js';
import { buildFront } from './front-faces.js';
import { buildHallLanternOutside } from './hall-lantern.js';
import { leanFaces, leanStrip, leansOf } from './leaning-fronts.js';
import { lay } from './level-faces.js';
import { buildLanternOutside } from './roof-lantern.js';
import { endUnder, seamsOf } from './roof-seams.js';
import { buildSlopes, roofHeight } from './sloped-roof.js';
import { buildRoofLightFrame, roofLightsOver, roundRoofLights } from './roof-lights.js';

const FELT = 0x77736b,
  FAR_ROOM = 3.2, // metres a painted room is broad at the least
  CURTAIN = 0x8f8a80,
  EDGE = 0.16, // metres the edge of a pitched roof is high
  SHORT = 0.01, // metres a gutter ends before a wall
  GUTTER = 0.14, // metres it is wide and deep
  ZINC = 0x8f959a,
  HALL = 120, // square metres from which a room whose use tells nothing is lit as a hall
  GATHER = /hall|refectory|servery|kitchen|gym|studio|theatre|library/i, // uses of rooms full of light while the house is open
  UNDERSIDE = Object.freeze({ surface: 'render', colour: 0xd9d5ca, wear: 0.3 }); // of a storey that stands out over the one below

const use = (faces, { surface = 'felt', colour = FELT, wear = 0.4, seed = 9 }) => faces.use(SURFACE[surface], C(colour), wear, seed);

// What a pane shows of the room behind it: that of its front's own word, else by the room's use and size.
function shownBy(told, rooms) {
  if (told) return told;
  const isHall = rooms.some(({ told: { use: by }, area }) => (typeof by === 'string' ? GATHER.test(by) : area >= HALL));
  return isHall ? 'hall' : 'office';
}

// What of a convex piece lies where a linear measure of the place is under nought.
function under(points, measure) {
  const kept = [];
  points.forEach((point, i) => {
    const next = points[(i + 1) % points.length],
      [a, b] = [measure(...point), measure(...next)];
    if (a <= 0) kept.push(point);
    if (a * b < 0) kept.push([point[0] + ((next[0] - point[0]) * a) / (a - b), point[1] + ((next[1] - point[1]) * a) / (a - b)]);
  });
  return kept.length > 2 ? kept : null;
}

// The stretches of a line that lie out of an outline, each `[from, to]` metres along it. `out`: how far to its right it is looked at.
function outOf(within, from, to, out) {
  const { frame, length } = wallFrame(from, to, 0),
    placed = ([x, z]) => [(x - from[0]) * frame.ax + (z - from[1]) * frame.az, (x - from[0]) * frame.nx + (z - from[1]) * frame.nz - out],
    cuts = [0, length];
  within.forEach((point, i) => {
    const [[u0, v0], [u1, v1]] = [placed(point), placed(within[(i + 1) % within.length])];
    if (v0 * v1 < 0) cuts.push(Math.min(length, Math.max(0, u0 + ((u1 - u0) * v0) / (v0 - v1))));
  });
  cuts.sort((a, b) => a - b);
  return cuts.slice(1).flatMap((end, i) => {
    const start = cuts[i],
      u = (start + end) / 2,
      isIn = insidePolygon(within, from[0] + frame.ax * u + frame.nx * out, from[1] + frame.az * u + frame.nz * out);
    return end - start > 0.05 && !isIn ? [[start, end]] : [];
  });
}

// A roof that slopes in from every side of a convex outline.
function pitch(faces, outline, { top, roof, within }) {
  const { slope, eave } = roof,
    // no eave where it meets another roof of the same house
    isEave = outline.map((from, i) => {
      const { frame, length } = wallFrame(from, outline[(i + 1) % outline.length], 0);
      return !insidePolygon(within, from[0] + (frame.ax * length) / 2 + frame.nx * 0.1, from[1] + (frame.az * length) / 2 + frame.nz * 0.1);
    }),
    out = insetPolygon(outline, isEave.map(is => (is ? -eave : 0))), // prettier-ignore
    low = top - slope * eave,
    offs = outline.map(([x, z], i) => {
      const [nextX, nextZ] = outline[(i + 1) % outline.length],
        long = Math.hypot(nextX - x, nextZ - z);
      return (px, pz) => ((nextZ - z) * (px - x) - (nextX - x) * (pz - z)) / long;
    });
  use(faces, roof);
  offs.forEach((off, i) => {
    let piece = out;
    offs.forEach((other, k) => {
      if (k !== i && piece) piece = under(piece, (x, z) => off(x, z) - other(x, z));
    });
    if (piece) lay(faces, piece, (x, z) => top + slope * off(x, z));
  });
  // its edge, and what is seen from under it
  out.forEach((from, i) => {
    if (!isEave[i]) return;
    const to = out[(i + 1) % out.length];
    faces.place(wallFrame(from, to, 0).frame, OPEN_SKY);
    for (const [u0, u1] of outOf(within, from, to, 0.01)) faces.panel(u0, low - EDGE, u1, low);
  });
  if (roof.gutter) {
    use(faces, { surface: 'metal', colour: ZINC, wear: 0.35, ...roof.gutter });
    out.forEach((from, i) => {
      if (!isEave[i]) return;
      const to = out[(i + 1) % out.length],
        { frame, length } = wallFrame(from, to, 0);
      faces.place(frame, OPEN_SKY);
      for (const [u0, u1] of outOf(within, from, to, GUTTER / 2)) {
        // round the corner of the roof; and short of a wall it comes to, not in its plane
        const begins = u0 > 0 || !isEave.at(i - 1) ? u0 + SHORT : -GUTTER,
          ends = u1 < length || !isEave[(i + 1) % out.length] ? u1 - SHORT : length + GUTTER;
        faces.slab([begins, ends], [low - GUTTER, low - GUTTER + 0.015], [0, GUTTER], SIDE.bottom + SIDE.top);
        faces.slab([begins, ends], [low - GUTTER, low - 0.015], [GUTTER - 0.012, GUTTER], SIDE.all);
        for (const u of [begins, ends - 0.012]) faces.slab([u, u + 0.012], [low - GUTTER, low - 0.015], [0, GUTTER], SIDE.all);
      }
    });
  }
  // also where the house steps back under it
  const seen = convexParts(within).reduce((pieces, part) => pieces.flatMap(piece => cutBy(piece, part).outside), [out]);
  for (const piece of seen) lay(faces, piece, () => low - EDGE, -1);
}

/**
 * Builds it.
 *
 * @param {ReturnType<import('./building-plan.js').readBuilding>} building With `grounded`, each wing has a footing at its own lowest floor. Of it are read `fronts`, `storeys`, `walls`, `rooms`, `roof` and `base`, how deep it goes down.
 * @returns {{ faces: CityFaces, painted: CityFaces, panes: { cells: number[], isDoor: boolean, first: number }[], lids: { cell: number, faces: CityFaces }[] }} In the plan's frame. `painted` has one face for each of
 *   `panes`, in their order, with a painted room behind it (`createCityGlass`); `cells` are the rooms that are really there, `isDoor` marks one that stands behind a door
 *   and is not of glass. `lids` are the roof lights as they look from above while the room under them, `cell`, is not there.
 */
export function buildOutside(building) {
  const { fronts, storeys, walls, rooms, roof, base, grounded } = building,
    faces = new CityFaces(),
    painted = new CityFaces(),
    panes = [],
    last = storeys.length - 1,
    isPitched = ['pitched', 'gabled'].includes(roof.kind),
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
      first = front.storeys[0],
      { frame } = wallFrame(front.from, front.to, 0),
      own = walls.filter(wall => wall.front === front),
      isTop = front.storeys.includes(last),
      isUnder = (isPitched || isSloped) && isTop;
    buildFront(faces, front, {
      fronts,
      foot: first ? storeys[first].y - (grounded ? FOOTING : SLAB) : base - FOOTING,
      crowned: !isUnder,
      pierTop: isUnder && isPitched ? storeys[last].y + storeys[last].height - roof.slope * roof.eave - EDGE : undefined,
    });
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
    for (const hole of front.holes) {
      if (hole.kind === 'way') continue;
      const { u0, u1, v0, v1, storey, sunk = 0.18, room } = hole,
        isDoor = hole.kind === 'door',
        wide = Math.max(u1 - u0, FAR_ROOM),
        floor = front.levels[storey],
        high = Math.max(2.4, Math.min(25, Math.max(front.levels[storey + 1], v1) - floor)),
        seed = (front.number * 31 + Math.round(u0 * 7) + storey * 53) & 255,
        behind = own.filter(
          wall => wall.u0 < u1 - 0.05 && wall.u0 + wall.length > u0 + 0.05 && wall.y < v1 - 0.05 && wall.y + wall.height > v0 + 0.05,
        );
      addPane(painted, [u0, u1], [v0, v1], isDoor ? -front.words.thick : -sunk, {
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
      panes.push({ cells: [...new Set(behind.map(wall => rooms[wall.a].cell))], isDoor, first: panes.length });
    }
    if (isSloped && isTop) {
      endUnder(faces, begins, underRoof, seams);
      endUnder(painted, paneBegins, underRoof); // whole: each is one pane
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
  use(faces, roof.kind === 'flat' ? roof : { surface: 'felt' });
  for (const { piece, top } of strips) lay(faces, piece, () => top + 0.01);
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
    const pitches = i === last && isPitched ? (roof.parts ?? [storey.outline]).flatMap(convexParts) : [];
    if (pitches.length && roof.kind === 'gabled') {
      gabledRoof(faces, cleanOutline(storey.outline), { top, roof: { ...roof, gable: { ...fronts[0].words.wall, ...roof.gable } } });
      faces.place(wallFrame([0, 0], [1, 0], 0).frame, OPEN_SKY);
    } else for (const piece of pitches) pitch(faces, piece, { top, roof, within: storey.outline });
    // flat felt over the rest, but where a room says its ceiling is open
    use(faces, roof.kind === 'flat' ? roof : { surface: 'felt' });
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
  return { faces, painted, panes, lids };
}
