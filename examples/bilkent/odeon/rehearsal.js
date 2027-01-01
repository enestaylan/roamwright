/**
 * The grand seen among the players under the canopy (23). Its place for a daytime rehearsal and the student there are inferred.
 * @module
 */
import { keyboardPlaces } from 'roamwright/geometry/props/music-parts.js';
import { AT, LEVELS } from './figures.js';

// Leave both wings and the conversation by the south column clear. The keys face north, the player south.
const x = 3,
  z = -0.65,
  y = LEVELS.stage - LEVELS.foyer,
  grand = { wide: 1.5, long: 2.4, high: 1, sheet: false },
  { edge, stool, player } = keyboardPlaces(grand);

/** In the foyer plan, on the boards above it. The same rows give the walkers their obstacles. */
export const rehearsal = {
  things: [
    { thing: 'grandPiano', ...grand, y, places: [[x, z, Math.PI]] },
    { thing: 'pianoStool', wide: 0.56, deep: 0.36, high: 0.305, y, places: [[x, z - stool, 0]] },
  ],
};

/** The seated post in campus metres, with its working edge at the fronts of the white keys. */
export const pianist = {
  look: 'tee',
  spots: [[AT.x + x, AT.z + z - player, 0]],
  y: AT.y + LEVELS.stage,
  rest: 'sit',
  table: player - edge,
  at: { piano: 1 },
};
