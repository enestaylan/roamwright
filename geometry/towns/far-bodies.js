/**
 * Bodies with a shape of their own among far houses: a tower with a head, a great mosque, a silo, a stadium. Each is told by its parts, bodies turned round an upright line and blocks that stand
 * on an outline, and becomes walls for the material of `createFarHouses` (rendering/towns/far-houses.js), so that however many there are they cost no draw of their own. Worker-safe: arrays only.
 *
 * ```js
 * const walls = createFarWalls();
 * raiseFarBody(walls, 'all', { x: 9000, y: 40, z: 0, parts: [
 *   { turned: [[6, 0], [4, 80], [14, 86], [14, 94], [0, 104]], wall: 0xd9d5c9, isLit: true },
 *   { block: [60, 40], from: 0, to: 12, wall: 0xe2ddd0, roof: 0x9b9890, windows: { kind: 2, bay: 3.2, storey: 3.7 } },
 * ] });
 * walls.close(); // files for `createFarHouses`
 * ```
 *
 * @level place
 * @need the landmarks of a skyline: what one knows a city by from far off
 * @module
 */
import { trianglesOf } from '../../math/plane/polygon-cut.js';
import { polygonArea } from '../../math/plane/polygon.js';

/** What the shader reads in the place of a kind of windows: on a roof, on the walls of a stair head, and on stone that floodlights shine on at night. */
export const PLAIN = Object.freeze({ roof: 255, stair: 254, lit: 253 });

/**
 * A dome's profile, for a part's `turned`.
 *
 * @param {number} radius At its foot. @param {number} foot The height of that, @param {number} rise and how much higher its top is, metres.
 * @param {number} [steps=5] In how many straight pieces it is bent.
 * @returns {number[][]} Radius and height, from the foot to the top.
 */
export const domeOf = (radius, foot, rise, steps = 5) =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const a = (i / steps) * (Math.PI / 2);
    return [i === steps ? 0 : radius * Math.cos(a), foot + rise * Math.sin(a)];
  });

/**
 * A mosque of the Ottoman kind as parts: its hall, a dome on a drum with windows, half domes that lean on it from four sides and small ones in the corners when it is a great one, and its minarets with
 * their balconies and pointed lead caps.
 *
 * @param {object} o Metres.
 * @param {number} o.long @param {number} o.deep @param {number} o.high The hall, to the edge of its roof.
 * @param {number} o.radius @param {number} o.top Of the great dome: half its breadth, and how high it reaches.
 * @param {number} o.tall The minarets, to their tips. @param {number} [o.balconies=1] On each of them.
 * @param {boolean} [o.isGreat=false] With half domes, and a minaret at each corner instead of one.
 * @param {number} [o.foot=0] How far down its walls go, for ground that slopes. @param {number} o.wall @param {number} o.lead `0xrrggbb`. @param {FarPart['windows']} [o.windows] Of the hall.
 * @returns {FarPart[]}
 */
export function mosqueParts({ long, deep, high, radius, top, tall, balconies = 1, isGreat = false, foot = 0, wall, lead, windows }) {
  const rise = Math.min(radius * 0.9, (top - high) * 0.72),
    drum = top - rise,
    slim = tall / 52,
    shaft = [[slim * 1.5, foot], [slim * 1.5, high], [slim, high * 1.25]]; // prettier-ignore
  for (let i = 0; i < balconies; i++) {
    const at = tall * (0.76 - (balconies - 1 - i) * 0.14),
      thick = slim * (1 - i * 0.06);
    shaft.push([thick, at - slim * 2], [slim * 1.75, at], [slim * 1.75, at + slim * 0.9], [thick * 0.9, at + slim]);
  }
  const cap = tall * 0.87,
    corners = [[1, -1], [1, 1], [-1, 1], [-1, -1]], // prettier-ignore
    sides = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // prettier-ignore
  shaft.push([slim * 0.85, cap]);
  return [
    { block: [long, deep], from: foot, to: high, wall, roof: lead, windows },
    { turned: [[radius * 1.04, high - 0.5], [radius * 1.04, drum]], sides: 20, wall, windows: { kind: 5, bay: 3.2, storey: Math.max(3, drum - high) } }, // prettier-ignore
    { turned: domeOf(radius, drum, rise), sides: 20, wall: lead, isLit: true },
    ...(isGreat ? sides : []).map(([sx, sz]) => ({
      at: [sx * radius * 0.95, sz * radius * 0.95],
      turned: domeOf(Math.min(radius * 0.92, Math.min(long, deep) / 2 - radius * 0.95 + radius * 0.4), high - 0.5, drum - high + 0.5),
      sides: 16,
      wall: lead,
      isLit: true,
    })),
    ...(isGreat ? corners : []).map(([sx, sz]) => ({
      at: [sx * (long / 2 - radius * 0.32), sz * (deep / 2 - radius * 0.32)],
      turned: domeOf(radius * 0.28, high - 0.5, radius * 0.24, 3),
      sides: 10,
      wall: lead,
      isLit: true,
    })),
    ...corners.slice(0, isGreat ? 4 : 1).flatMap(([sx, sz]) => {
      const at = [(sx * long) / 2, (sz * deep) / 2];
      return [
        { at, turned: shaft, sides: 8, wall, isLit: true },
        { at, turned: [[slim * 1.05, cap], [0, tall]], sides: 8, wall: lead }, // prettier-ignore
      ];
    }),
  ];
}

const rgb = hex => [hex >> 16, (hex >> 8) & 255, hex & 255];

/**
 * Walls and roofs corner by corner, file by file: they are drawn a file at a time, so that those behind the eye are not.
 *
 * @returns {{ face: (file: string, corners: number[][], look: number[], seed: number, tells?: number[][] | null) => void, close: () => object[] }} `face` takes three or four corners, `look` as red, green, blue and
 *   the kind, 0 to 255 each, and for each corner how many bays along its wall and how many storeys up it lies.
 */
export function createFarWalls() {
  const files = new Map(),
    fileOf = file => files.get(file) ?? files.set(file, { positions: [], normals: [], walls: [], looks: [], seeds: [] }).get(file);
  function corner(to, [x, y, z], normal, wall, look, seed) {
    to.positions.push(x, y, z);
    to.normals.push(...normal.map(value => Math.round(value * 127)), 0);
    to.walls.push(...wall);
    to.looks.push(...look);
    to.seeds.push(seed);
  }
  const faceOf = (a, b, c) => {
    const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]],
      normal = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx],
      long = Math.hypot(...normal) || 1;
    return normal.map(value => value / long);
  };
  return {
    face(file, corners, look, seed, tells = null) {
      const to = fileOf(file),
        normal = faceOf(...corners);
      for (const i of corners.length > 3 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2])
        corner(to, corners[i], normal, tells ? tells[i] : [0, 0], look, seed);
    },
    close: () =>
      [...files].map(([file, { positions, normals, walls, looks, seeds }]) => ({
        file,
        positions: Float32Array.from(positions),
        normals: Int8Array.from(normals),
        walls: Float32Array.from(walls),
        looks: Uint8Array.from(looks),
        seeds: Uint8Array.from(seeds, seed => seed & 255),
      })),
  };
}

/**
 * @typedef {object} FarPart One part of a body, in metres from its middle, `at` east and south of it before the body is turned.
 * @property {number[]} [at=[0, 0]] @property {number[][]} [turned] Radius and height, from the foot to the top. @property {number} [sides=12] Of what is turned.
 * @property {number} [lies=0] What is turned lies on its side along so many radians from east to south, half of it in the ground: a vault. Its heights then run along it.
 * @property {number[]} [block] Length and depth of an oblong, or @property {number[][]} [outline] the outline, @property {number} [from=0] @property {number} [to] from one height to another.
 * @property {number} wall `0xrrggbb` @property {number} [roof=wall] The colour of the top.
 * @property {{ kind: number, bay: number, storey: number }} [windows] As in `FAR_LOOKS`; none without. @property {boolean} [isLit=false] Whether floodlights shine on it at night.
 */

/**
 * @param {ReturnType<typeof createFarWalls>} walls @param {string} file
 * @param {{ x: number, y: number, z: number, turn?: number, parts: FarPart[], seed?: number }} body Where it stands, metres, and how far it is turned from east to south, radians.
 */
export function raiseFarBody(walls, file, { x, y, z, turn = 0, parts, seed = 0 }) {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)],
    set = ([px, py, pz]) => [x + px * cos - pz * sin, y + py, z + px * sin + pz * cos];
  for (const {
    at: [ax, az] = [0, 0],
    turned,
    sides = 12,
    lies,
    block,
    outline,
    from = 0,
    to,
    wall,
    roof = wall,
    windows,
    isLit,
  } of parts) {
    const bare = isLit ? PLAIN.lit : PLAIN.stair,
      look = [...rgb(wall), windows?.kind ?? bare];
    if (turned) {
      const [lc, ls] = [Math.cos(lies ?? 0), Math.sin(lies ?? 0)],
        point = ([r, h], k) => {
          const a = (k / sides) * Math.PI * 2,
            [u, v] = [Math.cos(a) * r, Math.sin(a) * r];
          return set(lies === undefined ? [ax + u, h, az + v] : [ax + h * lc + v * ls, u, az + h * ls - v * lc]);
        },
        { bay = 1, storey = 1 } = windows ?? {};
      for (let i = 0; i + 1 < turned.length; i++) {
        const [low, high] = [turned[i], turned[i + 1]],
          round = Math.max(1, Math.round((Math.PI * 2 * Math.max(low[0], high[0])) / bay / sides));
        for (let k = 0; k < sides; k++) {
          const corners = [point(low, k + 1), point(low, k), point(high, k), point(high, k + 1)],
            tells = [[(k + 1) * round, low[1] / storey], [k * round, low[1] / storey], [k * round, high[1] / storey], [(k + 1) * round, high[1] / storey]], // prettier-ignore
            // a ring that has no breadth is a point
            kept = [0, 1, 2, 3].filter(c => (c !== 0 || low[0] > 0) && (c !== 3 || high[0] > 0));
          walls.face(file, kept.map(c => corners[c]), look, seed, windows ? kept.map(c => tells[c]) : null); // prettier-ignore
        }
      }
      continue;
    }
    const [l, d] = (block ?? [0, 0]).map(value => value / 2),
      told = outline ?? [[-l, -d], [l, -d], [l, d], [-l, d]], // prettier-ignore
      points = polygonArea(told) < 0 ? [...told].reverse() : told;
    points.forEach(([px, pz], i) => {
      const [qx, qz] = points[(i + 1) % points.length],
        { bay = 1, storey = 1 } = windows ?? {},
        bays = Math.max(1, Math.round(Math.hypot(qx - px, qz - pz) / bay)),
        [foot, top] = [from / storey, to / storey];
      walls.face(
        file,
        [[ax + qx, from, az + qz], [ax + qx, to, az + qz], [ax + px, to, az + pz], [ax + px, from, az + pz]].map(set), // prettier-ignore
        look,
        seed,
        [[0, foot], [0, top], [bays, top], [bays, foot]], // prettier-ignore
      );
    });
    for (const triangle of trianglesOf(points)) {
      const up = polygonArea(triangle) > 0 ? triangle : [...triangle].reverse();
      walls.face(file, up.map(([px, pz]) => set([ax + px, to, az + pz])), [...rgb(roof), isLit ? PLAIN.lit : PLAIN.roof], seed, up.map(([px, pz]) => [px / 9, pz / 9])); // prettier-ignore
    }
  }
}
