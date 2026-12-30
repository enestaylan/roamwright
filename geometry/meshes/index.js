/** Meshes as arrays: cut, joined, made finer or thinner, tiled, given their normals, and handed to the card: what `roamwright` gives of them. @module */

export { attributeOver, attributeStore, keepArrays, paddedColour, releaseRetainedArrays, retainUploadedArrays } from './geometry-view.js';
export { numbersOf } from './dropped-arrays.js';
export { quadIndices, quadParts } from './quad-parts.js';
export { ONE_PLANE, createPlaneFinder } from './one-plane.js';
export { tilePoints, tileTriangles, tileTrianglesWork } from './triangle-tiles.js';
export { clusterTriangleMesh } from './vertex-cluster.js';
export { writeSmoothNormals } from './smooth-normals.js';
export { stillMesh } from './still-mesh.js';
export { cutMesh } from './cut-mesh.js';
export { bodyReach, boxBody, cutBody } from './convex-cut.js';
export { indexParts, planIndexParts } from './index-parts.js';
export { relax, turnEdges } from './mesh-even.js';
export { thinMesh } from './mesh-thin.js';
export { flatNormals, flattenInPlace, padParts, padded } from './part-ops.js';
export { markStill, STILL_LAYER } from './still-mark.js';
export { shadeIndex } from './shade-index.js';
export { numbersAsText, textAsNumbers } from './number-text.js';
export { divided } from './mesh-divide.js';
export { insertPartGroups } from './part-ranges.js';
export { createCutShell, roundCube, roundedNodes } from './cut-shell.js';
export { NOWHERE, boxDistance, roundedOutline, within } from './panel-outlines.js';
export { beyondStrips, straightCuts } from './straight-cuts.js';
export { joinGeometries } from './joined-geometry.js';
export { sidesFor } from './round-sides.js';
export { wornParts, wornPartsWork, wornQuads } from './worn-parts.js';
export { LEVEL_SIDE, UPRIGHT_SIDE, wornSides } from './worn-sides.js';
