/**
 * How the ground under a sky shines into the shade, hour by hour: what it gives back where the sun lies on it, and what a face sees that is
 * turned from a high sun and looks on its own shadow. The day cycle hands both to the light probe.
 *
 * ```js
 * const ground = createGroundRadiance({ groundGives: 0.5, groundShade: 0.6 });
 * const now = { returned: new THREE.Vector4(1, 1, 1, 0.3), colour: new THREE.Color(0.4, 0.4, 0.3), light: 3, openSun: 1, high: 1 };
 * ground.lay({ ...now, laid: new THREE.Color(0.3, 0.3, 0.25), horizon: new THREE.Color(0.2, 0.3, 0.4), zenith: new THREE.Color(0.05, 0.1, 0.2) });
 * ```
 *
 * @level world
 * @need shaded walls lit by the ground before them, sunlit or in their own shadow
 * @module
 */
import { Color } from 'three';
import { luminanceOf } from '../../math/numbers/color.js';
import { SKY_MEAN, layGroundGlow, layGroundShade } from '../materials/returned-light.js';

const BELOW = 0.65, // of the hemisphere light's ground colour is what the ground shines with before the sun is counted
  MOST_GIVEN = 0.6; // the share of its light that the palest ground gives back

const lost = (lit, shade, above) => Math.max(0, lit - shade) / Math.max(1e-5, lit + above);

/**
 * Keeps the two radiances, written in place each frame.
 *
 * @param {object} lighting
 * @param {number} lighting.groundGives The share of its light a ground gives back, against the brightness of its colour.
 * @param {number} lighting.groundShade How much of a high sun's light is missing, 0 to 1, from the ground that a face turned from it sees.
 * @returns {{ sunlit: Color, shaded: Color, loss: Color, lay: (now: { laid: Color, returned: import('three').Vector4, colour: Color, horizon: Color, zenith: Color, light: number, openSun: number, high: number, closed?: number }) => void }}
 *   `lay` takes the hemisphere light's ground colour (`laid`), what the ground returns (`setReturnedLight`), its colour, the light of the
 *   sky, the light that falls on open ground, and how open (0 to 1) and how high (0 to 1) the sun stands.
 *   `loss` gives the fractional loss of diffuse light at the foot of a shaded wall, per channel. It vanishes as cloud closes the sky (`closed`, 0 to 1).
 */
export function createGroundRadiance(lighting) {
  const sunlit = new Color(),
    shaded = new Color(),
    loss = new Color(),
    sky = new Color();
  return {
    sunlit,
    shaded,
    loss,
    lay({ laid, returned, colour, horizon, zenith, light, openSun, high, closed = 0 }) {
      const gives = Math.min(MOST_GIVEN, lighting.groundGives * luminanceOf(colour));
      sunlit.copy(laid).multiplyScalar(BELOW);
      layGroundGlow(sunlit, returned, gives, light, openSun);
      shaded.copy(sunlit);
      layGroundShade(shaded, returned, gives, sky.copy(horizon).lerp(zenith, SKY_MEAN), lighting.groundShade * openSun * high);
      // At the foot the wall screens the bright horizon. Approximate the remaining sky by its zenith
      // and measure the change below against both hemispheres. Keep the probe itself unchanged.
      loss
        .setRGB(lost(sunlit.r, shaded.r, zenith.r), lost(sunlit.g, shaded.g, zenith.g), lost(sunlit.b, shaded.b, zenith.b))
        .multiplyScalar(1 - closed);
    },
  };
}
