/**
 * The first guess at how much a device can draw, made before any frame is timed, and the choices that follow from it: the presets
 * offered, how the picture is finished, when the ground is drawn.
 *
 * ```js
 * const { deviceQuality } = createDeviceQuality({ renderer, device: readDevice() });
 * deviceQuality(); // 'low', 'medium' or 'high'
 * ```
 *
 * @level part
 * @need a first guess at what a device can draw
 * @module
 */

const SOFTWARE = /swiftshader|llvmpipe|software|basic render/i;
const INTEGRATED = /intel|mali|adreno|powervr/i;

/**
 * First guess at the quality preset a device can hold, from what the browser reports before any frame is timed:
 * `'low'` where it draws in software or has little memory, `'medium'` for a handheld device with enough memory,
 * and `'high'` for a desktop with sufficient cores, memory, and a discrete GPU.
 *
 * @param {object} options
 * @param {{ getContext: () => WebGLRenderingContext }} options.renderer Active WebGL renderer.
 * @param {import('./device.js').Device | null} [options.device=null] Device description from `readDevice` or `describeDevice`.
 * @param {() => boolean} [options.handheld] Override for whether the device is handheld (defaults to `device.handheld`).
 * @param {() => number | undefined} [options.memoryGB] Override for the device’s memory in gigabytes (defaults to `device.memoryGB`).
 * @param {() => number | undefined} [options.cores] Override for logical core count (defaults to `device.cores`).
 * @param {number} [options.smallMemory=2] Memory at or below this (GB) always selects `'low'`.
 * @param {number} [options.phoneMemory=4] Handheld memory at or below this (GB) selects `'low'`.
 * @param {number} [options.desktopMemory=8] Desktop memory below this (GB) selects `'medium'`.
 * @param {number} [options.desktopCores=8] Desktop cores below this selects `'medium'`.
 * @returns {{ deviceQuality: () => 'low' | 'medium' | 'high', drawnInSoftware: () => boolean }}
 */
export function createDeviceQuality({
  renderer,
  device = null,
  handheld = () => !!device?.handheld,
  memoryGB = () => device?.memoryGB,
  cores = () => device?.cores,
  smallMemory = 2,
  phoneMemory = 4,
  desktopMemory = 8,
  desktopCores = 8,
}) {
  // The first renderer query can block on outstanding GPU work. Cache its result for future quality changes.
  let card = null;
  function cardName() {
    if (card !== null) return card;
    const gl = renderer.getContext(),
      info = gl.getExtension('WEBGL_debug_renderer_info');
    return (card = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)));
  }
  // True where the browser draws in software, with no graphics card: hardware acceleration is switched off, or the card is refused.
  const drawnInSoftware = () => SOFTWARE.test(cardName());
  function deviceQuality() {
    const gpu = cardName(),
      memory = memoryGB() ?? Infinity,
      threads = cores() ?? desktopCores;
    if (SOFTWARE.test(gpu) || memory <= smallMemory) return 'low';
    if (handheld()) return memory <= phoneMemory ? 'low' : 'medium';
    return threads < desktopCores || memory < desktopMemory || INTEGRATED.test(gpu) ? 'medium' : 'high';
  }
  return { deviceQuality, drawnInSoftware };
}

/**
 * Ground render order for a device: on a performance-aimed device (a phone), the ground is drawn after
 * opaque buildings, trees, and figures so depth testing rejects covered ground pixels instead of shading them.
 * Quality-aimed devices (desktops and tablets) keep render order `0`.
 *
 * @param {import('./device.js').Device | null | undefined} device Device description from `readDevice` or `describeDevice`.
 * @param {number} [performanceOrder=5] Render order used on performance-aimed devices.
 * @returns {number}
 */
export function groundRenderOrder(device, performanceOrder = 5) {
  return device?.aim === 'performance' ? performanceOrder : 0;
}

/**
 * Builds the active preset table for a device without mutating the base presets. On a performance-aimed
 * device, matching entries from `performanceOverrides` are merged into the cloned preset objects; on a
 * quality-aimed device, the base presets are kept as-is.
 *
 * @template {Record<string, Record<string, unknown>>} T
 * @param {T} basePresets Base preset definitions (for example `{ low, medium, high }`).
 * @param {import('./device.js').Device | null | undefined} device Device description from `readDevice` or `describeDevice`.
 * @param {Partial<Record<keyof T, Record<string, unknown>>>} [performanceOverrides={}] Per-preset overrides applied when `device.aim === 'performance'`.
 * @returns {T}
 */
export function resolveDevicePresets(basePresets, device, performanceOverrides = {}) {
  const perf = device?.aim === 'performance';
  const resolved = {};
  for (const name of Object.keys(basePresets)) {
    const override = perf ? performanceOverrides[name] : null;
    resolved[name] = override ? { ...basePresets[name], ...override } : { ...basePresets[name] };
  }
  return /** @type {T} */ (resolved);
}

/**
 * Chooses the post-processing pipeline settings for an active quality preset and display density.
 * A preset without post-processing draws directly to the canvas only if the canvas itself was created
 * with antialiasing (`canvasSmooth`); otherwise it stays on the post-processing path with multisampled
 * scene targets (capped to 2x on high-density displays where four device pixels already cover each CSS pixel).
 *
 * @param {object} options
 * @param {{ post?: boolean, samples?: number, taa?: boolean }} options.preset Active quality preset figures.
 * @param {boolean} [options.canvasSmooth=false] Whether the WebGL canvas was created with `antialias: true`.
 * @param {number} [options.pixelRatio] The display's pixels to a CSS pixel; the page's own screen's unless given.
 * @param {number} [options.highDensityThreshold=1.75] Pixel ratio at or above which >2 MSAA samples drop to 2.
 * @returns {{ enabled: boolean, samples: number, taa: boolean }}
 */
export function choosePostPipeline({
  preset,
  canvasSmooth = false,
  pixelRatio = globalThis.devicePixelRatio,
  highDensityThreshold = 1.75,
}) {
  const direct = !preset.post && canvasSmooth;
  const rawSamples = preset.post ? (preset.samples ?? 0) : 4;
  const samples = rawSamples > 2 && (pixelRatio || 1) >= highDensityThreshold ? 2 : rawSamples;
  return {
    enabled: !direct,
    samples,
    taa: Boolean(preset.post && preset.taa),
  };
}
