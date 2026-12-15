import { clamp } from '../math/scalar.js';

/**
 * Quantized exponential-fog far-plane clipper for flyable outdoor spaces.
 * Tightens `camera.far` to `extinction / effectiveFogDensity` (widened smoothly with camera elevation
 * for height-haze) so geometry wholly dissolved in fog is frustum-culled without clipping visible
 * landmarks or a far-projected sky dome, and restores the camera's original far plane when cleared
 * or on non-flyable spaces.
 *
 * @param {import('three').PerspectiveCamera} camera Active scene camera.
 * @returns {{
 *   set: (cfg: { extinction?: number, min?: number, max?: number, step?: number, heightScale?: number } | null) => void,
 *   update: (space: { flyable?: boolean, waterLevel?: number }, fog: { density?: number } | null) => void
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

  function update(space, fog) {
    if (!cfg) return;
    if (!space?.flyable || !fog || !(fog.density > 0)) {
      restore();
      return;
    }
    const above = Math.max(0, camera.position.y - (space.waterLevel ?? 0));
    const effDensity = fog.density * Math.exp(-above * (cfg.heightScale ?? 0.0015));
    const step = cfg.step ?? 100;
    const raw = (cfg.extinction ?? 2.7) / Math.max(effDensity, 1e-6);
    const targetFar = clamp(Math.round(raw / step) * step, cfg.min ?? 1800, cfg.max ?? baseFar);
    if (camera.far !== targetFar) {
      camera.far = targetFar;
      camera.updateProjectionMatrix();
    }
    applied = true;
  }

  return { set, update };
}
