/**
 * Fog seen from the air: how thick it may be so that the land below stays visible, and how near the far plane may be drawn once the
 * fog hides what lies beyond.
 *
 * ```js
 * const density = flightFogDensity(0.004, 120); // seen from 120 metres up
 * ```
 *
 * @level world
 * @need fog that stays thick on the ground and lets me see the land from the air
 * @module
 */

import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { CLIP_FADE } from './height-haze.js';

const DRIFT = 15, // metres round a lookout, including the swing of the camera
  RELEASE = 100; // back to the usual reach this far away

// Keep the summit on the clear side of the fade throughout the drift. Weather still veils it as usual.
function lookoutFar(eye, lookouts, normal, step, baseFar) {
  let reach = normal;
  for (const point of lookouts) {
    const squared = (point.x - eye.x) ** 2 + (point.y - eye.y) ** 2 + (point.z - eye.z) ** 2;
    if (squared >= RELEASE * RELEASE) continue;
    const clear = Math.min(baseFar, (point.distance + DRIFT) / CLIP_FADE[0]),
      far = lerp(normal, clear, sstep(RELEASE, DRIFT, Math.sqrt(squared)));
    if (far > reach) reach = Math.min(baseFar, Math.ceil(far / step) * step);
  }
  return reach;
}

/**
 * Keep a compact landscape visible from above. Preserve the local fog through the first 12 metres,
 * then limit vertical optical depth to 0.72 so the distant horizon still fades into the air.
 * @param {number} density Exponential fog density at ground level.
 * @param {number} height Eye height above the local datum in metres.
 * @returns {number} Fog density for the current view.
 */
export function flightFogDensity(density, height) {
  const depth = (density * Math.max(0, height - 12)) / 0.72;
  return density / Math.sqrt(1 + depth * depth);
}

/**
 * Quantized exponential-fog far-plane clipper for flyable outdoor spaces.
 * Tightens `camera.far` to `extinction / effectiveFogDensity` (widened smoothly with camera elevation
 * for height-haze) so geometry wholly dissolved in fog is frustum-culled without clipping visible
 * landmarks or a far-projected sky dome, and restores the camera's original far plane when cleared
 * or on non-flyable spaces. `clip()` gives the far plane it holds (0 while it holds none), for the haze to fade the world
 * into itself before the plane (height-haze.js `setClip`): where `max` draws the plane in short of the fog's own reach, the
 * world would otherwise end in a straight edge against the sky.
 *
 * @param {import('three').PerspectiveCamera} camera Active scene camera.
 * @returns {{
 *   set: (cfg: { extinction?: number, min?: number, max?: number, step?: number, heightScale?: number } | null) => void,
 *   update: (space: { flyable?: boolean, waterLevel?: number, lookouts?: { x: number, y: number, z: number, distance: number }[] }, fog: { density?: number } | null, day?: number) => void,
 *   clip: () => number
 * }}
 */
export function createFogFarClipper(camera) {
  const baseFar = camera.far;
  let cfg = null;
  let applied = false;

  function restore() {
    if (!applied) return;
    if (camera.far !== baseFar) {
      camera.far = baseFar;
      camera.updateProjectionMatrix();
    }
    applied = false;
  }

  function set(next) {
    cfg = next;
    if (!cfg) restore();
  }

  function update(space, fog, day = 1) {
    if (!cfg) return;
    if (!space?.flyable || !fog || !(fog.density > 0)) {
      restore();
      return;
    }
    const above = Math.max(0, camera.position.y - (space.waterLevel ?? 0));
    const groundY = typeof space.ground === 'function' ? space.ground(camera.position.x, camera.position.z) : 0;
    const overGround = Math.max(0, camera.position.y - groundY);
    const effDensity = fog.density * Math.exp(-above * (cfg.heightScale ?? 0.0015));
    const step = cfg.step ?? 100;
    const raw = (cfg.extinction ?? 2.7) / Math.max(effDensity, 1e-6);
    const maxFar = cfg.max ?? baseFar;
    const nightCap = cfg.nightMax && day < 0.05 && overGround < 40 ? cfg.nightMax : maxFar;
    const minFar = cfg.groundMin && overGround < 35 ? cfg.groundMin : (cfg.min ?? 1800);
    const cap = Math.min(maxFar, nightCap);
    const normal = clamp(Math.round(raw / step) * step, Math.min(minFar, cap), cap);
    const targetFar = space.lookouts?.length ? lookoutFar(camera.position, space.lookouts, normal, step, baseFar) : normal;
    if (camera.far !== targetFar) {
      camera.far = targetFar;
      camera.updateProjectionMatrix();
    }
    applied = true;
  }

  const clip = () => (applied ? camera.far : 0);

  return { set, update, clip };
}
