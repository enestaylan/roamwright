/** Shapes on the ground plan: outlines, rectangles, curves, ways, and a map laid flat: what `roamwright` gives of them. @module */

export { placesApart } from './apart.js';
export { heightsFrom, turnedAbout } from './turned.js';
export { insetPolygon, insidePolygon, lineCrossing, polygonArea, polygonCentre, polygonSides, stretchCrossing } from './polygon.js';
export { clipTo, convexParts, cutBy, wayGround } from './polygon-cut.js';
export { createCentripetalProfile, uniformSpline } from './curve.js';
export { frontageBays } from './frontage.js';
export { createMapWindow } from './map-window.js';
export { wingsOf } from './wings.js';
