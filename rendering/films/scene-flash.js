/**
 * Scene flash controller: short-lived exposure pulse, glare/bloom boost, and optional world-space
 * point-light spill for scripted impacts, lightning, or sudden shadow dips.
 *
 * ```js
 * const flash = createSceneFlash({ renderer });
 * flash.trigger(0xffcc88, 0.5);
 * flash.update(dt);
 * ```
 *
 * @level world
 * @need lightning or a blow that lights up a film's scene for a moment
 * @module
 */

import { Color } from 'three';

/**
 * Creates a scripted exposure, bloom-boost, and light-spill flash controller.
 *
 * Bright tints lift renderer and post-composite exposure, raise the glare/bloom cap, and emit a
 * transient light spill above `subject`. Very dark tints (below `darkThreshold`) briefly pull
 * exposure down as a shadow dip without emitting light or bloom.
 *
 * @param {object} options
 * @param {{ toneMappingExposure: number }} options.renderer Renderer whose `toneMappingExposure` is pulsed.
 * @param {{ value: number } | (() => { value: number } | null | undefined) | null} [options.exposureUniform=null]
 *   Final post-processing pass exposure uniform, or a getter returning it when post-processing may toggle at run time.
 * @param {(boost: number) => void} [options.setBloomBoost] Callback receiving the active glare/bloom cap boost.
 * @param {(x: number, y: number, z: number, rgb: [number, number, number], intensity: number, seconds: number) => void} [options.onLightSpill]
 *   Optional callback emitting a transient world point light above `subject`.
 * @param {number} [options.subjectOffsetY=1.15] Metres above `subject.y` where the light spill originates.
 * @param {number} [options.spillThreshold=0.01] Minimum linear RGB peak required to emit a point-light spill.
 * @param {number} [options.spillIntensityScale=6] Multiplier applied to `sqrt(peak)` for the light spill intensity.
 * @param {number} [options.darkThreshold=0.02] Peak luminance below which a cue acts as a dark shadow dip.
 * @param {number} [options.darkLift=-0.18] Fractional exposure change at the peak of a dark shadow dip.
 * @param {number} [options.brightLiftScale=0.1] Fractional exposure lift multiplier applied to `sqrt(peak)` for bright flashes.
 * @param {number} [options.bloomBoostScale=28] Bloom-cap boost multiplier applied to `sqrt(peak)` for bright flashes.
 * @param {number} [options.minDuration=0.01] Minimum flash duration in seconds.
 * @returns {{ trigger: (tint: import('three').ColorRepresentation, seconds: number, subject?: { x: number, y: number, z: number }) => void,
 *   update: (dt: number) => void, clear: () => void }}
 */
export function createSceneFlash({
  renderer,
  exposureUniform = null,
  setBloomBoost = () => {},
  onLightSpill = null,
  subjectOffsetY = 1.15,
  spillThreshold = 0.01,
  spillIntensityScale = 6,
  darkThreshold = 0.02,
  darkLift = -0.18,
  brightLiftScale = 0.1,
  bloomBoostScale = 28,
  minDuration = 0.01,
}) {
  const color = new Color();
  const isUniformGetter = typeof exposureUniform === 'function';
  let remaining = 0;
  let duration = 0;
  let lift = 0;
  let glareBoost = 0;
  let baseExposure = 1;
  let baseComposite = 1;

  function resolveUniform() {
    return isUniformGetter ? exposureUniform() : exposureUniform;
  }

  function setPulse(strength) {
    renderer.toneMappingExposure = baseExposure * (1 + lift * strength);
    const uniform = resolveUniform();
    if (uniform) uniform.value = baseComposite * (1 + lift * strength);
    setBloomBoost(glareBoost * strength);
  }

  function clear() {
    if (remaining > 0) setPulse(0);
    setBloomBoost(0);
    remaining = 0;
  }

  function trigger(tint, seconds, subject) {
    clear();
    color.set(tint);
    const peak = Math.max(color.r, color.g, color.b);
    if (peak > spillThreshold && onLightSpill && subject) {
      // Allocate a small RGB tuple per cue rather than reusing a scratch array, because light budgets retain it across frames.
      onLightSpill(
        subject.x,
        subject.y + subjectOffsetY,
        subject.z,
        [color.r / peak, color.g / peak, color.b / peak],
        spillIntensityScale * Math.sqrt(peak),
        seconds,
      );
    }
    baseExposure = renderer.toneMappingExposure;
    const uniform = resolveUniform();
    baseComposite = uniform ? uniform.value : 1;
    lift = peak < darkThreshold ? darkLift : brightLiftScale * Math.sqrt(peak);
    glareBoost = peak < darkThreshold ? 0 : bloomBoostScale * Math.sqrt(peak);
    remaining = duration = Math.max(minDuration, seconds);
    setPulse(1);
  }

  function update(dt) {
    if (remaining <= 0) return;
    remaining = Math.max(0, remaining - dt);
    setPulse((remaining / duration) ** 2);
  }

  return { trigger, update, clear };
}
