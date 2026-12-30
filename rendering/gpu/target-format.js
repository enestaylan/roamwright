/**
 * Render-target format inspection and matching helpers.
 * Lets secondary passes (planar reflections, offscreen probes, warm-up targets) share the exact
 * colour internal format and depth attachment kind of a primary scene render target so graphics
 * drivers such as ANGLE/Metal reuse one compiled pipeline state across both passes.
 *
 * ```js
 * const target = createMatchingRenderTarget(512, 256, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }));
 * ```
 *
 * @level matter
 * @need a second picture to draw into that has the same format as the first
 * @module
 */

import * as THREE from 'three';

/**
 * Exact finite sentinel value representable in `R11F_G11F_B10F` (10-bit blue max 64512, 11-bit
 * red/green max 65024) as well as IEEE-754 half-float (`RGBA16F`). Used to mark unrendered clear
 * pixels in unsigned HDR render targets that clamp negative clear values to zero.
 */
export const UNSIGNED_HDR_SENTINEL = 61440;

const UNSIGNED_FLOAT_INTERNAL_FORMATS = new Set(['R11F_G11F_B10F', 'RGB9_E5']);

/**
 * Return whether a WebGL2 internal texture format is an unsigned floating-point format that cannot
 * store negative values.
 *
 * @param {string | null | undefined} internalFormat WebGL2 internal format name (e.g. `'R11F_G11F_B10F'`).
 * @returns {boolean} True when negative values would clamp to zero in this format.
 */
export function isUnsignedFloatInternalFormat(internalFormat) {
  return typeof internalFormat === 'string' && UNSIGNED_FLOAT_INTERNAL_FORMATS.has(internalFormat);
}

/**
 * Extract the framebuffer attachment format signature of a `THREE.WebGLRenderTarget` or plain format
 * descriptor so another pass can allocate a pipeline-compatible render target.
 *
 * @param {THREE.WebGLRenderTarget | object | null | undefined} source Reference render target or descriptor.
 * @param {object} [defaults] Fallback values when `source` is omitted.
 * @param {number} [defaults.type=THREE.HalfFloatType] Default colour texture type.
 * @param {number} [defaults.format=THREE.RGBAFormat] Default colour texture format.
 * @param {string | null} [defaults.internalFormat=null] Default explicit WebGL2 internal format.
 * @param {boolean} [defaults.depthBuffer=true] Default depth attachment presence.
 * @param {boolean} [defaults.depthTexture=false] Default whether depth uses a `THREE.DepthTexture`.
 * @param {number} [defaults.depthTextureType=THREE.UnsignedIntType] Default depth texture data type.
 * @returns {{ key: string, type: number, format: number, internalFormat: string | null, depthBuffer: boolean, depthTexture: boolean, depthTextureType: number | null, unsignedFloat: boolean }}
 */
export function describeRenderTargetFormat(
  source,
  {
    type: defaultType = THREE.HalfFloatType,
    format: defaultFormat = THREE.RGBAFormat,
    internalFormat: defaultInternalFormat = null,
    depthBuffer: defaultDepthBuffer = true,
    depthTexture: defaultDepthTexture = false,
    depthTextureType: defaultDepthTextureType = THREE.UnsignedIntType,
  } = {},
) {
  const isTarget = Boolean(source && source.texture);
  const type = isTarget ? source.texture.type : (source?.type ?? defaultType);
  const format = isTarget ? source.texture.format : (source?.format ?? defaultFormat);
  const internalFormat = isTarget ? (source.texture.internalFormat ?? null) : (source?.internalFormat ?? defaultInternalFormat);
  const depthTexture = isTarget ? Boolean(source.depthTexture) : Boolean(source?.depthTexture ?? defaultDepthTexture);
  const depthBuffer = isTarget
    ? Boolean(source.depthBuffer || depthTexture)
    : Boolean(source?.depthBuffer ?? (depthTexture || defaultDepthBuffer));
  const depthTextureType = depthTexture
    ? isTarget
      ? (source.depthTexture.type ?? defaultDepthTextureType)
      : (source?.depthTextureType ?? defaultDepthTextureType)
    : null;
  const unsignedFloat = isUnsignedFloatInternalFormat(internalFormat);
  const key = [type, format, internalFormat ?? '', depthBuffer ? 1 : 0, depthTexture ? 1 : 0, depthTextureType ?? ''].join(':');
  return { key, type, format, internalFormat, depthBuffer, depthTexture, depthTextureType, unsignedFloat };
}

/**
 * Allocate a `THREE.WebGLRenderTarget` whose colour format and depth attachment kind match a
 * reference target or format descriptor. Keeps `samples` at `0` by default so secondary passes such
 * as planar reflections remain single-sampled even when the reference target uses MSAA.
 *
 * @param {number} width Initial width in pixels.
 * @param {number} height Initial height in pixels.
 * @param {THREE.WebGLRenderTarget | object | null | undefined} source Reference target or descriptor from {@link describeRenderTargetFormat}.
 * @param {object} [options] Optional render-target overrides (`samples`, `minFilter`, `magFilter`, `stencilBuffer`).
 * @returns {THREE.WebGLRenderTarget} Newly allocated render target matching the described format.
 */
export function createMatchingRenderTarget(width, height, source, options = {}) {
  const desc = source && typeof source.key === 'string' ? source : describeRenderTargetFormat(source);
  const targetOptions = {
    type: desc.type,
    format: desc.format,
    depthBuffer: desc.depthBuffer,
    samples: options.samples ?? 0,
  };
  if (options.minFilter !== undefined) targetOptions.minFilter = options.minFilter;
  if (options.magFilter !== undefined) targetOptions.magFilter = options.magFilter;
  if (options.stencilBuffer !== undefined) targetOptions.stencilBuffer = options.stencilBuffer;
  const target = new THREE.WebGLRenderTarget(width, height, targetOptions);
  if (desc.internalFormat) target.texture.internalFormat = desc.internalFormat;
  if (desc.depthTexture) {
    const depth = new THREE.DepthTexture(width, height);
    if (desc.depthTextureType !== null) depth.type = desc.depthTextureType;
    target.depthTexture = depth;
  }
  return target;
}

const SIGNED_SENTINEL = new THREE.Color(-1, -1, -1);
const UNSIGNED_SENTINEL = new THREE.Color(UNSIGNED_HDR_SENTINEL, UNSIGNED_HDR_SENTINEL, UNSIGNED_HDR_SENTINEL);
const DEFAULT_FORMAT = describeRenderTargetFormat(null);

// Whether `source` still has the attachments `format` was described from, read field by field so the check
// allocates nothing when it runs every frame. A plain descriptor is data: the same object is the same format.
function stillMatches(source, lastSource, format) {
  if (source !== lastSource) return false;
  if (!source?.texture) return true;
  const { texture, depthTexture } = source;
  return (
    texture.type === format.type &&
    texture.format === format.format &&
    (texture.internalFormat ?? null) === format.internalFormat &&
    Boolean(depthTexture) === format.depthTexture &&
    Boolean(source.depthBuffer || depthTexture) === format.depthBuffer &&
    (depthTexture ? depthTexture.type : null) === format.depthTextureType
  );
}

/**
 * Keep a secondary `THREE.WebGLRenderTarget` (a planar reflection, a probe) in the attachment formats of a
 * reference target, so the graphics driver builds one pipeline per program for both passes. The target is
 * recreated only when the reference's formats change, and the clear colour that marks pixels left unrendered
 * is picked for it: `-1` in signed float targets, {@link UNSIGNED_HDR_SENTINEL} in unsigned ones, which
 * clamp negatives to zero.
 *
 * @param {THREE.WebGLRenderTarget | object | (() => THREE.WebGLRenderTarget | object | null) | null} [matchTarget=null]
 *   The reference target, a descriptor from {@link describeRenderTargetFormat}, or a getter returning either
 *   (read on every `sync`); with none, a signed `RGBA16F` target with a depth renderbuffer.
 * @param {object} [options]
 * @param {number} [options.width=4] Width in pixels of a newly made target, before the caller sizes it.
 * @param {number} [options.height=4] Height in pixels of a newly made target.
 * @param {object} [options.targetOptions] Forwarded to {@link createMatchingRenderTarget}.
 * @returns {{ sync: () => boolean, dispose: () => void, readonly target: THREE.WebGLRenderTarget | null, readonly sentinelColor: THREE.Color }}
 *   `sync()` makes the target on first use or when the reference's formats changed, and says whether it did
 *   (the caller then sizes the new target); it allocates nothing otherwise.
 */
export function createMatchedRenderTarget(matchTarget = null, { width = 4, height = 4, targetOptions } = {}) {
  let target = null;
  let format = null;
  let lastSource;

  function sync() {
    const source = (typeof matchTarget === 'function' ? matchTarget() : matchTarget) ?? null;
    if (target && stillMatches(source, lastSource, format)) return false;
    const next = source ? describeRenderTargetFormat(source) : DEFAULT_FORMAT;
    lastSource = source;
    if (target && next.key === format.key) return false;
    target?.dispose();
    target = createMatchingRenderTarget(width, height, next, targetOptions);
    format = next;
    return true;
  }

  function dispose() {
    target?.dispose();
    target = format = null;
    lastSource = undefined;
  }

  return {
    sync,
    dispose,
    get target() {
      return target;
    },
    get sentinelColor() {
      return format?.unsignedFloat ? UNSIGNED_SENTINEL : SIGNED_SENTINEL;
    },
  };
}
