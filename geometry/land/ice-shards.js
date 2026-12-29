/**
 * Glacial ice shards, fallen and burst ice blocks, the pressure ridges of a broken ice field, brittle frost puddles, and
 * entombed silhouette figures accompanying {@link geometry/land/ice-cliff! | geometry/land/ice-cliff}. Pure geometry
 * assembly into `GB` builders; worker-safe.
 *
 * ```js
 * buildFallenIceBlocks(createIceCliffField(), into, { x: 0, z: 0 }, { ground: groundAt, random: mulberry32(4), count: 60 });
 * ```
 *
 * @level part
 * @need fallen blocks of ice, a ridge the ice has pushed up, or a figure frozen in it
 * @module
 */

import * as THREE from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { lerp, TAU } from '../../math/numbers/scalar.js';
import { moved } from '../../math/numbers/vectors.js';
import { buildSnowDrift, iceBody, layIceBody } from '../stones/ice-block.js';
import { iceFacet } from './ice-cliff.js';
import {
  C as defaultColor,
  TRS as defaultTransform,
  defaultUnitShapes as defaultShapes,
  stick as defaultStick,
} from '../builder/primitives.js';

const _frame = new THREE.Matrix4();

const LOTS_PASSED = 23; // numbers of the caller's stream that a block has always taken after its turn and its shape's

/**
 * Emit a block of broken glacier ice at `(x, y, z)` in the cliff frame with scale `(sx, sy, sz)` and ice skin channel triple `tone`:
 * parted, chipped, its edges melted round, snow on its top ({@link geometry/stones/ice-block! | geometry/stones/ice-block}).
 *
 * @param {Pick<import('../builder/builder.js').GB, 'raw'>} builder - Destination geometry builder.
 * @param {{ x: number, z: number }} origin - Cliff world origin.
 * @param {() => number} random - Deterministic PRNG in `[0, 1)`.
 * @param {object} options
 * @param {number} options.x - Local X in metres.
 * @param {number} options.y - World Y in metres.
 * @param {number} options.z - Local Z in metres.
 * @param {number} options.width - Block width in metres.
 * @param {number} options.height - Block height in metres.
 * @param {number} options.depth - Block depth in metres.
 * @param {[number, number, number]} options.tone - Ice skin `[white, dirt, stain]` channels.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 */
export function buildIceBlock(builder, origin, random, { x, y, z, width, height, depth, tone, ...options }) {
  const transform = options.transform ?? defaultTransform;
  _frame.copy(
    transform(origin.x + x, y, origin.z + z, width, height, depth, random() * TAU, (random() - 0.5) * 0.9, (random() - 0.5) * 0.9),
  );
  layIceBody(builder, iceBody(Math.max(width, height, depth), random()), _frame, tone);
  for (let i = 0; i < LOTS_PASSED; i++) random(); // so that what a caller lays after it keeps its place
}

const CRUMBS = Object.freeze([2, 7]); // the fewest and the most crumbs at the foot of a block

/**
 * What lies at the foot of a large block of ice: crumbs of every size that came off it, most of them small and near, and the snow
 * blown into its lee. It draws lots of its own from where it lies.
 *
 * @param {Pick<import('../builder/builder.js').GB, 'raw'>} builder - Destination geometry builder.
 * @param {{ x: number, z: number }} origin - World origin of the local frame.
 * @param {(x: number, z: number) => number} ground - Local ground elevation sampler `(x, z) => y` in metres.
 * @param {{ x: number, z: number, size: number, tone: [number, number, number] }} block - Where the block lies, local metres, how
 *   large it is across, and its ice skin `[white, dirt, stain]`.
 * @param {object} [options]
 * @param {number} [options.lee=0.6] - The way the wind blows, radians from east toward south.
 * @param {(x: number, z: number) => boolean} [options.clearAt] - Whether a place is to be left free: a path, a clearing.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 */
export function buildIceFoot(builder, origin, ground, { x, z, size, tone }, { lee = 0.6, clearAt, transform } = {}) {
  const random = mulberry32((Math.round(x * 31) ^ Math.imul(Math.round(z * 37), 7919)) >>> 0),
    count = Math.round(lerp(...CRUMBS, random()));
  for (let i = 0; i < count; i++) {
    const a = random() * TAU,
      out = size * (0.42 + 0.7 * random() ** 1.7),
      crumb = size * lerp(0.04, 0.3, random() ** 2.6),
      [cx, cz] = [x + Math.cos(a) * out, z + Math.sin(a) * out],
      width = crumb * (0.8 + 0.5 * random()),
      height = crumb * (0.5 + 0.4 * random()),
      depth = crumb * (0.7 + 0.4 * random());
    if (clearAt?.(cx, cz)) continue;
    buildIceBlock(builder, origin, random, { x: cx, y: ground(cx, cz) - crumb * 0.2, z: cz, width, height, depth, tone, transform });
  }
  const turned = lee + (random() - 0.5) * 0.5,
    head = [x + Math.cos(turned) * size * 0.3, z + Math.sin(turned) * size * 0.3],
    long = size * (0.7 + 0.6 * random());
  if (clearAt?.(head[0] + Math.cos(turned) * long, head[1] + Math.sin(turned) * long)) return;
  buildSnowDrift(builder, origin, ground, {
    x: head[0],
    z: head[1],
    wide: size * (0.4 + 0.2 * random()),
    long,
    high: size * (0.12 + 0.12 * random()),
    lee: turned,
  });
}

/**
 * Scatter fallen angular blocks of ice heaped along the foot of an ice cliff, leaving a clearing
 * directly before the plug opening.
 *
 * @param {ReturnType<import('./ice-cliff.js').createIceCliffField>} field - Ice cliff surface field.
 * @param {Pick<import('../builder/builder.js').GB, 'raw'>} builder - Destination geometry builder.
 * @param {{ x: number, z: number }} origin - Cliff world origin.
 * @param {object} options
 * @param {(x: number, z: number) => number} options.ground - Local ground elevation sampler `(x, z) => y` in metres.
 * @param {() => number} [options.random] - Deterministic PRNG in `[0, 1)`.
 * @param {number} [options.count=150] - Candidate fallen blocks.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 */
export function buildFallenIceBlocks(field, builder, origin, { ground, random = mulberry32(1), ...options }) {
  const count = options.count ?? 150;
  const { half: HALF, plug: PLUG } = field.cfg;
  const { faceZ, clearAt } = field;
  for (let i = 0; i < count; i++) {
    const x = (random() * 2 - 1) * (HALF - 3);
    const out = random() ** 2 * 8 + 0.4;
    const z = faceZ(x, 0.5) + out;
    const size = (0.35 + random() ** 2 * 2.3) * (1 - out / 13) * (clearAt(x, 0.5) > 0 ? 0.55 : 1);
    if (Math.abs(x - PLUG.x) < PLUG.half && out < 5) continue;
    const squat = 0.45 + random() * 0.7;
    buildIceBlock(builder, origin, random, {
      x,
      y: ground(x, z) - size * 0.22,
      z,
      width: size * (0.7 + random() * 0.8),
      height: size * squat,
      depth: size * (0.7 + random() * 0.8),
      tone: [0.35 + random() * 0.55, random() < 0.3 ? 0.6 * random() : 0, random() < 0.2 ? 0.7 * random() : 0],
      ...options,
    });
  }
}

/**
 * Scatter stained ice shards flung outward across the ground when a cliff's plug bursts open.
 *
 * @param {ReturnType<import('./ice-cliff.js').createIceCliffField>} field - Ice cliff surface field.
 * @param {Pick<import('../builder/builder.js').GB, 'raw'>} builder - Destination geometry builder.
 * @param {{ x: number, z: number }} origin - Cliff world origin.
 * @param {object} options
 * @param {(x: number, z: number) => number} options.ground - Local ground elevation sampler `(x, z) => y` in metres.
 * @param {() => number} [options.random] - Deterministic PRNG in `[0, 1)`.
 * @param {number} [options.count=46] - Number of burst shards.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 */
export function buildBurstIceBlocks(field, builder, origin, { ground, random = mulberry32(1), ...options }) {
  const count = options.count ?? 46;
  const { plug: PLUG } = field.cfg;
  for (let i = 0; i < count; i++) {
    const a = (random() - 0.5) * 2.2;
    const out = 0.8 + random() ** 1.5 * 9;
    const x = PLUG.x + Math.sin(a) * out;
    const z = Math.cos(a) * out;
    const size = (0.25 + random() ** 2 * 1.3) * (1 - out / 16);
    buildIceBlock(builder, origin, random, {
      x,
      y: ground(x, z) - size * 0.2,
      z,
      width: size * (0.7 + random() * 0.9),
      height: size * (0.4 + random() * 0.6),
      depth: size * (0.7 + random() * 0.9),
      tone: [0.15 + random() * 0.35, 0.1, 0.35 + random() * 0.6],
      ...options,
    });
  }
}

// What a pressure ridge's blocks are like when a caller names none.
const RIDGE_DEFAULTS = Object.freeze({
  size: [0.4, 7], // least and most height in metres of a wall slab where its fault stands whole
  width: 16, // metres of scattered shards either side of the wall
  perMetre: 1, // blocks tried per metre of fault
  footFrom: 3.2, // a block at least this high in metres has crumbs and a snow drift at its foot
  solidFrom: 3, // a block at least this high in metres is a solid, handed back for a walker's colliders
  wallShare: 0.42, // share of the tried blocks that stand in the wall on the fault; the rest lie scattered about it
  wallHalf: 2.5, // metres either side of its fault the wall stands in
  tone: random => [0.5 + random() * 0.4, random() * 0.15, 0.02], // ice skin of a block: white, dirt, stain
});
// A fault's course bends about its straight line in two harmonic swings of these periods (in turns along its length) and
// strengths, and is pinned at both ends, so it wanders two or three times and never leaves its own reach.
const COURSE_SWINGS = Object.freeze([
  [1.1, 0.62],
  [2.7, 0.38],
]);
const FOOT_TONE = [0.7, 0.03, 0]; // the ice skin of crumbs: broken small, ice is white
const COURSE_STEP = 10; // metres between the points of a fault's course
// A ridge is not whole from end to end: in stretches of this many turns along its fault it stands up, and between them it
// lies buried, keeping this share of its blocks at the least.
const RIDGE_BREAKS = Object.freeze([2.3, 0.3]);

/**
 * Lay the pressure ridges of a broken ice field. Where a sheet has sheared along a fault, one side is pushed up over the
 * other: along the fault the ice stands in a broken wall of upthrust slabs, with smaller shards scattered in a band about it.
 * Each fault runs from the solid field, where its ridge stands whole, to where it breaks up, its slabs shrinking and thinning
 * toward that end until only scattered shards are left; and no ridge stands whole from end to end, but rises in stretches and
 * lies buried between them. The faults are the caller's, each with its own ends, length and bend, and every course wanders
 * about its own straight line, so from the air the field reads as ridges that cross and turn, never as rows lying parallel.
 * Pure geometry assembly; worker-safe.
 *
 * @param {Array<{ from: [number, number], to: [number, number], bend: number }>} faults - The faults in local metres: `from`
 *   is where a ridge stands whole and `to` where it has broken up, each `[x, z]`; `bend` is how far its course wanders from
 *   the straight line between them, as a share of that line's length (0 keeps it straight).
 * @param {Pick<import('../builder/builder.js').GB, 'raw'>} builder - Destination geometry builder.
 * @param {{ x: number, z: number }} origin - Local frame's world origin.
 * @param {object} options
 * @param {(x: number, z: number) => number} options.ground - Local ground elevation sampler `(x, z) => y` in metres.
 * @param {() => number} [options.random=mulberry32(1)] - Deterministic PRNG in `[0, 1)`.
 * @param {[number, number]} [options.size=[0.4, 7]] - Least and most height in metres of a wall slab where a fault stands whole.
 * @param {number} [options.width=16] - Metres of scattered shards either side of the wall.
 * @param {number} [options.perMetre=1] - Blocks tried per metre of fault.
 * @param {number} [options.footFrom=3.2] - A block at least this high in metres has crumbs and a snow drift at its foot.
 * @param {number} [options.solidFrom=3] - A block at least this high in metres is handed back as a solid.
 * @param {number} [options.wallShare=0.42] - Share of the tried blocks that stand in the wall on the fault; the rest lie
 *   scattered about it.
 * @param {number} [options.wallHalf=2.5] - Metres either side of its fault the wall stands in.
 * @param {(random: () => number) => [number, number, number]} [options.tone] - Ice skin `[white, dirt, stain]` of a block.
 * @param {(x: number, z: number, share: number) => number} [options.holdAt] - Share of the blocks a place keeps, 0 to 1;
 *   `share` is how far along its fault the place lies (0 at `from`). Open water, mud or a clearing returns 0.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @returns {{ blocks: number, solids: Array<{ x: number, z: number, r: number }>, faults: Array<{ pts: Array<[number, number]>, length: number }> }}
 *   How many blocks were laid, the solids as world circles for a walker's colliders, and each fault's course in local metres.
 */
export function buildPressureRidgeBlocks(faults, builder, origin, { ground, random = mulberry32(1), ...options }) {
  const { size, width, perMetre, footFrom, solidFrom, wallShare, wallHalf, tone, holdAt, transform } = { ...RIDGE_DEFAULTS, ...options };
  const solids = [];
  const courses = [];
  let blocks = 0;
  for (const { from, to, bend = 0 } of faults) {
    const alongX = to[0] - from[0],
      alongZ = to[1] - from[1];
    const length = Math.hypot(alongX, alongZ);
    if (length < 1) {
      courses.push({ pts: [[from[0], from[1]]], length: 0 });
      continue;
    }
    const acrossX = -alongZ / length,
      acrossZ = alongX / length;
    const phases = COURSE_SWINGS.map(() => random() * TAU);
    const breakPhase = random() * TAU;
    const steps = Math.max(2, Math.ceil(length / COURSE_STEP));
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const share = i / steps;
      let swing = 0;
      for (let k = 0; k < COURSE_SWINGS.length; k++) swing += COURSE_SWINGS[k][1] * Math.sin(TAU * COURSE_SWINGS[k][0] * share + phases[k]);
      const off = swing * bend * length * Math.sin(Math.PI * share);
      pts.push([from[0] + alongX * share + acrossX * off, from[1] + alongZ * share + acrossZ * off]);
    }
    courses.push({ pts, length });
    for (let i = 0; i < Math.round(length * perMetre); i++) {
      const share = random();
      const courseAt = share * steps,
        leg = Math.min(steps - 1, Math.floor(courseAt)),
        alongLeg = courseAt - leg;
      const legFrom = pts[leg],
        legTo = pts[leg + 1];
      const legX = legTo[0] - legFrom[0],
        legZ = legTo[1] - legFrom[1];
      const legLength = Math.hypot(legX, legZ) || 1;
      // Both are drawn for every block, so the stream reads the same whichever side of the wall a block takes.
      const inWall = random() < wallShare;
      const side = random() < 0.5 ? -1 : 1;
      const across = inWall ? (random() - 0.5) * 2 * wallHalf : side * (wallHalf + random() * width);
      const x = legFrom[0] + legX * alongLeg - (legZ / legLength) * across;
      const z = legFrom[1] + legZ * alongLeg + (legX / legLength) * across;
      // A ridge breaks up towards its end: its slabs shrink, fewer stay, and the scattered shards go first. It also stands
      // whole in some stretches and lies buried in others, so it is never an unbroken line.
      const whole = 1 - 0.74 * share * Math.sqrt(share);
      const height = (size[0] + random() ** 2 * (size[1] - size[0])) * whole * (inWall ? 1 : 0.22 + 0.5 * random());
      const buried = RIDGE_BREAKS[1] + (1 - RIDGE_BREAKS[1]) * (0.5 + 0.5 * Math.sin(TAU * RIDGE_BREAKS[0] * share + breakPhase));
      const kept = buried * (1 - 0.8 * share * share) * (inWall ? 1 : 1 - 0.3 * share) * (holdAt ? holdAt(x, z, share) : 1);
      if (random() > kept) continue;
      buildIceBlock(builder, origin, random, {
        x,
        y: ground(x, z) - 0.36 * height,
        z,
        width: height * 1.4,
        height,
        depth: height * 0.78,
        tone: tone(random),
        transform,
      });
      if (height >= footFrom) {
        const clearAt = holdAt && ((footX, footZ) => holdAt(footX, footZ, share) <= 0);
        buildIceFoot(builder, origin, ground, { x, z, size: height * 1.2, tone: FOOT_TONE }, { transform, clearAt });
      }
      blocks++;
      if (height >= solidFrom) solids.push({ x: origin.x + x, z: origin.z + z, r: height * 0.47 });
    }
  }
  return { blocks, solids, faults: courses };
}

const way = (pitch, turn) => [Math.sin(pitch) * Math.sin(turn), Math.cos(pitch), Math.sin(pitch) * Math.cos(turn)];
/**
 * Emit a dark, twisted silhouette figure trapped in ice around its hips at `(x, y, z)`.
 *
 * @param {import('../builder/builder.js').GB} builder - Destination geometry builder.
 * @param {() => number} random - Deterministic PRNG in `[0, 1)`.
 * @param {object} options
 * @param {number} options.x - World X in metres.
 * @param {number} options.y - World Y in metres.
 * @param {number} options.z - World Z in metres.
 * @param {[number, number, number]} options.flesh - Linear RGB silhouette tint.
 * @param {object} [options.shapes] - Unit shapes containing `sph` and `head`.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @param {Function} [options.stickFn] - Tapered limb helper (`stick`).
 */
export function buildFrozenFigure(builder, random, { x, y, z, flesh, ...options }) {
  const shapes = options.shapes ?? defaultShapes();
  const transform = options.transform ?? defaultTransform;
  const stickFn = options.stickFn ?? defaultStick;
  builder.M = transform(x, y, z, 1, 1, 1, random() * TAU, (random() - 0.5) * 2.4, (random() - 0.5) * 2.4).clone();
  const hips = [0, 0, 0];
  const spine = way(random() * 0.5, random() * TAU);
  const chest = moved(hips, spine, 0.46);
  const head = moved(chest, way(0.15 + random() * 0.8, random() * TAU), 0.27);
  stickFn(builder, moved(hips, spine, -0.1), moved(chest, spine, 0.08), 0.31, flesh);
  builder.add(shapes.sph, flesh, transform(chest[0], chest[1], chest[2], 0.42, 0.24, 0.26));
  builder.add(shapes.sph, flesh, transform(0, -0.02, 0, 0.34, 0.24, 0.24));
  stickFn(builder, chest, head, 0.11, flesh);
  builder.add(shapes.head ?? shapes.sph, flesh, transform(head[0], head[1], head[2], 0.2, 0.24, 0.22));
  for (const side of [-1, 1]) {
    const shoulder = [chest[0] + side * 0.2, chest[1] - 0.02, chest[2]];
    const elbow = moved(shoulder, way(Math.PI * (0.2 + random() * 0.8), random() * TAU), 0.31);
    const hand = moved(elbow, way(Math.PI * random(), random() * TAU), 0.28);
    const hip = [side * 0.1, -0.05, 0];
    const knee = moved(hip, way(Math.PI * (0.6 + random() * 0.4), random() * TAU), 0.45);
    const foot = moved(knee, way(Math.PI * (0.45 + random() * 0.55), random() * TAU), 0.44);
    stickFn(builder, shoulder, elbow, 0.105, flesh);
    stickFn(builder, elbow, hand, 0.085, flesh);
    builder.add(shapes.sph, flesh, transform(hand[0], hand[1], hand[2], 0.1, 0.12, 0.08));
    stickFn(builder, hip, knee, 0.15, flesh);
    stickFn(builder, knee, foot, 0.11, flesh);
    builder.add(shapes.sph, flesh, transform(foot[0], foot[1], foot[2] + 0.06, 0.1, 0.09, 0.24));
  }
  builder.M = null;
}

/**
 * Scatter entombed silhouette figures suspended behind the clear-ice window of an ice cliff, tinted deeper blue with
 * burial depth and kept clear of the central plug opening. Beasts in ice are `rendering/animals/ice-herds.js`.
 *
 * @param {ReturnType<import('./ice-cliff.js').createIceCliffField>} field - Ice cliff surface field.
 * @param {import('../builder/builder.js').GB} builder - Destination geometry builder.
 * @param {{ x: number, z: number }} origin - Cliff world origin.
 * @param {object} options
 * @param {(x: number, z: number) => number} options.ground - Local ground elevation sampler `(x, z) => y` in metres.
 * @param {() => number} [options.random] - Deterministic PRNG in `[0, 1)`.
 * @param {number} [options.count] - Override silhouette count (defaults to `field.cfg.bodies`).
 * @param {Function} [options.color] - Linear RGB colour helper (`C`).
 * @param {object} [options.shapes] - Unit shapes containing `sph` and `head`.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @param {Function} [options.stickFn] - Tapered limb helper (`stick`).
 */
export function buildFrozenFigures(field, builder, origin, { ground, random = mulberry32(1), ...options }) {
  const color = options.color ?? defaultColor;
  const { clear: CLEAR, plug: PLUG, bodies: BODIES, fleshHex, depthsHex } = field.cfg;
  const { clearAt, faceZ, depthAt } = field;
  const flesh = color(fleshHex);
  const depths = color(depthsHex);
  const targetCount = options.count ?? BODIES;
  for (let made = 0, tries = 0; made < targetCount && tries < 400; tries++) {
    const x = CLEAR.x + (random() * 2 - 1) * CLEAR.rx * 0.85;
    const y = 0.9 + random() * (CLEAR.y + CLEAR.ry - 1.6);
    const deep = 0.3 + random() * 0.6;
    if (clearAt(x, y) < 0.22 || (Math.abs(x - PLUG.x) < PLUG.half + 1.8 && y < PLUG.top + 1.4)) continue;
    const tint = flesh.map((v, k) => lerp(v, depths[k], deep * 0.85));
    buildFrozenFigure(builder, random, {
      x: origin.x + x,
      y: ground(x, 0) + y,
      z: origin.z + faceZ(x, y) - depthAt(x, y) * deep,
      flesh: tint,
      ...options,
    });
    made++;
  }
}

/**
 * Emit a ragged polygonal sheet of thin puddle ice lying flat on the ground at `(x, z)` with
 * nominal radius `radius` metres (clear in its centre, frosted white at its rim).
 *
 * @param {Pick<import('../builder/builder.js').GB, 'raw'>} builder - Destination geometry builder.
 * @param {{ x: number, z: number }} origin - World origin offset `{ x, z }`.
 * @param {(x: number, z: number) => number} ground - Local ground elevation sampler `(x, z) => y` in metres.
 * @param {() => number} random - Deterministic PRNG in `[0, 1)`.
 * @param {object} options
 * @param {number} options.x - Local X in metres.
 * @param {number} options.z - Local Z in metres.
 * @param {number} options.radius - Nominal puddle radius in metres.
 */
export function buildPuddleIce(builder, origin, ground, random, { x, z, radius }) {
  const n = 5 + Math.floor(random() * 3);
  const turn = random() * TAU;
  const rim = Array.from({ length: n }, (_, k) => {
    const a = turn + (k / n) * TAU;
    const d = radius * (0.6 + random() * 0.6);
    const px = x + Math.sin(a) * d;
    const pz = z + Math.cos(a) * d * 0.7;
    return [px, ground(px, pz) + 0.05, pz];
  });
  const mid = [x, ground(x, z) + 0.05, z];
  for (let k = 0; k < n; k++) iceFacet(builder, origin, mid, rim[k], rim[(k + 1) % n], [0.08, 0, 0.15], [0.7, 0.1, 0], [0.7, 0.1, 0]);
}

/**
 * Splits that run out from where something came up through the ground or fell on it: thin pale seams, crooked, narrower the farther out they are, laid
 * on the ground as it lies.
 *
 * @param {object} builder The builder they are written into, in metres round `origin`.
 * @param {{ x: number, z: number }} origin The world place they run out from.
 * @param {object} options
 * @param {(u: number, v: number) => number} options.ground The world height at local metres (u, v).
 * @param {() => number} options.random Repeatable numbers in [0, 1).
 * @param {number} [options.count=15]
 * @param {number} [options.from=3] Metres from the middle to where each begins.
 * @param {[number, number]} [options.reach] How far out the shortest and the longest end, metres.
 * @param {number} [options.wide=0.31] Metres on either side of a split's middle at its beginning.
 * @param {number} [options.step=0.74] Metres from one bend to the next.
 * @param {number[]} [options.tone] Of its ice, as `iceFacet` takes it: how clear it is, how muddy and how green.
 */
export function buildRadialSplits(
  builder,
  origin,
  { ground, random, count = 15, from = 3, reach = [24, 48], wide = 0.31, step = 0.74, tone = [0.08, 0.3, 0.01] },
) {
  for (let n = 0; n < count; n++) {
    const bearing = n * 2.4, // no two side by side, however many
      [out, aside] = [Math.sin(bearing), Math.cos(bearing)],
      end = reach[0] + random() * (reach[1] - reach[0]);
    let last = null;
    for (let r = from; r <= end; r += step) {
      const u = out * r + Math.sin(0.65 * r + n) * 0.57,
        v = aside * r + random() * 0.34,
        half = (1 - r / end) * wide + 0.022,
        edges = [-half, half].map(d => [u + aside * d, 0, v - out * d]);
      for (const edge of edges) edge[1] = ground(edge[0], edge[2]) + 0.037;
      if (last) {
        iceFacet(builder, origin, last[0], edges[0], last[1], tone, tone, tone);
        iceFacet(builder, origin, last[1], edges[0], edges[1], tone, tone, tone);
      }
      last = edges;
    }
  }
}

/**
 * Blocks of ice flung out over the ground from one place, the largest rare and the most near by.
 *
 * @param {object} builder The builder they are written into, in metres round `origin`.
 * @param {{ x: number, z: number }} origin The world place they came from.
 * @param {object} options
 * @param {(u: number, v: number) => number} options.ground The world height at local metres (u, v).
 * @param {() => number} options.random Repeatable numbers in [0, 1).
 * @param {number} [options.count=420]
 * @param {[number, number]} [options.reach] How far out the nearest and the farthest lie, metres.
 * @param {[number, number]} [options.size] The smallest and the largest, metres across.
 * @param {(u: number, v: number, size: number) => boolean} [options.but] Where one so large may not lie: a way kept clear.
 * @returns {{ x: number, z: number, size: number }[]} The place in the world and the size of each.
 */
export function buildFlungIce(builder, origin, { ground, random, count = 420, reach = [5, 43], size = [0.38, 4.28], but }) {
  const lie = [];
  for (let i = 0; i < count; i++) {
    const bearing = i * 2.4,
      out = reach[0] + random() ** 2 * (reach[1] - reach[0]),
      [u, v] = [Math.sin(bearing) * out, Math.cos(bearing) * out],
      wide = size[0] + random() ** 3 * (size[1] - size[0]);
    if (but?.(u, v, wide)) continue;
    buildIceBlock(builder, origin, random, {
      ...{ x: u, y: ground(u, v) - wide * 0.36, z: v, width: wide, height: wide * (0.6 + random() * 1.1), depth: wide * 0.9 },
      tone: [0.42 + random() * 0.5, random() * 0.25, 0.015],
    });
    lie.push({ x: origin.x + u, z: origin.z + v, size: wide });
  }
  return lie;
}
