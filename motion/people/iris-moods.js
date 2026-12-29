/**
 * Eyes whose colour goes with their owner's mood: a colour for each mood that has one, eased from one to the next. The face's pose
 * (figure-head.js) turns it and the flesh's material takes it in the place of the iris's own (rendering/materials/person-skin.js, `uIris`).
 *
 * ```js
 * const iris = createIrisMoods({ calm: 0x5a7a9a, anger: 0xc04020 });
 * iris.ease('anger', dt); // each frame; `iris.tint` is the colour
 * ```
 *
 * @level part
 * @need eyes that change colour as somebody grows angry
 * @module
 */
import { SRGB2LIN } from '../../math/numbers/color.js';

const TURNS = 1.1; // how soon the one colour gives way to the next (shares a second)

/**
 * @param {Object<string, number>} by - The iris (0xrrggbb) in each mood that has a colour of its own (figure-head.js's moods).
 * @returns {{ tint: number[], ease: function(string, number): void }} `tint`: red, green and blue, linear, and how far they stand in
 *   the place of the iris's own; ease(mood, dt) brings it on.
 */
function createIrisMoods(by) {
  const colours = Object.fromEntries(Object.entries(by).map(([mood, hex]) => [mood, [16, 8, 0].map(at => SRGB2LIN[(hex >> at) & 255])])),
    tint = [0, 0, 0, 0];
  return {
    tint,
    ease(mood, dt) {
      const to = colours[mood],
        share = Math.min(1, dt * TURNS);
      if (to) for (let k = 0; k < 3; k++) tint[k] = tint[3] ? tint[k] + (to[k] - tint[k]) * share : to[k];
      tint[3] += ((to ? 1 : 0) - tint[3]) * share;
    },
  };
}

export { createIrisMoods };
