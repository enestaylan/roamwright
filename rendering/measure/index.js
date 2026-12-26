/** A page that measures itself: what a frame costs and where it goes: what `roamwright` gives of them. @module */

export { createPerfBox } from './perf-box.js';
export { PERF_BOX_DEFAULTS, attachPerfBoxWorker, createPerfBoxRenderer } from './perf-box-worker.js';
export { createFrameBench } from './frame-bench.js';
export { createFrameBurst } from './frame-burst.js';
export { emptyTotals, formatFrameAverage, frameAverage, totalsSince } from './frame-totals.js';
export { createFrameStalls, hidePageRound, measureFrameStalls, measureVisibleStalls } from './frame-stalls.js';
export { materialPartCuts, shaderCutVariants } from './perf-probe-cuts.js';
export { createDrawWorkMeter, measureNearDraws } from './perf-probe-draws.js';
export { measureNearDensity } from './perf-probe-density.js';
export { measureNearVertexOutputs, vertexOutputCuts } from './perf-probe-vertices.js';
export { measureTriangleDensity, projectTriangleDensity } from './perf-probe-vertices-density.js';
export { measureMeshFamilies, meshFamilies } from './perf-probe-families.js';
export {
  measureMeshKinds,
  measureNearMaterialParts,
  meshGroupName,
  meshWeight,
  nearUninstancedMeshes,
  visibleParts,
} from './perf-probe-meshes.js';
export { runSelfProbe } from './perf-probe.js';
export { flyProbeRoute } from './probe-route.js';
