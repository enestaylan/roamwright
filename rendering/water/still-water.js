/**
 * A land's still water where it meets its shore and the rivers that run into it: a lake's sheet of water for the open-water
 * material (`water-material.js`), fading under its shore; and a river's ribbon where it runs into a lake, or into the sea,
 * carried on past the river's end over the still water until it has faded out, or let go where its river comes to nothing on dry
 * land. The ribbon's line and levels are made here; its geometry
 * by `streamGeometry` (`geometry/land/stream.js`), which takes them.
 *
 * ```js
 * const lake = { x: 0, z: 0, rx: 120, rz: 80, level: 4 },
 *   { position } = lakeSheet(lake).attributes;
 * ```
 *
 * @level part
 * @need a lake's sheet, and a river that runs into it without a seam
 * @module
 */

import { sstep } from '../../math/numbers/scalar.js';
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
  /** Where the sea's shore is known ({@link seaShore}), metres either side of it over which a river's ribbon fades out instead: whole
   *  this far short of it, gone this far past it, so the river's own water ends at the shore and lies on none of the sea's shallows. */
  shoreFade: [-10, 30],
  /** Metres from a river's edge to where {@link seaShore} reads its banks, clear of the channel cut under them. */
  bankOut: 15,
  /** Metres between the places {@link seaShore} reads. */
  shoreStep: 4,
};

/**
 * Where a river meets the sea's shore: how far along its last heading from its last point (negative upstream of it) the ground
 * on both its banks first lies under the sea, reading `bankOut` metres out from its edges. Walks back up the river while its last
 * point's banks are under the sea already (a mouth drawn out past the shore), and on along its heading, up to `mouthMost`
 * metres, while they stand out of it (a mouth drawn short of the shore, or a beach across it).
 * @param {[number, number][]} points - The river's line, source to mouth: at least two points.
 * @param {object} options
 * @param {(x: number, z: number) => number} options.ground - The ground's height in metres.
 * @param {number} options.level - The sea's level.
 * @param {number} options.width - The river's width in metres.
 * @param {Partial<typeof STILL_WATER_SHAPE>} [shape] - Changes to {@link STILL_WATER_SHAPE}.
 * @returns {number} Metres along the last heading from the last point to the shore.
 */
export function seaShore(points, { ground, level, width }, shape = {}) {
  const { mouthMost, bankOut, shoreStep } = { ...STILL_WATER_SHAPE, ...shape },
    count = points.length,
    [ax, az] = points[count - 2],
    [bx, bz] = points[count - 1],
    length = Math.hypot(bx - ax, bz - az),
    hx = (bx - ax) / length,
    hz = (bz - az) / length,
    out = width / 2 + bankOut;
  // whether the ground both sides of (x, z), across a heading, lies under the sea
  const wet = (x, z, ux, uz) => ground(x - uz * out, z + ux * out) < level && ground(x + uz * out, z - ux * out) < level;
  if (wet(bx, bz, hx, hz)) {
    // back up the river, segment by segment, to where a bank stands out of the sea
    let along = 0;
    for (let i = count - 1; i > 0 && -along < mouthMost; i--) {
      const [px, pz] = points[i - 1],
        [qx, qz] = points[i],
        span = Math.hypot(qx - px, qz - pz) || 1,
        ux = (qx - px) / span,
        uz = (qz - pz) / span;
      for (let d = shoreStep; d <= span; d += shoreStep) if (!wet(qx - ux * d, qz - uz * d, ux, uz)) return along - d + shoreStep;
      along -= span;
    }
    return along;
  }
  for (let d = shoreStep; d <= mouthMost; d += shoreStep) if (wet(bx + hx * d, bz + hz * d, hx, hz)) return d;
  return mouthMost;
}

/** A lake's plain elliptical shore: how far out of it a place lies, in its radii. */
const ellipseReach = (lake, x, z) => Math.hypot((x - lake.x) / lake.rx, (z - lake.z) / lake.rz);

/**
 * @callback LakeReach - How far out of a lake a place lies, in its radii, by the shore its land cut (1 at the shore): a ragged
 * one is `geometry/land/ragged-outline.js`'s `lakeReach`. The plain ellipse's when none is given.
 * @param {number} x - World X.
 * @param {number} z - World Z.
 * @returns {number}
 */

/**
 * How far out of a lake (x, z) lies across a band of its radii: 0 short of the band, 1 past it.
 * @param {{ x: number, z: number, rx: number, rz: number }} lake - The lake.
 * @param {number} x - World X.
 * @param {number} z - World Z.
 * @param {[number, number]} band - In the lake's radii: where the band begins, and where it ends.
 * @param {LakeReach} [reach] - The lake's shore, where it is not its plain ellipse.
 * @returns {number} 0 to 1.
 */
export function outOfLake(lake, x, z, [from, to], reach = null) {
  return sstep(from, to, reach ? reach(x, z) : ellipseReach(lake, x, z));
}

/**
 * The still water of a lake as one sheet for the open-water material, about the origin: the mesh made of it is set at the lake's
 * middle and level. The sheet is `lakeSheet` of the lake's radii each way, shown whole within `lakeFade[0]` of them and not at all
 * past `lakeFade[1]`, so that its edge lies under the shore and no line shows where the water ends. A ragged shore reaches
 * further out than the ellipse here and there: give its `lakeSheet` wide enough to hold it.
 * @param {{ x: number, z: number, rx: number, rz: number }} lake - The lake.
 * @param {Partial<typeof STILL_WATER_SHAPE>} [shape] - Changes to {@link STILL_WATER_SHAPE}.
 * @param {LakeReach} [reach] - The lake's shore, where it is not its plain ellipse: the sheet fades by it.
 * @returns {THREE.BufferGeometry}
 */
export function lakeSheet(lake, shape = {}, reach = null) {
  const { lakeSheet: sheet, lakeSegments: segments, lakeFade: fade } = { ...STILL_WATER_SHAPE, ...shape };
  return partSheet(
    waterPlane(lake.rx * 2 * sheet, lake.rz * 2 * sheet, segments, segments),
    (x, z) => 1 - outOfLake(lake, lake.x + x, lake.z + z, fade, reach),
  );
}

/**
 * A river's ribbon into a lake: at the lake's level or its own, whichever is higher, and let go across `ribbonFade` of the lake's
 * radii: whole over its channel, gone well out on the lake.
 * @param {{ x: number, z: number, rx: number, rz: number, level: number }} lake - The lake the river runs into.
 * @param {Partial<typeof STILL_WATER_SHAPE>} [shape] - Changes to {@link STILL_WATER_SHAPE}.
 * @param {LakeReach} [reach] - The lake's shore, where it is not its plain ellipse.
 * @returns {{ still: number, fadeAt: (x: number, z: number) => number }} The still water's level, and the visible share of a
 *   ribbon at a place (1 to 0): what {@link streamIntoStill} takes.
 */
export function intoLake(lake, shape = {}, reach = null) {
  const { ribbonFade } = { ...STILL_WATER_SHAPE, ...shape };
  return { still: lake.level, fadeAt: (x, z) => outOfLake(lake, x, z, ribbonFade, reach) };
}

/**
 * A river's ribbon into the sea at its mouth: at the level the river ends at (`still`), and let go over `seaFade` metres past the
 * mouth, measured along the river's last heading; or, given the ground, the sea's level and the river's width, across
 * `shoreFade` about where its banks go under the sea ({@link seaShore}), so it ends at the shore wherever its line was drawn to.
 * @param {number} still - The level the ribbon lies over the sea at: the river's own at its mouth.
 * @param {[number, number][]} points - The river's line, source to mouth.
 * @param {Partial<typeof STILL_WATER_SHAPE>} [shape] - Changes to {@link STILL_WATER_SHAPE}.
 * @param {{ ground: (x: number, z: number) => number, level: number, width: number }} [shore] - The ground, the sea's level and
 *   the river's width, to find its shore by.
 * @returns {{ still: number, fadeAt: (x: number, z: number) => number }} What {@link streamIntoStill} takes.
 */
export function intoSea(still, points, shape = {}, shore = null) {
  const { seaFade, shoreFade } = { ...STILL_WATER_SHAPE, ...shape },
    [ax, az] = points[points.length - 2],
    [bx, bz] = points[points.length - 1],
    step = Math.hypot(bx - ax, bz - az),
    headingX = (bx - ax) / step,
    headingZ = (bz - az) / step;
  if (shore) {
    const at = seaShore(points, shore, shape);
    return { still, fadeAt: (x, z) => sstep(at + shoreFade[1], at + shoreFade[0], (x - bx) * headingX + (z - bz) * headingZ) };
  }
  return { still, fadeAt: (x, z) => sstep(seaFade, 0, (x - bx) * headingX + (z - bz) * headingZ) };
}

/**
 * A river that leaves a land's window high above the sea rather than entering a lake or the sea: fades out cleanly
 * over the final `fade` metres along its last heading, without extending past its last point.
 * @param {[number, number][]} points - The river's line, source to end: at least two points.
 * @param {number} [fade=STILL_WATER_SHAPE.seaFade] - Metres before the last point over which the ribbon fades out.
 * @returns {{ fadeAt: (x: number, z: number) => number }}
 */
export function intoEdge(points, fade = STILL_WATER_SHAPE.seaFade) {
  const [ax, az] = points[points.length - 2],
    [bx, bz] = points[points.length - 1],
    step = Math.hypot(bx - ax, bz - az) || 1,
    headingX = (bx - ax) / step,
    headingZ = (bz - az) / step;
  return { fadeAt: (x, z) => sstep(0, fade, -((x - bx) * headingX + (z - bz) * headingZ)) };
}

/**
 * A river's ribbon that ends on dry land, where its bed comes to nothing (a river with `dies`, `geometry/land/land-waters.js`): whole
 * along its line, and let go over its last `fade` metres.
 * @param {[number, number][]} points - The river's line, source to end: at least two.
 * @param {(t: number) => number} level - The river's water level at `t` from 0 (source) to 1 (end).
 * @param {object} [options]
 * @param {number} [options.fade=900] - Metres before its end over which the ribbon is let go.
 * @returns {{ points: [number, number][], surface: (t: number) => number, bed: number[], fadeAt: (x: number, z: number) => number }} A ribbon's
 *   line, surface, bed and visible share at a point of the line (1 to 0), for `streamGeometry`.
 */
export function streamDying(points, level, { fade = 900 } = {}) {
  const last = points.length - 1,
    shares = new Map();
  let left = 0; // metres from a point to the end
  for (let i = last; i >= 0; i--) {
    if (i < last) left += Math.hypot(points[i + 1][0] - points[i][0], points[i + 1][1] - points[i][1]);
    if (left > fade) break;
    shares.set(`${points[i][0]},${points[i][1]}`, sstep(0, fade, left));
  }
  return { points, surface: level, bed: points.map((_, i) => level(i / last)), fadeAt: (x, z) => shares.get(`${x},${z}`) ?? 1 };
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

/**
 * The ribbon of a river of a land's waters as it leaves its sheet: carried on into the lake it runs into and faded over it, let go at the
 * shore where its banks go under the sea, wherever its line was drawn to, or before its bed comes to nothing where it dies on dry land.
 * @param {object} channel - The river as the ground was cut (`createLandWaters`' `channels`): its `fine` line, `level`, `width`, and `into` or `dies`.
 * @param {object} options
 * @param {{ id: string, level: number }[]} options.lakes - The land's lakes.
 * @param {(lake: object) => ((x: number, z: number) => number)} options.shoreOf - Makes a lake's ragged shore, in its radii ({@link outOfLake}'s `reach`).
 * @param {(x: number, z: number) => number} options.ground - The ground it runs over, on the land's sheet and past it.
 * @param {number} options.sea - The sea's level.
 * @param {number} [options.dyingFade=1200] - Metres before its end over which a dying river goes.
 * @returns {{ points: number[][], surface: (t: number) => number, bed: number[], fadeAt: (x: number, z: number) => number }} The ribbon's line, its
 *   water's level at a share of it, its bed point by point, and how far it is seen at a place, 1 to 0, for `streamGeometry`.
 */
export function riverRibbon(channel, { lakes, shoreOf, ground, sea, dyingFade = 1200 }) {
  const { fine, level, width } = channel;
  if (channel.dies) return streamDying(fine, level, { fade: dyingFade });
  const sink = lakes.find(lake => lake.id === channel.into),
    into = sink ? intoLake(sink, {}, shoreOf(sink)) : intoSea(level(1), fine, {}, { ground, level: sea, width });
  return { ...streamIntoStill(fine, level, into), fadeAt: into.fadeAt };
}
