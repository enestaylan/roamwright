/** What all drawing rests on: the renderer, its buffers, its textures, and what is freed again: what `roamwright` gives of them. @module */

export { RENDER_LAYERS, createRenderContext } from './context.js';
export {
  UNSIGNED_HDR_SENTINEL,
  createMatchedRenderTarget,
  createMatchingRenderTarget,
  describeRenderTargetFormat,
  isUnsignedFloatInternalFormat,
} from './target-format.js';
export { createTextureBandUploader } from './textures.js';
export { buildCoveragePreservingMipmaps } from './alpha-mips.js';
export { WAITS, readBack } from './buffer-read-back.js';
export { disposeMeshRoots, disposeUniqueMeshRoots, drawnGeometry, markSharedGeometry, markSharedMaterial } from './dispose-meshes.js';
export { glslFloat, glslVec3, vec3Expr } from './glsl-literal.js';
export { createGpuFence, hasUploadRoom } from './gpu-fence.js';
export { createIndexOffsetter } from './index-buffer.js';
export { compileOnTarget, createPixelDrawer, vertexLayoutKey } from './pixel-draw.js';
export { checkQuadGeometry, quadIndexFor } from './quad-index.js';
export { standsInScene } from './stands.js';
export { createTextureFills } from './texture-fills.js';
export { createUploadRanges } from './upload-ranges.js';
export { createViewportSizer, fittedPixelRatio, perspectivePointScale, watchPixelDensity } from './viewport.js';
