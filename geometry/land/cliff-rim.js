/**
 * The rim of a cliff, traced and surveyed on a land's sheet: a column every few metres along it, each with the way out of the rock,
 * where the land's own wall begins and ends there, and how far a face may be laid. For `geometry/land/cliff-faces.js`. Plain
 * arithmetic, the same on a page and in a worker.
 *
 * @level place
 * @module
 */

import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { gridTriangleHeight } from './grid-sample.js';

/** Where a face is laid on a rim, in metres unless said. */
export const CLIFF_RIM_SHAPE = Object.freeze({
  /** Where the land drops at least so far across the rim, wholly from the second figure. */
  least: [9, 16],
  /** Over how many metres of the rim a face gives way to the land's own mesh where it ends. */
  gives: 22,
  /** The land is no wall where it falls less than this to a metre, on its top and at its foot, and neither is looked for further
   *  from the rim than `widest`. */
  level: [0.95, 1.1],
  widest: 72,
  /** The way out of the rock is square to the rim over so many metres to either side. */
  square: 24,
});

const STEP = 2.5, // metres from one reading of the land to the next, going out from the rim
  SLOPES_ON = 0.12, // the land over a wall is its top where it rises less than this share as steeply, though a hill goes on up from it
  ACROSS = 130, // metres of a cliff's top looked over for its other side,
  OVERLAP = 9, // metres the faces of its two sides reach over one another on a narrow top,
  FALLS_OFF = 5; // where the land lies so many metres lower, and 0.35 of a metre more for each metre further in

/**
 * @typedef {object} RimPoint
 * @property {number} x - Its place on the rim as it is worn.
 * @property {number} z - The other way.
 * @property {number} nx - The way out of the rock there.
 * @property {number} nz - The other way.
 * @property {number} along - Metres round the rim.
 * @property {number} reachOut - How far out a column may go before it meets its neighbours, and `reachIn` how far in.
 * @property {number} reachIn - See `reachOut`.
 * @property {number} half - How far in the top is this side's own: half of it and a little more where it is narrow.
 * @property {number} laid - How far a face is laid there, 0 to 1.
 * @property {number} inner - Metres in from the rim to where the land's top is level.
 * @property {number} outer - And out to where its wall ends.
 * @property {number} top - The land's height at the one.
 * @property {number} foot - And at the other.
 * @property {number} apron - Metres over its foot at which the land lies where a face comes down to it.
 */

// What a list that runs round holds at `i` and `over` places to either side: the least, the most or the mean.
function around(list, i, over, take) {
  const count = list.length;
  let least = Infinity,
    most = -Infinity,
    sum = 0;
  for (let k = -over; k <= over; k++) {
    const value = list[(((i + k) % count) + count) % count];
    least = Math.min(least, value);
    most = Math.max(most, value);
    sum += value;
  }
  return take === 'least' ? least : take === 'most' ? most : sum / (2 * over + 1);
}
/** A list that runs round, each value the least, most or mean (`take`) of those up to `over` places away. */
export const roundList = (list, over, take) => list.map((_, i) => around(list, i, over, take));

// The outline with a point every few metres, moved onto the line where the worn distance is nought, and made even.
function wornLine({ outline, distance }) {
  let line = [];
  outline.forEach(([ax, az], i) => {
    const [bx, bz] = outline[(i + 1) % outline.length],
      count = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 4));
    for (let k = 0; k < count; k++) line.push([lerp(ax, bx, k / count), lerp(az, bz, k / count)]);
  });
  for (const point of line)
    for (let turn = 0; turn < 5; turn++) {
      const here = distance(point[0], point[1]),
        gx = (distance(point[0] + 2, point[1]) - distance(point[0] - 2, point[1])) / 4,
        gz = (distance(point[0], point[1] + 2) - distance(point[0], point[1] - 2)) / 4,
        steep = Math.max(gx * gx + gz * gz, 0.2);
      point[0] -= (here * gx) / steep;
      point[1] -= (here * gz) / steep;
    }
  for (let turn = 0; turn < 3; turn++)
    line = line.map(([x, z], i) => {
      const before = line.at(i - 1),
        after = line[(i + 1) % line.length];
      return [(before[0] + 2 * x + after[0]) / 4, (before[1] + 2 * z + after[1]) / 4];
    });
  return line;
}

/**
 * The rim of a cliff as it is worn.
 * @param {{ outline: [number, number][], distance: (x: number, z: number) => number }} cliff - The closed line of its edge as mapped,
 *   and metres within the edge as it is worn, negative outside.
 * @param {number} step - Metres from point to point.
 * @param {Partial<typeof CLIFF_RIM_SHAPE>} [shape] - Changes to {@link CLIFF_RIM_SHAPE} (`square`).
 * @returns {{ points: RimPoint[], turned: boolean }} Its points in order (not surveyed yet), and whether the rock lies to the other
 *   side of the line than it does of one that runs clockwise on a map.
 */
export function traceRim(cliff, step, { square = CLIFF_RIM_SHAPE.square } = {}) {
  const line = wornLine(cliff),
    runs = [0];
  line.forEach(([x, z], i) => {
    const next = line[(i + 1) % line.length];
    runs.push(runs[i] + Math.hypot(next[0] - x, next[1] - z));
  });
  const long = runs.at(-1),
    count = Math.max(8, Math.round(long / step)),
    points = [];
  for (let i = 0, k = 0; i < count; i++) {
    const along = (i / count) * long;
    while (runs[k + 1] < along) k++;
    const part = (along - runs[k]) / (runs[k + 1] - runs[k] || 1),
      [ax, az] = line[k],
      [bx, bz] = line[(k + 1) % line.length];
    points.push({ x: lerp(ax, bx, part), z: lerp(az, bz, part), along, nx: 0, nz: 0 });
  }
  const over = Math.max(1, Math.round(square / step)),
    { distance } = cliff;
  let within = 0;
  points.forEach((point, i) => {
    const before = points.at(i - over),
      after = points[(i + over) % count],
      size = Math.hypot(after.x - before.x, after.z - before.z) || 1,
      nx = (after.z - before.z) / size,
      nz = (before.x - after.x) / size;
    Object.assign(point, { nx, nz });
    within += Math.sign(distance(point.x - nx * 4, point.z - nz * 4) - distance(point.x + nx * 4, point.z + nz * 4));
  });
  const turned = within < 0;
  if (turned) for (const point of points) Object.assign(point, { nx: -point.nx, nz: -point.nz });
  const beside = Math.max(1, Math.round(8 / step));
  points.forEach((point, i) => {
    const before = points.at(i - beside),
      after = points[(i + beside) % count],
      dx = after.x - before.x,
      dz = after.z - before.z,
      opens = ((after.nx - before.nx) * dx + (after.nz - before.nz) * dz) / (dx * dx + dz * dz || 1); // turns to a metre, positive round a spur
    point.reachOut = opens < -1e-3 ? -0.9 / opens : Infinity;
    point.reachIn = opens > 1e-3 ? 0.9 / opens : Infinity;
  });
  return { points, turned };
}

/**
 * Surveys a traced rim on the land's sheet: gives each point its `laid`, `inner`, `outer`, `top`, `foot`, `half` and `apron`.
 * @param {{ points: RimPoint[] }} rim - From {@link traceRim}.
 * @param {number} step - Metres from point to point.
 * @param {object} land
 * @param {{ x0: number, z0: number, spacing: number, stride: number, heights: Float32Array }} land.sheet - The land's baked sheet.
 * @param {(x: number, z: number) => number} land.free - How far a place may be changed, 0 to 1.
 * @param {number} land.lands - The share of the land's wall, out from the rim, at which a face comes down.
 * @param {Partial<typeof CLIFF_RIM_SHAPE>} [shape] - Changes to {@link CLIFF_RIM_SHAPE}.
 * @returns {void}
 */
export function surveyRim({ points }, step, { sheet, free, lands }, shape = {}) {
  const form = { ...CLIFF_RIM_SHAPE, ...shape },
    { x0, z0, spacing, stride, heights } = sheet,
    height = (x, z) => gridTriangleHeight(sheet, heights, x, z),
    on = ({ x, z, nx, nz }, metres) => height(x + nx * metres, z + nz * metres),
    edge = 4 * spacing, // another mesh draws the land beyond the sheet
    inSheet = ({ x, z }) =>
      x > x0 + edge && z > z0 + edge && x < x0 + (stride - 1) * spacing - edge && z < z0 + (heights.length / stride - 1) * spacing - edge;
  // Metres from the rim to where the land has grown level: `way` -1 into the rock and 1 out of it.
  function toLevel(point, way) {
    const gentle = form.level[way < 0 ? 0 : 1] * STEP;
    let before = on(point, 0),
      steepest = 0,
      at = 0,
      level = 0;
    while (at < form.widest && level < 3) {
      at += STEP;
      const here = on(point, at * way),
        falls = (before - here) * way;
      if (way > 0 && falls < -1) return at - STEP; // the land rises again: the foot of another wall
      steepest = Math.max(steepest, falls);
      level = falls < Math.max(gentle, way < 0 ? SLOPES_ON * steepest : 0) ? level + 1 : 0;
      before = here;
    }
    return at - STEP * level;
  }
  const near = Math.max(1, Math.round(7 / step)),
    ends = Math.max(1, Math.round(form.gives / 2 / step));
  let laid = points.map(point => {
    point.inner = toLevel(point, -1);
    point.outer = toLevel(point, 1);
    const top = on(point, -point.inner - 2),
      foot = on(point, point.outer + 1),
      whole = Math.max(point.inner, point.outer) < form.widest - 6 && inSheet(point),
      clear = on(point, -point.inner - 10) > top - 7; // another cliff does not go down behind it at once
    return whole && clear ? sstep(form.least[0], form.least[1], top - foot) : 0;
  });
  laid = roundList(laid, near, 'most'); // one odd place in a wall does not break its face
  laid = laid.map((share, i) => {
    const { x, z, nx, nz } = points[i];
    return share * Math.min(free(x, z), free(x - nx * 9, z - nz * 9), free(x + nx * 4, z + nz * 4));
  });
  laid = roundList(laid, ends + near, 'least'); // it begins to give way before the place that may have none
  laid = roundList(laid, ends, 'mean');
  const own = points.map(point => point.outer);
  // the wall's width holds all the land's own steps near it, and does not jump with them
  const width = side =>
      roundList(
        roundList(
          points.map(point => point[side]),
          near,
          'most',
        ),
        near,
        'mean',
      ),
    inner = width('inner'),
    outer = width('outer');
  points.forEach((point, i) => Object.assign(point, { laid: clamp(laid[i], 0, 1), inner: inner[i], outer: outer[i] }));
  const tops = roundList(
      points.map(point => on(point, -point.inner - 3)),
      1,
      'mean',
    ),
    feet = roundList(
      points.map((point, i) => Math.min(on(point, own[i] + 1), on(point, point.outer + 1))), // no foot on the wall of the next cliff
      1,
      'mean',
    );
  points.forEach((point, i) => Object.assign(point, { top: tops[i], foot: feet[i] }));
  // in a cleft each face stays on its own side of it
  const sides = points.map((point, i) => (on(point, own[i] + 9) > on(point, own[i] + 1) + 5 ? own[i] + 2 : Infinity));
  points.forEach((point, i) => (point.reachOut = Math.min(point.reachOut, around(sides, i, near, 'least'))));
  // a narrow top is shared with the face of its other side: neither runs over the brow of the other
  const halves = points.map(point => {
    const from = point.inner + 3;
    for (let at = from; at < from + ACROSS; at += STEP)
      if (on(point, -at) < point.top - FALLS_OFF - 0.35 * (at - from))
        return Math.max(from, Math.min((from + at) / 2 + OVERLAP, at - OVERLAP));
    return from + ACROSS;
  });
  roundList(roundList(halves, near, 'least'), near, 'mean').forEach((half, i) => {
    points[i].half = half;
  });
  const aprons = points.map(point =>
      clamp(on(point, lands * point.outer + 4) - point.foot + 1, 0, 0.24 * Math.max(0, point.top - point.foot)),
    ),
    raised = roundList(roundList(aprons, near, 'most'), 2 * near, 'mean');
  points.forEach((point, i) => (point.apron = raised[i]));
}
