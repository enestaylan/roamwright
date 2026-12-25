/** What any moving body is drawn with, of beasts and of people: tables of poses, bones, bounds: what `roamwright` gives of them. @module */

export { POSED_BOUNDS_MARGIN, fitPosedBounds, measureBoneReach } from './posed-bounds.js';
export { createJointedFigure } from './jointed-figure.js';
export { compileBoneAtlasAhead, createBoneAtlas } from './bone-atlas.js';
export { companyMotion, legsMotion, restMotion, serpentMotion, swimMotion, wingsMotion } from './crowd-motion.js';
export { bakeStrideFrames, posedSkinGeometry, posedSkinWork } from './posed-skin.js';
export { PosedInstances, bindPoseTable, poseTableMaterials, posedGeometry, releasePosed } from './pose-table.js';
export { createPlainFigure } from './plain-figure.js';
export { addSocket } from './sockets.js';
