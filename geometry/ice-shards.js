/**
 * Glacial ice shards, fallen and burst ice blocks, brittle frost puddles, and entombed silhouette
 * figures and animal-kit quadruped herds accompanying {@link module:geometry/ice-cliff}. Pure geometry
 * assembly into `GB` builders; worker-safe.
 * @module
 */

import * as THREE from 'three';
import { mulberry32 } from '../math/random.js';
import { lerp, TAU } from '../math/scalar.js';
import { iceFacet } from './ice-cliff.js';
import { FROZEN_QUADRUPED_PRESETS, buildFrozenHerd, buildFrozenQuadruped } from './ice-herds.js';
import { C as defaultColor, TRS as defaultTransform, defaultUnitShapes as defaultShapes, stick as defaultStick } from './primitives.js';

export { FROZEN_QUADRUPED_PRESETS, buildFrozenHerd, buildFrozenQuadruped };

const _at = new THREE.Vector3();
const _frame = new THREE.Matrix4();
const CORNERS = [0, 1, 2, 3, 4, 5, 6, 7].map(k => [k & 1 ? 0.5 : -0.5, k & 2 ? 1 : 0, k & 4 ? 0.5 : -0.5]);
const FACES = Object.freeze([
  [0, 4, 6, 2],
  [1, 3, 7, 5],
  [0, 1, 5, 4],
  [2, 6, 7, 3],
  [0, 2, 3, 1],
  [4, 5, 7, 6],
]);
const ZERO_ORIGIN = Object.freeze({ x: 0, z: 0 });

/**
 * Emit a broken, skewed six-faced block of ice at `(x, y, z)` in the cliff frame with scale
 * `(sx, sy, sz)` and ice skin channel triple `tone`.
 *
 * @param {Pick<import('./builder.js').GB, 'raw'>} builder - Destination geometry builder.
 * @param {{ x: number, z: number }} origin - Cliff world origin.
 * @param {() => number} random - Deterministic PRNG in `[0, 1)`.
 * @param {number} x - Local X in metres.
 * @param {number} y - World Y in metres.
 * @param {number} z - Local Z in metres.
 * @param {number} sx - Block width in metres.
 * @param {number} sy - Block height in metres.
 * @param {number} sz - Block depth in metres.
 * @param {[number, number, number]} tone - Ice skin `[white, dirt, stain]` channels.
 * @param {object} [options]
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 */
export function buildIceBlock(builder, origin, random, x, y, z, sx, sy, sz, tone, options = {}) {
  const transform = options.transform ?? defaultTransform;
  _frame.copy(transform(origin.x + x, y, origin.z + z, sx, sy, sz, random() * TAU, (random() - 0.5) * 0.9, (random() - 0.5) * 0.9));
  const corners = CORNERS.map(corner => {
    _at
      .set(corner[0] + (random() - 0.5) * 0.5, corner[1] + (random() - 0.5) * 0.4, corner[2] + (random() - 0.5) * 0.5)
      .applyMatrix4(_frame);
    return [_at.x, _at.y, _at.z];
  });
  for (const [a, b, c, d] of FACES) {
    iceFacet(builder, ZERO_ORIGIN, corners[a], corners[b], corners[c], tone, tone, tone);
    iceFacet(builder, ZERO_ORIGIN, corners[a], corners[c], corners[d], tone, tone, tone);
  }
}

/**
 * Scatter fallen angular blocks of ice heaped along the foot of an ice cliff, leaving a clearing
 * directly before the plug opening.
 *
 * @param {ReturnType<import('./ice-cliff.js').createIceCliffField>} field - Ice cliff surface field.
 * @param {Pick<import('./builder.js').GB, 'raw'>} builder - Destination geometry builder.
 * @param {{ x: number, z: number }} origin - Cliff world origin.
 * @param {(x: number, z: number) => number} ground - Local ground elevation sampler `(x, z) => y` in metres.
 * @param {() => number} [random] - Deterministic PRNG in `[0, 1)`.
 * @param {object} [options]
 * @param {number} [options.count=150] - Candidate fallen blocks.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 */
export function buildFallenIceBlocks(field, builder, origin, ground, random = mulberry32(1), options = {}) {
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
    buildIceBlock(
      builder,
      origin,
      random,
      x,
      ground(x, z) - size * 0.22,
      z,
      size * (0.7 + random() * 0.8),
      size * squat,
      size * (0.7 + random() * 0.8),
      [0.35 + random() * 0.55, random() < 0.3 ? 0.6 * random() : 0, random() < 0.2 ? 0.7 * random() : 0],
      options,
    );
  }
}

/**
 * Scatter stained ice shards flung outward across the ground when a cliff's plug bursts open.
 *
 * @param {ReturnType<import('./ice-cliff.js').createIceCliffField>} field - Ice cliff surface field.
 * @param {Pick<import('./builder.js').GB, 'raw'>} builder - Destination geometry builder.
 * @param {{ x: number, z: number }} origin - Cliff world origin.
 * @param {(x: number, z: number) => number} ground - Local ground elevation sampler `(x, z) => y` in metres.
 * @param {() => number} [random] - Deterministic PRNG in `[0, 1)`.
 * @param {object} [options]
 * @param {number} [options.count=46] - Number of burst shards.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 */
export function buildBurstIceBlocks(field, builder, origin, ground, random = mulberry32(1), options = {}) {
  const count = options.count ?? 46;
  const { plug: PLUG } = field.cfg;
  for (let i = 0; i < count; i++) {
    const a = (random() - 0.5) * 2.2;
    const out = 0.8 + random() ** 1.5 * 9;
    const x = PLUG.x + Math.sin(a) * out;
    const z = Math.cos(a) * out;
    const size = (0.25 + random() ** 2 * 1.3) * (1 - out / 16);
    buildIceBlock(
      builder,
      origin,
      random,
      x,
      ground(x, z) - size * 0.2,
      z,
      size * (0.7 + random() * 0.9),
      size * (0.4 + random() * 0.6),
      size * (0.7 + random() * 0.9),
      [0.15 + random() * 0.35, 0.1, 0.35 + random() * 0.6],
      options,
    );
  }
}

const way = (pitch, turn) => [Math.sin(pitch) * Math.sin(turn), Math.cos(pitch), Math.sin(pitch) * Math.cos(turn)];
const along = (from, to, far) => [from[0] + to[0] * far, from[1] + to[1] * far, from[2] + to[2] * far];

/**
 * Emit a dark, twisted silhouette figure trapped in ice around its hips at `(x, y, z)`.
 *
 * @param {import('./builder.js').GB} builder - Destination geometry builder.
 * @param {() => number} random - Deterministic PRNG in `[0, 1)`.
 * @param {number} x - World X in metres.
 * @param {number} y - World Y in metres.
 * @param {number} z - World Z in metres.
 * @param {[number, number, number]} flesh - Linear RGB silhouette tint.
 * @param {object} [options]
 * @param {object} [options.shapes] - Unit shapes containing `sph` and `head`.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @param {Function} [options.stickFn] - Tapered limb helper (`stick`).
 */
export function buildFrozenFigure(builder, random, x, y, z, flesh, options = {}) {
  const shapes = options.shapes ?? defaultShapes();
  const transform = options.transform ?? defaultTransform;
  const stickFn = options.stickFn ?? defaultStick;
  builder.M = transform(x, y, z, 1, 1, 1, random() * TAU, (random() - 0.5) * 2.4, (random() - 0.5) * 2.4).clone();
  const hips = [0, 0, 0];
  const spine = way(random() * 0.5, random() * TAU);
  const chest = along(hips, spine, 0.46);
  const head = along(chest, way(0.15 + random() * 0.8, random() * TAU), 0.27);
  stickFn(builder, along(hips, spine, -0.1), along(chest, spine, 0.08), 0.31, flesh);
  builder.add(shapes.sph, flesh, transform(chest[0], chest[1], chest[2], 0.42, 0.24, 0.26));
  builder.add(shapes.sph, flesh, transform(0, -0.02, 0, 0.34, 0.24, 0.24));
  stickFn(builder, chest, head, 0.11, flesh);
  builder.add(shapes.head ?? shapes.sph, flesh, transform(head[0], head[1], head[2], 0.2, 0.24, 0.22));
  for (const side of [-1, 1]) {
    const shoulder = [chest[0] + side * 0.2, chest[1] - 0.02, chest[2]];
    const elbow = along(shoulder, way(Math.PI * (0.2 + random() * 0.8), random() * TAU), 0.31);
    const hand = along(elbow, way(Math.PI * random(), random() * TAU), 0.28);
    const hip = [side * 0.1, -0.05, 0];
    const knee = along(hip, way(Math.PI * (0.6 + random() * 0.4), random() * TAU), 0.45);
    const foot = along(knee, way(Math.PI * (0.45 + random() * 0.55), random() * TAU), 0.44);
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
 * Scatter entombed silhouette figures (or animal-kit quadrupeds when `options.kind` or `options.kinds` is set)
 * suspended behind the clear-ice window of an ice cliff, tinted deeper blue with burial depth and kept clear
 * of the central plug opening. When `options.kind` and `options.kinds` are omitted, output is bit-identical
 * to the original humanoid silhouette scatter.
 *
 * @param {ReturnType<import('./ice-cliff.js').createIceCliffField>} field - Ice cliff surface field.
 * @param {import('./builder.js').GB} builder - Destination geometry builder.
 * @param {{ x: number, z: number }} origin - Cliff world origin.
 * @param {(x: number, z: number) => number} ground - Local ground elevation sampler `(x, z) => y` in metres.
 * @param {() => number} [random] - Deterministic PRNG in `[0, 1)`.
 * @param {object} [options]
 * @param {string | object} [options.kind] - Single quadruped preset/spec for all silhouettes.
 * @param {Array<string | object>} [options.kinds] - Pool of quadruped presets/specs sampled per silhouette.
 * @param {number} [options.heading] - Optional shared charging yaw in radians for quadruped herds.
 * @param {number} [options.count] - Override silhouette count (defaults to `field.cfg.bodies`).
 * @param {Function} [options.color] - Linear RGB colour helper (`C`).
 * @param {object} [options.shapes] - Unit shapes containing `sph` and `head`.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @param {Function} [options.stickFn] - Tapered limb helper (`stick`).
 */
export function buildFrozenFigures(field, builder, origin, ground, random = mulberry32(1), options = {}) {
  const color = options.color ?? defaultColor;
  const { clear: CLEAR, plug: PLUG, bodies: BODIES, fleshHex, depthsHex } = field.cfg;
  const { clearAt, faceZ, depthAt } = field;
  const flesh = color(fleshHex);
  const depths = color(depthsHex);
  const targetCount = options.count ?? BODIES;
  const quadruped = Boolean(options.kind || options.kinds?.length);
  for (let made = 0, tries = 0; made < targetCount && tries < 400; tries++) {
    const x = CLEAR.x + (random() * 2 - 1) * CLEAR.rx * 0.85;
    const y = 0.9 + random() * (CLEAR.y + CLEAR.ry - 1.6);
    const deep = 0.3 + random() * 0.6;
    if (clearAt(x, y) < 0.22 || (Math.abs(x - PLUG.x) < PLUG.half + 1.8 && y < PLUG.top + 1.4)) continue;
    const tint = flesh.map((v, k) => lerp(v, depths[k], deep * 0.85));
    if (quadruped) {
      const chosen = options.kinds?.length ? options.kinds[Math.floor(random() * options.kinds.length)] : options.kind;
      const yaw = options.heading != null ? options.heading + (random() - 0.5) * 0.35 : random() * TAU;
      buildFrozenQuadruped(builder, random, origin.x + x, ground(x, 0) + y, origin.z + faceZ(x, y) - depthAt(x, y) * deep, tint, {
        ...options,
        kind: chosen,
        yaw,
      });
    } else {
      buildFrozenFigure(builder, random, origin.x + x, ground(x, 0) + y, origin.z + faceZ(x, y) - depthAt(x, y) * deep, tint, options);
    }
    made++;
  }
}

/**
 * Emit a ragged polygonal sheet of thin puddle ice lying flat on the ground at `(x, z)` with
 * nominal radius `radius` metres (clear in its centre, frosted white at its rim).
 *
 * @param {Pick<import('./builder.js').GB, 'raw'>} builder - Destination geometry builder.
 * @param {{ x: number, z: number }} origin - World origin offset `{ x, z }`.
 * @param {(x: number, z: number) => number} ground - Local ground elevation sampler `(x, z) => y` in metres.
 * @param {() => number} random - Deterministic PRNG in `[0, 1)`.
 * @param {number} x - Local X in metres.
 * @param {number} z - Local Z in metres.
 * @param {number} radius - Nominal puddle radius in metres.
 */
export function buildPuddleIce(builder, origin, ground, random, x, z, radius) {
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
