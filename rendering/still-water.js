/**
 * A land's still water where it meets its shore and the rivers that run into it: a lake's sheet of water for the open-water
 * material (`water-material.js`), fading under its shore; and a river's ribbon where it runs into a lake, or into the sea,
 * carried on past the river's end over the still water until it has faded out. The ribbon's line and levels are made here; its
 * geometry by `streamGeometry` (`geometry/stream.js`), which takes them.
 * @module
 */

import { sstep } from '../math/scalar.js';
import { partSheet, waterPlane } from './water-material.js';

/** How still water meets its shore and the rivers that run into it. In a lake's radii unless said: its shore lies at about one. */
export const STILL_WATER_SHAPE = {
  /** Half a lake's sheet of water, in its radii (its basin's rim stands out of it all round). */
  lakeSheet: 1.5,
  /** The sheet's squares along each side, for its fade at the shore to follow the lake's own outline. */
  lakeSegments: 48,
  /** In the lake's radii: where its sheet begins to fade, and where it is gone. */
  lakeFade: [1.15, 1.45],
  /** In the lake's radii: where a river's ribbon is gone, over the lake's own water, and where it begins to fade. So in its
   *  channel, which the sheet's fade crosses, one of the two is always whole and their meeting shows no edge. */
  ribbonFade: [0.9, 1.15],
  /** Metres a ribbon runs on past its river's end at the most. */
  mouthMost: 600,
  /** Metres a ribbon lies over the lake or sea it runs into at the least. */
  aboveStill: 0.03,
  /** Metres past its mouth over which a river's ribbon fades out over the sea. */
  seaFade: 160,
};

/**
 * How far out of a lake (x, z) lies across a band of its radii: 0 short of the band, 1 past it.
 * @param {{ x: number, z: number, rx: number, rz: number }} lake - The lake.
 * @param {number} x - World X.
 * @param {number} z - World Z.
 * @param {[number, number]} band - In the lake's radii: where the band begins, and where it ends.
 * @returns {number} 0 to 1.
 */
export function outOfLake(lake, x, z, [from, to]) {
  return sstep(from, to, Math.hypot((x - lake.x) / lake.rx, (z - lake.z) / lake.rz));
}

/**
 * The still water of a lake as one sheet for the open-water material, about the origin: the mesh made of it is set at the lake's
 * middle and level. The sheet is `lakeSheet` of the lake's radii each way, shown whole within `lakeFade[0]` of them and not at all
 * past `lakeFade[1]`, so that its edge lies under the shore and no line shows where the water ends.
 * @param {{ x: number, z: number, rx: number, rz: number }} lake - The lake.
 * @param {Partial<typeof STILL_WATER_SHAPE>} [shape] - Changes to {@link STILL_WATER_SHAPE}.
 * @returns {THREE.BufferGeometry}
 */
export function lakeSheet(lake, shape = {}) {
  const { lakeSheet: sheet, lakeSegments: segments, lakeFade: fade } = { ...STILL_WATER_SHAPE, ...shape };
  return partSheet(
    waterPlane(lake.rx * 2 * sheet, lake.rz * 2 * sheet, segments, segments),
    (x, z) => 1 - outOfLake(lake, lake.x + x, lake.z + z, fade),
  );
}

/**
 * A river's ribbon into a lake: at the lake's level or its own, whichever is higher, and let go across `ribbonFade` of the lake's
 * radii: whole over its channel, gone well out on the lake.
 * @param {{ x: number, z: number, rx: number, rz: number, level: number }} lake - The lake the river runs into.
 * @param {Partial<typeof STILL_WATER_SHAPE>} [shape] - Changes to {@link STILL_WATER_SHAPE}.
 * @returns {{ still: number, fadeAt: (x: number, z: number) => number }} The still water's level, and the visible share of a
 *   ribbon at a place (1 to 0): what {@link streamIntoStill} takes.
 */
export function intoLake(lake, shape = {}) {
  const { ribbonFade } = { ...STILL_WATER_SHAPE, ...shape };
  return { still: lake.level, fadeAt: (x, z) => outOfLake(lake, x, z, ribbonFade) };
}

/**
 * A river's ribbon into the sea at its mouth: at the level the river ends at (`still`), and let go over `seaFade` metres past the
 * mouth, measured along the river's last heading.
 * @param {number} still - The level the ribbon lies over the sea at: the river's own at its mouth.
 * @param {[number, number][]} points - The river's line, source to mouth.
 * @param {Partial<typeof STILL_WATER_SHAPE>} [shape] - Changes to {@link STILL_WATER_SHAPE}.
 * @returns {{ still: number, fadeAt: (x: number, z: number) => number }} What {@link streamIntoStill} takes.
 */
export function intoSea(still, points, shape = {}) {
  const { seaFade } = { ...STILL_WATER_SHAPE, ...shape },
    [ax, az] = points[points.length - 2],
    [bx, bz] = points[points.length - 1],
    step = Math.hypot(bx - ax, bz - az),
    headingX = (bx - ax) / step,
    headingZ = (bz - az) / step;
  return { still, fadeAt: (x, z) => sstep(seaFade, 0, (x - bx) * headingX + (z - bz) * headingZ) };
}

/**
 * A river's line carried on into still water (a lake, or the sea). The river's channel is carved below the still water's level near
 * its mouth, so the still water's sheet lies in it too: the line runs on past the river's end, along its last heading, until it is
 * over the still water (where `into.fadeAt` is 0), at most `mouthMost` metres. Along the river's own line the water is at the
 * river's level; past its end, at the river's mouth's level or the still water's level and `aboveStill`, whichever is higher. The
 * bed is the surface: nothing drives the water there but the river behind it.
 * @param {[number, number][]} points - The river's line, source to mouth: at least two points.
 * @param {(t: number) => number} level - The river's water level at `t` from 0 (source) to 1 (mouth).
 * @param {{ still: number, fadeAt: (x: number, z: number) => number }} into - The still water ({@link intoLake}, {@link intoSea}).
 * @param {Partial<typeof STILL_WATER_SHAPE>} [shape] - Changes to {@link STILL_WATER_SHAPE}.
 * @returns {{ points: [number, number][], surface: (t: number) => number, bed: number[] }} A ribbon's line, surface and bed, for
 *   `streamGeometry` with `into.fadeAt`.
 */
export function streamIntoStill(points, level, into, shape = {}) {
  const { mouthMost, aboveStill } = { ...STILL_WATER_SHAPE, ...shape },
    count = points.length,
    line = points.slice(),
    [ax, az] = line[count - 2],
    [bx, bz] = line[count - 1],
    step = Math.hypot(bx - ax, bz - az);
  // on along the river's last heading until it is over the still water
  for (let k = 1; into.fadeAt(...line[line.length - 1]) > 0 && k <= mouthMost / step; k++)
    line.push([bx + (bx - ax) * k, bz + (bz - az) * k]);
  const length = line.length,
    surface = t => Math.max(into.still + aboveStill, level(Math.min(1, (t * (length - 1)) / (count - 1))));
  return { points: line, surface, bed: line.map((place, at) => surface(at / (length - 1))) };
}
