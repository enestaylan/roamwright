/**
 * Roamwright's public geometry builders and kits: what each folder gives, then what stands straight in `geometry/`. Re-exported whole
 * from `roamwright`.
 * @module
 */

// What each folder gives
export * from './land/index.js';
export * from './plants/index.js';
export * from './people/index.js';
export * from './animals/index.js';
export * from './ships/index.js';
export * from './props/index.js';
export * from './rooms/index.js';
export * from './towns/index.js';

// Parts, and what is put together from them
export { assemble, definePart, inFrame, jointAt } from './assemble.js';
export { rod } from './rod.js';
export { paint } from './stuff.js';

// Builders and meshes
export { GeometryBuilder, flatNormals, geometryOf, padParts } from './builder.js';
export { createUnitShapes, createFigureUnitShapes, goredDomeGeometry } from './primitives.js';
export { attributeOver, attributeStore, keepArrays, paddedColour, releaseRetainedArrays, retainUploadedArrays } from './geometry-view.js';
export { quadIndices, quadParts } from './quad-parts.js';
export { tilePoints, tileTriangles, tileTrianglesWork } from './triangle-tiles.js';
export { clusterTriangleMesh } from './vertex-cluster.js';
export { writeSmoothNormals } from './smooth-normals.js';
export { stillMesh } from './still-mesh.js';
export { createShapeBatches, placeInstances, splitInstanceVariants } from './instances.js';
export { cutMesh } from './cut-mesh.js';
export { bodyReach, boxBody, cutBody } from './convex-cut.js';
export { chainBones, sweepTube } from './swept-tube.js';
export { measureOutline, traceZero } from './outline-measure.js';
export { nearestPathPoint, pathBox, pathSections } from './path-field.js';
export { boundsFooting, boundsGroundSpan, rectFooting, rectGroundSpan } from './footing.js';
export { columnCells } from './column-cells.js';
export { createCreatureField } from './creature-field.js';

// Stone, cloth and wood, wherever they are used
export { FAMILY_SEED, gravelStone, stoneShape } from './stones.js';
export { STONE_KINDS, bodyTriangles, stoneBody } from './stone-body.js';
export { MASS_KIND, enterStone, looseStones, noteLooseStones, noteStones, stoneFamily, stoneIndexAt, stonesNoted } from './stone-family.js';
export { STONE_FEET, STONE_GATHERING, gatherAtStones, strewStoneFeet } from './stone-feet.js';
export { STONE_REST, settleStones, settleStonesUnder } from './stone-rest.js';
export { STONE_SEAT, seatStone } from './stone-seat.js';
export { drawStonesWith, meshWithStones, partStones } from './loose-stones.js';
export { STAIN_SKIN_DEFAULTS, stainSkin, stainTowerFaces, stainWallFaces, stainWallNearPoints } from './stone-skin.js';
export { rockSheet, rockSheetWork, sampleRockSheet } from './creased-sheet.js';
export {
  clothBuilder,
  flownFlag,
  hangLampBanner,
  hungBanner,
  hungCloth,
  shopAwning,
  slackLine,
  stretchedCanvas,
  stringBanners,
  washingCut,
  washingLine,
} from './hung-cloth.js';
export { BANNER_LINE, bannersAlong, LAMP_BANNER, lampBanner, sagPoints } from './banner-line.js';
export { buildLogTrack, buildTimberDeck } from './timber-deck.js';
export { BEEHIVE_STORE, buildBeehiveStore, buildBeehiveStoreRow } from './beehive-store.js';
export { createIrrigatedFields, IRRIGATED_FIELDS } from './irrigated-fields.js';
export { FAR_FORMS, farFormArrays, farFormMatrix, fitFarForm, fitKitFarForm, placeFarForm } from './far-forms.js';

// People and crowds
export { furnitureTop, offTop, setTops, takeTops, topsWithin } from './furniture-tops.js';
