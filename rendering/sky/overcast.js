/**
 * A cloud drawn over the sky for a scene, on top of the day cycle's own weather. By night it hides the moon: its light goes, and
 * the sky's turns from the moon's blue to a dim grey, so pale stone open to the sky is not lit as if by a moon. By day it hides
 * the sun: the sun's shadow fades as the cloud closes, gone under a sky near-whole; and over snow or ice the light is thrown back
 * and forth between the white ground and the cloud's base until the air itself is white (a whiteout).
 *
 * ```js
 * drawOvercast({ sun, hemi, scene }, { cloud: 0.8, day: 1 }); // each frame, after the day's own light
 * ```
 *
 * @level world
 * @need a cloud drawn over the sky for one scene
 * @module
 */

import { Color } from 'three';
import { sstep } from '../../math/numbers/scalar.js';

/** How a scene's cloud takes the moon, the sun's shadow and the sky's light, and what a whiteout gives back. */
export const OVERCAST_LOOK = Object.freeze({
  moon: 0.95, // how much of the moon's light the cloud takes
  sky: 0.5, // and of the night sky's (the hemisphere's and the sky's reflection)
  grey: [0.36, 0.37, 0.39],
  shadow: [0.7, 1], // by day the sun's shadow fades from this cloud to that
  whiteout: [2.6, 1.2], // what a whiteout adds to the hemisphere's light and to the sky's reflection
  whiteoutSky: [0.86, 0.88, 0.9],
  whiteoutGround: [0.9, 0.92, 0.94],
});

const _tone = new Color();

/**
 * Dims the lights the day cycle has just set for this frame. Call after its update, every frame.
 * @param {{ sun: import('three').DirectionalLight, hemi: import('three').HemisphereLight, scene: { environmentIntensity: number } }} lights
 * @param {{ cloud?: number, snow?: number, day: number }} weather - The scene's cloud and the snow lying under it, 0 to 1 (unset
 *   is none), and how much of the day it is.
 * @param {typeof OVERCAST_LOOK} [look]
 */
export function drawOvercast({ sun, hemi, scene }, { cloud = 0, snow = 0, day }, look = OVERCAST_LOOK) {
  const night = cloud * (1 - day),
    veil = cloud * day,
    white = veil * snow;
  if (night > 0) {
    sun.intensity *= 1 - look.moon * night;
    hemi.color.lerp(_tone.setRGB(...look.grey), 0.8 * night);
    hemi.intensity *= 1 - look.sky * night;
    scene.environmentIntensity *= 1 - look.sky * night;
  }
  sun.shadow.intensity = 1 - sstep(look.shadow[0], look.shadow[1], veil);
  if (white > 0) {
    hemi.intensity *= 1 + look.whiteout[0] * white;
    hemi.color.lerp(_tone.setRGB(...look.whiteoutSky), white);
    hemi.groundColor.lerp(_tone.setRGB(...look.whiteoutGround), white);
    scene.environmentIntensity *= 1 + look.whiteout[1] * white;
  }
}
