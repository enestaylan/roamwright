/** Shapes on the ground plan: outlines, rectangles, curves, ways, and a map laid flat: what `roamwright` gives of them. @module */

export { stripBeside } from './ways.js';
export { placesAlong } from './along-line.js';
export { placesApart } from './apart.js';
export { heightsFrom, mirrorPlaces, turnedAbout } from './turned.js';
export {
  insetPolygon,
  insidePolygon,
  lineCrossing,
  polygonArea,
  polygonCentre,
  polygonDepth,
  polygonSides,
  stretchCrossing,
} from './polygon.js';
export { clipTo, convexParts, cutBy, wayGround } from './polygon-cut.js';
export { bentOutline, createCentripetalProfile, uniformSpline } from './curve.js';
export { frontageBays } from './frontage.js';
export { leanLine } from './lean-line.js';
export { createMapWindow, sightFraction } from './map-window.js';
export { roofOnOutline } from './roof-on-outline.js';
export { wayRound } from './way-round.js';
export { wingsOf } from './wings.js';
export { packLines, readPackedLines } from './packed-lines.js';
