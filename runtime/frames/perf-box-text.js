/**
 * The words and numbers of an on-screen readout of performance; drawing the box is the page's own.
 *
 * ```js
 * const kept = createPerfBoxState();
 * ```
 *
 * @level page
 * @need a small box on the screen with the frames a second and what they cost
 * @module
 */

const BYTES_IN_MB = 1048576;
const megabytes = bytes => `${Math.round(bytes / BYTES_IN_MB)} MB`;
const share = (ms, fps) => Math.min(100, Math.round((ms * fps) / 10));

/**
 * Creates the retained state for the on-screen performance box across readout intervals.
 * Memory is estimated less frequently than FPS, so the most recent estimate is carried forward.
 *
 * @returns {{ memory: { script: number, meshes: number, textures: number, targets: number } | null }}
 */
export function createPerfBoxState() {
  return { memory: null };
}

/**
 * Formats one readout sample into the text lines shown by the on-screen performance box:
 * FPS, physical pixel dimensions, optional RAM/heap & buffers/meshes/textures/frame estimates,
 * CPU percentage, optional GPU percentage, and active thread count.
 *
 * Pure arithmetic with no DOM or Three.js dependencies so it runs identically in a worker
 * (drawing onto an `OffscreenCanvas`) or on the main thread as a text fallback.
 *
 * @param {{ memory: { script: number, meshes: number, textures: number, targets: number } | null }} kept Retained state from `createPerfBoxState()`.
 * @param {object} sample Raw measurements collected over the readout interval.
 * @param {number} sample.seconds Duration of the readout interval in seconds.
 * @param {number} sample.frames Number of frames rendered during the interval.
 * @param {number} sample.scriptMs Total main-thread script milliseconds summed over `frames`.
 * @param {number | null} sample.cardMs GPU time of one frame in milliseconds, or `null` when unavailable.
 * @param {number} sample.wide Drawing buffer width in physical pixels.
 * @param {number} sample.high Drawing buffer height in physical pixels.
 * @param {{ script: number, meshes: number, textures: number, targets: number } | null} [sample.memory] Latest memory breakdown in bytes, if refreshed (`script` is Chrome's coarse, uncollected `usedJSHeapSize` covering JS heap and array buffers).
 * @param {number} sample.threads Active thread count (main + pool workers + metrics worker + service worker).
 * @returns {string[]}
 */
export function formatPerfBoxLines(kept, sample) {
  if (sample.memory) kept.memory = sample.memory;
  const fps = sample.frames / sample.seconds,
    lines = [`${fps.toFixed(0)} fps`, `${sample.wide} x ${sample.high} px`],
    memory = kept.memory;
  if (memory) {
    // A leading ~ marks approximate figures: Chrome's performance.memory.usedJSHeapSize is a coarse, uncollected
    // snapshot of the JS heap and array buffers, and GPU meshes/textures/targets are estimated from sizes and formats.
    lines.push(`RAM ~${megabytes(memory.script + memory.meshes + memory.textures + memory.targets)}`);
    if (memory.script) lines.push(`  heap & buffers ~${megabytes(memory.script)}`);
    lines.push(
      `  meshes ~${megabytes(memory.meshes)}`,
      `  textures ~${megabytes(memory.textures)}`,
      `  frame ~${megabytes(memory.targets)}`,
    );
  }
  lines.push(`CPU ${share(sample.scriptMs / sample.frames, fps)}%`);
  if (sample.cardMs !== null) lines.push(`GPU ${share(sample.cardMs, fps)}%`);
  lines.push(`threads ${sample.threads}`);
  return lines;
}
