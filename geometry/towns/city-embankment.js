/**
 * The wall of a river or a dock through a town of today: great blocks down into the water, a string-course and a coping over them, an iron
 * railing, and what keepers and boats need along it: stairs down to a landing, ladders in their recesses, mooring rings, fenders and
 * the mouths of drains. Worker-safe.
 *
 * @level place
 * @module
 */

import { SIDE, SURFACE, wallFrame } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';

const FOOT = 2.2; // metres the wall goes down under the water
const COPING = Object.freeze({ low: -0.12, high: 0.34, back: -0.42, front: 0.08 });
const STAIR = Object.freeze({ wide: 1.7, rise: 0.17, run: 0.29, landing: 3.2, over: 0.34 }); // metres; `over` the water
const RAIL = Object.freeze({ post: 2.4, bar: 0.16, top: 1.16, out: -0.17 });
const STONE = C(0x9c9484),
  GRANITE = C(0xa49f94),
  IRON = C(0x23302f),
  RUST = [0.13, 0.066, 0.035],
  TIMBER = [0.12, 0.09, 0.062];

// The pieces of 0 to `length` that none of the gaps `[from, to]` takes.
function between(length, gaps) {
  const pieces = [];
  let from = 0;
  for (const [a, b] of [...gaps].sort((one, other) => one[0] - other[0])) {
    if (a > from) pieces.push([from, a]);
    from = Math.max(from, b);
  }
  if (from < length) pieces.push([from, length]);
  return pieces;
}

function layRailing(faces, [u0, u1]) {
  const { post, bar, top, out } = RAIL,
    foot = COPING.high,
    posts = Math.max(1, Math.round((u1 - u0) / post));
  faces.use(SURFACE.metal, IRON, 0.35, 42);
  for (const v of [0.72, top]) faces.slab([u0, u1], [v, v + 0.05], [out - 0.03, out + 0.03], SIDE.all);
  for (let u = u0 + bar / 2; u < u1; u += bar)
    faces.slab([u - 0.009, u + 0.009], [foot, top], [out - 0.01, out + 0.01], SIDE.all - SIDE.top - SIDE.bottom);
  for (let i = 0; i <= posts; i++) {
    const u = u0 + 0.06 + ((u1 - u0 - 0.12) * i) / posts;
    faces.slab([u - 0.06, u + 0.06], [foot, 1.28], [out - 0.06, out + 0.06], SIDE.all);
    faces.drum([u, 1.28, out], 0.12, [0.07, 0.02], 6);
  }
}

/**
 * How much of a wall a stair takes up.
 *
 * @param {number} level How high the water stands against the street, metres: below nought.
 * @returns {{ steps: number, long: number }} How many steps it has, and how many metres of the wall it and its landing lie along.
 */
export function stairOf(level) {
  const steps = Math.max(2, Math.round((-level - STAIR.over) / STAIR.rise));
  return { steps, long: steps * STAIR.run + STAIR.landing };
}

// A flight along the wall from the street down to a landing a hand over the water, on a solid block of its own, open to the river, with
// a hand-rail on the wall.
function layStair(faces, u0, level) {
  const { steps } = stairOf(level),
    { wide, run, landing, over } = STAIR,
    rise = (-level - over) / steps,
    end = u0 + steps * run,
    { frame } = faces,
    nose = 0.05;
  faces.use(SURFACE.granite, GRANITE, 0.7, 44);
  for (let i = 0; i < steps; i++) {
    const top = -rise * (i + 1),
      u = u0 + run * i;
    faces.slab([u, u + run], [top - rise, top], [0, wide], SIDE.right);
    faces.slab([u, u + run + nose], [top - 0.07, top], [0, wide + nose], SIDE.top + SIDE.front + SIDE.right);
  }
  faces.slab([end, end + landing], [level + over - 0.3, level + over], [0, wide + 0.12], SIDE.top + SIDE.front + SIDE.right);
  // the block under it; the frame is set down to the water, from which its courses are counted as the wall's are
  faces.place({ ...frame, y: frame.y + level });
  faces.use(SURFACE.quay, STONE, 0.8, 43);
  for (let i = 0; i < steps; i++) faces.panel(u0 + run * i, -FOOT, u0 + run * (i + 1), -rise * (i + 1) - level, wide);
  faces.panel(end, -FOOT, end + landing, over, wide);
  faces.slab([u0, end + landing], [-FOOT, -level], [0, wide], SIDE.left);
  faces.slab([end, end + landing], [-FOOT, over], [0, wide], SIDE.right);
  faces.place(frame);
  faces.use(SURFACE.metal, IRON, 0.7, 42);
  faces.bar([u0 + 0.2, 0.9, 0.07], [end, level + over + 1, 0.07], 0.022);
  for (let i = 0; i <= 4; i++) {
    const t = i / 4,
      u = u0 + 0.2 + (end - u0 - 0.2) * t,
      v = 0.9 + (level + over + 0.1) * t;
    faces.bar([u, v, 0], [u, v, 0.07], 0.014);
  }
  // two bollards on the landing
  for (const u of [end + 0.7, end + landing - 0.6]) {
    faces.drum([u, level + over, wide - 0.15], 0.42, [0.12, 0.1], 10, false);
    faces.drum([u, level + over + 0.42, wide - 0.15], 0.1, [0.15, 0.13], 10);
  }
}

// Rungs in a shallow recess, from the coping into the water.
function layLadder(faces, u, level) {
  const half = 0.2;
  faces.use(SURFACE.metal, RUST, 0.95, 45);
  for (const at of [u - half, u + half]) faces.bar([at, level - 0.8, 0.1], [at, 0.1, 0.1], 0.02);
  for (let v = level - 0.6; v < 0; v += 0.3) faces.bar([u - half, v, 0.1], [u + half, v, 0.1], 0.013);
  for (const at of [u - half, u + half]) {
    faces.bar([at, 0.1, 0.1], [at, 0.44, 0.0], 0.02);
    faces.bar([at, 0.44, 0.0], [at, 0.36, -0.3], 0.02);
  }
}

// An iron ring that hangs from its eye, and the rust under it.
function layRing(faces, u, v) {
  faces.use(SURFACE.metal, RUST, 0.95, 46);
  faces.slab([u - 0.05, u + 0.05], [v - 0.05, v + 0.05], [0, 0.07], SIDE.noBack);
  const at = i => {
    const angle = (i / 10) * Math.PI * 2;
    return [u + Math.sin(angle) * 0.13, v - 0.14 + Math.cos(angle) * 0.13, 0.075];
  };
  for (let i = 0; i < 10; i++) faces.bar(at(i), at(i + 1), 0.014);
}

// A round mouth of iron in the wall, with a flap that stands a little open and what it has let run down.
function layDrain(faces, u, v) {
  faces.use(SURFACE.metal, RUST, 0.95, 47);
  const ring = (radius, out) =>
    Array.from({ length: 13 }, (_, i) => [
      u + Math.sin((i / 12) * Math.PI * 2) * radius,
      v + Math.cos((i / 12) * Math.PI * 2) * radius,
      out,
    ]);
  const [outer, inner] = [ring(0.36, 0.12), ring(0.29, 0.12)],
    foot = ring(0.36, 0);
  for (let i = 0; i < 12; i++) {
    faces.face([outer[i + 1], outer[i], inner[i + 1], inner[i]]);
    faces.face([foot[i + 1], foot[i], outer[i + 1], outer[i]]);
  }
  faces.use(SURFACE.paint, [0.006, 0.006, 0.006], 0, 47);
  for (let i = 0; i < 12; i += 2) faces.face([inner[i + 2], inner[i + 1], [u, v, 0.05], inner[i]]);
}

/**
 * Builds a stretch of the wall.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces Where the faces go.
 * @param {number[]} from `[x, z]` of its beginning, metres; the water lies to the right of who walks from it to the end.
 * @param {number[]} to `[x, z]` of its end.
 * @param {object} o
 * @param {number} o.level How high the water stands against the street behind the wall, metres: below nought.
 * @param {boolean} [o.railed=true] Whether the railing stands on it, and ladders, rings and drains are let into it; without, it is as
 *   plain as what is only seen from afar.
 * @param {number[]} [o.stairs=[]] Where flights of stairs begin, metres along it; each leads on along the wall ({@link stairOf}).
 * @param {number[][]} [o.fended=[]] Stretches `[from, to]` before which boats lie, with upright timbers between them and the stone.
 * @param {number[][]} [o.gaps=[]] Stretches `[from, to]` without railing or coping, where a bridge begins.
 */
export function buildEmbankment(faces, from, to, { level, railed = true, stairs = [], fended = [], gaps = [] }) {
  const { frame, length } = wallFrame(from, to, 0),
    open = { gap: 1, rise: -1e3 },
    { low, high, back, front } = COPING;
  faces.place({ ...frame, y: level }, open);
  faces.use(SURFACE.quay, STONE, 0.8, 40);
  faces.panel(0, -FOOT, length, low - level);
  if (railed) {
    faces.drip = 0.7;
    faces.slab([0, length], [-level - 0.86, -level - 0.6], [0, 0.09]);
    faces.drip = 0;
  }
  faces.place(frame, open);
  faces.use(SURFACE.granite, GRANITE, 0.5, 41);
  const landings = [...stairs.map(u => [u, u + 1.5]), ...gaps];
  for (const [a, b] of between(length, landings)) faces.slab([a, b], [low, high], [back, front], SIDE.all - SIDE.bottom);
  for (const [a, b] of landings) faces.slab([a, b], [low, 0], [back, 0], SIDE.top);
  if (!railed) return;
  for (const piece of between(length, landings)) layRailing(faces, piece);
  for (const u of stairs) layStair(faces, u, level);
  const taken = [...stairs.map(u => [u - 1, u + stairOf(level).long + 1]), ...fended, ...gaps],
    free = u => u > 1 && u < length - 1 && taken.every(([a, b]) => u < a || u > b);
  for (let u = 17; u < length; u += 46) if (free(u)) layLadder(faces, u, level);
  for (let u = 6; u < length; u += 11.5) if (free(u)) layRing(faces, u, level * 0.42);
  for (let u = 33; u < length; u += 69) if (free(u)) layDrain(faces, u, level + 1.35);
  faces.use(SURFACE.wood, TIMBER, 0.9, 48);
  for (const [a, b] of fended)
    for (let u = a; u <= b; u += 2.1) faces.slab([u - 0.13, u + 0.13], [level - 1, low - 0.1], [0, 0.26], SIDE.noBack);
}
