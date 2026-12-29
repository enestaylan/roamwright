/**
 * The sky between sunset and night, reckoned by how deep the sun has sunk: civil twilight to 6° under the horizon, nautical
 * to 12°, astronomical to 18°. A real sky after sunset turns a deep blue overhead (the ozone takes the red out of the last
 * light), stays lighter over the afterglow and darker opposite it, where the Earth's shadow rises; the first stars come out
 * near the end of civil twilight and the last near the end of nautical; the full moon's light overtakes the sky's about 9°
 * down. The same twilight runs backwards before sunrise. Above the horizon and past astronomical night nothing here
 * changes the sky.
 *
 * ```js
 * const twilight = createTwilight(resolveSkyPalette());
 * ```
 *
 * @level world
 * @need how dark it is and how the sky glows so long after sunset
 * @module
 */

import * as THREE from 'three';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';

/** How deep the sun is under the horizon at the end of each stage of twilight, in degrees. */
export const TWILIGHT_STAGES = Object.freeze({ civil: 6, nautical: 12, astronomical: 18 });

/**
 * Default twilight shaping for `createDayCycle` (`twilight` option). Depths are degrees of the sun under the horizon.
 */
export const DEFAULT_TWILIGHT = {
  /** Depth by which the twilight's sky has wholly taken over from the sunset's. */
  settle: 3,
  /** How steeply the zenith's blue fades with the twilight's light left (a power of the share left). */
  zenithFall: 2,
  /** How steeply the horizon's blue fades: the horizon holds its light longer than the zenith. */
  horizonFall: 1.6,
  /** Depth at which the afterglow over the set sun is gone. */
  glowEnd: 15,
  /** How steeply the afterglow fades on its way there. */
  glowFall: 1.5,
  /** Share of the sunset's orange glow round the sun kept once the twilight sky has taken over (the rest is the arch). */
  glowShare: 0.8,
  /** How much the sky is lit toward the afterglow and darkened opposite it, where the Earth's shadow rises. */
  arch: 1,
  /** The sunset's orange left on the horizon just after sunset, and the depth at which it has gone. */
  warm: 0.45,
  warmEnd: 8,
  /** Depths of the first stars and of the whole field. */
  stars: [4, 15],
  /** Depths at which the moon's light begins to tell against the sky's and at which it has the sky to itself. */
  moonLight: [4, 12],
};

const sinDegrees = degrees => Math.sin((degrees * Math.PI) / 180);

/**
 * Creates the twilight model for one sky palette.
 *
 * @param {Record<string, THREE.Color>} sky Resolved palette (`resolveSkyPalette`): `nightZen`, `nightHor`, `blueZen`, `blueHor`, `duskHor`.
 * @param {Partial<typeof DEFAULT_TWILIGHT>} [options] Overrides of `DEFAULT_TWILIGHT`.
 * @returns {{ state: { under: number, left: number, glow: number, duskShare: number, arch: number, dark: number, moonShare: number },
 *   update: (sunHeight: number, zenith: THREE.Color, horizon: THREE.Color) => object }}
 *   `update` takes the sine of the sun's height and the hour's zenith and horizon colours (as the day and sunset left them),
 *   lays the twilight sky over them in place and returns `state`: `under` how far the twilight sky has taken over, `left`
 *   the share of the twilight's light left, `duskShare` and `arch` what the sky's sunset glow and low-sun shading are to be
 *   given (multiplier of the dusk glow; least low-sun share), `dark` how dark the sky is for the stars and the moon's disc,
 *   and `moonShare` how much of the moon's light the sky lets tell.
 */
export function createTwilight(sky, options = {}) {
  const cfg = { ...DEFAULT_TWILIGHT, ...options };
  const settle = sinDegrees(cfg.settle),
    night = sinDegrees(TWILIGHT_STAGES.astronomical),
    glowEnd = sinDegrees(cfg.glowEnd),
    warmEnd = sinDegrees(cfg.warmEnd),
    starsFrom = sinDegrees(cfg.stars[0]),
    starsAll = sinDegrees(cfg.stars[1]),
    moonFrom = sinDegrees(cfg.moonLight[0]),
    moonAll = sinDegrees(cfg.moonLight[1]);
  const state = { under: 0, left: 1, glow: 1, duskShare: 1, arch: 0, dark: 0, moonShare: 0 };
  const _blend = new THREE.Color(),
    _warm = new THREE.Color();

  function update(sunHeight, zenith, horizon) {
    const depth = -sunHeight; // sine of the sun's depth under the horizon, negative while it is up
    state.under = sstep(0, settle, depth);
    state.left = clamp(1 - depth / night, 0, 1);
    state.glow = clamp(1 - depth / glowEnd, 0, 1) ** cfg.glowFall;
    state.duskShare = state.glow * lerp(1, cfg.glowShare, state.under);
    state.arch = cfg.arch * state.glow * state.under;
    state.dark = sstep(starsFrom, starsAll, depth);
    state.moonShare = sstep(moonFrom, moonAll, depth);
    if (state.under > 0) {
      _blend.copy(sky.nightZen).lerp(sky.blueZen, state.left ** cfg.zenithFall);
      zenith.lerp(_blend, state.under);
      _warm.copy(sky.duskHor).multiplyScalar(cfg.warm * clamp(1 - depth / warmEnd, 0, 1) ** 2);
      _blend
        .copy(sky.nightHor)
        .lerp(sky.blueHor, state.left ** cfg.horizonFall)
        .add(_warm);
      horizon.lerp(_blend, state.under);
    }
    return state;
  }

  return { state, update };
}
