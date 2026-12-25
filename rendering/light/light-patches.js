/**
 * Light seen on a surface, or in an opening, where nothing is lit: the moon through an arch on the floor of a dark temple, a storm's glare at two windows, one
 * lit window far up in a fortress. Each patch is a pane with an even or a fading edge; together they are one draw.
 *
 * ```js
 * import { createLightPatches, restless } from 'roamwright/rendering/light/light-patches.js';
 *
 * const moon = createLightPatches([{ wide: 1.7, long: 3.4, lies: true, up: 0.03 }], { light: [0.62, 0.76, 1], strength: 0.34, fades: 0.4 }),
 *   storm = createLightPatches([{ z: -4, up: 1.9 }, { z: 4, up: 1.9 }], { light: [0.16, 0.85, 0.42] });
 * scene.add(moon.mesh, storm.mesh);
 * storm.shine(restless(2.5)); // each frame, with the seconds
 * ```
 *
 * @level part
 * @need moonlight on a floor, a glow in a window, or one lit window far off, without a lamp
 * @module
 */
import {
  AdditiveBlending,
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  MeshBasicMaterial,
  NormalBlending,
  Vector3,
} from 'three';
import { standing } from '../../geometry/props/craft.js';
import { sstep } from '../../math/numbers/scalar.js';

const CUTS = 8, // pieces a patch with a fading edge is cut into, each way
  place = new Vector3();

/**
 * How bright a light is that is never still, as a storm's or a great fire's behind the hills: it swells slowly and now and then leaps.
 *
 * @param {number} seconds
 * @returns {number} About 0.34 to 0.88.
 */
export const restless = seconds =>
  0.5 + 0.16 * Math.sin(seconds * 1.3) + 0.22 * Math.max(0, Math.sin(seconds * 3.1) * Math.sin(seconds * 0.7)) ** 3;

/**
 * Makes them.
 *
 * @param {{ x?: number, up?: number, z?: number, turn?: number, wide?: number, long?: number, lies?: boolean }[]} patches Each with its middle, metres; which way it faces,
 *   radians from +z towards +x; its breadth (1) and its height (`long`, 1); and whether it `lies` on a floor, its length then along the way it faces.
 * @param {object} [options]
 * @param {number[]} [options.light=[1, 1, 1]] Its linear colour; over 1 it blooms.
 * @param {number} [options.strength=1] How much of it there is: how far it covers what is behind it, or is added to it.
 * @param {number} [options.fades=0] The share of the way from its edge to its middle over which it comes up; 0 for a hard edge, as a window's.
 * @param {boolean} [options.over=true] It is added to what is behind it, as light on a wall is; not so for what is itself seen shining.
 * @param {boolean} [options.fog=false] Whether fog takes it.
 * @returns {{ mesh: Mesh, shine: (share: number) => void, show: (share: number) => void }} The patches; what makes them brighter or duller, 1 for as they were
 *   told; and what fades them in and out where they cover what is behind them, 0 for not there.
 */
export function createLightPatches(patches, { light = [1, 1, 1], strength = 1, fades = 0, over = true, fog = false } = {}) {
  const positions = [],
    colors = [],
    cuts = fades ? CUTS : 1,
    edge = share => (fades ? sstep(0, fades, 1 - Math.abs(2 * share - 1)) : 1);
  for (const { x = 0, up = 0, z = 0, turn = 0, wide = 1, long = 1, lies = false } of patches) {
    const frame = standing(x, up, z, turn, lies ? -Math.PI / 2 : 0),
      corner = (u, v) => {
        place.set((u - 0.5) * wide, (v - 0.5) * long, 0).applyMatrix4(frame);
        positions.push(place.x, place.y, place.z);
        colors.push(1, 1, 1, edge(u) * edge(v));
      };
    for (let i = 0; i < cuts; i++)
      for (let j = 0; j < cuts; j++) {
        const [u0, v0, u1, v1] = [i, j, i + 1, j + 1].map(cut => cut / cuts);
        for (const [u, v] of [[u0, v0], [u1, v0], [u1, v1], [u0, v0], [u1, v1], [u0, v1]]) corner(u, v); // prettier-ignore
      }
  }
  const geometry = new BufferGeometry()
      .setAttribute('position', new Float32BufferAttribute(positions, 3))
      .setAttribute('color', new Float32BufferAttribute(colors, 4)),
    seen = over || fades > 0 || strength < 1,
    material = new MeshBasicMaterial({
      vertexColors: true,
      transparent: seen,
      opacity: strength,
      depthWrite: !seen,
      blending: over ? AdditiveBlending : NormalBlending,
      side: DoubleSide,
      fog,
    });
  const shine = share => material.color.setRGB(light[0] * share, light[1] * share, light[2] * share);
  shine(1);
  function show(share) {
    material.transparent = seen || share < 1;
    material.opacity = strength * share;
  }
  return { mesh: new Mesh(geometry, material), shine, show };
}
