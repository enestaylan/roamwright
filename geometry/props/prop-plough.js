/**
 * A beam plough with a forged share and optional draft yoke.
 *
 * ```js
 * buildPlough(into, { yoke: { ahead: 3.2, height: 1.25, halfWidth: 1.3 } });
 * ```
 *
 * @level part
 * @need a plough to stand in a field, with or without its yoke
 * @module
 */
import * as THREE from 'three';
import { box, C, stick, TRS } from '../builder/primitives.js';

/**
 * A plough's look: its oak and its iron (sRGB), and how far the oak's colour may stray.
 */
export const PLOUGH = Object.freeze({ oak: 0x6a5238, jitter: 0.12, iron: [0.09, 0.085, 0.08] });

/**
 * Shape the gear of a plough team into a builder, facing +z from the builder's origin: the yoke that hangs from the oxen's necks
 * (its bows and the bar across both), the pole from the yoke down to the beam, the beam, the sheath down to the sole that runs in
 * the furrow, the share, the coulter cutting ahead of it, the mouldboard turning the slice over to the right, and the stilts the
 * ploughman leans on. The oxen themselves are the caller's.
 *
 * @param {object} builder - A geometry builder (`GB`).
 * @param {Function} rng - A repeatable stream, for the oak's colour.
 * @param {{ box: object, pyr: object }} shapes - The unit shapes a squared timber and the share are copies of.
 * @param {Partial<typeof PLOUGH>} [look] - Changes to {@link PLOUGH}.
 */
export function ploughGear(builder, rng, { box, pyr }, look = {}) {
  const { oak: OAK, jitter, iron } = { ...PLOUGH, ...look };
  const oak = () => C(OAK, jitter, rng);
  // the bow under each neck, hung from the yoke
  for (const side of [-1, 1]) {
    for (const arm of [-1, 1]) stick(builder, [side * 0.62 + arm * 0.2, 1.63, 4.22], [side * 0.62 + arm * 0.13, 0.86, 4.26], 0.03, oak());
    stick(builder, [side * 0.62 - 0.13, 0.86, 4.26], [side * 0.62 + 0.13, 0.86, 4.26], 0.03, oak());
  }
  builder.box(0, 1.6, 4.22, 2.0, 0.13, 0.17, oak()); // the yoke across both necks
  stick(builder, [0, 1.56, 4.2], [0, 0.52, 1.5], 0.045, oak()); // the pole from the yoke down to the beam
  stick(builder, [0, 0.52, 1.55], [0, 0.6, 0.05], 0.06, oak(), box); // the beam
  stick(builder, [0, 0.62, 0.42], [0, 0.02, 0.62], 0.05, oak(), box); // the sheath, down to the sole
  builder.box(0, -0.04, 0.5, 0.11, 0.1, 0.95, oak(), 0, -0.06); // the sole, running in the furrow
  builder.add(pyr, iron, TRS(0, 0.0, 1.02, 0.16, 0.34, 0.07, 0, Math.PI / 2 - 0.1)); // the share
  stick(builder, [0.02, 0.6, 1.0], [0.02, -0.06, 1.24], 0.022, iron, box); // the coulter, cutting ahead of the share
  builder.box(0.13, 0.0, 0.42, 0.035, 0.34, 0.8, oak(), 0.2, 0, -0.35); // the mouldboard, turning the slice over to the right
  for (const side of [-1, 1]) {
    stick(builder, [side * 0.05, 0.08, 0.12], [side * 0.27, 1.0, -0.72], 0.028, oak()); // the stilts
    stick(builder, [side * 0.27, 1.0, -0.72], [side * 0.29, 1.02, -0.9], 0.026, oak());
  }
  stick(builder, [-0.2, 0.72, -0.5], [0.2, 0.72, -0.5], 0.02, oak());
}

const DEFAULT_TONES = {
  oak: 0x746044,
  heartwood: 0x57432e,
  grip: 0x9d815a,
  iron: 0x55514a,
  rope: 0xa4906b,
  yoke: 0x705338,
  pads: 0x907659,
};
let shareBlade;

function createShareBlade() {
  // The forged share has a raised spine and two bevels cutting down to a forward point.
  const tip = [0, -0.035, 0.45],
    left = [-0.18, 0.045, -0.27],
    right = [0.18, 0.045, -0.27],
    spine = [0, 0.19, -0.19];
  const blade = new THREE.BufferGeometry();
  blade.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [...tip, ...spine, ...left, ...tip, ...right, ...spine, ...left, ...spine, ...right, ...left, ...right, ...tip],
      3,
    ),
  );
  blade.computeVertexNormals();
  return blade;
}

/**
 * Append a timber beam, a forged share, twin handles and a drawbar. The share sits at the
 * builder's origin, with the beam pointing toward +Z. A yoke adds three pads and two traces.
 *
 * @param {object} builder Geometry builder receiving the plough in its local frame.
 * @param {object} [options]
 * @param {{oak: number, heartwood: number, grip: number, iron: number, rope: number, yoke: number, pads: number}} [options.tones]
 *   Surface colours in sRGB hex. The last three colours are used only with a yoke.
 * @param {{ahead?: number, height?: number, halfWidth?: number, padSpacing?: number, traceHalfWidth?: number}} [options.yoke]
 *   Omit for a bare plough. For a yoked plough, give its distance ahead of the share, height above it,
 *   half width, spacing between pads and distance of each outer lashing from the centre, all in metres.
 */
export function buildPlough(builder, { tones = DEFAULT_TONES, yoke } = {}) {
  const oak = C(tones.oak),
    heartwood = C(tones.heartwood),
    grip = C(tones.grip),
    iron = C(tones.iron);
  // A crooked beam joins the head of the sole to the drawbar. The stock and
  // its brace form a rigid triangle above the ground that takes the pulling load.
  stick(builder, [0, 0.29, -0.75], [0, 0.43, -0.22], 0.16, heartwood, box);
  stick(builder, [0, 0.43, -0.24], [0, 0.56, 0.92], 0.13, oak, box);
  stick(builder, [0, 0.46, -0.23], [0, 0.075, -0.04], 0.16, heartwood, box);
  stick(builder, [0, 0.31, -0.7], [0, 0.09, -0.19], 0.086, oak, box);
  stick(builder, [0, 0.09, -0.64], [0, 0.045, 0.17], 0.14, heartwood, box);
  builder.add((shareBlade ??= createShareBlade()), iron, TRS(0, 0, 0));
  for (const side of [-1, 1]) {
    stick(builder, [side * 0.045, 0.23, -0.6], [side * 0.18, 0.76, -1.07], 0.083, oak);
    stick(builder, [side * 0.18, 0.76, -1.07], [side * 0.225, 1.01, -1.32], 0.067, oak);
    stick(builder, [side * 0.225, 1.01, -1.32], [side * 0.24, 1.01, -1.49], 0.064, grip);
  }
  stick(builder, [-0.16, 0.68, -1], [0.16, 0.68, -1], 0.055, heartwood);
  builder.box(0, 0.52, 0.91, 0.93, 0.085, 0.105, oak);
  for (const z of [-0.28, -0.22]) builder.box(0, 0.405, z, 0.174, 0.094, 0.035, iron);

  if (!yoke) return;
  const { ahead = 2.55, height = 1.12, halfWidth = 1.03, padSpacing = 0.75, traceHalfWidth = 0.92 } = yoke;
  const traceAtDrawbar = 0.39,
    rope = C(tones.rope),
    padTone = C(tones.pads);
  // Two traces balance the pull either side of the beam and keep the share aligned.
  stick(builder, [-halfWidth, height, ahead], [halfWidth, height, ahead], 0.104, C(tones.yoke));
  for (const side of [-1, 0, 1])
    stick(builder, [side * padSpacing - 0.17, height, ahead], [side * padSpacing + 0.17, height, ahead], 0.13, padTone);
  for (const side of [-1, 1]) {
    stick(builder, [side * traceAtDrawbar, 0.57, 0.91], [side * traceHalfWidth, height, ahead], 0.032, rope);
    for (const lashingOffset of [-0.035, 0, 0.035]) {
      builder.box(side * traceAtDrawbar + lashingOffset, 0.51, 0.91, 0.024, 0.115, 0.136, rope);
      builder.box(side * traceHalfWidth + lashingOffset, height - 0.057, ahead, 0.024, 0.114, 0.116, rope);
    }
  }
}
