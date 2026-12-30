/**
 * A place made from its map: its ground, its streets and its houses from plain numbers.
 * What the folder gives; `roamwright` itself leaves it out, so that a world without it does not carry it.
 * @module
 */

export { TREE_NUMBERS, treeStems } from './map-woods.js';
export { raiseMapBuildings } from './map-buildings.js';
export { createOldHouses, standOldHouses } from './map-old-houses.js';
export { mendMapData } from './map-check.js';
export { readMapFeatures, readMapLine } from './map-features.js';
export { createMapGround } from './map-ground.js';
export { createRasterGround } from './map-heights.js';
export { nestedHeights } from './nested-heights.js';
export { holdHeights } from './held-heights.js';
