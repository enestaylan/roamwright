/** A map without its picture: its views, its relief, what lies near a place: what `roamwright` gives of them. @module */

export {
  clampViewCenter,
  clusterMapPoints,
  fitMapDimensions,
  frameMapSheet,
  pickMapHit,
  rectUnionGaps,
  rectUnionOutline,
  sheetMaxZoom,
  sheetMinZoom,
  sightFraction,
} from './map-view.js';
export {
  CLUSTER_ZOOM_STEP,
  DEFAULT_WORLD_ZOOM,
  createMapState,
  mapMaxZoom,
  mapMinZoom,
  panMap,
  resetMapView,
  showMapLayers,
  toggleMapLayer,
  zoomMap,
  zoomToCluster,
} from './map-state.js';
export { PICK_WORDS, PLACE_ZOOMS, leadsThere, pickOfMark, pickOfPlace, wayWords, zoomOn } from './map-picks.js';
export { COMPASS_WINDS, describeMapSpot, findLandAtAtlas, formatSpotCard, isOnLand, landOffCentre } from './map-spot.js';
export {
  brokenCoast,
  buildAtlasMarks,
  rangePeaks,
  reliefOfLand,
  routeLength,
  routeMidpoint,
  scatterReliefMarks,
  shadeTerrainPixel,
} from './map-relief.js';
export { WAY_WORDS, nearPlaces, placeOfNode, wayBetween } from './near-places.js';
export {
  COMPASS_CARDINALS,
  DEFAULT_PLACE_KINDS,
  NAMED_REACH,
  bearingOf,
  createWhereabouts,
  distanceText,
  inSentence,
  nearestNamed,
  roundedDistance,
} from './whereabouts.js';
export { linkCharts } from './chart-links.js';
