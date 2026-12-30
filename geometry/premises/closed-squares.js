/**
 * The outsides of houses nobody goes into, as arrays: all that lie in one square of the land joined to one body of walls and one of panes. A page makes them itself, or has
 * its workers do it while it lays its land. Worker-safe.
 *
 * ```js
 * import { closedSquares } from 'roamwright/geometry/premises/closed-squares.js';
 *
 * const shed = {
 *   name: 'Shed',
 *   at: [30, -12],
 *   outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
 *   storeys: [{ height: 3.4, rooms: { name: 'store', doors: [{ at: [6, 8], wide: 1.8, barred: true }] } }],
 * };
 * const [{ walls, panes, houses }] = closedSquares([shed]);
 * console.log(walls.faces, panes.faces, houses[0].y1);
 * ```
 *
 * @level world
 * @need many houses that stay shut, built away from the page
 * @module
 */
import { insetPolygon, polygonArea } from '../../math/plane/polygon.js';
import { CityFaces, SURFACE, wallFrame } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { boxOf, sphereOf } from '../meshes/geometry-view.js';
import { stepFloors } from '../towns/house-fittings.js';
import { buildPlainHouse } from '../towns/plain-house.js';
import { buildFitting } from '../towns/street-fittings.js';
import { buildOutside } from './building-outside.js';
import { readBuilding } from './building-plan.js';
import { buildShutDoor } from './shut-doors.js';

const LINED = { off: 0.35, colour: 0x17181a }, // metres behind the face of the walls
  JOB = 'closed houses',
  BARS = 'bars of closed houses',
  THIN = 0.08, // metres: what is narrower, the bars of a window and a railing, is under a point of the picture from afar
  FINE_CELL = 80, // metres to a side of the squares these are filed in, for they are seen only near by
  SIZES = { position: 3, normal: 4, paint: 4, along: 2, kind: 4 }; // numbers a corner

/** The side of the squares whose houses are one body, metres. */
export const CLOSED_CELL = 160;

// Dark walls that look inward, behind the panes: a picture taken from inside such a house, or as one passes its corner, never shows its window frames
// hanging in the air before the world outside. Each storey has its own, so that none stands over the roof of a lower wing.
function line(faces, { outline, base, top, fronts }) {
  const isOutward = polygonArea(outline) > 0,
    moved = insetPolygon(outline, isOutward ? LINED.off : -LINED.off),
    behind = moved ?? outline; // a house too narrow for it has them right at its walls
  faces.use(SURFACE.paint, C(LINED.colour), 0);
  // not behind a loggia, which goes deeper than they stand and would lie in their shadow
  const isCutInto = (from, to) =>
    fronts.some(
      ({ holes, from: [ax, az], to: [bx, bz] }) =>
        holes.some(({ kind }) => kind === 'loggia') && Math.hypot((ax + bx - from[0] - to[0]) / 2, (az + bz - from[1] - to[1]) / 2) < 0.1,
    );
  behind.forEach((from, i) => {
    if (isCutInto(outline[i], outline[(i + 1) % outline.length])) return;
    const { frame, length } = wallFrame(behind[(i + 1) % behind.length], from, 0);
    faces.place(frame);
    faces.panel(0, base, length, top);
  });
}

// Sets a house's faces where it stands in the world.
function setDown(body, { at: [x, z], y, turn }) {
  const { position, normal, faces } = body,
    corners = faces * 4;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  for (let i = 0; i < corners * 3; i += 3) {
    const [u, w] = [position[i], position[i + 2]];
    position[i] = x + u * cos + w * sin;
    position[i + 1] += y;
    position[i + 2] = z - u * sin + w * cos;
  }
  if (turn)
    for (let i = 0; i < corners * 4; i += 4) {
      const [u, w] = [normal[i], normal[i + 2]];
      normal[i] = Math.round(u * cos + w * sin);
      normal[i + 2] = Math.round(w * cos - u * sin);
    }
  return body;
}

// A body in two: all that is broad, and the faces of bars and beads.
function sifted(body) {
  const { position, faces } = body,
    far = (a, b) => Math.hypot(position[a] - position[b], position[a + 1] - position[b + 1], position[a + 2] - position[b + 2]),
    [broad, thin] = [[], []];
  for (let i = 0; i < faces; i++) {
    const at = i * 12,
      wide = Math.max(far(at, at + 3), far(at + 6, at + 9)),
      high = Math.max(far(at + 3, at + 6), far(at + 9, at));
    (Math.min(wide, high) < THIN ? thin : broad).push(i);
  }
  // Keep the order of the faces, but wait for the whole square before copying their corners.
  return [broad, thin].map(rows => ({ body, rows, faces: rows.length }));
}

// Copy the filled corners straight into the square. Only the final mesh needs bounds and arrays sized to fit.
function joined(bodies) {
  const faces = bodies.reduce((sum, body) => sum + body.faces, 0);
  if (!faces) return null;
  const all = Object.fromEntries(
    Object.entries(SIZES).map(([name, size]) => {
      const stride = 4 * size,
        into = new bodies[0].body[name].constructor(faces * stride);
      let at = 0;
      for (const { body, rows } of bodies) {
        const source = body[name];
        if (!rows || rows.length === body.faces) {
          const length = body.faces * stride;
          into.set(source.subarray(0, length), at);
          at += length;
          continue;
        }
        // Interleaved trim can leave runs only one face long. Avoid a subarray object for each of them.
        for (const row of rows) {
          const start = row * stride;
          for (let i = start; i < start + stride; i++) into[at++] = source[i];
        }
      }
      return [name, into];
    }),
  );
  const box = boxOf(all.position);
  return { ...all, faces, box, sphere: sphereOf(all.position, box) };
}

// The case and the leaves of its doors, before the pane that `buildOutside` hangs in each.
function shutDoors(faces, { fronts }) {
  for (const { from, to, words, holes, number = 0 } of fronts)
    for (const hole of holes) {
      if (hole.kind !== 'door' || hole.door.kind === 'open') continue;
      const { leaves, look, glazed } = hole.door;
      faces.place(wallFrame(from, to, 0).frame);
      faces.seed = (number * 17 + 5) & 255;
      buildShutDoor(faces, hole, { thick: words.thick, reveal: words.thick / 2, leaves, look, glazed, wall: words.wall });
    }
}

function closedHouse(plan) {
  const building = readBuilding(plan),
    { name, at, y, turn, storeys } = building,
    { faces, painted } = buildOutside(building, { closed: true }),
    [cos, sin] = [Math.cos(turn), Math.sin(turn)],
    houses = [];
  // Neither the dark lining nor the solid below a terrace may continue up through the air.
  for (let first = 0; first < storeys.length; ) {
    const { outline, y: base } = storeys[first];
    let end = first + 1;
    while (end < storeys.length && storeys[end].outline === outline) end++;
    const last = storeys[end - 1],
      top = last.y + last.height;
    line(faces, { outline, base, top, fronts: building.fronts });
    houses.push({
      name,
      points: outline.map(([x, z]) => [at[0] + x * cos + z * sin, at[1] - x * sin + z * cos]),
      y0: y + base,
      y1: y + top,
    });
    first = end;
  }
  shutDoors(faces, building);
  return {
    walls: setDown(faces, building),
    panes: painted.faces ? setDown(painted, building) : null,
    more: fittingsOf(plan),
    houses,
  };
}

// What the plan says hangs on its walls and stands at its door, each where it is in the world.
function fittingsOf({ fittings }) {
  if (!fittings?.length) return null;
  const faces = new CityFaces();
  for (const row of fittings) buildFitting(faces, row);
  return faces;
}

function plainHouse({ name, plain }) {
  const [walls, panes] = [new CityFaces(), new CityFaces()],
    solid = buildPlainHouse({ walls, panes }, plain);
  return { walls, panes: panes.faces ? panes : null, houses: [{ name, ...solid }] };
}

// The plans by the square each stands in, always in the same order.
function bySquare(plans, cell) {
  const squares = new Map();
  for (const plan of plans) {
    const side = plan.cell ?? cell,
      key = [side, ...plan.at.map(value => Math.floor(value / side))].join();
    if (!squares.has(key)) squares.set(key, []);
    squares.get(key).push(plan);
  }
  return [...squares.values()];
}

/**
 * Builds them.
 *
 * @param {object[]} plans Each as `readBuilding` takes it, with a door to the open, which stays shut, and with `fittings`, rows of `buildFitting` in the world: its number, the porch over its door,
 *   its rain pipes; or, for one that is only seen from afar, its `name`, where it is `at`, and as `plain`
 *   what `buildPlainHouse` takes. One with a `cell` of its own lies in squares of that size: large ones for what is far off, so that it is few draws.
 * @param {object} [o]
 * @param {number} [o.cell=160] The side of a square, metres.
 * @param {number} [o.share=0] Which of the squares: this one and every `of`th after it. @param {number} [o.of=1]
 * @returns {{ walls: object, panes: object | null, houses: { name: string, points: number[][], y0: number, y1: number }[], steps: object[], fine: object[] }[]} For each square its two bodies, as `cityMesh` takes
 *   them, `fine` more of them for the bars of its windows and railings, which nobody sees from afar, each `of` some of the houses by their numbers in the list, its houses as `addHouses` does, and the steps before their doors as `createPrismField` does, all in the world.
 */
export function closedSquares(plans, { cell = CLOSED_CELL, share = 0, of = 1 } = {}) {
  return bySquare(plans, cell)
    .filter((_, i) => i % of === share)
    .map(square => {
      const built = square.map(plan => (plan.plain ? plainHouse(plan) : closedHouse(plan))),
        parts = built.map(siftedParts),
        fine = Map.groupBy(parts.keys(), i => square[i].at.map(value => Math.floor(value / FINE_CELL)).join());
      return {
        walls: joined(parts.flat().map(([broad]) => broad)),
        fine: [...fine.values()]
          .map(own => ({ body: joined(own.flatMap(i => parts[i]).map(([, thin]) => thin)), of: own.map(i => plans.indexOf(square[i])) }))
          .filter(({ body }) => body)
          .map(({ body, of: numbers }) => ({ ...body, of: numbers })),
        panes: joined(built.flatMap(({ panes }) => (panes ? [{ body: panes, faces: panes.faces }] : []))),
        houses: built.flatMap(({ houses }) => houses),
        steps: square.flatMap(({ fittings = [] }) => fittings.flatMap(stepFloors)),
      };
    });
}

const siftedParts = ({ walls, more }) => (more ? [walls, more] : [walls]).map(sifted),
  // The bars alone of the houses with these numbers in the list, as `fine` has them.
  barsOf = plans =>
    joined(
      plans
        .map(plan => (plan.plain ? plainHouse(plan) : closedHouse(plan)))
        .flatMap(siftedParts)
        .map(([, thin]) => thin),
    ),
  // All of a square but the bars themselves: of them only how many there are, where, and of which houses.
  withoutBars = square => ({ ...square, fine: square.fine.map(({ faces, sphere, of }) => ({ faces, sphere, of })) });

/**
 * The same as work for a page's workers.
 *
 * @param {() => object[]} plans Gives the plans, the same as the page's, in the worker; asked once, when the first are wanted.
 * @returns {Record<string, Function>} The jobs by their names, for `attachWorker`: a square of them, whose `fine` tells only of the bars, and the bars themselves for whoever comes near.
 */
export function closedJobs(plans) {
  let list = null;
  return {
    [JOB]: how => closedSquares((list ??= plans()), how).map(withoutBars),
    [BARS]: ({ of }) => barsOf(of.map(number => (list ??= plans())[number])),
  };
}

/**
 * Has workers begin on them; `standClosedHouses` takes what this gives as `begun`.
 *
 * @param {object} pool A `createPool` whose workers do {@link closedJobs}.
 * @param {number} [of=6] In how many shares.
 * @param {number} [cell=160] As {@link closedSquares} has it.
 * @returns {{ cell: number, shares: Promise<object[] | null>[], bars: (of: number[]) => Promise<object> }} Null for a share that no worker could build; `bars` has those of some houses made, by their
 *   numbers in the list.
 */
export const beginClosedHouses = (pool, of = 6, cell = CLOSED_CELL) => ({
  cell,
  shares: Array.from({ length: of }, (_, share) => pool.run(JOB, { share, of, cell }).catch(() => null)),
  bars: numbers => pool.run(BARS, { of: numbers }, [], null, 0.1),
});
