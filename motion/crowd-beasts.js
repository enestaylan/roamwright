/**
 * Ambient town and farmyard animals (dogs, cats, hens): generic kind presets and waypoint planners
 * that scatter animals along pedestrian street legs or around yard/camp spots as instanced herds.
 * @module
 */

import { TAU } from '../math/scalar.js';
import { walkRound } from './crowd-routine.js';

const NEAREST = 4;

/**
 * Default presets for small ambient town and farmyard animals (`dog`, `cat`, `hen`).
 * Each entry defines build kind, scale `[min, spread]`, walking speed (m/s), weighted halt rests
 * `[name, probability, [minSeconds, maxSeconds]]`, LOD skin levels, draw reach (m), and coat tints.
 */
export const STREET_BEAST_KINDS = Object.freeze({
  dog: {
    build: 'dog',
    look: { kind: 'hound', breed: 'cur', h: 1, c1: 0xc8b090, c2: 0x8a7050, girth: 1.02, depth: 1.02, bone: 0.98 },
    size: [0.32, 0.07],
    speed: 1.3,
    rests: [
      ['sniff', 0.45, [3, 10]],
      ['sit', 0.25, [12, 40]],
      ['lie', 0.3, [40, 150]],
    ],
    span: 32,
    side: 0.7,
    levels: [
      { skin: 0, cell: 0, from: 0, most: NEAREST },
      { skin: 1, cell: 0, from: 8 },
      { skin: 1, cell: 0.14, from: 28 },
    ],
    reach: 160,
    tints: [0xffffff, 0xd8b090, 0xa88a70, 0x7a6858, 0xc0b8a8, 0x6a5a4c],
  },
  cat: {
    build: 'cat',
    look: { kind: 'hound', breed: 'cat', h: 1, c1: 0xb8a68a, c2: 0x5a4636 },
    size: [0.16, 0.03],
    speed: 0.5,
    rests: [
      ['sit', 0.45, [20, 70]],
      ['lie', 0.55, [60, 240]],
    ],
    span: 14,
    side: 0.9,
    levels: [
      { skin: 0, cell: 0, from: 0, most: NEAREST },
      { skin: 1, cell: 0, from: 5 },
      { skin: 1, cell: 0.2, from: 18 },
    ],
    reach: 90,
    tints: [0xffffff, 0xe0a060, 0x9a9a9a, 0x6a605a, 0xf4eee4],
  },
  hen: {
    build: 'hen',
    coat: 'brown',
    size: [0.88, 0.16],
    speed: 0.25,
    moments: 12,
    rests: [
      ['peck', 0.85, [5, 18]],
      ['settle', 0.15, [30, 100]],
    ],
    levels: [
      { skin: 0, cell: 0, from: 0 },
      { skin: 1, cell: 0.025, from: 10 },
    ],
    reach: 80,
    tints: [0xffffff, 0xd8c8b8, 0xb89888, 0xf0e0c8],
  },
});

/**
 * Extracts walk segments longer than `least` metres from a crowd member list as `[x, z, dx, dz, len]`.
 *
 * @param {object[]} people Crowd records (with `legs` or `sp`/`len`).
 * @param {number} [least=6] Minimum segment length in metres.
 * @returns {Array<[number, number, number, number, number]>}
 */
export function waysOf(people, least = 6) {
  const ways = [];
  for (const g of people)
    if (g.legs) {
      for (const l of g.legs) if (l.len > least) ways.push([l.x0, l.z0, l.dx, l.dz, l.len]);
    } else if (g.sp > 0 && g.len > least) ways.push([g.ax, g.az, g.dx, g.dz, g.len]);
  return ways;
}

/**
 * Draws a weighted rest index and duration (seconds) from a beast kind's `rests` table.
 * @param {object} kind Beast kind preset.
 * @param {() => number} R Seeded RNG.
 * @returns {{ rest: number, w: number }}
 */
export function restOf(kind, R) {
  let pick = R(),
    k = 0;
  while (k < kind.rests.length - 1 && pick > kind.rests[k][1]) pick -= kind.rests[k++][1];
  const [least, most] = kind.rests[k][2];
  return { rest: k, w: least + R() * (most - least) };
}

/**
 * Compiles a closed walk round through `[x, z]` waypoints with per-halt rest poses for a beast kind.
 * @param {object} kind Beast kind preset.
 * @param {() => number} R Seeded RNG.
 * @param {Array<[number, number]>} points Waypoint coordinates in metres.
 * @returns {ReturnType<typeof walkRound>}
 */
export function roundThrough(kind, R, points) {
  const halts = points.map(([x, z]) => ({ x, z, ...restOf(kind, R) })),
    g = walkRound(halts, kind.speed, { rng: R, size: kind.size[0], spread: kind.size[1] });
  g.legs.forEach((leg, i) => {
    const halt = halts[(i + 1) % halts.length];
    leg.graze = true;
    leg.rest = halt.rest;
  });
  return g;
}

/**
 * Plans a beast's round of 2 to 4 halts along a pedestrian way segment `[x0, z0, dx, dz, len]`.
 * @param {object} kind Beast kind preset.
 * @param {() => number} R Seeded RNG.
 * @param {[number, number, number, number, number]} way Street segment.
 * @returns {ReturnType<typeof walkRound>}
 */
export function wayRound(kind, R, way) {
  const [x0, z0, dx, dz, len] = way,
    span = Math.min(len, kind.span),
    start = R() * (len - span),
    n = 2 + Math.floor(R() * 3),
    points = [];
  for (let i = 0; i < n; i++) {
    const u = (start + R() * span) / len,
      across = (R() - 0.5) * 2 * kind.side;
    points.push([x0 + dx * u - (dz / len) * across, z0 + dz * u + (dx / len) * across]);
  }
  return roundThrough(kind, R, points);
}

/**
 * Creates `streetBeasts` and `beastsAbout` helpers bound to a world's `addCrowd` and `herdLook` functions.
 *
 * @param {object} config
 * @param {Function} config.addCrowd Crowd registration function `(list, tones, cx, cz, range, kind, beasts, spaceId)`.
 * @param {Function} config.herdLook Herd skin look registry `(build, coat, options)`.
 * @param {Record<string, object>} [config.kinds=STREET_BEAST_KINDS] Beast kind presets.
 * @returns {{ streetBeasts: Function, beastsAbout: Function }}
 */
export function createStreetBeasts({ addCrowd, herdLook, kinds = STREET_BEAST_KINDS }) {
  const lookOf = K =>
    herdLook(K.build, K.coat ?? K.look.breed, {
      levels: K.levels,
      speed: K.speed,
      moments: K.moments,
      rests: K.rests.map(r => r[0]),
      look: K.look ?? null,
      size: K.look ? K.size[0] + K.size[1] / 2 : 1,
      reach: K.reach,
      peck: K.build === 'hen',
    });

  /**
   * Populates `dogs` dogs and `cats` cats along the pedestrian ways of `people`.
   */
  function streetBeasts(people, R, dogs, cats, cx, cz, range, sp) {
    const ways = waysOf(people, 6);
    if (!ways.length) return;
    for (const [K, n] of [
      [kinds.dog, dogs],
      [kinds.cat, cats],
    ]) {
      if (!n || !K) continue;
      const list = Array.from({ length: n }, () => wayRound(K, R, ways[Math.floor(R() * ways.length)]));
      addCrowd(list, K.tints, cx, cz, range, 'herd', lookOf(K), sp);
    }
  }

  /**
   * Populates beasts of `kind` (`'hen'`, `'dog'`, or `'cat'`) wandering around each `[x, z, count, reach]` spot.
   */
  function beastsAbout(kind, spots, R, cx, cz, range, sp) {
    const K = kinds[kind],
      list = [];
    for (const [x, z, n, reach] of spots)
      for (let i = 0; i < n; i++) {
        const points = [];
        for (let k = 0; k < 3 + Math.floor(R() * 3); k++) {
          const a = R() * TAU,
            r = 0.3 + R() * (reach - 0.3);
          points.push([x + Math.cos(a) * r, z + Math.sin(a) * r]);
        }
        list.push(roundThrough(K, R, points));
      }
    if (list.length) addCrowd(list, K.tints, cx, cz, range, 'herd', lookOf(K), sp);
  }

  return { streetBeasts, beastsAbout };
}
