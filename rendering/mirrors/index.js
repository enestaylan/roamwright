/** What mirrors: still water, a looking-glass, standing metal: what `roamwright` gives of them. @module */

export {
  WATER_BODY_DEFAULTS,
  sampleLake,
  sampleRectangle,
  sampleRiver,
  sampleSea,
  waterSheetsOf,
  wetGridCells,
} from './planar-water-bodies.js';
export { LIQUID_MIRROR_LOOK, createLiquidMirror, mirrorRing } from './liquid-mirror.js';
export { MIRROR_GLASS_LOOK, createMirrorGlass } from './mirror-glass.js';
export { flushMirrorBounds, growMirrorBounds, initMirrorBounds, resetMirrorBounds, sendPlacedInstances } from './mirror-bounds.js';
export { squaresOver } from './planar-reflection-options.js';
export { createPlanarReflection } from './planar-reflection.js';
export { boxShows, sphereShowsFor, updateInstanceMirrorBox, waterClipY } from './planar-water-fit.js';
export { createMirroredWaters, MIRRORED_WATERS } from './mirrored-waters.js';
export { mirrorTurns, MIST_DROP, withoutMist } from './mirror-pass.js';
