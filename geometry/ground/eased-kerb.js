/**
 * A closed edge as a mason lays a kerb along it: every corner eased, a tip too sharp for a stone drawn back until it is round, a narrow island left its nose, and then in pieces long on
 * a straight and short in a bend. Worker-safe.
 *
 * ```js
 * const corner = [[0, 0], [30, 0], [30, 20], [0, 20]];
 * const kerb = easedKerb(corner); // `[x, z]` points, its four corners round
 * ```
 *
 * @level matter
 * @need a kerb, a bed's edge or a path's border that runs round its corners as stones are laid
 * @module
 */
import { polygonArea } from '../../math/plane/polygon.js';

const EASE = 0.4, // metres between the points an edge is eased by
  EASED = 5, // times, before they are laid evenly again
  SHARP = 0.5, // radians from one of them to the next at which a tip is not yet round
  NOSE = 0.7, // and at the end of an island so narrow that it would be drawn in for ever: one of 2 m keeps its nose
  KEPT = 0.96, // the least share of an island that is left, or it is such a one
  CORNER = 0.3, // radians from one piece of a kerb to the next that are cut off in the end
  CUTS = 3, // times at the most
  ABOUT = 12, // points either side of one that go in with it
  DRAWN = 200, // rounds of that at the most, for the longest thin tip
  TIPS = 12, // times at the most that it is eased again
  LONGEST = 16, // metres of a kerb's piece on a straight
  TURN = 0.075, // radians from one to the next
  ISLAND = 2.5, // square metres: a smaller one is no island
  NEAR = { sag: 0.004, turn: TURN }, // how far a kerb's pieces lie off its bend, metres, and how much one turns from the last, radians
  AFAR = { sag: 0.012, turn: 0.14 }; // and where one only comes by

const turnAt = (a, b, c) =>
  Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]));

// The same line with its points `EASE` apart; a closed one goes on to its first.
function evenly(line, closed = true) {
  const last = line.length - (closed ? 0 : 1),
    longs = new Float64Array(last);
  let whole = 0;
  for (let i = 0; i < last; i++) {
    const [a, b] = [line[i], line[i + 1 === line.length ? 0 : i + 1]];
    whole += longs[i] = Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  const each = whole / Math.max(1, Math.round(whole / EASE)),
    out = [];
  let left = 0;
  for (let i = 0; i < last; i++) {
    const [a, b] = [line[i], line[i + 1 === line.length ? 0 : i + 1]];
    for (; left < longs[i] - 1e-6; left += each) {
      const share = left / longs[i];
      out.push([a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share]);
    }
    left -= longs[i];
  }
  if (!closed) out.push(line.at(-1));
  return out;
}

// Every point drawn half way to the middle between its two; the ends of an open line stay.
function drawnIn(line, closed = true) {
  const count = line.length;
  return line.map((point, i) => {
    if (!closed && (!i || i === count - 1)) return point;
    const [a, b] = [line[i ? i - 1 : count - 1], line[i + 1 === count ? 0 : i + 1]];
    return [point[0] / 2 + (a[0] + b[0]) / 4, point[1] / 2 + (a[1] + b[1]) / 4];
  });
}

const isSharp = (line, i, sharp) => Math.abs(turnAt(line.at(i - 1), line[i], line[(i + 1) % line.length])) > sharp;

// The tips that are still sharp, until they are round.
function blunted(line, sharp) {
  const count = line.length,
    near = new Uint8Array(count);
  for (let i = 0; i < count; i++)
    if (isSharp(line, i, sharp)) for (let n = -ABOUT; n <= ABOUT; n++) near[(i + n + count * ABOUT) % count] = 1;
  const first = near.indexOf(0);
  if (first < 0) {
    // a small island is all tip
    let round = line;
    for (let pass = 0; pass < EASED; pass++) round = drawnIn(round);
    return round;
  }
  const out = [];
  for (let k = 0; k < count; ) {
    let run = [];
    for (; k < count && near[(first + k) % count]; k++) run.push(line[(first + k) % count]);
    for (let n = 0; n < TIPS && run.length > 3 && run.some((_, i) => i && i < run.length - 1 && isSharp(run, i, sharp)); n++) {
      for (let pass = 0; pass < EASED; pass++) run = drawnIn(run, false);
      run = evenly(run, false);
    }
    out.push(...run);
    if (k < count) out.push(line[(first + k++) % count]);
  }
  return out;
}

// An edge as a kerb is laid: every corner of it eased, then in pieces that are long on a straight and short in a bend.
function eased(edge) {
  let points = edge;
  for (let k = 0; k < 3; k++) {
    points = evenly(points);
    if (points.length < 6) return null;
    for (let n = 0; n < EASED; n++) points = drawnIn(points);
  }
  if (Math.abs(polygonArea(points)) < ISLAND) return null;
  points = evenly(points);
  // a long thin tip draws back further than what goes in at once
  const whole = points,
    least = Math.max(ISLAND, -KEPT * polygonArea(whole)), // of an island, which goes round the other way than what lies about the roads
    isLeft = () => polygonArea(points) > 0 || -polygonArea(points) >= least;
  for (const sharp of [SHARP, NOSE]) {
    points = whole;
    for (let k = 0; k < DRAWN && (sharp === NOSE || isLeft()) && points.some((_, i) => isSharp(points, i, sharp)); k++)
      points = evenly(blunted(points, sharp));
    if (isLeft()) break;
  }
  if (Math.abs(polygonArea(points)) < ISLAND) return null;
  const total = points.length,
    line = [];
  let [turned, since] = [0, 0];
  points.forEach((point, i) => {
    const before = points[(i + total - 1) % total],
      next = points[(i + 1) % total],
      turn = turnAt(before, point, next);
    since += EASE;
    if (line.length && turned + Math.abs(turn) < TURN && since < LONGEST) {
      turned += Math.abs(turn);
      return;
    }
    [turned, since] = [Math.abs(turn) / 2, 0];
    line.push(point);
    const parts = Math.min(6, Math.ceil(Math.abs(turn) / TURN));
    for (let k = 1; k < parts; k++) line.push(through(before, point, next, points[(i + 2) % total], k / parts));
  });
  return line;
}

// Between b and c, on the curve through all four.
const through = (a, b, c, d, t) =>
  [0, 1].map(
    axis =>
      b[axis] +
      (t *
        (c[axis] - a[axis] + t * (2 * a[axis] - 5 * b[axis] + 4 * c[axis] - d[axis] + t * (3 * (b[axis] - c[axis]) + d[axis] - a[axis])))) /
        2,
  );

// A corner that is left between two pieces, cut off until none shows.
function cornered(line) {
  for (let pass = 0; pass < CUTS; pass++) {
    const count = line.length;
    if (!line.some((_, i) => isSharp(line, i, CORNER))) break;
    line = line.flatMap((point, i) => {
      if (!isSharp(line, i, CORNER)) return [point];
      const [a, b] = [line[(i + count - 1) % count], line[(i + 1) % count]],
        cut = 0.3 * Math.min(...[a, b].map(([x, z]) => Math.hypot(x - point[0], z - point[1])));
      return [a, b].map(([x, z]) => {
        const share = cut / Math.hypot(x - point[0], z - point[1]);
        return [point[0] + (x - point[0]) * share, point[1] + (z - point[1]) * share];
      });
    });
  }
  return line;
}

// The same closed line with no more points than its bends ask for: a straight whose points stagger by a hair is one piece.
function thinned(line, isFine) {
  const count = line.length,
    at = i => line[i % count],
    wayOf = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]),
    out = [];
  for (let i = 0, next; i < count; i = next) {
    const from = at(i),
      first = wayOf(from, at(i + 1)),
      { sag, turn } = isFine(...from) ? NEAR : AFAR;
    out.push(from);
    next = i + 1;
    for (let k = i + 2; k <= count; k++) {
      const to = at(k),
        [dx, dz] = [to[0] - from[0], to[1] - from[1]],
        long = Math.hypot(dx, dz),
        bent = wayOf(at(k - 1), to) - first;
      if (long > LONGEST || Math.abs(Math.atan2(Math.sin(bent), Math.cos(bent))) > turn) break;
      let isStraight = true;
      for (let n = i + 1; n < k && isStraight; n++)
        isStraight = Math.abs((at(n)[0] - from[0]) * dz - (at(n)[1] - from[1]) * dx) < sag * long;
      if (!isStraight) break;
      next = k;
    }
  }
  return out;
}

/**
 * @param {number[][]} edge `[x, z]` points of a closed line, metres, what is driven on to its left: an island goes round the other way than what lies about the roads.
 * @param {(x: number, z: number) => boolean} [isFine] Where it is looked at closely: elsewhere its bends are cut in fewer pieces. Everywhere unless given.
 * @returns {number[][] | null} The kerb's own points, or null where too little of an island is left to stand.
 */
export function easedKerb(edge, isFine = () => true) {
  const line = eased(edge);
  return line && cornered(thinned(line, isFine));
}
