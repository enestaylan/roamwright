/**
 * The shapes goods come in, each told once as an outline from foot to lid. From one outline are made the goods one could take in the hand, and the painted
 * front that stands for a whole row of them farther off (`rendering/props/goods-stock.js`), so that nothing changes its shape as one comes near.
 *
 * ```js
 * import { formShape, STOCK_FORMS } from 'roamwright/geometry/props/stock-forms.js';
 *
 * const { position, normal, paint, index } = formShape(STOCK_FORMS.bottle); // one metre wide, high and deep, its foot at the origin
 * ```
 *
 * @level matter
 * @need the shape of a tin, a jar, a bottle, a bag or a fruit as goods on a shelf have it, or one of my own
 * @module
 */

/** What a piece of an outline is covered with: the good's own stuff, its label, its lid. */
export const COVER = Object.freeze({ body: 0, label: 1, lid: 2 });

const { body, label, lid } = COVER;

/**
 * Forms by name. `line` goes from the foot (0) to the top (1): `[height, half width as a share of the half breadth, what covers it from here up]`; `round` is how the
 * good is cut across: 2 a circle, more a square with rounder or sharper corners, Infinity a box. `isHeaped` goods lie as they fall, each row over the gaps of the last.
 * `folds` is cloth that hangs: how many waves its broad faces go in and out by, deepest at the hem, and how deep they are, a share of its breadth.
 *
 * @type {Record<string, { line: number[][], round: number, isHeaped?: boolean, folds?: [number, number] }>}
 */
export const STOCK_FORMS = Object.freeze({
  carton: { round: Infinity, line: [[0, 1, label], [1, 1, label]] }, // prettier-ignore
  brick: { round: Infinity, line: [[0, 1, label], [0.86, 1, body], [1, 0.97, body]] }, // prettier-ignore
  tin: { round: 2, line: [[0, 0.95, lid], [0.035, 1, label], [0.955, 1, lid], [0.985, 0.98, lid], [1, 0.9, lid]] }, // prettier-ignore
  jar: { round: 2, line: [[0, 0.88, body], [0.05, 1, body], [0.13, 1, label], [0.62, 1, body], [0.72, 0.97, body], [0.8, 0.8, body], [0.81, 0.87, lid], [0.98, 0.87, lid], [1, 0.82, lid]] }, // prettier-ignore
  bottle: { round: 2, line: [[0, 0.88, body], [0.03, 1, body], [0.2, 1, label], [0.52, 1, body], [0.62, 0.92, body], [0.76, 0.42, body], [0.89, 0.36, body], [0.895, 0.44, lid], [1, 0.42, lid]] }, // prettier-ignore
  jug: { round: 4, line: [[0, 0.94, body], [0.04, 1, body], [0.14, 1, label], [0.66, 1, body], [0.76, 0.9, body], [0.86, 0.42, body], [0.865, 0.5, lid], [1, 0.46, lid]] }, // prettier-ignore
  tub: { round: 2, line: [[0, 0.8, label], [0.84, 0.96, lid], [0.86, 1, lid], [0.97, 1, lid], [1, 0.95, lid]] }, // prettier-ignore
  // open above: its `lid` is the dark one sees into
  mug: { round: 2, line: [[0, 0.86, label], [0.05, 0.96, label], [0.12, 1, label], [0.95, 1, label], [0.985, 0.98, label], [1, 0.9, lid]] }, // prettier-ignore
  tumbler: { round: 2, line: [[0, 0.72, label], [0.03, 0.76, label], [0.84, 0.98, label], [0.86, 1, lid], [0.93, 1, lid], [0.95, 0.88, lid], [1, 0.84, lid]] }, // prettier-ignore
  tray: { round: 7, line: [[0, 0.86, body], [0.35, 0.96, label], [0.96, 1, label], [1, 0.97, label]] }, // prettier-ignore
  bag: { round: 3.2, line: [[0, 0.9, label], [0.05, 0.98, label], [0.4, 1, label], [0.9, 0.95, label], [0.93, 0.97, body], [1, 0.98, body]] }, // prettier-ignore
  pack: { round: 6, line: [[0, 0.93, label], [0.06, 1, label], [0.94, 1, label], [1, 0.93, label]] }, // prettier-ignore
  book: { round: Infinity, line: [[0, 0.97, label], [1, 0.97, label]] }, // prettier-ignore
  // a binder, a pale sheet on its back that says what is in it
  file: { round: Infinity, line: [[0, 0.97, body], [0.46, 0.97, lid], [0.82, 0.97, body], [1, 0.97, body]] }, // prettier-ignore
  garment: { round: 5, folds: [2, 0.5], line: [[0, 1, label], [0.5, 0.94, label], [0.88, 0.97, label], [0.93, 0.86, label], [0.965, 0.6, label], [1, 0.2, label]] }, // prettier-ignore
  shoe: { round: 3, line: [[0, 0.98, lid], [0.16, 1, label], [0.4, 0.94, label], [0.7, 0.66, label], [1, 0.52, label]] }, // prettier-ignore
  ball: { round: 2, isHeaped: true, line: [[0, 0.12, label], [0.08, 0.54, label], [0.22, 0.83, label], [0.5, 1, label], [0.78, 0.83, label], [0.92, 0.54, label], [1, 0.1, body]] }, // prettier-ignore
  loaf: { round: 2.6, isHeaped: true, line: [[0, 0.8, label], [0.12, 0.96, label], [0.5, 1, label], [0.82, 0.86, label], [1, 0.3, label]] }, // prettier-ignore
  fish: { round: 2, isHeaped: true, line: [[0, 0.1, label], [0.05, 0.4, label], [0.14, 0.76, label], [0.32, 1, label], [0.55, 0.82, label], [0.75, 0.42, label], [0.86, 0.17, label], [0.9, 0.24, label], [1, 0.62, label]] }, // prettier-ignore
  head: { round: 2.4, isHeaped: true, line: [[0, 0.3, body], [0.2, 0.8, label], [0.55, 1, label], [0.85, 0.94, label], [1, 0.7, label]] }, // prettier-ignore
});

/**
 * Between which heights a form wears its label.
 *
 * @param {{ line: number[][] }} form
 * @returns {[number, number]} From and to, 0 at the foot, 1 at the top; all of it where it has none.
 */
export function labelSpan({ line }) {
  const worn = line.slice(0, -1).flatMap(([y, , cover], i) => (cover === label ? [y, line[i + 1][0]] : []));
  return worn.length ? [Math.min(...worn), Math.max(...worn)] : [0, 1];
}

/** Over how much of its round a good wears a label's breadth, radians: what a buyer reads at a glance. Its edges go on behind that. */
export const WORN_OVER = 0.62 * Math.PI;

/**
 * Where on its label's breadth a point of a good's front lies: round goods show it bent round them, flat ones all of it.
 *
 * @param {number} x Across the front, -1 at its left edge, 1 at its right.
 * @param {number} sharp 0 for a round good to 1 for a box, as `outlineTable` has it.
 * @returns {number} 0 to 1 within the label; past them its edge goes on.
 */
export const labelAcross = (x, sharp) => 0.5 + (Math.asin(Math.max(-1, Math.min(1, x))) / WORN_OVER) * (1 - sharp) + (x / 2) * sharp;

/** The forms in the order in which their outlines stand in the painter's table. */
export const FORM_NAMES = Object.freeze(Object.keys(STOCK_FORMS));

/** How many heights an outline is written down at for the painter. */
export const OUTLINE_STEPS = 64;

/**
 * An outline's half width and cover at a height.
 *
 * @param {number[][]} line Of a form.
 * @param {number} at 0 at the foot, 1 at the top.
 * @returns {[number, number]} The half width, and one of {@link COVER}.
 */
export function outlineAt(line, at) {
  let i = 0;
  while (i < line.length - 2 && line[i + 1][0] <= at) i++;
  const [[y0, w0, cover], [y1, w1]] = [line[i], line[i + 1]],
    share = y1 > y0 ? Math.min(1, Math.max(0, (at - y0) / (y1 - y0))) : 1;
  return [w0 + (w1 - w0) * share, cover];
}

/**
 * All outlines as one table for a shader: a row a form, a texel a height.
 *
 * @param {Record<string, { line: number[][], round: number }>} [forms]
 * @returns {{ data: Uint8Array, width: number, height: number }} Four bytes a texel: the half width; the cover, 0, 127 or 255; how sharp its corners are, 0 round to 255 a box; how far one row is set
 *   off from the next, 255 for goods that are heaped.
 */
export function outlineTable(forms = STOCK_FORMS) {
  const rows = Object.values(forms),
    data = new Uint8Array(OUTLINE_STEPS * rows.length * 4);
  rows.forEach(({ line, round, isHeaped }, row) => {
    for (let i = 0; i < OUTLINE_STEPS; i++) {
      const [half, cover] = outlineAt(line, (i + 0.5) / OUTLINE_STEPS);
      data.set(
        [Math.round(half * 255), Math.round(cover * 127.5), Math.round(255 * (1 - 2 / round)), isHeaped ? 255 : 0],
        (row * OUTLINE_STEPS + i) * 4,
      );
    }
  });
  return { data, width: OUTLINE_STEPS, height: rows.length };
}

// The way round cloth that hangs: as far from one corner to the next along its broad faces, x, as its waves need.
function foldedRound(round, [waves]) {
  const along = Math.ceil(waves * 7),
    side = Array.from({ length: along + 1 }, (_, i) => {
      const z = 1 - (2 * i) / along;
      return [(1 - Math.abs(z) ** round) ** (1 / round), z];
    });
  return [
    ...side,
    ...side
      .slice(0, -1)
      .toReversed()
      .map(([x, z]) => [-x, z]),
  ].map(([x, z]) => {
    const [nx, nz] = [Math.sign(x) * Math.abs(x) ** (round - 1), Math.sign(z) * Math.abs(z) ** (round - 1)],
      long = Math.hypot(nx, nz);
    return [x, z, nx / long, nz / long];
  });
}

// Lays a good's sides in waves, both alike as one cloth goes, and turns what they look at with them.
function fold({ position, normal }, [waves, deep]) {
  const turn = waves * Math.PI * 2;
  for (let i = 0; i < position.length; i += 3) {
    const fall = Math.max(0, 1 - position[i + 1] / 0.93), // from the shoulder to the hem
      far = (deep * fall) / 2,
      [x, z] = [position[i], position[i + 2]],
      phase = turn * z + 0.7;
    position[i] = x * (1 - deep * fall) + far * Math.sin(phase);
    // the slope of the wave along z, and of its growth along y, taken from the way out
    const thin = 1 - deep * fall,
      out = normal[i] / thin,
      grows = position[i + 1] < 0.93 ? (deep / 0.93) * (x - Math.sin(phase) / 2) : 0;
    const looks = [out, normal[i + 1] - out * grows, normal[i + 2] - out * far * turn * Math.cos(phase)],
      long = Math.hypot(...looks) || 1;
    looks.forEach((value, axis) => (normal[i + axis] = value / long));
  }
}

// The way round a good: corners of the cut across it, with the way out at each. A box has two at each corner, so that its edges stay sharp.
function roundOf(round, sides) {
  if (round === Infinity)
    return [[0, 1], [1, 0], [0, -1], [-1, 0]].flatMap(([nx, nz]) => [-1, 1].map(side => [nx + side * nz, nz - side * nx, nx, nz])); // prettier-ignore
  return Array.from({ length: sides + 1 }, (_, i) => {
    const turn = (i / sides) * Math.PI * 2,
      [s, c] = [Math.sin(turn), Math.cos(turn)],
      out = (Math.abs(s) ** round + Math.abs(c) ** round) ** (-1 / round),
      [x, z] = [s * out, c * out],
      [nx, nz] = [Math.sign(x) * Math.abs(x) ** (round - 1), Math.sign(z) * Math.abs(z) ** (round - 1)],
      long = Math.hypot(nx, nz);
    return [x, z, nx / long, nz / long];
  });
}

/**
 * One good of a form, a metre each way, to be drawn at any size: its foot at the origin, y up, its label to +z.
 *
 * @param {{ line: number[][], round: number, folds?: [number, number] }} form Of {@link STOCK_FORMS}, or one like them.
 * @param {number} [sides=12] Faces round it, where it is no box; cloth in folds has as many as those need.
 * @returns {{ position: Float32Array, normal: Float32Array, paint: Float32Array, index: Uint16Array }} `paint` is, for each corner, where on the label it lies (across, up) and what covers it.
 */
export function formShape({ line, round, folds }, sides = 12) {
  const ring = folds ? foldedRound(round, folds) : roundOf(round, sides),
    position = [],
    normal = [],
    paint = [],
    index = [],
    put = (point, out, words) => {
      position.push(...point);
      normal.push(...out);
      paint.push(...words);
      return position.length / 3 - 1;
    },
    // boxes wear their label on each side anew, the others round their front
    across = ([x, z, nx, nz]) => (round === Infinity ? 0.5 + (x * nz - z * nx) / 2 : labelAcross(x, 1 - 2 / round));
  for (let k = 0; k + 1 < line.length; k++) {
    const [[y0, w0, cover], [y1, w1]] = [line[k], line[k + 1]],
      slope = (w0 - w1) / 2 / Math.max(1e-3, y1 - y0),
      flat = Math.hypot(1, slope),
      first = position.length / 3;
    for (const side of ring)
      for (const [y, w] of [[y0, w0], [y1, w1]]) // prettier-ignore
        put([(side[0] * w) / 2, y, (side[1] * w) / 2], [side[2] / flat, slope / flat, side[3] / flat], [across(side), y, cover]);
    for (let i = 0; i + 1 < ring.length; i++) {
      if (round === Infinity && i % 2) continue; // between two sides of a box there is only its edge
      const a = first + i * 2;
      index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  // its lid
  const [, wide, last] = line.at(-1),
    before = line.at(-2)[2],
    top = round === Infinity ? ring.filter((_, i) => i % 2 === 0) : ring.slice(0, -1),
    from = position.length / 3;
  for (const side of top)
    put([(side[0] * wide) / 2, 1, (side[1] * wide) / 2], [0, 1, 0], [0.5 + side[0] / 2, 0.5 - side[1] / 2, last ?? before]);
  for (let i = 1; i + 1 < top.length; i++) index.push(from, from + i, from + i + 1);
  const shape = {
    position: new Float32Array(position),
    normal: new Float32Array(normal),
    paint: new Float32Array(paint),
    index: new Uint16Array(index),
  };
  faceOut(shape); // before it is folded: folds turn what a corner looks at past the plane of its face, never the face itself
  if (folds) fold(shape, folds);
  return shape;
}

// Every face is turned so that it is seen from where its corners look.
function faceOut(shape) {
  const { position: p, normal: n, index } = shape;
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3],
      u = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]],
      v = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]],
      out =
        (u[1] * v[2] - u[2] * v[1]) * (n[a] + n[b] + n[c]) +
        (u[2] * v[0] - u[0] * v[2]) * (n[a + 1] + n[b + 1] + n[c + 1]) +
        (u[0] * v[1] - u[1] * v[0]) * (n[a + 2] + n[b + 2] + n[c + 2]);
    if (out < 0) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
  }
}
