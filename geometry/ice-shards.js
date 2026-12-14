/**
 * Glacial ice shards, fallen and burst ice blocks, brittle frost puddles, and entombed silhouette
 * figures and animal-kit quadruped herds accompanying {@link module:geometry/ice-cliff}. Pure geometry
 * assembly into `GB` builders; worker-safe.
 * @module
 */

import * as THREE from 'three';
import { mulberry32 } from '../math/random.js';
import { clamp, lerp, TAU } from '../math/scalar.js';
import { iceFacet } from './ice-cliff.js';
import { C as defaultColor, TRS as defaultTransform, defaultUnitShapes as defaultShapes, stick as defaultStick } from './primitives.js';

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
 * Generic quadruped silhouette proportions (metres / scale factors) compatible with the animal kit
 * (`deer`, `wolf`, `horse`, `cattle`, `hound`) for embedding frozen beasts or stampeding herds in ice.
 */
export const FROZEN_QUADRUPED_PRESETS = Object.freeze({
  deer: Object.freeze({
    scale: 1.25,
    length: 1.32,
    leg: 0.78,
    depth: 0.34,
    neck: [0.46, 0.14, 0.58],
    head: [0.22, 0.15, 0.3],
    tail: 0.16,
    antlers: 0.62,
  }),
  wolf: Object.freeze({
    scale: 1.05,
    length: 1.12,
    leg: 0.62,
    depth: 0.28,
    neck: [0.3, 0.15, 0.28],
    head: [0.19, 0.16, 0.32],
    tail: 0.48,
    ears: 0.12,
  }),
  horse: Object.freeze({
    scale: 1.55,
    length: 1.42,
    leg: 0.84,
    depth: 0.4,
    neck: [0.56, 0.18, 0.66],
    head: [0.22, 0.2, 0.42],
    tail: 0.65,
    ears: 0.1,
  }),
  cattle: Object.freeze({
    scale: 1.48,
    length: 1.45,
    leg: 0.68,
    depth: 0.48,
    neck: [0.34, 0.24, 0.22],
    head: [0.26, 0.22, 0.36],
    tail: 0.52,
    horns: 0.42,
  }),
  hound: Object.freeze({
    scale: 0.92,
    length: 1.08,
    leg: 0.6,
    depth: 0.24,
    neck: [0.28, 0.12, 0.34],
    head: [0.16, 0.13, 0.28],
    tail: 0.44,
    ears: 0.11,
  }),
});

/**
 * Emit an articulated quadruped silhouette frozen in mid-stride (or bounding/charging) at `(x, y, z)`.
 * Accepts either a preset name in {@link FROZEN_QUADRUPED_PRESETS} or a custom animal-kit proportion object.
 *
 * @param {import('./builder.js').GB} builder - Destination geometry builder.
 * @param {() => number} random - Deterministic PRNG in `[0, 1)`.
 * @param {number} x - World X in metres.
 * @param {number} y - World Y in metres (body centre / belly height).
 * @param {number} z - World Z in metres.
 * @param {[number, number, number]} flesh - Linear RGB silhouette tint.
 * @param {object} [options]
 * @param {string | object} [options.kind='deer'] - Preset name (`'deer'`, `'wolf'`, `'horse'`, `'cattle'`, `'hound'`) or custom proportions.
 * @param {number} [options.yaw] - Facing yaw in radians (local `+z` forward); defaults to random.
 * @param {number} [options.pitch] - Pitch tilt in radians (defaults to slight mid-leap pitch).
 * @param {number} [options.roll] - Roll tilt in radians.
 * @param {number} [options.scale=1] - Extra size multiplier.
 * @param {number} [options.stride] - Gallop/run stride phase in `[0, TAU)` (defaults to random).
 * @param {object} [options.shapes] - Unit shapes containing `sph` and `head`.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @param {Function} [options.stickFn] - Tapered limb helper (`stick`).
 */
export function buildFrozenQuadruped(builder, random, x, y, z, flesh, options = {}) {
  const shapes = options.shapes ?? defaultShapes();
  const transform = options.transform ?? defaultTransform;
  const stickFn = options.stickFn ?? defaultStick;
  const spec =
    typeof options.kind === 'object' && options.kind !== null
      ? { ...FROZEN_QUADRUPED_PRESETS.deer, ...options.kind }
      : (FROZEN_QUADRUPED_PRESETS[options.kind] ?? FROZEN_QUADRUPED_PRESETS.deer);
  const sc = (spec.scale ?? 1.2) * (options.scale ?? 1),
    yaw = options.yaw ?? random() * TAU,
    pitch = options.pitch ?? (random() - 0.45) * 0.28,
    roll = options.roll ?? (random() - 0.5) * 0.24,
    phase = options.stride ?? random() * TAU;

  builder.M = transform(x, y, z, sc, sc, sc, yaw, pitch, roll).clone();

  const halfL = (spec.length ?? 1.25) * 0.5,
    depth = spec.depth ?? 0.34,
    legLen = spec.leg ?? 0.72,
    [neckLen, neckR, neckUp] = Array.isArray(spec.neck) ? spec.neck : [0.42, 0.14, 0.45],
    [headW, headH, headL] = Array.isArray(spec.head) ? spec.head : [0.2, 0.16, 0.3],
    rump = [0, 0.04, -halfL * 0.82],
    chest = [0, 0.08, halfL * 0.82],
    neckTop = [0, chest[1] + neckLen * (0.25 + neckUp * 0.75), chest[2] + neckLen * (0.95 - neckUp * 0.35)],
    headAt = [0, neckTop[1] + headH * 0.12, neckTop[2] + headL * 0.42];

  // Barrel, chest, haunches, neck and muzzle
  stickFn(builder, rump, chest, depth * 0.62, flesh);
  builder.add(shapes.sph, flesh, transform(chest[0], chest[1] - 0.02, chest[2], depth * 0.92, depth * 0.96, depth * 1.1));
  builder.add(shapes.sph, flesh, transform(rump[0], rump[1], rump[2], depth * 0.84, depth * 0.9, depth * 1.0));
  stickFn(builder, chest, neckTop, neckR, flesh);
  builder.add(shapes.head ?? shapes.sph, flesh, transform(headAt[0], headAt[1], headAt[2], headW, headH, headL));
  const muzzle = [0, headAt[1] - headH * 0.15, headAt[2] + headL * 0.52];
  stickFn(builder, headAt, muzzle, headW * 0.34, flesh);

  if (spec.ears) {
    for (const side of [-1, 1]) {
      stickFn(
        builder,
        [side * headW * 0.36, headAt[1] + headH * 0.36, headAt[2] - headL * 0.22],
        [side * headW * 0.52, headAt[1] + headH * 0.36 + spec.ears, headAt[2] - headL * 0.28],
        0.028,
        flesh,
      );
    }
  }

  if (spec.antlers) {
    const aLen = spec.antlers * (0.85 + random() * 0.3);
    for (const side of [-1, 1]) {
      const base = [side * headW * 0.3, headAt[1] + headH * 0.42, headAt[2] - headL * 0.12],
        mid = [side * (headW * 0.7 + aLen * 0.34), base[1] + aLen * 0.52, base[2] - aLen * 0.22],
        tip = [side * (headW * 0.9 + aLen * 0.56), base[1] + aLen * 0.96, base[2] + aLen * 0.12],
        brow = [side * (headW * 0.5 + aLen * 0.18), base[1] + aLen * 0.32, base[2] + aLen * 0.38],
        tine = [side * (headW * 0.85 + aLen * 0.48), base[1] + aLen * 0.78, base[2] - aLen * 0.02];
      stickFn(builder, base, mid, 0.028, flesh);
      stickFn(builder, mid, tip, 0.02, flesh);
      stickFn(builder, base, brow, 0.018, flesh);
      stickFn(builder, mid, tine, 0.016, flesh);
    }
  }

  if (spec.horns) {
    for (const side of [-1, 1]) {
      const base = [side * headW * 0.45, headAt[1] + headH * 0.35, headAt[2] - headL * 0.1],
        mid = [side * (headW * 0.5 + spec.horns * 0.65), base[1] + spec.horns * 0.18, base[2] + spec.horns * 0.14],
        tip = [side * (headW * 0.45 + spec.horns * 0.88), base[1] + spec.horns * 0.56, base[2] + spec.horns * 0.32];
      stickFn(builder, base, mid, 0.036, flesh);
      stickFn(builder, mid, tip, 0.02, flesh);
    }
  }

  if (spec.tail) {
    const tailEnd = [0, rump[1] - spec.tail * 0.25 + (random() - 0.5) * 0.15, rump[2] - spec.tail * 0.95];
    stickFn(builder, rump, tailEnd, 0.042, flesh);
  }

  const upperL = legLen * 0.52,
    lowerL = legLen * 0.48,
    footR = Math.max(0.035, depth * 0.14);
  for (const side of [-1, 1]) {
    const fSwing = Math.sin(phase + (side > 0 ? 0.35 : -0.35)) * 0.65 + 0.18,
      shoulder = [side * depth * 0.36, chest[1] - depth * 0.24, chest[2] - 0.06],
      knee = [shoulder[0], shoulder[1] - Math.cos(fSwing) * upperL, shoulder[2] + Math.sin(fSwing) * upperL],
      foreBend = fSwing - 0.42,
      hoofF = [knee[0], knee[1] - Math.cos(foreBend) * lowerL, knee[2] + Math.sin(foreBend) * lowerL];
    stickFn(builder, shoulder, knee, depth * 0.19, flesh);
    stickFn(builder, knee, hoofF, depth * 0.13, flesh);
    builder.add(shapes.sph, flesh, transform(hoofF[0], hoofF[1], hoofF[2], footR, footR, footR * 1.4));

    const hSwing = -Math.sin(phase + (side > 0 ? 0.5 : -0.15)) * 0.62 - 0.15,
      hip = [side * depth * 0.34, rump[1] - depth * 0.18, rump[2] + 0.04],
      hock = [hip[0], hip[1] - Math.cos(hSwing) * upperL, hip[2] + Math.sin(hSwing) * upperL],
      hindBend = hSwing + 0.35,
      hoofH = [hock[0], hock[1] - Math.cos(hindBend) * lowerL, hock[2] + Math.sin(hindBend) * lowerL];
    stickFn(builder, hip, hock, depth * 0.22, flesh);
    stickFn(builder, hock, hoofH, depth * 0.14, flesh);
    builder.add(shapes.sph, flesh, transform(hoofH[0], hoofH[1], hoofH[2], footR, footR, footR * 1.4));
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
 * Places a stampeding or charging herd of entombed quadrupeds along an ice crevasse wall (`wallSampleAt`
 * from `buildIceCrevasse`) or along an arbitrary wall span, with foreground beasts half-protruding from the
 * ice face and deeper beasts blurred behind it in cooler ice-tinted shadow.
 *
 * @param {import('./builder.js').GB} builder - Destination geometry builder.
 * @param {object} options
 * @param {(s: number, side: -1 | 1, yFrac: number) => { x: number, y: number, z: number, nx: number, nz: number, ang: number }} options.wallSampleAt - Wall surface sampler.
 * @param {number} [options.s0=10] - Start chainage along the wall, metres.
 * @param {number} [options.s1=46] - End chainage along the wall, metres.
 * @param {-1 | 1} [options.side=1] - Which opposing wall holds the herd.
 * @param {number} [options.count=14] - Number of frozen animals in the herd.
 * @param {Array<string | object>} [options.kinds=['deer', 'deer', 'deer', 'wolf']] - Quadruped kinds in the herd.
 * @param {[number, number]} [options.yRange] - Vertical band `[minFrac, maxFrac]` along wall height (defaults to `[0.18, 0.65]`).
 * @param {number} [options.protrudeShare=0.35] - Share of foreground beasts partially emerging out of the ice face.
 * @param {number} [options.fleshHex=0x1b1e23] - Base silhouette sRGB hex.
 * @param {number} [options.depthsHex=0x234c64] - Deep-ice tint sRGB hex.
 * @param {() => number} [options.random] - Seeded PRNG.
 * @returns {Array<{ x: number, y: number, z: number, kind: string | object, buried: number }>}
 */
export function buildFrozenHerd(builder, options) {
  const {
    wallSampleAt,
    s0 = 10,
    s1 = 46,
    side = 1,
    count = 14,
    kinds = ['deer', 'deer', 'deer', 'wolf'],
    yRange = [0.18, 0.65],
    protrudeShare = 0.35,
    fleshHex = 0x1b1e23,
    depthsHex = 0x234c64,
    random = mulberry32(43),
    color = defaultColor,
  } = options;
  const flesh = color(fleshHex),
    depths = color(depthsHex),
    placed = [];

  for (let i = 0; i < count; i++) {
    const s = lerp(s0, s1, (i + 0.15 + random() * 0.7) / Math.max(1, count)),
      yFrac = lerp(yRange[0], yRange[1], random()),
      sample = wallSampleAt(s, side, yFrac),
      emerges = random() < protrudeShare,
      // Foreground beasts break slightly out of the ice face (heads, antlers, shoulders projecting); deeper beasts sit embedded
      buried = emerges ? -0.08 + random() * 0.18 : 0.3 + random() * 0.85,
      px = sample.x - sample.nx * buried,
      pz = sample.z - sample.nz * buried,
      faceAng = Math.atan2(sample.nx, sample.nz) + (random() - 0.5) * 0.55,
      depthTint = clamp((buried + 0.3) / 1.4, 0, 1),
      tint = flesh.map((v, k) => lerp(v, depths[k], depthTint * 0.8)),
      kind = kinds[i % kinds.length];

    buildFrozenQuadruped(builder, random, px, sample.y, pz, tint, {
      ...options,
      kind,
      yaw: faceAng,
      scale: 0.9 + random() * 0.26,
    });
    placed.push({ x: px, y: sample.y, z: pz, kind, buried });
  }
  return placed;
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
