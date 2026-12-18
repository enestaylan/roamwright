/**
 * A land's still water where it meets its shore and the rivers that run into it: a lake's sheet of water for the open-water
 * material (`water-material.js`), fading under its shore; and a river's ribbon where it runs into a lake, or into the sea,
 * carried on past the river's end over the still water until it has faded out, or on from both its ends to the rim of the land
 * past the sheet's edge. The ribbon's line and levels are made here; its
 * geometry by `streamGeometry` (`geometry/stream.js`), which takes them.
 * @module
 */

import { clamp, sstep } from '../math/scalar.js';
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
 * @param {object} o
 * @param {(x: number, z: number) => number} o.ground - The ground's height in metres.
 * @param {number} o.level - The sea's level.
 * @param {number} o.width - The river's width in metres.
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
 * one is `geometry/ragged-outline.js`'s `lakeReach`. The plain ellipse's when none is given.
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
 * Carries an upland river past a land sheet's edge across the sloping outer terrain: keeps every in-sheet point at its own
 * elevation, extends along the final heading in `step`-metre increments hugging `ground(x, z)` strictly downhill so the water
 * never floats into the air, and over the final `fade` metres gently sinks `sink` metres below the outer terrain while fading
 * out to zero opacity.
 * @param {[number, number][]} points - The river's in-sheet line, source to last in-sheet point (at least two points).
 * @param {(t: number) => number} surface - Surface elevation along `points`, `t` in `[0, 1]`.
 * @param {object} options
 * @param {(x: number, z: number) => number} options.ground - Ground elevation at `(x, z)` across both inner and outer land.
 * @param {number} [options.depth=3] - River depth in metres (`bed = surface - depth`).
 * @param {number} [options.step=40] - Spacing in metres between extended outer points.
 * @param {number} [options.run=1600] - Total extension past the last in-sheet point, in metres.
 * @param {number} [options.sink=1.8] - Metres below outer ground that the ribbon sinks to over its final `fade` stretch.
 * @param {number} [options.fade=650] - Final stretch in metres over which the ribbon sinks under ground and fades out.
 * @returns {{ points: [number, number][], surface: (t: number) => number, bed: number[], fadeAt: (x: number, z: number) => number }}
 */
export function streamPastEdge(points, surface, { ground, depth = 3, step = 40, run = 1600, sink = 1.8, fade = 650 }) {
  const n = points.length,
    [ax, az] = points[n - 2],
    [bx, bz] = points[n - 1],
    seg = Math.hypot(bx - ax, bz - az) || 1,
    hx = (bx - ax) / seg,
    hz = (bz - az) / seg,
    steps = Math.max(1, Math.round(run / step)),
    outPoints = points.slice(),
    levels = points.map((_, i) => surface(i / (n - 1))),
    beds = levels.map(y => y - depth);
  let prev = levels[n - 1];
  for (let i = 1; i <= steps; i++) {
    const d = (i / steps) * run,
      px = bx + hx * d,
      pz = bz + hz * d,
      g = ground(px, pz),
      follow = Number.isFinite(g) ? Math.min(prev, g + 0.14) : prev;
    prev = follow;
    const drop = sink * sstep(Math.max(0, run - fade), run, d),
      y = follow - drop;
    outPoints.push([px, pz]);
    levels.push(y);
    beds.push(y - depth);
  }
  const last = outPoints.length - 1;
  return {
    points: outPoints,
    surface: t => {
      const u = clamp(t, 0, 1) * last,
        i = Math.min(last - 1, Math.floor(u));
      return levels[i] + (levels[i + 1] - levels[i]) * (u - i);
    },
    bed: beds,
    fadeAt: (x, z) => {
      const along = (x - bx) * hx + (z - bz) * hz;
      return along <= run - fade ? 1 : sstep(run, run - fade, along);
    },
  };
}

/**
 * A river's ribbon carried straight on from both its ends to the rim of the land past a land sheet's edge: for a river that
 * leaves its window on either side across a plain, where the land past the edge carries its valley on as it was, so its first
 * and last points must run square to the edges they cross. Each run follows the heading the river leaves its end by, at the
 * level of that end (the valley it lies in is carried on level), and the ribbon is let go over the last `fade` metres before
 * each rim, where the far haze has taken it.
 * @param {[number, number][]} points - The river's line, source to mouth: at least two.
 * @param {(t: number) => number} level - The river's water level at `t` from 0 (source) to 1 (mouth).
 * @param {object} options
 * @param {number | [number, number]} options.run - Metres of straight run from each end: one number for both, or the source's and the mouth's.
 * @param {number} [options.step=40] - Metres between the points of a run.
 * @param {number} [options.fade=600] - Metres before each rim over which the ribbon is let go.
 * @returns {{ points: [number, number][], surface: (t: number) => number, bed: number[], fadeAt: (x: number, z: number) => number }} A ribbon's
 *   line, surface, bed and visible share at a place (1 to 0), for `streamGeometry`.
 */
export function streamToRim(points, level, { run, step = 40, fade = 600 }) {
  const count = points.length,
    [sourceRun, mouthRun] = Array.isArray(run) ? run : [run, run],
    [ax, az] = points[0],
    [bx, bz] = points[1],
    [cx, cz] = points[count - 2],
    [dx, dz] = points[count - 1],
    inLength = Math.hypot(bx - ax, bz - az) || 1,
    outLength = Math.hypot(dx - cx, dz - cz) || 1,
    // upstream from the source, and downstream from the mouth
    backX = (ax - bx) / inLength,
    backZ = (az - bz) / inLength,
    onX = (dx - cx) / outLength,
    onZ = (dz - cz) / outLength,
    backs = Math.max(0, Math.round(sourceRun / step)),
    ons = Math.max(0, Math.round(mouthRun / step)),
    line = [];
  for (let k = backs; k >= 1; k--) line.push([ax + backX * step * k, az + backZ * step * k]);
  for (const point of points) line.push(point);
  for (let k = 1; k <= ons; k++) line.push([dx + onX * step * k, dz + onZ * step * k]);
  const last = line.length - 1,
    surface = t => level(clamp((t * last - backs) / (count - 1), 0, 1)),
    // the visible share of a ribbon at a place `along` metres out from an end it runs on from: whole until its last `fade` metres,
    // and whole past an end that has no run (the river's own line, let go nowhere)
    letGo = (x, z, px, pz, hx, hz, metres) => {
      if (!(metres > 0)) return 1;
      const along = (x - px) * hx + (z - pz) * hz;
      return along <= metres - fade ? 1 : sstep(metres, metres - fade, along);
    };
  return {
    points: line,
    surface,
    bed: line.map((_, at) => surface(at / last)),
    fadeAt: (x, z) => Math.min(letGo(x, z, ax, az, backX, backZ, sourceRun), letGo(x, z, dx, dz, onX, onZ, mouthRun)),
  };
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
