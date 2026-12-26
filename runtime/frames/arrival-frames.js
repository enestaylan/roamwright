/**
 * What each frame does behind the dark curtain of an arrival (`runtime/loading/arrival-stage.js`), so that no two heavy parts of the first view fall
 * into one frame. Frames count from 0, where the visitor is set down; `ARRIVAL_AWAY` is the time before, while the place is being prepared, and
 * any other number below 0 is a frame of no arrival, which does everything.
 *
 * Worker-safe: imports nothing of Three.js or the DOM.
 *
 * ```js
 * drawnInArrival(1); // 'farShadow': of the hidden frames, the second draws only that
 * movesPeople(1); // false: people are stepped from the third on
 * ```
 *
 * @level world
 * @need an arrival behind the dark whose first view is spread over frames
 * @module
 */

/** The number of a frame drawn while the place is still being prepared and nobody has been set down. */
export const ARRIVAL_AWAY = -2;

const NOTHING = 'nothing',
  // The heavy pass each hidden frame draws: 0 is only setting down and what is near; 2 and 3 are the sky's maps, drawn as they are stepped,
  // and the pipelines; from 5 on the whole picture is drawn, as it will be shown.
  DRAWN = [NOTHING, 'farShadow', NOTHING, NOTHING, 'nearShadow'],
  PEOPLE_FROM = 2,
  QUARTERS_FROM = DRAWN.length,
  FAR_SHADOW_FROM = 1,
  SKY_FROM = 2;

/**
 * @param {number} frame
 * @returns {boolean} Whether people, crowds, labels and effects are stepped in it.
 */
export const movesPeople = frame => frame < 0 || frame >= PEOPLE_FROM;
/**
 * @param {number} frame
 * @returns {boolean} Whether the near detail of towns is fitted to the eye in it.
 */
export const fitsQuarters = frame => frame < 0 || frame >= QUARTERS_FROM;
/**
 * @param {number} frame
 * @returns {boolean} Whether the far shadow waits for a later frame.
 */
export const defersFarShadow = frame => frame >= 0 && frame < FAR_SHADOW_FROM;
/**
 * @param {number} frame
 * @returns {boolean} Whether the maps of the open sky wait for a later frame.
 */
export const defersSky = frame => frame >= 0 && frame < SKY_FROM;
/**
 * @param {number} frame
 * @param {{ isWarming?: boolean, isHandingOver?: boolean }} [card] `isWarming`: pipelines are still being built, so the picture waits;
 *   `isHandingOver`: buffers wait for a draw to reach the card, so the place left behind is drawn once more.
 * @returns {'picture' | 'nothing' | 'farShadow' | 'nearShadow'} What it draws.
 */
export function drawnInArrival(frame, { isWarming = false, isHandingOver = false } = {}) {
  if (frame === ARRIVAL_AWAY) return isHandingOver ? 'picture' : NOTHING;
  if (frame < 0 || (frame >= DRAWN.length && !isWarming)) return 'picture';
  return DRAWN[frame] ?? NOTHING;
}
