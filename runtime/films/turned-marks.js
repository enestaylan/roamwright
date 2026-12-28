/**
 * The marks of a film played where nothing lies east and west: a temple's axis, a shore, a street. Its people, bursts and cameras are told along that
 * line and across it, and come out as the film's own metres east and south, written to the hundredth.
 *
 * ```js
 * import { turnedMarks } from 'roamwright/runtime/films/turned-marks.js';
 *
 * const hall = turnedMarks({ turn: 0.35 }); // the hall runs so far round from east
 * hall.spot(8, 0.4); // where somebody stands, 8 m along it and 0.4 m to its right
 * hall.lens(-3, 1.6, 2); // a camera there, 1.6 m over the film's own ground
 * hall.over(5, 1.2, 0); // a burst there, 1.2 m over the ground under it
 * ```
 *
 * @level part
 * @need the people and cameras of a film told along a hall, a shore or a street that lies aslant
 * @module
 */
import { turnedAbout } from '../../math/plane/turned.js';

const hundredths = value => Math.round(value * 100) / 100;

/**
 * @param {object} told
 * @param {number} told.turn The way the line runs, radians from east towards south.
 * @param {number} [told.from=0] Where along it its measures begin, metres from the film's anchor.
 * @returns {{ spot: (along: number, right?: number) => [number, number], lens: (along: number, height: number, right?: number) => number[],
 *   over: (along: number, height: number, right?: number) => Array }} The marks: on the ground, `[x, z]`; in the air, `[x, height, z]`; and so high over
 *   the ground of that place, `[x, ['ground', height], z]`.
 */
export function turnedMarks({ turn, from = 0 }) {
  const place = turnedAbout(0, 0, -turn),
    spot = (along, right = 0) => place(along + from, right).map(hundredths),
    raised = (along, height, right) => {
      const [x, z] = spot(along, right);
      return [x, height, z];
    };
  return { spot, lens: raised, over: (along, height, right) => raised(along, ['ground', height], right) };
}
