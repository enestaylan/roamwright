import { tube } from './animal-skin.js';
import { GB } from './builder.js';
import { indexParts } from './index-parts.js';
import { C } from './primitives.js';

// The toes lie in the XZ plane and the snout points down +Z. A unit from tail to snout
// lets each instance take its length in metres. One continuous skin follows the bent tail,
// full belly, narrow neck and brow, so close light travels across them without seams.
/** Build a transferable indexed lizard skin, one unit from tail to nose, with sRGB back, flank and eye colours. */
export function wallLizardParts({ back = 0x75694b, flank = 0x99845c, eye = 0x29251b } = {}) {
  const b = new GB(),
    dorsal = C(back),
    lateral = C(flank),
    iris = C(eye);
  const solid = rgb => col => {
    col[0] = rgb[0];
    col[1] = rgb[1];
    col[2] = rgb[2];
    col[3] = 0;
  };
  const skin = (col, x, y, z, nx, ny) => {
    const side = Math.min(1, Math.abs(nx) + Math.max(0, -ny));
    const stripe = 0.87 + 0.13 * Math.cos(z * 91 + Math.abs(x) * 19);
    for (let i = 0; i < 3; i++) col[i] = (dorsal[i] + (lateral[i] - dorsal[i]) * side) * stripe;
    col[3] = 0;
  };
  // Each station gives lateral offset, height, lengthwise position, half-width and half-height.
  const sweep = (stations, around, coat) =>
    tube(
      b,
      stations.map(([x, y, z, w, h]) => [y, z, w, h, h, 0, 2, x]),
      { chain: [0], sub: 1, around, coat },
    );
  sweep(
    [
      [-0.1, 0.018, -0.66, 0, 0],
      [-0.1, 0.022, -0.56, 0.009, 0.007],
      [-0.06, 0.026, -0.46, 0.015, 0.011],
      [-0.015, 0.035, -0.37, 0.023, 0.019],
      [0.014, 0.046, -0.26, 0.037, 0.028],
      [0.006, 0.055, -0.17, 0.059, 0.039],
      [0, 0.064, -0.08, 0.08, 0.047],
      [0, 0.064, 0.035, 0.085, 0.05],
      [0, 0.068, 0.12, 0.076, 0.046],
      [0, 0.07, 0.17, 0.053, 0.036],
      [0, 0.081, 0.21, 0.061, 0.042],
      [0, 0.083, 0.246, 0.077, 0.047],
      [0, 0.071, 0.3, 0.055, 0.031],
      [0, 0.062, 0.338, 0.016, 0.013],
      [0, 0.062, 0.34, 0, 0],
    ],
    8,
    skin,
  );
  for (const sign of [-1, 1]) {
    sweep(
      [
        [sign * 0.06, 0.098, 0.235, 0, 0],
        [sign * 0.067, 0.101, 0.248, 0.012, 0.013],
        [sign * 0.062, 0.098, 0.26, 0, 0],
      ],
      6,
      solid(iris),
    );
    for (const front of [false, true]) {
      const root = front ? 0.107 : -0.117,
        bend = front ? -0.047 : 0.055,
        footZ = root - bend * 0.42;
      sweep(
        [
          [sign * 0.047, 0.059, root, 0.022, 0.019],
          [sign * 0.098, 0.045, root + bend * 0.4, 0.02, 0.017],
          [sign * 0.13, 0.033, root + bend, 0.015, 0.013],
          [sign * 0.153, 0.013, footZ, 0.01, 0.009],
          [sign * 0.165, 0.006, footZ - bend * 0.12, 0.008, 0.005],
        ],
        6,
        skin,
      );
      for (const toe of [-1, 0, 1]) {
        const end = footZ + (front ? 1 : -1) * (0.023 + toe * 0.013);
        sweep(
          [
            [sign * 0.156, 0.009, footZ, 0.006, 0.004],
            [sign * (0.175 + toe * 0.006), 0.004, (end + footZ) / 2, 0.005, 0.003],
            [sign * (0.187 + toe * 0.011), 0.001, end, 0, 0],
          ],
          4,
          solid(lateral),
        );
      }
    }
  }
  return indexParts(b.parts(true));
}
