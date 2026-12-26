/**
 * The outline of a whole mountain that hangs free, torn out of the earth: how far its walls stand out on every bearing at every height, with its fangs,
 * gullies, ledges and sheared cliffs, its crown of peaks round a flat bench, the hollows set into it and a gate cut level into its wall. It is told in the
 * rock's own frame, y up, metres and radians, a bearing from +x towards +z. The rock itself is made within it (torn-rock.js).
 *
 * ```js
 * import { createNoise } from 'roamwright/math/numbers/noise.js';
 * import { createTornRockShape } from 'roamwright/geometry/land/torn-rock-shape.js';
 *
 * const shape = createTornRockShape({
 *   low: -60, high: 40,
 *   profile: [[-60, 0], [-30, 22], [0, 34], [25, 24], [40, 6]], // how far out it reaches at each height
 *   fangs: [[8, -6, -55, 12, -20]],
 *   crown: { from: 22, base: 24, rise: 12, foot: 28, bench: { at: [0, 0], half: [8, 8], level: [30, 0, 0] }, peaks: [[-12, -10, 40, 8]] },
 * }, { noise: createNoise(7), seed: 7 });
 * shape.within(0, 0, 0); // true: rock
 * ```
 *
 * @level part
 * @need a floating mountain or island of rock, torn out of the ground, that is seen from every side
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, clamp, lerp, sstep } from '../../math/numbers/scalar.js';

/** What a rock has that says nothing else: see `createTornRockShape`. */
export const TORN_ROCK_SHAPE = Object.freeze({
  /** Its breadth north to south over that east to west. */
  squash: 1,
  /** Its axis: where, how far its root and its crown lie off it (`by`, east and south) and between which heights they lean out. */
  axis: { at: [0, 0], root: { between: [0, -1], by: [0, 0] }, crown: { between: [0, 1], by: [0, 0] } },
  /** How its wall is drawn in and out: shares of its breadth, broad shoulders and hollows, buttresses, metres. */
  lobes: [0.95, 0.19, 0.12],
  shoulders: 38,
  buttresses: 20,
  /** Its walls stand in cliffs so many metres tall, with ledges between; less so between the two middle heights. */
  cliffs: { tall: 23, softer: [-40, -8, 40, 62] },
  fangs: [],
  sheared: [],
  gullies: [],
  ledges: [],
  caves: [],
  /** The small hollows: how many, how large, between which heights. */
  pocks: { count: 0, size: [2.4, 4.4], between: [-104, 92] },
  gate: null,
});

const BEARINGS = 256,
  STEP = 2; // metres from one level of the wall's table to the next

// A height drawn towards the nearest of a flight of steps: what follows it stands in cliffs with ledges between, not in slopes.
function stepped(y, tall, shift, much = 0.9) {
  const u = y / tall + shift,
    k = Math.floor(u),
    f = u - k;
  return (k + lerp(f, sstep(0.36, 0.64, f), much) - shift) * tall;
}
// The breadth a profile gives at a height.
function breadthAt(profile, y) {
  if (y <= profile[0][0]) return 0;
  let k = 0;
  while (k + 2 < profile.length && profile[k + 1][0] < y) k++;
  const [y0, r0] = profile[k],
    [y1, r1] = profile[k + 1];
  return lerp(r0, r1, clamp((y - y0) / (y1 - y0), 0, 1));
}
const apart = (a, b) => Math.abs(((((a - b) % TAU) + TAU + Math.PI) % TAU) - Math.PI);

// The wall drawn out over a ledge's hollow, and in above its floor.
function overLedge(radius, a, y, [bearing, reach, at, out]) {
  const over = y - at,
    share = sstep(reach, reach * 0.6, apart(a, bearing));
  return over <= 0 ? radius + share * out * sstep(-24, -3, over) : radius - share * out * 0.45 * sstep(22, 6, over);
}
// The wall cut back to the flat face a cliff has left.
function overSheared(radius, a, y, [bearing, out, slope, from, to]) {
  const face = Math.cos(apart(a, bearing));
  if (face < 0.55) return radius;
  const wall = (out + slope * y) / face;
  return wall < radius ? lerp(radius, wall, sstep(from, from + 14, y) * sstep(to, to - 8, y)) : radius;
}
// The wall drawn in where a gully runs down it.
function overGully(radius, a, y, edge, [bearing, half, deep, from, to, wander]) {
  const off = apart(a, bearing + wander * y + 0.05 * Math.sin(y * 0.07 + bearing * 9)),
    into = Math.max(0, 1 - off / half);
  return radius - deep * into ** 0.7 * sstep(from, from + 26, y) * sstep(to + 6, to - 10, y) * edge;
}

// How far out the wall stands on a bearing at a height.
function wallOut(rock, { fbm, ridged }, a, y) {
  const { cliffs, profile, lobes, shoulders, buttresses } = rock,
    [dx, dz] = [Math.cos(a), Math.sin(a)],
    [low0, low1, high0, high1] = cliffs.softer,
    much = lerp(0.35, 0.9, Math.max(sstep(low1, low0, y), sstep(high0, high1, y))),
    thick = breadthAt(profile, stepped(y, cliffs.tall, 1.7 * fbm(dx * 1.3 + 7, dz * 1.3, 2, 822) + 0.25 * Math.sin(5 * a), much)),
    edge = sstep(4, 45, thick);
  let radius = thick * (lobes[0] + lobes[1] * Math.cos(a - 0.72) + lobes[2] * Math.cos(3 * a + y * 0.013));
  radius += edge * shoulders * (fbm(dx * 1.9 + y * 0.008, dz * 1.9 - y * 0.006, 3, 818) - 0.5);
  radius += edge * buttresses * (ridged(dx * 4.1 + y * 0.004, dz * 4.1 - y * 0.005, 2, 819) - 0.55);
  for (const ledge of rock.ledges) radius = overLedge(radius, a, y, ledge);
  for (const cut of rock.sheared) radius = overSheared(radius, a, y, cut);
  for (const gully of rock.gullies) radius = overGully(radius, a, y, edge, gully);
  return Math.max(0, radius);
}
// The same, worked out once: every column asks it many times.
function wallTable(rock, noise) {
  const levels = Math.round((rock.high - rock.low) / STEP) + 1,
    table = new Float32Array(BEARINGS * levels);
  for (let j = 0; j < levels; j++)
    for (let i = 0; i < BEARINGS; i++) table[j * BEARINGS + i] = wallOut(rock, noise, (i / BEARINGS) * TAU, rock.low + j * STEP);
  return (a, y) => {
    const u = (((a / TAU) % 1) + 1) * BEARINGS,
      v = clamp((y - rock.low) / STEP, 0, levels - 1.001),
      i = Math.floor(u),
      j = Math.floor(v),
      i0 = i % BEARINGS,
      i1 = (i + 1) % BEARINGS,
      f = u - i,
      row = j * BEARINGS,
      low = table[row + i0] + (table[row + i1] - table[row + i0]) * f,
      high = table[row + BEARINGS + i0] + (table[row + BEARINGS + i1] - table[row + BEARINGS + i0]) * f;
    return low + (high - low) * (v - j);
  };
}

// The rock's top: its peaks over broken shoulders, split by a cleft, round the flat bench. `bench` tells how far a point is on that, 0 to 1.
function crownOf({ base, rise, foot, peaks, cleft, bench }, { ridged, vnoise }) {
  const { at, half, askew = 0, level } = bench,
    benchAt = (x, z) => {
      const u = x - at[0],
        v = z - at[1];
      return sstep(1.5, 1.02, Math.hypot((u + askew * v) / half[0], (v - askew * u) / half[1]));
    },
    split = (x, z) => {
      if (!cleft) return 0;
      const { at: line, leans, along, half: long, deep } = cleft;
      return (
        deep * (sstep(3.4, 0.8, Math.abs(z + leans * x + line + 3 * Math.sin(x * 0.19))) * sstep(long + 14, long, Math.abs(x + along)))
      );
    };
  return {
    bench: benchAt,
    topAt(x, z) {
      let top = stepped(base + rise * ridged(x * 0.031 + 4, z * 0.034 - 2, 3, 864) ** 1.5, 10, 2.2 * vnoise(x * 0.045, z * 0.045, 866));
      for (const [px, pz, high, wide] of peaks) {
        const off = Math.hypot(x - px, z - pz) * (0.8 + 0.5 * vnoise(x * 0.11, z * 0.11, 867));
        top = Math.max(top, high - (off / wide) ** 1.5 * (high - foot));
      }
      top += 5 * (vnoise(x * 0.13, z * 0.13, 869) - 0.5) - split(x, z);
      return lerp(top, level[0] + level[1] * x + level[2] * z, benchAt(x, z));
    },
  };
}

// Metres of rock round a point within the fangs that hang under it; under 0 outside them all.
function inFangs(fangs, x, y, z) {
  let most = -Infinity;
  for (let i = 0; i < fangs.length; i++) {
    const [fx, fz, low, wide, top] = fangs[i];
    if (y < low) continue;
    const r = 3 + (wide - 3) * Math.min(1, (y - low) / (top - low)) ** 1.15,
      round = r * (1 + 0.22 * Math.sin(3 * Math.atan2(z - fz, x - fx) + i + y * 0.03));
    most = Math.max(most, (y > top + 20 ? -1 : round) - Math.hypot(x - fx, z - fz));
  }
  return most;
}
// Whether a point is in one of the round hollows.
function inHollows(hollows, x, y, z) {
  for (let i = 0; i < hollows.length; i++) {
    const h = hollows[i],
      dy = y - h.y;
    if (Math.abs(dy) > h.reach) continue;
    const dx = x - h.x,
      dz = z - h.z;
    if (Math.abs(dx) > h.reach || Math.abs(dz) > h.reach) continue;
    const deep = (dx * h.c + dz * h.s) / h.deep,
      wide = (dz * h.c - dx * h.s) / h.half,
      tall = dy / h.tall;
    if (deep * deep + wide * wide + tall * tall < 1) return true;
  }
  return false;
}
// Whether a point is in the gate, which goes in level, as wide at the back as at its mouth. `clear`: half a column's width, so that none reaches into it.
function inGate({ a, at, y: floor, half, height, depth, clear = 1.5 }, x, y, z) {
  const px = x - at[0],
    pz = z - at[2],
    deep = -(px * Math.cos(a) + pz * Math.sin(a)),
    wide = Math.abs(pz * Math.cos(a) - px * Math.sin(a)),
    up = y - floor,
    open = half + clear;
  return deep > -14 && deep < depth && wide < open && up > 0 && up < height * (1 - 0.32 * (wide / open) ** 2);
}

/**
 * Works out the outline.
 *
 * @param {object} told What TORN_ROCK_SHAPE has, and:
 * @param {number} told.low Its foot, and `high`, its top.
 * @param {number} told.high
 * @param {number[][]} told.profile How far out it reaches at each height, from the foot up: `[height, metres]`.
 * @param {number[][]} [told.fangs] What hangs under it: `[east, south, its lowest point, how wide at its root, how high it joins the body]`.
 * @param {number[][]} [told.sheared] Faces a cliff has gone from: `[bearing, how far out at height 0, how much further a metre up, from, to which height]`.
 * @param {number[][]} [told.gullies] `[bearing, half its width in radians, depth, from, to which height, how it wanders]`.
 * @param {number[][]} [told.ledges] `[bearing, half its reach in radians, height, how far it stands out]`.
 * @param {number[][]} [told.caves] Mouths under the overhangs: `[bearing, the middle's height, half its width, half its height, depth]`.
 * @param {object} [told.gate] `{ a, y, half, height, depth }`: its bearing, its floor and its measures.
 * @param {object} told.crown `from`, the height it begins at; `base` and `rise` of its broken shoulders; `peaks`, `[east, south, height, how wide
 *   at the height `foot`]`; a `cleft`, `{ at, leans, along, half, deep }`; and the `bench`, `{ at, half, askew, level: [height, its fall east, its fall south] }`.
 * @param {object} world
 * @param {{ fbm: Function, ridged: Function, vnoise: Function }} world.noise `createNoise`'s own.
 * @param {number} world.seed Of its small hollows.
 * @returns {object} `within(x, y, z)`, whether there is rock; `cover`, how many metres of it at least lie round a point; `axisAt(y, out)`; `bench(x, z)`;
 *   `gate` with where it is (`at`); the `hollows`; `sheared(x, y, z)`, how far a point is on a sheared face, and `under(x, y, z)`, how near under a
 *   hollow's mouth, both 0 to 1.
 */
export function createTornRockShape(told, { noise, seed }) {
  const rock = { ...TORN_ROCK_SHAPE, ...told },
    { low, high, squash, axis: spine, crown, pocks } = rock,
    wall = wallTable(rock, noise),
    { bench, topAt } = crownOf({ peaks: [], ...crown }, noise),
    axis = [0, 0];
  function axisAt(y, out) {
    const root = sstep(...spine.root.between, y),
      up = sstep(...spine.crown.between, y);
    for (const i of [0, 1]) out[i] = spine.at[i] + root * spine.root.by[i] + up * spine.crown.by[i];
    return out;
  }
  // the wall's point on a bearing at a height, and a hollow set into it there
  function wallPoint(a, y) {
    axisAt(y, axis);
    const r = wall(a, y);
    return [axis[0] + Math.cos(a) * r, y, axis[1] + Math.sin(a) * r * squash];
  }
  const hollow = ([a, y, half, tall, deep]) => {
      const [x, , z] = wallPoint(a, y);
      return { x, y, z, c: Math.cos(a), s: Math.sin(a), half, tall, deep, reach: Math.max(half, tall, deep) };
    },
    random = mulberry32(seed),
    // few large and many small, thickest on the upper walls
    pock = () => {
      const size = pocks.size[0] + pocks.size[1] * random() ** 2.6;
      return [
        random() * TAU,
        lerp(...pocks.between, random() ** 0.75),
        size,
        size * lerp(0.7, 1.25, random()),
        size * lerp(0.8, 1.3, random()),
      ];
    },
    hollows = [...rock.caves, ...Array.from({ length: pocks.count }, pock)].map(hollow),
    gate = rock.gate && { ...rock.gate, at: wallPoint(rock.gate.a, rock.gate.y + 3) },
    fangsTo = Math.max(-Infinity, ...rock.fangs.map(fang => fang[4])) + 8;
  function cover(x, y, z) {
    if (y <= low || y >= high) return -1;
    axisAt(y, axis);
    const dx = x - axis[0],
      dz = (z - axis[1]) / squash;
    let round = wall(Math.atan2(dz, dx), y) - Math.hypot(dx, dz);
    if (y < fangsTo) round = Math.max(round, inFangs(rock.fangs, x, y, z));
    if (y > crown.from) round = Math.min(round, 0.6 * (topAt(x, z) - y)); // its peaks are steep: rock lies nearer beside than below
    return round;
  }
  return {
    cover,
    axisAt,
    bench,
    gate,
    hollows,
    within: (x, y, z) => cover(x, y, z) > 0 && !inHollows(hollows, x, y, z) && !(gate && inGate(gate, x, y, z)),
    sheared(x, y, z) {
      axisAt(y, axis);
      const dx = x - axis[0],
        dz = (z - axis[1]) / squash,
        near = ([b, out, slope, from, to]) =>
          sstep(5, 2, Math.abs(dx * Math.cos(b) + dz * Math.sin(b) - out - slope * y)) * sstep(from, from + 14, y) * sstep(to, to - 8, y);
      let most = 0;
      for (const cut of rock.sheared) most = Math.max(most, near(cut));
      return most;
    },
    under(x, y, z) {
      let most = 0;
      for (const h of hollows) {
        const fall = h.y - h.tall * 0.4 - y,
          [dx, dz] = [x - h.x, z - h.z];
        if (h.y < -20 || fall < -1 || fall > 14 || Math.abs(dx) > 9 || Math.abs(dz) > 9) continue;
        most = Math.max(most, sstep(h.half, h.half * 0.4, Math.abs(dz * h.c - dx * h.s)) * (1 - fall / 14));
      }
      return most;
    },
  };
}
