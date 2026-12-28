/**
 * Deep water seen from its bed: the ripples of the surface far overhead, lit only where the light falls almost straight down, their edges bent down into the
 * bed so that no long view ends in the open, and the silt that drifts by with the current. For a scene on the floor of a river, a lake or a sea.
 *
 * ```js
 * import { MeshBasicMaterial, Scene } from 'three';
 * import { createNoise } from 'roamwright/math/numbers/noise.js';
 * import { createWaterOverhead } from 'roamwright/rendering/effects/water-overhead.js';
 *
 * const { fbm } = createNoise(7),
 *   material = new MeshBasicMaterial({ vertexColors: true });
 * const water = createWaterOverhead({ parent: new Scene(), material, fbm, level: 18, size: [160, 220] });
 * water.update(12.5); // each frame, with the scene's seconds
 * ```
 *
 * @level part
 * @need to stand on the bed of a river or a lake, with the water's surface overhead and silt in it
 * @module
 */
import { Group } from 'three';
import { GB } from '../../geometry/builder/builder.js';
import { sampleSurface } from '../../geometry/shapes/sampled-surface.js';
import { sstep } from '../../math/numbers/scalar.js';
import { createSpecks } from './blown-specks.js';

/** The silt that drifts by, as `createSpecks` takes it. */
const SILT = { box: [50, 13, 122], count: 3600, low: 2, size: 0.017, color: 0xb6b997, opacity: 0.42 };

/**
 * @param {object} options
 * @param {import('three').Object3D} options.parent
 * @param {import('three').Material} options.material What the surface is drawn with, unlit, by the colours of its corners.
 * @param {(x: number, z: number, octaves: number, seed: number) => number} options.fbm The world's noise, 0 to 1.
 * @param {number} [options.level=18] The water's height over the group's origin, metres.
 * @param {[number, number]} [options.size=[160, 220]] How wide and long, the second along the current.
 * @param {number} [options.sinks=32] How far its edges go down.
 * @param {[number, number]} [options.light=[0.24, 0.73]] The darkest and the lightest of its ripples.
 * @param {number[]} [options.tint=[0.63, 1, 0.86]] The colour of that light, linear.
 * @param {object | null} [options.silt] What `createSpecks` takes; the engine's own if not told, none if null.
 * @param {number} [options.sways=6] How far the silt goes to and fro along the current, metres.
 * @param {number} [options.seed=1]
 * @returns {{ group: Group, update: (seconds: number) => void }}
 */
export function createWaterOverhead({
  parent,
  material,
  fbm,
  level = 18,
  size: [wide, long] = [160, 220],
  sinks = 32,
  light: [dark, lit] = [0.24, 0.73],
  tint = [0.63, 1, 0.86],
  silt = {},
  sways = 6,
  seed = 1,
}) {
  const group = new Group(),
    surface = new GB(),
    place = (u, v) => [wide * (u - 0.5), long * (v - 0.5)];
  sampleSurface(
    surface,
    60,
    80,
    (u, v) => {
      const [x, z] = place(u, v);
      return [x, level - sinks * sstep(0.87, 1, Math.max(Math.abs(2 * u - 1), Math.abs(2 * v - 1))), z];
    },
    (u, v) => {
      const [x, z] = place(u, v),
        bright = dark + (lit - dark) * fbm(x * 0.06, z * 0.19, 3, seed);
      return tint.map(channel => bright * channel);
    },
    { blend: true, flip: true },
  );
  surface.mesh(material, group, false);
  const drift = silt && createSpecks({ ...SILT, seed: seed + 1, ...silt });
  if (drift) group.add(drift);
  parent.add(group);
  return {
    group,
    update(seconds) {
      if (!drift) return;
      const flow = seconds * 0.09;
      drift.position.z = Math.sin(flow) * sways;
      drift.position.y = 0.18 * Math.sin(flow * 3);
    },
  };
}
