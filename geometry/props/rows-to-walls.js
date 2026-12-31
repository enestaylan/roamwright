/**
 * The floor of rising rows carried on to the walls of the room they stand in: beside their ends level by level, straight or bent as they are, and level behind the
 * last. Without it the rows are a block that stands free, and whoever steps off its aisle falls into the slot beside it. Where a door lies beside them the way
 * from it to the front stays down, and a rail runs along what looks down on it.
 *
 * ```js
 * import { rowsToWalls, wallFloor } from 'roamwright/geometry/props/rows-to-walls.js';
 *
 * const rows = { wide: 10, rows: 8, deep: 0.95, rise: 0.3, aisles: [[-1, 2.2], [1, 2.2]] },
 *   walls = [[[-6.2, 2], [6.2, 2], [6.2, -9], [-6.2, -9]]]; // the room, in the frame of the rows
 * const { terraces, edges, heightAt } = rowsToWalls(rows, { walls }); // as numbers alone
 * wallFloor(into, { ...rows, walls, open: [2.4, 0] }); // on the left a door lies 2 m behind the first row's front
 * ```
 *
 * @level part
 * @need the floor beside and behind raised rows, up to the walls of any room, with a rail where a way stays open below
 * @module
 */
import { insidePolygon } from '../../math/plane/polygon.js';
import { cleanOutline, cutBy, splitByLine } from '../../math/plane/polygon-cut.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { within } from './craft.js';
import { rowCuts, rowsPlan } from './raised-rows.js';
import { writeShared } from './shared-corners.js';
import { metalBench } from './sheet-metal.js';

const DROP = 0.4, // metres of a drop from which a rail stands before it
  BESIDE_DOOR = 0.3, // metres of floor past a door's jamb
  PIECE = 0.9, // metres of a bent level laid as one flat piece
  MOST = Math.PI * 0.49, // how far round a bent level goes on
  ON_EDGE = 1e-3, // metres
  POSTS = 1.2, // metres from one post of a rail to the next, about
  THICK = 0.04,
  INSET = 0.05, // metres of a rail within the edge it guards
  BARS = [0.36, 0.66]; // how high its lower bars run, shares of the hand

const reachOf = (walls, axis, sign) => Math.max(0, ...walls.flat().map(point => point[axis] * sign));

/**
 * Where that floor lies, as numbers alone: a walker's floor and the drawn one are worked out from the same.
 *
 * @param {object} told The rows, as `raisedRows` takes them.
 * @param {object} room
 * @param {number[][][]} room.walls The room's floor as convex outlines of `[x, z]`, in the frame of the rows.
 * @param {number[]} [room.open=[0, 0]] How far back from the first row's front the floor beside the left and the right end stays down, metres; whole rows are left out, and with more than their depth what lies behind that end too.
 * @param {boolean} [room.behind=true] Whether it goes on behind the last row. False where a door lies there, and then nothing is laid beside the rows either.
 * @returns {{ terraces: { points: number[][], high: number, low: number, near: number[][] }[], edges: number[][][], heightAt: (x: number, z: number) => number }}
 *   Its convex pieces with their height, that of what lies before them and the line their front stands on; the lines `[x, y, z]` along each drop, on the floor above it; the floor's height over the rows and beside them.
 */
export function rowsToWalls(told, { walls, open = [0, 0], behind = true }) {
  const { rows = 8, deep = 0.95, rise = 0.3, base = 0, radius = 0, wide = 10, steps = 2 } = told,
    plan = rowsPlan(told),
    { place, ways } = plan,
    long = rows * deep,
    top = base + (rows - 1) * rise,
    half = wide / 2,
    outlines = walls.map(cleanOutline),
    // whole rows stay down, and all of them where one comes in behind
    down = open.map(far => (behind ? Math.min(rows, Math.ceil(far / deep - 1e-6)) : rows)),
    isPast = open.map(far => !behind || far > long + 1e-6),
    isWay = [-1, 1].map(side => ways.some(way => (side < 0 ? way.from <= -1 : way.to >= 1))),
    shareOf = angle => (angle * radius) / half,
    // the shares from an end of the rows to beyond the walls
    outward = side => {
      const far = reachOf(outlines, 0, side) + 0.5;
      if (!radius) return far > half ? [1, far / half] : [];
      const first = half / radius,
        last = Math.max(first, Math.asin(Math.min(1, far / radius)) || 0, first + 0.01),
        end = Math.min(MOST, last),
        many = Math.max(1, Math.ceil(((end - first) * (radius + long)) / PIECE));
      return Array.from({ length: many + 1 }, (_, i) => shareOf(first + ((end - first) * i) / many));
    },
    shares = [-1, 1].map(outward),
    terraces = [],
    edges = [],
    // a piece from share to share and reach to reach, as much of it as lies in the room
    lay = (from, to, near, far, high, low) => {
      if (high <= 0) return;
      const front = [place(near, from), place(near, to)],
        piece = cleanOutline([...front, place(far, to), place(far, from)]);
      for (const outline of outlines) {
        const { inside } = cutBy(piece, outline);
        if (inside) terraces.push({ points: inside, high, low, near: front });
      }
    };
  for (const [i, side] of [-1, 1].entries())
    for (let k = 1; k < shares[i].length; k++) {
      const [from, to] = side < 0 ? [-shares[i][k], -shares[i][k - 1]] : [shares[i][k - 1], shares[i][k]];
      let low = 0;
      for (let row = down[i]; row < rows; row++) {
        const many = isWay[i] && row < rows - 1 ? steps : 1;
        for (let step = 0; step < many; step++) {
          const high = base + (row + step / many) * rise;
          lay(from, to, (row + step / many) * deep, (row + (step + 1) / many) * deep, high, low);
          low = high;
        }
      }
      if (!isPast[i]) lay(from, to, long, long + reachOf(outlines, 1, -1) + half, top, low);
    }
  if (behind) {
    const cuts = rowCuts(told, rows - 1);
    for (let k = 1; k < cuts.length; k++) lay(cuts[k - 1], cuts[k], long, long + reachOf(outlines, 1, -1) + half, top, top);
  }
  // what looks down on a way that stays open: beside the ends, behind the last row, and where the floor begins again
  const nose = reach => Math.min(top, base + (reach / deep) * rise),
    first = Math.max(0, Math.ceil((DROP - base) / (rise || 1) - 1e-6)) * deep;
  for (const [i, side] of [-1, 1].entries()) {
    const last = down[i] * deep;
    if (last <= first) continue;
    const line = [first, ...(long - deep > first && long - deep < last ? [long - deep] : []), last];
    if (behind && isPast[i]) line.push(wallBehind(side));
    edges.push(line.map(reach => [reach, side]));
  }
  // how far back an end's line runs before it meets the wall
  function wallBehind(side) {
    let reach = long;
    for (; reach < long + 30; reach += 0.02) {
      const [x, z] = place(reach, side * (1 - 1e-6));
      if (!outlines.some(outline => insidePolygon(outline, x, z))) break;
    }
    return reach;
  }
  const at = ([reach, share]) => {
    const [x, z] = place(reach, share);
    return [x, nose(reach), z];
  };
  let lines = edges.map(line => line.map(at));
  if (!behind && top > DROP) {
    const back = rowCuts(told, rows - 1).map(share => at([long, share]));
    lines = lines.length === 2 ? [[...lines[0].slice(0, -1), ...back, ...lines[1].slice(0, -1).reverse()]] : [...lines, back];
  }
  for (const { high, low, near, points } of terraces) {
    if (high - low <= DROP) continue;
    const stretch = alongLine(points, near);
    if (stretch) lines.push(stretch.map(([x, z]) => [x, high, z]));
  }
  return {
    terraces,
    edges: joinedLines(lines),
    heightAt: (x, z) => {
      const reach = radius ? Math.hypot(x, radius - z) - radius : -z,
        share = (radius ? Math.atan2(x, radius - z) / (half / radius) : x / half) || 0,
        i = share < 0 ? 0 : 1;
      if (reach >= long) return (Math.abs(share) > 1 ? isPast[i] : !behind) ? 0 : top;
      if (Math.abs(share) <= 1) return plan.heightAt(x, z);
      const row = Math.floor(reach / deep);
      if (row < down[i] || row < 0) return 0;
      const up = isWay[i] && row < rows - 1 ? Math.floor((reach / deep - row) * steps) / steps : 0;
      return base + (row + up) * rise;
    },
  };
}

/**
 * Which ways round the rows stay down for the doors of their room: from one beside them to the front, from one behind them on both sides.
 *
 * @param {object} told The rows, as `raisedRows` takes them.
 * @param {number} [told.wide=10] Metres of the first row. @param {number} [told.rows=8] How many there are.
 * @param {number} [told.deep=0.95] Metres from one to the next. @param {number} [told.base=0] How high the first lies, metres.
 * @param {number} [told.radius=0] Metres to the middle they are bent round; 0 for straight.
 * @param {{ x: number, z: number, wide: number, across: boolean }[]} doors In the frame of the rows; `across` in a wall that runs along them.
 * @returns {{ open: number[], behind: boolean }} As {@link rowsToWalls} takes them.
 */
export function waysRound({ wide = 10, rows = 8, deep = 0.95, base = 0, radius = 0 }, doors) {
  const open = [0, 0],
    endOf = side => Math.abs(rowsPlan({ wide, rows, deep, radius }).place(rows * deep, side * 2 - 1)[0]);
  let behind = true;
  for (const { x, z, wide: broad, across } of doors) {
    const reach = radius ? Math.hypot(x, radius - z) - radius : -z,
      far = reach + (across ? 0 : broad / 2) + BESIDE_DOOR,
      isBeside = Math.abs(x) > wide / 2 - 0.1;
    if (across && !isBeside && reach < rows * deep) continue; // it lies before them
    if (far <= (base ? 0 : deep)) continue; // the first row is the floor itself
    const side = x < 0 ? 0 : 1,
      isPast = across || reach - broad / 2 > rows * deep;
    // one behind the rows needs a way round them, one behind an end only that past this end
    if (isPast && Math.abs(x) - (across ? broad / 2 : 0) < endOf(side)) behind = false;
    else if (isPast) open[side] = Infinity;
    else if (isBeside) open[side] = Math.max(open[side], far);
  }
  return { open, behind };
}

// The stretch of an outline that lies on a line, from the line's first end on; null where none does.
function alongLine(points, [a, b]) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
    [dx, dz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long],
    on = points
      .filter(([x, z]) => Math.abs((x - a[0]) * dz - (z - a[1]) * dx) < ON_EDGE)
      .map(([x, z]) => (x - a[0]) * dx + (z - a[1]) * dz),
    [from, to] = [Math.min(...on), Math.max(...on)];
  return on.length > 1 && to - from > ON_EDGE ? [from, to].map(share => [a[0] + dx * share, a[1] + dz * share]) : null;
}

// Lines that meet as one.
function joinedLines(lines) {
  const list = lines.map(line => [...line]),
    meets = (p, q) => Math.hypot(p[0] - q[0], p[2] - q[2]) < 0.01 && Math.abs(p[1] - q[1]) < DROP;
  for (let i = 0; i < list.length; i++)
    for (let k = 0; k < list.length; k++) {
      if (i === k) continue;
      const next = [list[k], [...list[k]].reverse()].find(line => meets(list[i].at(-1), line[0])),
        before = !next && [list[k], [...list[k]].reverse()].find(line => meets(line.at(-1), list[i][0]));
      if (!next && !before) continue;
      list[i] = next ? [...list[i], ...next.slice(1)] : [...before, ...list[i].slice(1)];
      list.splice(k, 1);
      if (k < i) i--;
      k = -1;
    }
  return list;
}

// A rail's line a little back from the drop it guards, on the side the floor is: to the left of a line that runs with the drop on its right.
function inset(line, floorIs) {
  return line.map(([x, y, z], i) => {
    const [[px, , pz], [qx, , qz]] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]],
      long = Math.hypot(qx - px, qz - pz) || 1,
      [ox, oz] = [(-(qz - pz) / long) * INSET, ((qx - px) / long) * INSET],
      sign = floorIs(x + ox * 2, z + oz * 2, y) ? 1 : -1;
    return [x + ox * sign, y, z + oz * sign];
  });
}

// Flat pieces, each as a fan of triangles.
function fans(builder, pieces, color) {
  const corners = [],
    triangles = [];
  for (const piece of pieces) {
    const first = corners.length;
    corners.push(...piece);
    for (let i = 2; i < piece.length; i++) triangles.push(first, first + i - 1, first + i);
  }
  if (corners.length) writeShared(builder, corners, triangles, color);
}

/** That floor, and its rails. Joints: `bars`, what of the rails stops a walker, each with its middle, its half sizes `hx` and `hz`, its turn `rot` and what it is between, `foot` and `top`; `terraces` as {@link rowsToWalls} tells them. */
export const wallFloor = definePart(
  'wallFloor',
  {
    wide: [10, 0.5, 200, 'm'],
    rows: [8, 1, 120],
    deep: [0.95, 0.3, 6, 'm'],
    rise: [0.3, 0, 2, 'm'],
    base: [0, 0, 20, 'm'],
    radius: [0, 0, 400, 'm'],
    aisles: [[]],
    steps: [2, 1, 6],
    walls: [[]], // the room's floor, convex outlines of `[x, z]` in the frame of the rows
    open: [[0, 0]], // metres from the first row's front that stay down beside the left and the right end
    behind: [true], // whether it goes on behind the last row
    nosing: [0.04, 0, 0.3, 'm'],
    hand: [0.95, 0.4, 1.4, 'm'], // how high its rails are
    rail: [0x3a3d40],
    floor: [0x8d8a84],
    riser: [null], // the colour of what stands up; null, the floor's
    edge: [0x3a3835],
  },
  (into, own) => {
    const { nosing, hand, rail, floor, riser, edge, detail } = own,
      { terraces, edges, heightAt } = rowsToWalls(own, own),
      isFloor = (x, z, y) => Math.abs(heightAt(x, z) - y) < own.rise + 0.01 && heightAt(x, z) > 0,
      bars = [];
    within(into, 'stone', own, builder => {
      const list = [[], [], []],
        put = (which, corners) => list[which].push(corners);
      for (const { points, high, low, near } of terraces) {
        const [a, b] = near,
          long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
          // towards the front
          [fx, fz] = [-(b[1] - a[1]) / long, (b[0] - a[0]) / long],
          strip = !detail && nosing && high > low ? nosing : 0,
          [p, q] = [a, b].map(([x, z]) => [x - fx * strip, z - fz * strip]),
          { left: rest, right: lip } = strip ? splitByLine(points, p, q) : { left: points, right: null },
          flat = piece => piece.map(([x, z]) => [x, high, z, 0, 1, 0, 1]);
        if (rest) put(0, flat(rest));
        if (lip) put(1, flat(lip));
        const front = high > low && alongLine(points, near);
        if (front) {
          const [[ax, az], [bx, bz]] = front;
          put(2, [[ax, low, az, fx, 0, fz, 0.8], [bx, low, bz, fx, 0, fz, 0.8], [bx, high, bz, fx, 0, fz, 0.92], [ax, high, az, fx, 0, fz, 0.92]]); // prettier-ignore
        }
      }
      for (const [i, colour] of [floor, edge, riser ?? floor].entries()) fans(builder, list[i], C(colour));
    });
    if (edges.length)
      within(into, 'iron', own, builder => {
        const { tube } = metalBench(builder, own, rail);
        for (const line of edges.map(each => inset(each, isFloor))) {
          const up = share => line.map(([x, y, z]) => [x, y + hand * share, z]);
          tube(up(1), { thick: THICK });
          for (const share of detail > 1 ? [] : BARS) tube(up(share), { thick: THICK * 0.5 });
          for (const [i, to] of line.slice(1).entries()) {
            const from = line[i],
              long = Math.hypot(to[0] - from[0], to[2] - from[2]),
              many = Math.max(1, Math.round(long / POSTS));
            if (long < 0.02) continue;
            for (let k = i ? 1 : 0; k <= many; k++) {
              const [x, y, z] = from.map((value, axis) => value + ((to[axis] - value) * k) / many);
              tube([[x, y - 0.02, z], [x, y + hand, z]], { thick: THICK * 0.8 }); // prettier-ignore
            }
            bars.push({
              ...{
                x: (from[0] + to[0]) / 2,
                z: (from[2] + to[2]) / 2,
                hx: long / 2,
                hz: THICK,
                rot: Math.atan2(from[2] - to[2], to[0] - from[0]),
              },
              ...{ foot: 0, top: Math.max(from[1], to[1]) + hand },
            });
          }
        }
      });
    return { bars, terraces };
  },
);
