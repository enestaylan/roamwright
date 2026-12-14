/**
 * Entombed quadruped silhouettes and stampeding frozen herds ({@link buildFrozenQuadruped},
 * {@link buildFrozenHerd}) compatible with animal-kit proportions (`deer`, `wolf`, `horse`, `cattle`,
 * `hound`, or custom specs). Pure geometry assembly into `GB` builders; worker-safe.
 * @module
 */

import { mulberry32 } from '../math/random.js';
import { clamp, lerp, TAU } from '../math/scalar.js';
import { C as defaultColor, TRS as defaultTransform, defaultUnitShapes as defaultShapes, stick as defaultStick } from './primitives.js';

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
 * @param {string | object} [options.kind='deer'] - Preset name or custom proportions.
 * @param {number} [options.yaw] - Facing yaw in radians (local `+z` forward).
 * @param {number} [options.pitch] - Pitch tilt in radians.
 * @param {number} [options.roll] - Roll tilt in radians.
 * @param {number} [options.scale=1] - Extra size multiplier.
 * @param {number} [options.stride] - Gallop/run stride phase in `[0, TAU)`.
 * @param {object} [options.shapes] - Unit shapes containing `sph` and `head`.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @param {Function} [options.stickFn] - Tapered limb helper (`stick`).
 */
export function buildFrozenQuadruped(builder, random, x, y, z, flesh, options = {}) {
  const shapes = options.shapes ?? defaultShapes(),
    transform = options.transform ?? defaultTransform,
    stickFn = options.stickFn ?? defaultStick,
    spec =
      typeof options.kind === 'object' && options.kind !== null
        ? { ...FROZEN_QUADRUPED_PRESETS.deer, ...options.kind }
        : (FROZEN_QUADRUPED_PRESETS[options.kind] ?? FROZEN_QUADRUPED_PRESETS.deer),
    sc = (spec.scale ?? 1.2) * (options.scale ?? 1),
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

  stickFn(builder, rump, chest, depth * 0.62, flesh);
  builder.add(shapes.sph, flesh, transform(chest[0], chest[1] - 0.02, chest[2], depth * 0.92, depth * 0.96, depth * 1.1));
  builder.add(shapes.sph, flesh, transform(rump[0], rump[1], rump[2], depth * 0.84, depth * 0.9, depth * 1.0));
  stickFn(builder, chest, neckTop, neckR, flesh);
  builder.add(shapes.head ?? shapes.sph, flesh, transform(headAt[0], headAt[1], headAt[2], headW, headH, headL));
  stickFn(builder, headAt, [0, headAt[1] - headH * 0.15, headAt[2] + headL * 0.52], headW * 0.34, flesh);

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
    stickFn(builder, rump, [0, rump[1] - spec.tail * 0.25 + (random() - 0.5) * 0.15, rump[2] - spec.tail * 0.95], 0.042, flesh);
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
 * Places a stampeding or charging herd of entombed quadrupeds along an ice crevasse wall (`wallSampleAt`
 * from `buildIceCrevasse`), with foreground beasts breaking slightly out of the ice face and deeper beasts
 * fading into cooler ice-tinted shadow.
 *
 * @param {import('./builder.js').GB} builder - Destination geometry builder.
 * @param {object} options
 * @param {(s: number, side: -1 | 1, yFrac: number) => { x: number, y: number, z: number, nx: number, nz: number, ang: number }} options.wallSampleAt - Wall surface sampler.
 * @param {number} [options.s0=10] - Start chainage along the wall, metres.
 * @param {number} [options.s1=46] - End chainage along the wall, metres.
 * @param {-1 | 1} [options.side=1] - Which opposing wall holds the herd.
 * @param {number} [options.count=14] - Number of frozen animals in the herd.
 * @param {Array<string | object>} [options.kinds=['deer', 'deer', 'deer', 'wolf']] - Quadruped kinds in the herd.
 * @param {[number, number]} [options.yRange] - Vertical band `[minFrac, maxFrac]` along wall height.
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
