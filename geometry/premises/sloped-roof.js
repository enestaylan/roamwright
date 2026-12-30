/**
 * A roof told slope by slope: each a level-edged or tilted piece of a plane, told by its corners with their heights. For what no rule of hips gives: a roof of
 * unequal slopes round one point, one that ends in a step, two sheds back to back, slopes that fall inward to a court. The house's walls go up to its underside, also
 * past the ceilings of the last storey, a room may let its ceiling follow
 * it (`ceiling: { follows: 'roof' }`), its slopes stop whoever flies and bear whoever lands. Worker-safe.
 *
 * ```js
 * import { buildOutside } from 'roamwright/geometry/premises/building-outside.js';
 * import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
 * import { roundSlopes } from 'roamwright/geometry/premises/sloped-roof.js';
 *
 * const eaves = [[-5, -5], [-5, 5], [5, 5], [5, -5]], // counter-clockwise from above, as every outline
 *   plan = {
 *     name: 'Pavilion',
 *     outline: [[-4, -4], [-4, 4], [4, 4], [4, -4]],
 *     storeys: [{ height: 5, rooms: { name: 'hall', doors: [{ at: [0, 4] }], ceiling: { follows: 'roof' } } }],
 *     roof: { kind: 'sloped', slopes: roundSlopes({ top: 5, low: 3, eaves }), surface: 'pantiles', colour: 0xb4694a },
 *   };
 * const { faces } = buildOutside(readBuilding(plan));
 * ```
 *
 * @level part
 * @need a roof whose slopes fall inward to a court, a roof of sheet with standing seams, a roof of unequal slopes round one point, a tent-shaped roof, a roof that ends in a step
 * @module
 */
import { cleanOutline, cutBy, splitByLine } from '../../math/plane/polygon-cut.js';
import { insidePolygon, polygonArea } from '../../math/plane/polygon.js';
import { OPEN_SKY, SURFACE, wallFrame } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { crownOver } from './front-plan.js';
import { layBoards } from './hung-ceiling.js';
import { lay } from './level-faces.js';
import { readLantern } from './roof-lantern.js';
import { SAME, edgesOf, heightOn, holds, isOneWith, seamsOf, stepsUnder } from './roof-seams.js';

/** What a sloped roof has that says nothing of it, metres: how thick it is from its tiles down to its boards, the board along its edges, its gutter, the caps along its hips. */
export const SLOPED = Object.freeze({
  thick: 0.3,
  edge: Object.freeze({ high: 0.24, surface: 'paint', colour: 0xeae7de, wear: 0.25 }),
  under: Object.freeze({ surface: 'paint', colour: 0xe9e6de, wear: 0.2 }),
  gutter: Object.freeze({ wide: 0.12, deep: 0.09, colour: 0xe6e4de }),
  caps: Object.freeze({ wide: 0.24, high: 0.07, wear: 0.35 }),
});

const FLAT = 0.02, // metres a corner may lie off the plane of its slope
  BAND = 0.35, // metres of height between two layers of what bears whoever stands on it
  SEAM = 0.018, // metres, half of a raised seam of sheet
  STEP = 0.03, // metres the face of a step stands before the line the two slopes meet in
  LEVEL = 0.03, // the steepness under which an edge is level, and has a gutter
  LEVEL_FRAME = wallFrame([0, 0], [1, 0], 0).frame;

const use = (faces, { surface = 'paint', colour, wear = 0.3, seed = 7 }) => faces.use(SURFACE[surface], C(colour), wear, seed),
  farFrom = ([ax, az], [bx, bz]) => Math.hypot(bx - ax, bz - az);

/**
 * The slopes of a roof that rises from its eaves to one point, or to an opening round it.
 *
 * @param {object} o
 * @param {number[]} [o.middle=[0, 0]] `[x, z]` under its top.
 * @param {number} o.top How high the point is they rise to, metres over the ground floor.
 * @param {number} [o.low] How high its eaves lie; a corner may say its own.
 * @param {number[][]} o.eaves Its corners, `[x, z]` or `[x, z, height]`, counter-clockwise from above. Where one lies farther out than the next its slopes are flatter; two in one direction
 *   from the middle make a step.
 * @param {number[][]} [o.opening] A convex outline round the middle that is left free: a skylight's place, as `roundOpening` gives it.
 * @returns {number[][][]} Convex, each `[[x, y, z], ...]`.
 */
export function roundSlopes({ middle: [mx, mz] = [0, 0], top, low, eaves, opening }) {
  const free = opening ? cleanOutline(opening) : null;
  return eaves.flatMap(([ax, az, ay = low], i) => {
    const [bx, bz, by = low] = eaves[(i + 1) % eaves.length],
      turn = (az - mz) * (bx - mx) - (ax - mx) * (bz - mz);
    if (turn < 1e-6 * farFrom([ax, az], [mx, mz]) * farFrom([bx, bz], [mx, mz])) return []; // the two at a step
    const { a, b, c } = planeOf([[ax, ay, az], [bx, by, bz], [mx, top, mz]], 'A slope'), // prettier-ignore
      whole = [[ax, az], [bx, bz], [mx, mz]]; // prettier-ignore
    return (free ? cutBy(whole, free).outside : [whole])
      .filter(piece => polygonArea(piece) > 1e-3)
      .map(piece => piece.map(([x, z]) => [x, a * x + b * z + c, z]));
  });
}

/**
 * Slopes with others laid over them: a lean-to against a taller part, a strip of tiles along a step, a dormer's own roof. What lies under the new ones is cut away.
 *
 * @param {number[][][]} slopes Each `[[x, y, z], ...]`, as `roundSlopes` gives them. @param {number[][][]} laid Told alike, convex and flat.
 * @returns {number[][][]} All of them, none over another.
 */
export function overSlopes(slopes, laid) {
  let own = slopes;
  for (const over of laid) {
    const plan = cleanOutline(over.map(([x, , z]) => [x, z]));
    own = own.flatMap(points => {
      const under = points.map(([x, , z]) => [x, z]),
        { inside, outside } = cutBy(under, plan);
      if (!inside || polygonArea(inside) < 1e-3) return [points];
      const { a, b, c } = planeOf(points, 'A slope');
      return outside.filter(piece => polygonArea(piece) > 1e-3).map(piece => piece.map(([x, z]) => [x, a * x + b * z + c, z]));
    });
  }
  return [...own, ...laid];
}

/**
 * An even outline round a place, for a skylight.
 *
 * @param {object} o
 * @param {number[]} [o.middle=[0, 0]] `[x, z]`. @param {number} o.far From there to its corners, metres. @param {number} [o.corners=8] @param {number} [o.turn=0] Of its first corner from the south, radians.
 * @returns {number[][]} `[x, z]` points, counter-clockwise from above.
 */
export const roundOpening = ({ middle: [mx, mz] = [0, 0], far, corners = 8, turn = 0 }) =>
  Array.from({ length: corners }, (_, i) => {
    const angle = turn + (i * 2 * Math.PI) / corners;
    return [mx + Math.sin(angle) * far, mz + Math.cos(angle) * far];
  });

// The plane through a slope's corners, as `y = a x + b z + c`.
function planeOf(points, where) {
  let [nx, ny, nz] = [0, 0, 0];
  points.forEach(([ax, ay, az], i) => {
    const [bx, by, bz] = points[(i + 1) % points.length];
    nx += (ay - by) * (az + bz);
    ny += (az - bz) * (ax + bx);
    nz += (ax - bx) * (ay + by);
  });
  if (!(ny > 1e-6)) throw new RangeError(`${where} is upright or told clockwise: its corners go counter-clockwise as seen from above`);
  const [mx, my, mz] = [0, 1, 2].map(axis => points.reduce((sum, point) => sum + point[axis] / points.length, 0)),
    [a, b] = [-nx / ny, -nz / ny],
    c = my - a * mx - b * mz;
  for (const [x, y, z] of points)
    if (Math.abs(a * x + b * z + c - y) > FLAT)
      throw new RangeError(`${where} is no plane: the corner at ${x}, ${z} lies ${(y - a * x - b * z - c).toFixed(2)} m off it`);
  return { a, b, c };
}

/**
 * Reads the slopes of a roof.
 *
 * @param {object} told `slopes`: each `[[x, y, z], ...]`, convex and flat, counter-clockwise from above, `y` metres over the ground floor, or `{ points, surface, colour, wear }` where one is of other stuff than the roof. `thick`, metres, and `edge`, `under`, `gutter`,
 *   `caps`: {@link SLOPED}; `seams`, metres from one raised seam of sheet to the next up the fall, none unless told; `gutter: null` and `caps: null` leave them out, `under` may have `boards` (`hung-ceiling.js`), `step` is the stuff of the faces
 *   between a slope and a lower one, that of `under` unless told. `lantern`: `roof-lantern.js`.
 * @param {string} where Whose it is, for what is refused.
 * @returns {object} The same with what is not told filled in, and each slope with its `plan`, `[x, z]` points, and its `plane`, `{ a, b, c }`.
 */
export function readSlopes(told, where) {
  if (!told.slopes?.length) throw new TypeError(`${where}: a sloped roof needs its \`slopes\``);
  const part = name => (told[name] === null ? null : { ...SLOPED[name], ...told[name] });
  return {
    ...told,
    lantern: told.lantern ? readLantern(told.lantern, where) : null,
    thick: told.thick ?? SLOPED.thick,
    ...{ edge: part('edge'), under: part('under'), gutter: part('gutter'), caps: part('caps') },
    slopes: told.slopes.map((slope, i) => {
      const { points, ...own } = Array.isArray(slope) ? { points: slope } : slope;
      return { points, own, plan: points.map(([x, , z]) => [x, z]), plane: planeOf(points, `${where}: slope ${i} of the roof`) };
    }),
  };
}

/**
 * How high a sloped roof is over a place.
 *
 * @param {object} roof Of {@link readSlopes}.
 * @param {number} x @param {number} z
 * @returns {number | null} Metres to its upper side, the highest where two slopes meet in a step; null where it does not reach.
 */
export function roofHeight(roof, x, z) {
  let most = null;
  for (const { plan, plane } of roof.slopes) {
    if (!holds(plan, x, z)) continue;
    const high = heightOn(plane, x, z);
    if (most === null || high > most) most = high;
  }
  return most;
}

/**
 * Where a wall goes on past its last ceiling up to a sloped roof that lies higher.
 *
 * @param {object} roof Of `readBuilding`. @param {object} front Of it `from`, `to`, `levels`, `bare`, the stretches of its top that nothing stands on, and `words` and `own`: one whose
 *   `crown` is of the kind `none`, told for the whole or for its last storey, ends where it does, as below a porch that is cut into the house.
 * @returns {{ from: number, to: number, high: number }[]} Metres along the wall, `high` the highest the roof's underside is over that stretch.
 */
export function raisedWalls(roof, front) {
  const { from, to, levels, bare = [] } = front;
  if (roof.kind !== 'sloped' || crownOver(front)?.kind === 'none') return [];
  const long = farFrom(from, to),
    top = levels.at(-1),
    at = u => roofHeight(roof, from[0] + ((to[0] - from[0]) * u) / long, from[1] + ((to[1] - from[1]) * u) / long);
  return bare.flatMap(({ from: begins, to: ends }) => {
    const count = Math.max(2, Math.ceil((ends - begins) / 2)),
      over = Array.from({ length: count + 1 }, (_, i) => at(begins + ((ends - begins) * i) / count));
    if (over.includes(null)) return [];
    const high = Math.max(...over) - roof.thick;
    return high > top + 0.02 ? [{ from: begins, to: ends, high }] : [];
  });
}

/**
 * Convex pieces of a plan as they lie under a roof, each under one slope or under none.
 *
 * @param {object} roof Of {@link readSlopes}. @param {number[][][]} pieces
 * @returns {{ piece: number[][], plane: { a: number, b: number, c: number } | null }[]}
 */
export function underSlopes(roof, pieces) {
  const found = [];
  let left = pieces;
  for (const { plan, plane } of roof.slopes) {
    const rest = [];
    for (const each of left) {
      const { inside, outside } = cutBy(each, plan);
      if (inside && polygonArea(inside) > 1e-4) found.push({ piece: inside, plane });
      rest.push(...outside);
    }
    left = rest;
  }
  return [...found, ...left.filter(piece => polygonArea(piece) > 1e-4).map(piece => ({ piece, plane: null }))];
}

/**
 * The ceiling that follows a roof: its underside, or level where that would be higher than `high`.
 *
 * @param {object} roof Of {@link readSlopes}. @param {number} high Metres.
 * @returns {{ at: (x: number, z: number) => number, pieces: (parts: number[][][]) => { piece: number[][], at: (x: number, z: number) => number, plane: object | null }[],
 *   steps: (parts: number[][][]) => ReturnType<typeof stepsUnder>, seams: number[][][] }} How high it is over a place, the pieces it falls into, `plane` null for a level one, the upright
 *   faces that close it at a step (`stepsUnder`), and where it bends (`seamsOf`).
 */
export function ceilingUnder(roof, high) {
  const level = () => high;
  return {
    seams: seamsOf(roof, high),
    steps: parts => stepsUnder(roof, high, parts),
    at(x, z) {
      const over = roofHeight(roof, x, z);
      return over === null ? high : Math.min(high, over - roof.thick);
    },
    pieces: parts =>
      underSlopes(roof, parts).flatMap(({ piece, plane }) => {
        if (!plane) return [{ piece, plane, at: level }];
        const under = { ...plane, c: plane.c - roof.thick },
          at = (x, z) => heightOn(under, x, z),
          steep = Math.hypot(plane.a, plane.b);
        if (steep < 1e-6) return [{ piece, plane: under, at }];
        // the line along which it is as high as the level part: lower to its left
        const [dx, dz] = [plane.a / steep, plane.b / steep],
          off = (high - under.c) / steep,
          [px, pz] = [dx * off, dz * off],
          { left, right } = splitByLine(piece, [px, pz], [px + dz, pz - dx]),
          [one, other] = [left, right].map(half => half && at(...middleOf(half)) < high);
        return [
          ...(left ? [one ? { piece: left, plane: under, at } : { piece: left, plane: null, at: level }] : []),
          ...(right ? [other ? { piece: right, plane: under, at } : { piece: right, plane: null, at: level }] : []),
        ];
      }),
  };
}

const middleOf = points => [0, 1].map(axis => points.reduce((sum, point) => sum + point[axis] / points.length, 0));

// A sloping piece with its tiles in rows along its eaves, courses up its fall.
function layTiled(faces, piece, { a, b, c }) {
  const steep = Math.hypot(a, b) || 1e-9,
    [ux, uz] = steep < 1e-6 ? [0, 1] : [a / steep, b / steep], // the way it rises
    long = Math.hypot(1, steep),
    normal = [-a / long, 1 / long, -b / long];
  for (let i = 1; i + 1 < piece.length; i += 2) {
    const start = faces.claim();
    [piece[0], piece[i], piece[Math.min(i + 2, piece.length - 1)], piece[i + 1]].forEach(([x, z], k) =>
      faces.corner(start + k, [x, a * x + b * z + c, z], normal, [x * -uz + z * ux, (x * ux + z * uz) * long], [0, 1]),
    );
  }
}

/**
 * Builds a roof as it is seen from out of doors: its tiles, the boards of its edges with their gutters, the caps of its hips, the steps between two slopes, and its underside
 * past the house's walls.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces
 * @param {object} roof Of {@link readSlopes}, with its `surface`, `colour`, `wear`.
 * @param {number[][][]} within The house under it, as convex pieces: there it has its rooms' ceilings for an underside.
 */
export function buildSlopes(faces, roof, within) {
  const { slopes, thick, edge, under, step, gutter, caps, lantern, seams } = roof;
  faces.place(LEVEL_FRAME, OPEN_SKY);
  for (const { plan, plane, own } of slopes) {
    use(faces, { ...roof, ...own });
    layTiled(faces, plan, plane);
  }
  if (seams) for (const slope of slopes) laySeams(faces, slope, seams);
  use(faces, under);
  for (const { plan, plane } of slopes) {
    const out = within.reduce((list, part) => list.flatMap(piece => cutBy(piece, part).outside), [plan]);
    if (under.boards)
      layBoards(
        faces,
        out.map(piece => ({ piece, plane, at: (x, z) => heightOn(plane, x, z) - thick })),
        under.boards,
      );
    else for (const piece of out) lay(faces, piece, (x, z) => heightOn(plane, x, z) - thick, -1);
  }
  for (const { from, to, a: begins, b: ends, long, own, beside } of edgesOf(roof)) {
    if (
      beside < 0 &&
      lantern &&
      insidePolygon(
        lantern.outline,
        (begins[0] + ends[0] + (ends[1] - begins[1]) * -SAME * (2 / long)) / 2,
        (begins[1] + ends[1] + (ends[0] - begins[0]) * SAME * (2 / long)) / 2,
      )
    )
      continue; // its curb stands there
    const { frame } = wallFrame(begins, ends, 0),
      other = beside < 0 ? null : slopes[beside].plane,
      foot = ([x, y, z]) => (other ? Math.min(y, heightOn(other, x, z)) : y - thick),
      [low, high] = [foot(from), foot(to)],
      isStep = other && Math.max(from[1] - low, to[1] - high) > SAME;
    faces.place(frame, OPEN_SKY);
    if (!other || isStep) {
      if (isStep) {
        // it stands a little before its line, for within the house the ceiling's own step may stand in that, and ends in a lip under the tiles above it
        use(faces, step ?? under);
        faces.face([[0, low - STEP * 2, STEP], [long, high - STEP * 2, STEP], [0, from[1], STEP], [long, to[1], STEP]]); // prettier-ignore
        faces.face([[0, from[1], STEP], [long, to[1], STEP], [0, from[1], -STEP], [long, to[1], -STEP]]); // prettier-ignore
        continue;
      }
      use(faces, edge);
      faces.face([[0, low, 0], [long, high, 0], [0, from[1], 0], [long, to[1], 0]]); // prettier-ignore
      // the board stands out a little, and a gutter hangs along a level one
      const board = [[0, from[1] - edge.high], [long, to[1] - edge.high], [0, from[1] + 0.015], [long, to[1] + 0.015]]; // prettier-ignore
      faces.face(board.map(([u, v]) => [u, v, 0.022]));
      faces.face([[0, board[2][1], 0.022], [long, board[3][1], 0.022], [0, board[2][1], -0.02], [long, board[3][1], -0.02]]); // prettier-ignore
      faces.face([[0, board[0][1], 0], [long, board[1][1], 0], [0, board[0][1], 0.022], [long, board[1][1], 0.022]]); // prettier-ignore
      if (gutter && Math.abs(to[1] - from[1]) < LEVEL * long && from[1] < Math.max(...slopes[own].points.map(([, y]) => y)) - 0.05)
        buildGutter(faces, long, from[1] - 0.03, gutter);
    } else if (
      caps &&
      beside > own &&
      !isOneWith(slopes[own].plane, other) &&
      [from, to].every(([x, y, z]) => Math.abs(heightOn(other, x, z) - y) < SAME)
    )
      buildCap(faces, [from, to], { ...caps, colour: caps.colour ?? roof.colour });
  }
}

// The raised seams of a roof of sheet, from its low edge to its high one.
function laySeams(faces, { plan, plane }, apart) {
  const steep = Math.hypot(plane.a, plane.b),
    [ux, uz] = steep < 1e-6 ? [0, 1] : [plane.a / steep, plane.b / steep],
    own = plan.map(([x, z]) => [z * ux - x * uz, x * ux + z * uz]), // along the eaves, up the fall
    [begins, ends] = [Math.min, Math.max].map(most => most(...own.map(([along]) => along)));
  for (let along = Math.ceil((begins + SEAM) / apart) * apart; along < ends - SEAM; along += apart) {
    const met = own.flatMap(([a0, u0], i) => {
      const [a1, u1] = own[(i + 1) % own.length];
      return a0 < along !== a1 < along ? [u0 + ((u1 - u0) * (along - a0)) / (a1 - a0)] : [];
    });
    if (met.length < 2 || Math.abs(met[1] - met[0]) < apart / 2) continue;
    faces.bar(
      ...[Math.min(...met), Math.max(...met)].map(up => {
        const [x, z] = [up * ux - along * uz, up * uz + along * ux];
        return [x, heightOn(plane, x, z) + SEAM, z];
      }),
      SEAM,
    );
  }
}

// Half a pipe open to the sky, hung before the edge's board.
function buildGutter(faces, long, top, { wide, deep, colour }) {
  use(faces, { surface: 'metal', colour, wear: 0.35 });
  const back = 0.024,
    profile = Array.from({ length: 7 }, (_, i) => {
      const angle = Math.PI * (i / 6);
      return [back + (wide / 2) * (1 - Math.cos(angle)), top - Math.sin(angle) * deep];
    });
  for (let i = 1; i < profile.length; i++) {
    const [[o0, v0], [o1, v1]] = [profile[i - 1], profile[i]];
    faces.face([[0, v0, o0], [long, v0, o0], [0, v1, o1], [long, v1, o1]]); // prettier-ignore
    faces.face([[0, v1, o1], [long, v1, o1], [0, v0, o0], [long, v0, o0]]); // prettier-ignore
  }
}

// Round tiles over a hip or a ridge, each lapping the one below it.
function buildCap(faces, ends, { wide, high, colour, wear }) {
  const [low, top] = ends[0][1] <= ends[1][1] ? ends : [ends[1], ends[0]],
    { frame, length } = wallFrame([low[0], low[2]], [top[0], top[2]], 0),
    TILE = 0.38,
    count = Math.max(1, Math.round(length / TILE)),
    y = u => low[1] + ((top[1] - low[1]) * u) / length,
    arc = Array.from({ length: 6 }, (_, i) => (Math.PI * i) / 5);
  faces.place(frame, OPEN_SKY);
  for (let k = 0; k < count; k++) {
    const [u0, u1] = [(length * k) / count, (length * (k + 1)) / count];
    faces.use(
      SURFACE.concrete,
      C(colour).map(value => value * (0.92 + 0.16 * ((k * 0.618) % 1))),
      wear,
      k * 31,
    );
    for (let i = 1; i < arc.length; i++) {
      const at = (u, angle, over) => [u, y(u) - 0.05 + Math.sin(angle) * (high + 0.05) * over, (Math.cos(angle) * wide * over) / 2],
        looks = angle => [0, Math.sin(angle) + 0.2, Math.cos(angle)];
      faces.face([at(u0, arc[i - 1], 1.12), at(u1, arc[i - 1], 1), at(u0, arc[i], 1.12), at(u1, arc[i], 1)], null, [
        looks(arc[i - 1]),
        looks(arc[i - 1]),
        looks(arc[i]),
        looks(arc[i]),
      ]);
    }
  }
}

/**
 * What of a roof stops whoever flies and bears whoever stands on it, as prisms.
 *
 * @param {object} roof Of {@link readSlopes}.
 * @param {(solid: { points: number[][], y0: number, y1: number, floor: boolean }) => void} add
 */
export function slopeSolids(roof, add) {
  if (roof.lantern)
    add({ points: roof.lantern.outline, y0: roof.lantern.foot - 0.1, y1: roof.lantern.edge + roof.lantern.rise * 0.6, floor: true });
  for (const { points, plan, plane } of roof.slopes) {
    const heights = points.map(([, y]) => y),
      [low, top] = [Math.min(...heights), Math.max(...heights)],
      steep = Math.hypot(plane.a, plane.b),
      bands = Math.max(1, Math.ceil((top - low) / BAND));
    let left = plan;
    for (let k = 1; k <= bands && left; k++) {
      const y1 = low + ((top - low) * k) / bands;
      let here = left;
      if (k < bands && steep > 1e-6) {
        const [dx, dz] = [plane.a / steep, plane.b / steep],
          off = (y1 - plane.c) / steep,
          halves = splitByLine(left, [dx * off, dz * off], [dx * off + dz, dz * off - dx]),
          isUnder = half => half && heightOn(plane, ...middleOf(half)) < y1;
        [here, left] = isUnder(halves.left) ? [halves.left, halves.right] : [halves.right, halves.left];
      }
      if (here) add({ points: here, y0: y1 - (top - low) / bands - roof.thick, y1: y1 - ((top - low) / bands) * 0.3, floor: true });
    }
  }
}
