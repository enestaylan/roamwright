/** A world's search by near spelling: its index, its box, and where a visitor is set down: what `roamwright` gives of them. @module */

export { createSearchDoor } from './search-door.js';
export { packSearchIndex, unpackSearchIndex } from './search-index-pack.js';
export { createSearchGatherer, firstRule, nameKey, nearestName, plainQuotes, shortPlace, stepTowards } from './search-index-gather.js';
export { createWorldSearchIndex, normalizeSearchWords } from './world-search.js';
export { createSpotPicker, findStandSpot } from './world-search-spot.js';
export { WORLD_SEARCH_CSS, addWorldSearchStyle } from './world-search-style.js';
export { createWorldSearchBox } from './world-search-box.js';
