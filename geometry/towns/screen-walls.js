/**
 * Walls of moving light as shapes: a screen follows any line on the ground plan, so it lies flat on a front, bends with it, folds round a
 * corner or closes round a drum; it can be one picture or a wall of boards, have windows left free in it, stand before the wall on
 * a frame of steel. What it shows is `rendering/light/screens.js`'s. Worker-safe.
 *
 * ```js
 * import { arcLine, buildScreens } from 'roamwright/geometry/towns/screen-walls.js';
 *
 * const { panels, face } = buildScreens([
 *   { line: [[0, 0], [14, 0]], up: [5, 13] }, // flat, looking to +z
 *   { line: [[20, -8], [20, 0], [34, 0]], up: [5, 18] }, // folded round a corner
 *   { line: arcLine([50, 0], 9, 0.2, Math.PI - 0.2), up: [10, 40], holes: { size: 1.7, apart: [5, 6] } }, // round a drum
 *   { line: [[60, 0], [100, 0]], up: [4.5, 17], cells: [4, 2] }, // eight boards
 * ]);
 * panels.length; // 11
 * face.index.length / 3; // its triangles
 * ```
 *
 * @level part
 * @need a wall of moving light on a front, round a corner or round a drum
 * @module
 */

import { along, wayThrough } from '../../math/plane/ways.js';
import { SIDE, SURFACE, wallFrame } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';

const SEEN_BENT = 1.1; // radians: how far a line may turn altogether and still be read from one place
const SMOOTH = 0.5; // radians: a line that turns less than this between two pieces is one that bends, not one that is folded
const MOST_SIDES = 3; // of a folded screen that have a picture composed for them
const NARROW = 0.45; // of a screen's height: a narrower stretch between two folds has no picture of its own
const LIGHT_PIECE = 11; // metres: a wider screen lights what is round it as several
const STEEL = C(0x2a2c2e),
  POSTS = C(0x4a4d50);
const LATTICE_STEP = 3.2; // metres between the posts of an open frame

/**
 * One screen, or one wall of boards alike.
 * @typedef {object} ScreenRow
 * @property {number[][]} line Where it stands on the ground plan, `[x, z]` in metres, from its left to its right as who looks at it has it
 *   (as the sides of a house's outline run).
 * @property {number[]} [span] `[from, to]`, the metres of that line it covers, so that several share one front; a number less than 0 counts from its end. All of it if not given.
 * @property {number[]} up `[foot, top]`, metres over the ground.
 * @property {number} [y=0] The ground's height there.
 * @property {number} [out=0.4] How far it stands before that line; more than the cornice and the sills of the wall behind it do, or they show through.
 * @property {number[]} [cells] `[columns, rows]` it is divided in, each a picture of its own; one if not given.
 * @property {number} [gap=0.3] Metres between two of those.
 * @property {number} [rim=0.16] How broad the dark rim round each is.
 * @property {{ size: number, apart: number[] }} [holes] Square windows left free in it: `size` a side, and `[along, up]` from one to the next, metres.
 * @property {ScreenShow} [show] What it shows; by `rendering/light/screens.js`.
 * @property {number} [lattice] Where given, it stands on an open frame of steel that begins at this height over the ground.
 */

/**
 * What a screen shows; whatever is left out it settles for itself.
 * @typedef {object} ScreenShow
 * @property {readonly string[]} [shots] The kinds of picture it may show, of `SCREEN_SHOTS`; all of them if not given.
 * @property {number} [hold=8] Seconds each is held before the next; 0 for a poster that stays.
 * @property {number} [colours] Which set of `SCREEN_PALETTES` or of those given; a new one each time if not given.
 * @property {number[]} [words] `[first, how many]` of the names given are its own; one that no other has as long as there are enough, and in time the next, if not given.
 * @property {number[]} [room] `[from, to]`, shares of its breadth, where names and people stand, for one whose rest is hidden from where it is mostly seen; its
 *   {@link ScreenPanel} `flat` if not given.
 * @property {number} [run=0] Metres a second at which letters run along it, instead of pictures.
 * @property {number} [bright=1] How bright it is beside the others.
 * @property {number} [pitch=0.01] Metres from one of its lamps to the next, seen from near by.
 * @property {number} [seed] Its chance.
 */

/**
 * One picture's place.
 * @typedef {object} ScreenPanel
 * @property {ScreenRow} row What it was told by.
 * @property {number} cell Its number among the row's.
 * @property {number} width Metres along its line.
 * @property {number} height Metres.
 * @property {number[]} flat `[from, to]`, metres along it: the longest stretch that one sees from one place, not folded round a corner nor bent out of sight.
 * @property {Array<{ from: number, to: number, until: number, bent?: boolean }>} stages Its sides, three at most, from its left: each seen whole from one place
 *   between `from` and `to`, metres along it, where names and people are set anew, on what reaches to `until`; `bent` is one that
 *   bulges beside flat ones: from most places half of it is out of sight, so it bears no name.
 * @property {number} times How often the picture comes one beside the other, so that one round a drum is whole from every side; 1 on all others.
 */

/**
 * A line on the ground plan round a middle, for a screen on a drum or a bowed front; its outside looks away from the middle.
 *
 * @param {number[]} middle `[x, z]`, metres.
 * @param {number} radius Metres.
 * @param {number} from Where it begins, radians: 0 to the east, a quarter turn to the south (+z).
 * @param {number} to Where it ends; from the smaller to the greater angle runs clockwise on a map with the north up.
 * @param {number} [step=1.6] Metres from one point to the next, at most.
 * @returns {number[][]} The points, as {@link ScreenRow} wants them.
 */
export function arcLine([x, z], radius, from, to, step = 1.6) {
  const [first, last] = from > to ? [from, to] : [to, from],
    pieces = Math.max(2, Math.ceil(((first - last) * radius) / step));
  return Array.from({ length: pieces + 1 }, (_, i) => {
    const turn = first + ((last - first) * i) / pieces;
    return [x + Math.cos(turn) * radius, z + Math.sin(turn) * radius];
  });
}

// An open line moved outward, its corners where the moved pieces meet.
function movedOut(line, out) {
  const ways = line.slice(1).map((to, i) => {
      const long = Math.hypot(to[0] - line[i][0], to[1] - line[i][1]) || 1e-9;
      return [(to[0] - line[i][0]) / long, (to[1] - line[i][1]) / long];
    }),
    closed = line.length > 3 && Math.hypot(line[0][0] - line.at(-1)[0], line[0][1] - line.at(-1)[1]) < 0.01;
  return line.map(([x, z], i) => {
    const before = ways[i - 1] ?? (closed ? ways.at(-1) : ways[0]),
      after = ways[i] ?? (closed ? ways[0] : ways.at(-1)),
      sum = [-before[1] - after[1], before[0] + after[0]],
      share = out / Math.max(0.3, (1 + before[0] * after[0] + before[1] * after[1]) / 1);
    return [x + sum[0] * share, z + sum[1] * share];
  });
}

// The points of a line between two places on it, with metres along it.
function stretch(way, from, to) {
  const at = s => {
    const place = along(way, s, {});
    return { x: place.x, z: place.z, s };
  };
  return [
    at(from),
    ...way.pts.flatMap(([x, z], i) => (way.at[i] > from + 0.02 && way.at[i] < to - 0.02 ? [{ x, z, s: way.at[i] }] : [])),
    at(to),
  ];
}

const outOf = (a, b) => {
  const long = Math.hypot(b.x - a.x, b.z - a.z) || 1e-9;
  return [-(b.z - a.z) / long, (b.x - a.x) / long];
};

// The stretches of a screen each of which is read from one place: from fold to fold, and what bends far between two folds in equal parts.
function stagesOf(points, height) {
  const at = i => points[i].s - points[0].s,
    turns = points.map((point, i) => {
      if (!i || i + 1 === points.length) return 0;
      const [before, after] = [outOf(points[i - 1], point), outOf(point, points[i + 1])];
      return Math.acos(Math.min(1, before[0] * after[0] + before[1] * after[1]));
    }),
    folds = [0, ...turns.flatMap((turn, i) => (turn < SMOOTH ? [] : [i])), points.length - 1],
    stages = folds.slice(1).flatMap((last, k) => {
      const first = folds[k],
        bent = turns.slice(first + 1, last).reduce((sum, turn) => sum + turn, 0),
        parts = Math.max(1, Math.round(bent / SEEN_BENT)),
        long = (at(last) - at(first)) / parts;
      return Array.from({ length: parts }, (_, i) => ({ from: at(first) + long * i, to: at(first) + long * (i + 1), bent: bent > SMOOTH }));
    });
  if (folds.length === 2) return { stages: [{ ...stages[0], until: at(points.length - 1), bent: false }], times: stages.length };
  stages.forEach(stage => (stage.until = stage.to));
  // one too narrow for a picture of its own goes with its broader neighbour
  const breadth = stage => (stage ? stage.to - stage.from : -1),
    narrow = NARROW * Math.min(height, Math.max(...stages.map(breadth)));
  for (;;) {
    const least = stages.reduce((best, stage, i) => (breadth(stage) < breadth(stages[best]) ? i : best), 0);
    if (stages.length === 1 || (stages.length <= MOST_SIDES && breadth(stages[least]) >= narrow)) break;
    if (breadth(stages[least - 1]) >= breadth(stages[least + 1])) stages[least - 1].until = stages[least].until;
    stages.splice(least, 1);
  }
  if (stages.every(({ bent }) => bent)) stages.forEach(stage => (stage.bent = false));
  return { stages, times: 1 };
}

const longest = stages => stages.reduce((best, stage) => (stage.to - stage.from > best.to - best.from ? stage : best));

function layFace(face, points, [y0, y1], width, panel) {
  points.slice(1).forEach((to, i) => {
    const from = points[i],
      out = outOf(from, to),
      // where the line bends its light does not jump from piece to piece
      eased = other =>
        other && Math.acos(Math.min(1, other[0] * out[0] + other[1] * out[1])) < SMOOTH ? [other[0] + out[0], other[1] + out[1]] : out,
      left = eased(i ? outOf(points[i - 1], from) : null),
      right = eased(points[i + 2] ? outOf(to, points[i + 2]) : null),
      start = face.position.length / 3;
    for (const [point, normal] of [
      [from, left],
      [to, right],
    ]) {
      const long = Math.hypot(...normal);
      for (const y of [y0, y1]) {
        face.position.push(point.x, y, point.z);
        face.normal.push(normal[0] / long, 0, normal[1] / long);
        face.uv.push((point.s - points[0].s) / width, y === y0 ? 0 : 1);
        face.panel.push(panel);
      }
    }
    face.index.push(start, start + 2, start + 1, start + 1, start + 2, start + 3);
  });
}

function layFrame(faces, points, [y0, y1], { rim, deep }) {
  faces.use(SURFACE.metal, STEEL, 0.25, 0);
  points.slice(1).forEach((to, i) => {
    const from = points[i],
      { frame, length } = wallFrame([from.x, from.z], [to.x, to.z], 0),
      [left, right] = [i ? 0 : -rim, i + 2 < points.length ? length : length + rim];
    faces.place(frame);
    // a flat box behind the picture, with a rim that stands a hand before it; at a fold it ends short of the next side's picture, or its end would lie in that one's plane
    faces.slab([i ? 0.03 : left, i + 2 < points.length ? length - 0.03 : right], [y0 - rim, y1 + rim], [-deep, -0.03], SIDE.all);
    for (const [a, b] of [
      [y0 - rim, y0],
      [y1, y1 + rim],
    ])
      faces.slab([left, right], [a, b], [-0.03, 0.09], SIDE.noBack);
    if (!i) faces.slab([-rim, 0], [y0, y1], [-0.03, 0.09], SIDE.noBack);
    if (i + 2 === points.length) faces.slab([length, length + rim], [y0, y1], [-0.03, 0.09], SIDE.noBack);
  });
}

function layLattice(faces, points, foot, [, top], deep) {
  faces.use(SURFACE.metal, POSTS, 0.4, 0);
  points.slice(1).forEach((to, i) => {
    const { frame, length } = wallFrame([points[i].x, points[i].z], [to.x, to.z], 0),
      // at a corner it keeps behind the picture round it too, in whose plane its own posts would else stand
      [begin, end] = [i ? deep + 0.2 : 0, length - (i + 2 < points.length ? deep + 0.2 : 0)],
      wide = Math.max(1, Math.round((end - begin) / LATTICE_STEP)),
      high = Math.max(1, Math.round((top - foot) / LATTICE_STEP)),
      u = k => begin + ((end - begin) * k) / wide,
      v = k => foot + ((top - foot) * k) / high,
      [near, far] = [-deep - 0.1, -deep - 1.5];
    faces.place(frame);
    for (let k = 0; k <= wide; k++) for (const out of [near, far]) faces.bar([u(k), foot, out], [u(k), top, out], 0.07);
    for (let j = 0; j <= high; j++) {
      for (const out of [near, far]) faces.bar([begin, v(j), out], [end, v(j), out], 0.05);
      for (let k = 0; k <= wide; k++) faces.bar([u(k), v(j), near], [u(k), v(j), far], 0.04);
      if (j < high) for (let k = 0; k < wide; k++) faces.bar([u(k + (j % 2)), v(j), far], [u(k + 1 - (j % 2)), v(j + 1), far], 0.035);
    }
  });
}

/**
 * Builds screens.
 *
 * @param {readonly ScreenRow[]} rows The screens.
 * @param {object} [options]
 * @param {import('../builder/city-surface.js').CityFaces} [options.faces] Takes their rims, backs and open frames, for a material of
 *   `rendering/towns/city-material.js`; no frames are made without it.
 * @returns {{ panels: ScreenPanel[], face: { position: Float32Array, normal: Float32Array, uv: Float32Array, panel: Float32Array, index: Uint32Array },
 *   lights: Array<{ panel: number, middle: number[], along: number[], half: number, part: number[] }> }} `panels`: each picture's place;
 *   `face`: the pictures' faces, `uv` from 0 to 1 over each and `panel` its number; `lights`: the same as flat pieces, by which they light
 *   what is round them: the middle, the way along each (half its breadth long), half its height, and which part of the picture's breadth it shows.
 */
export function buildScreens(rows, { faces } = {}) {
  const panels = [],
    lights = [],
    face = { position: [], normal: [], uv: [], panel: [], index: [] };
  for (const row of rows) {
    const {
        line,
        span: [first, last] = [0, Infinity],
        up,
        y = 0,
        out = 0.4,
        cells: [columns, high] = [1, 1],
        gap = 0.3,
        rim = 0.16,
        lattice,
      } = row,
      way = wayThrough(movedOut(line, out)),
      begin = first < 0 ? Math.max(0, way.length + first) : first,
      end = last < 0 ? way.length + last : Math.min(last, way.length),
      wide = (end - begin - gap * (columns - 1)) / columns,
      tall = (up[1] - up[0] - gap * (high - 1)) / high;
    if (!(wide > 0.2 && tall > 0.1))
      throw new RangeError(
        `A screen of ${(end - begin).toFixed(1)} by ${(up[1] - up[0]).toFixed(1)} m has no room for ${columns} by ${high} pictures`,
      );
    for (let j = 0; j < high; j++)
      for (let i = 0; i < columns; i++) {
        const from = begin + i * (wide + gap),
          foot = y + up[0] + j * (tall + gap),
          span = [foot, foot + tall],
          points = stretch(way, from, from + wide),
          seen = stagesOf(points, tall),
          { from: left, to: right } = longest(seen.stages),
          panel = panels.push({ row, cell: j * columns + i, width: wide, height: tall, flat: [left, right], ...seen }) - 1;
        layFace(face, points, span, wide, panel);
        if (faces) layFrame(faces, points, span, { rim, deep: Math.min(0.3, out * 0.8) });
        const pieces = Math.max(1, Math.ceil(wide / LIGHT_PIECE), Math.min(6, points.length - 1));
        for (let k = 0; k < pieces; k++) {
          const a = along(way, from + (wide * k) / pieces, {}),
            [ax, az] = [a.x, a.z],
            b = along(way, from + (wide * (k + 1)) / pieces, {});
          lights.push({
            panel,
            middle: [(ax + b.x) / 2, foot + tall / 2, (az + b.z) / 2],
            along: [(b.x - ax) / 2, (b.z - az) / 2],
            half: tall / 2,
            part: [k / pieces, (k + 1) / pieces],
          });
        }
      }
    if (faces && lattice !== undefined) layLattice(faces, stretch(way, begin, end), y + lattice, [0, y + up[1]], Math.min(0.3, out * 0.8));
  }
  return {
    panels,
    lights,
    face: {
      position: new Float32Array(face.position),
      normal: new Float32Array(face.normal),
      uv: new Float32Array(face.uv),
      panel: new Float32Array(face.panel),
      index: new Uint32Array(face.index),
    },
  };
}
