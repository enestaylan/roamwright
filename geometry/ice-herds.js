/**
 * Entombed quadruped forms and stampeding frozen herds ({@link buildFrozenQuadruped},
 * {@link buildFrozenHerd}) compatible with animal-kit proportions (`deer`, `wolf`, `horse`, `cattle`,
 * `hound`, or custom specs). Pure geometry assembly into `GB` builders; worker-safe.
 * @module
 */

import { tube } from './animal-skin.js';
import { mulberry32 } from '../math/random.js';
import { clamp, lerp, TAU } from '../math/scalar.js';
import { C as defaultColor, TRS as defaultTransform, defaultUnitShapes as defaultShapes, stick as defaultStick } from './primitives.js';

/**
 * Generic quadruped proportions (metres / scale factors) compatible with the animal kit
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
 * Emit an articulated quadruped frozen in mid-stride (or bounding/charging) at `(x, y, z)`.
 * Accepts either a preset name in {@link FROZEN_QUADRUPED_PRESETS} or a custom animal-kit proportion object.
 *
 * @param {import('./builder.js').GB} builder - Destination geometry builder.
 * @param {() => number} random - Deterministic PRNG in `[0, 1)`.
 * @param {number} x - World X in metres.
 * @param {number} y - World Y in metres (body centre / belly height).
 * @param {number} z - World Z in metres.
 * @param {[number, number, number]} flesh - Linear RGB coat tint.
 * @param {object} [options]
 * @param {string | object} [options.kind='deer'] - Preset name or custom proportions.
 * @param {number} [options.yaw] - Facing yaw in radians (local `+z` forward).
 * @param {number} [options.pitch] - Pitch tilt in radians.
 * @param {number} [options.roll] - Roll tilt in radians.
 * @param {number} [options.scale=1] - Extra size multiplier.
 * @param {number} [options.stride] - Gallop/run stride phase in `[0, TAU)`.
 * @param {object} [options.shapes] - Unit shapes containing `sph`, `cone6` and `taper`.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @param {Function} [options.stickFn] - Antler, horn, ear and tail helper (`stick`).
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

  const halfL = spec.length * 0.5,
    depth = spec.depth,
    [neckLen, neckR, neckUp] = spec.neck,
    [headW, headH, headL] = spec.head,
    rump = -halfL * 0.75,
    chest = halfL * 0.72,
    pollY = 0.09 + neckLen * (0.25 + neckUp * 0.75),
    pollZ = chest + neckLen * (0.95 - neckUp * 0.35),
    previous = builder.M,
    previousTag = builder.tv;
  builder.M = transform(x, y, z, sc, sc, sc, yaw, pitch, roll).clone();
  if (previous) builder.M.premultiply(previous);

  // Loft the skin with the animated animal kit, baking the running pose into the mesh.
  // Pale frost along the back and throat keep the silhouette legible in blue shadow.
  const skin = (stations, around, base, xOffset = 0) => {
    tube(builder, stations, {
      x: xOffset,
      chain: [0],
      sub: 1,
      around,
      coat(col, x, y, z, nx, ny, nz, a, v) {
        const frost = 0.045 * Math.max(0, ny) + 0.025 * Math.abs(nx);
        const shade = xOffset && v > 0.78 ? 0.38 : 0.88 + ny * 0.24;
        for (let i = 0; i < 3; i++) col[i] = base[i] * shade + frost;
        col[3] = 0;
      },
    });
  };
  const mark = flesh.map(v => v * 0.18),
    bib = flesh.map(v => v * 1.22 + 0.075),
    horn = flesh.map(v => v * 0.75 + 0.12);
  skin(
    [
      [0.04, -halfL, 0, 0, 0, 0],
      [0.05, rump, depth * 0.48, depth * 0.62, depth * 0.5, 0],
      [0.045, rump * 0.45, depth * 0.44, depth * 0.52, depth * 0.46, 0],
      [0.03, 0.06, depth * 0.52, depth * 0.57, depth * 0.64, 0],
      [0.06, chest, depth * 0.54, depth * 0.68, depth * 0.76, 0],
      [0.07, halfL, depth * 0.28, depth * 0.4, depth * 0.41, 0],
      [0.08, halfL + 0.04, 0, 0, 0, 0],
    ],
    10,
    flesh,
  );
  skin(
    [
      [0.08, chest, neckR * 1.24, neckR * 1.35, neckR * 1.53, 0],
      [lerp(0.08, pollY, 0.5), lerp(chest, pollZ, 0.5), neckR, neckR * 1.16, neckR * 1.4, 0],
      [pollY, pollZ, neckR * 0.68, neckR * 0.75, neckR * 0.8, 0],
    ],
    8,
    bib,
  );
  skin(
    [
      [pollY, pollZ - headL * 0.28, 0, 0, 0, 0],
      [pollY, pollZ, headW * 0.49, headH * 0.78, headH * 0.64, 0],
      [pollY, pollZ + headL * 0.28, headW * 0.48, headH * 0.57, headH * 0.64, 0],
      [pollY - headH * 0.24, pollZ + headL * 0.66, headW * 0.34, headH * 0.32, headH * 0.44, 0],
      [pollY - headH * 0.32, pollZ + headL * 0.86, headW * 0.27, headH * 0.29, headH * 0.38, 0],
      [pollY - headH * 0.32, pollZ + headL * 0.9, 0, 0, 0, 0],
    ],
    8,
    flesh,
  );
  builder.add(shapes.sph, mark, transform(0, pollY - headH * 0.27, pollZ + headL * 0.86, headW * 0.56, headH * 0.46, headL * 0.2));

  const rack = spec.antlers && spec.antlers * (0.85 + random() * 0.3);
  for (const side of [-1, 1]) {
    builder.add(shapes.sph, mark, transform(side * headW * 0.44, pollY + headH * 0.14, pollZ + headL * 0.24, 0.039, 0.043, 0.051));
    const ear = spec.ears ?? 0.11;
    stickFn(
      builder,
      [side * headW * 0.24, pollY + headH * 0.34, pollZ],
      [side * headW * 0.56, pollY + headH * 0.34 + ear, pollZ - ear * 0.62],
      0.072,
      bib,
      shapes.cone6,
    );

    if (rack) {
      // Sweep the beams back before they fork, keeping daylight between the brow and crown tines.
      const point = (w, h, d) => [side * (headW * 0.22 + rack * w), pollY + headH * 0.49 + rack * h, pollZ + rack * d],
        root = point(0, 0, 0),
        bend = point(0.24, 0.34, -0.35),
        crown = point(0.42, 0.68, -0.45);
      stickFn(builder, root, bend, 0.061, horn, shapes.taper);
      stickFn(builder, bend, crown, 0.046, horn, shapes.taper);
      stickFn(builder, crown, point(0.48, 0.96, -0.28), 0.043, horn, shapes.cone6);
      stickFn(builder, crown, point(0.4, 0.86, -0.53), 0.036, horn, shapes.cone6);
      stickFn(builder, bend, point(0.32, 0.69, -0.11), 0.043, horn, shapes.cone6);
      stickFn(builder, root, point(0.15, 0.24, 0.38), 0.046, horn, shapes.cone6);
    }
    if (spec.horns) {
      const base = [side * headW * 0.4, pollY + headH * 0.4, pollZ],
        bend = [base[0] + side * spec.horns * 0.66, base[1] + spec.horns * 0.18, pollZ + spec.horns * 0.14];
      stickFn(builder, base, bend, 0.092, horn, shapes.taper);
      stickFn(builder, bend, [side * spec.horns * 1.12, base[1] + spec.horns * 0.56, pollZ + spec.horns * 0.32], 0.061, horn, shapes.cone6);
    }

    // Stagger paired hooves. The foreleg folds back at its knee and the hind leg reaches
    // forward below its hock, even at full extension.
    for (const fore of [true, false]) {
      const swing = Math.sin(phase + side * (fore ? 0.52 : 0.38)),
        start = fore ? chest : rump,
        upper = fore ? 0.65 + swing * 0.58 : -0.29 - swing * 0.58,
        lower = fore ? upper - 0.72 + swing * 0.4 : upper + 0.56,
        jointY = -0.04 - Math.cos(upper) * spec.leg * 0.47,
        jointZ = start + Math.sin(upper) * spec.leg * 0.47,
        footY = jointY - Math.cos(lower) * spec.leg * 0.5,
        footZ = jointZ + Math.sin(lower) * spec.leg * 0.5,
        muscle = depth * (fore ? 0.28 : 0.37);
      skin(
        [
          [0.13, start, 0, 0, 0, 0],
          [0.01, start, muscle * 0.8, muscle, muscle, 0],
          [lerp(0, jointY, 0.46), lerp(start, jointZ, 0.46) + (fore ? -0.03 : 0.09), muscle * 0.68, muscle * 0.81, muscle * 0.9, 0],
          [jointY, jointZ, depth * 0.13, depth * 0.15, depth * 0.14, 0],
          [lerp(jointY, footY, 0.73), lerp(jointZ, footZ, 0.73), depth * 0.08, depth * 0.09, depth * 0.09, 0],
          [footY, footZ, depth * 0.13, depth * 0.17, depth * 0.11, 0],
          [footY - 0.043, footZ + 0.027, depth * 0.12, depth * 0.16, depth * 0.12, 0],
          [footY - 0.066, footZ + 0.051, 0, 0, 0, 0],
        ],
        6,
        flesh,
        side * depth * 0.33,
      );
    }
  }
  if (spec.tail) {
    stickFn(
      builder,
      [0, 0.09, rump],
      [0, 0.04 - spec.tail * 0.45 + (random() - 0.5) * 0.15, -halfL - spec.tail * 0.8],
      depth * 0.34,
      bib,
      shapes.taper,
    );
  }
  builder.M = previous;
  builder.tv = previousTag;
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
 * @param {number} [options.fleshHex=0x93745e] - Base coat sRGB hex.
 * @param {number} [options.depthsHex=0x659db7] - Deep-ice tint sRGB hex.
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
    fleshHex = 0x93745e,
    depthsHex = 0x659db7,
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
      // Even in the front rank, keep the hips in the ice. Deeper animals take
      // on the colour of the ice and show through the clear pane.
      buried = emerges ? -0.065 + random() * 0.25 : 0.34 + random() * 0.46,
      px = sample.x - sample.nx * buried,
      pz = sample.z - sample.nz * buried,
      faceAng = sample.ang + side * (0.36 + random() * 0.58),
      depthTint = clamp((buried + 0.065) / 0.865, 0, 1),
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
