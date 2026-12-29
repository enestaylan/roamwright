/**
 * Finds where the things that are no boards have their tops: a fallen trunk, a boulder, a sack, a heap of rubble. Each piece that
 * hangs together is told of as rectangles that follow it, one for each stretch of its length, so that people lean on it, crouch
 * behind it and lay a hand on it without going into it (geometry/props/furniture-tops.js). What is flat is geometry/rooms/board-tops.js's.
 *
 * Works on bare triangles in the world: it knows no mesh and draws nothing.
 *
 * ```js
 * const box = new THREE.BoxGeometry(1, 1, 1).toNonIndexed().translate(0, 0.5, 0);
 * const tops = atOnce(solidsInTriangles(box.attributes.position.array, () => 0));
 * ```
 *
 * @level part
 * @need to stand or sit on a boulder, a trunk or a heap of rubble in a room
 * @module
 */
import { furnitureTop } from '../props/furniture-tops.js';

const SOLID = Object.freeze({
  low: 0.3, // metres over the floor from which a top is in the way of arms, and to which
  high: 1.5,
  sunk: 0.35, // a thing that does not reach down to within this of the floor hangs, or stands on another, and is told of
  rail: 1, // only where it is as long as this: a rail or a beam, and not a cup on a table
  narrow: 0.03, // half its width at the least,
  wide: 3, // and at the most: beyond it is a slope or a wall
  long: 20, // and half its length at the most
  stretch: 0.6, // metres of its length that share one rectangle
  fills: 0.5, // the share of its rectangle a piece's upper side fills at the least: a thicket or a frame fills less
  crest: 0.3, // the share of a stretch's upper side that may lie higher than the top it is told with: a crest is rounder than a board
  weld: 0.005, // metres within which two corners are one
});
const FACES_A_STEP = 3000; // triangles looked at between two rests

/** Which triangles hang together by their corners: for each, the number of the first of its piece. */
function* piecesOf(triangles) {
  const count = triangles.length / 9,
    first = new Int32Array(count),
    byCorner = new Map(),
    least = [Infinity, Infinity, Infinity];
  for (let i = 0; i < triangles.length; i++) least[i % 3] = Math.min(least[i % 3], triangles[i]);
  const root = i => {
    while (first[i] !== i) i = first[i] = first[first[i]];
    return i;
  };
  for (let t = 0; t < count; t++) {
    first[t] = t;
    for (let k = 0; k < 9; k += 3) {
      let key = 0;
      for (let axis = 0; axis < 3; axis++) key = key * 65536 + Math.round((triangles[t * 9 + k + axis] - least[axis]) / SOLID.weld);
      const met = byCorner.get(key);
      if (met === undefined) byCorner.set(key, t);
      else first[root(t)] = root(met);
    }
    if (t % FACES_A_STEP === FACES_A_STEP - 1) yield;
  }
  const pieces = new Map();
  for (let t = 0; t < count; t++) {
    const of = root(t);
    if (!pieces.has(of)) pieces.set(of, []);
    pieces.get(of).push(t);
  }
  return pieces.values();
}

/** The way a piece is longest, seen from above, as the turn of its rectangle. */
function turnOf(triangles, piece) {
  let x = 0,
    z = 0,
    xx = 0,
    zz = 0,
    xz = 0;
  const each = todo => {
    for (const t of piece) for (let k = 0; k < 9; k += 3) todo(triangles[t * 9 + k], triangles[t * 9 + k + 2]);
  };
  each((cx, cz) => ((x += cx), (z += cz)));
  x /= piece.length * 3;
  z /= piece.length * 3;
  each((cx, cz) => ((xx += (cx - x) ** 2), (zz += (cz - z) ** 2), (xz += (cx - x) * (cz - z))));
  return -0.5 * Math.atan2(2 * xz, xx - zz);
}

/** A piece as it lies along its own length: its corners turned to that, and how far they reach. */
function laidAlong(triangles, piece, cos, sin) {
  const laid = { faces: [], x0: Infinity, x1: -Infinity, foot: Infinity, head: -Infinity };
  for (const t of piece) {
    const own = [];
    for (let k = t * 9; k < t * 9 + 9; k += 3) {
      const along = triangles[k] * cos - triangles[k + 2] * sin,
        y = triangles[k + 1];
      own.push(along, y, triangles[k] * sin + triangles[k + 2] * cos);
      laid.x0 = Math.min(laid.x0, along);
      laid.x1 = Math.max(laid.x1, along);
      laid.foot = Math.min(laid.foot, y);
      laid.head = Math.max(laid.head, y);
    }
    laid.faces.push(own);
  }
  return laid;
}

/** What of a piece lies between two places of its length: how far it goes across and down, and its upper side as heights and sizes. */
function stretchOf(faces, from, to) {
  const part = { z0: Infinity, z1: -Infinity, under: Infinity, size: 0, upper: [] };
  for (const [ax, ay, az, bx, by, bz, cx, cy, cz] of faces) {
    const least = Math.min(ax, bx, cx),
      most = Math.max(ax, bx, cx);
    if (most < from || least > to) continue;
    part.z0 = Math.min(part.z0, az, bz, cz);
    part.z1 = Math.max(part.z1, az, bz, cz);
    part.under = Math.min(part.under, ay, by, cy);
    const twice = (bz - az) * (cx - ax) - (bx - ax) * (cz - az), // its size seen from above; less than 0 where it looks down
      share = most - least < 1e-6 ? 1 : (Math.min(most, to) - Math.max(least, from)) / (most - least);
    if (twice * share <= 0) continue;
    part.size += (twice / 2) * share;
    // its height there: a long face of a trunk that lies slanting is higher in one stretch than in another
    const rise = ((cy - ay) * (bz - az) - (by - ay) * (cz - az)) / twice,
      middle = (Math.max(least, from) + Math.min(most, to)) / 2;
    part.upper.push([(ay + by + cy) / 3 + rise * (middle - (ax + bx + cx) / 3), (twice / 2) * share]);
  }
  return part;
}

/** The height a stretch is told with: what lies higher is its crest. */
function heightOf({ upper, size }) {
  upper.sort((a, b) => b[0] - a[0]);
  let higher = 0;
  for (const [y, part] of upper) if ((higher += part) > SOLID.crest * size) return y;
  return upper.at(-1)[0];
}

/** The rectangles of one piece, or none where it is no thing to lean on. */
function topsOfPiece(triangles, piece, floorAt) {
  const turn = turnOf(triangles, piece),
    cos = Math.cos(turn),
    sin = Math.sin(turn),
    { faces, x0, x1, foot, head } = laidAlong(triangles, piece, cos, sin),
    long = x1 - x0,
    tops = [];
  if (long / 2 > SOLID.long || head - foot > SOLID.high + 1) return tops;
  const stretches = Math.max(1, Math.round(long / SOLID.stretch));
  for (let n = 0; n < stretches; n++) {
    const from = x0 + (long * n) / stretches,
      to = x0 + (long * (n + 1)) / stretches,
      part = stretchOf(faces, from, to),
      hx = (to - from) / 2,
      hz = (part.z1 - part.z0) / 2,
      fills = part.size / (4 * hx * hz);
    if (!part.upper.length || Math.min(long / 2, hz) < SOLID.narrow || hz > SOLID.wide || !(fills >= SOLID.fills)) continue;
    const x = ((from + to) / 2) * cos + ((part.z0 + part.z1) / 2) * sin,
      z = ((part.z0 + part.z1) / 2) * cos - ((from + to) / 2) * sin,
      top = heightOf(part),
      floor = floorAt(x, z, top);
    if (!(top - floor > SOLID.low && top - floor < SOLID.high && (long > SOLID.rail || part.under - floor < SOLID.sunk))) continue;
    tops.push(furnitureTop({ x, z, hx, hz: hz * Math.sqrt(Math.min(1, fills)), turn, top, under: part.under }));
  }
  return tops;
}

/**
 * The tops of what stands there and is no board, a step at a time.
 * @param {ArrayLike<number>} triangles Nine numbers each, metres in the world, their corners turned the way they look.
 * @param {(x: number, z: number, y: number) => number} floorAt The height of the floor there, under `y` where there are several.
 * @param {import('../props/furniture-tops.js').FurnitureTop[]} [boards=[]] The boards found among the same triangles: a piece that has one is told of by it.
 * @yields {void}
 * @returns {Generator<void, import('../props/furniture-tops.js').FurnitureTop[]>}
 */
export function* solidsInTriangles(triangles, floorAt, boards = []) {
  const tops = [];
  let looked = 0;
  for (const piece of yield* piecesOf(triangles)) {
    looked += piece.length;
    if (looked > FACES_A_STEP) {
      looked = 0;
      yield;
    }
    for (const it of topsOfPiece(triangles, piece, floorAt))
      if (!boards.some(by => Math.hypot(by.x - it.x, by.z - it.z) < Math.max(by.hx, by.hz) && Math.abs(by.top - it.top) < 0.3))
        tops.push(it);
  }
  return tops;
}
