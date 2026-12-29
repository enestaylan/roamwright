/** Where one can stand and what is in the way: floors, decks, walls and houses as solids, and ways round them: what `roamwright` gives of them. @module */

export { addDrawn } from './drawn-solids.js';
export { floodFloor } from './floor-flood.js';
export { belongsInAir, createSpaces, isFlyableSpace, resolveFlightCeiling, resolveFlightEnvelope, spaceFlightExtent } from './spaces.js';
export { RELIEF_CELL, createReliefField } from './flight-relief.js';
export { createCrowns, crownsOf } from './crowns.js';
export { createKeepOut } from './keep-out.js';
export { addRounds, bakeSolidField, createSolidField, solidBox, solidPrism, solidRound } from './solid-field.js';
export { addHouses } from './house-solids.js';
export { solidsTogether, solidUnder } from './sloped-solid.js';
export { bakeSolidShell, createSolidShell } from './solid-shell.js';
export { createTownSolid } from './town-solid.js';
export { createTriangleHeightField } from './triangle-height-field.js';
export { createWalkGrid } from './walk-grid.js';
export { heardAt, isRoom, roofOver, stoneUnder } from './space-conditions.js';
