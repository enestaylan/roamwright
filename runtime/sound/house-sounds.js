/**
 * What is heard in a house one can walk into and at its tables outside: talk that grows with those who are in it, and rows of sounds that are heard only from within, or only
 * from without. A thin layer over `createSoundPlaces`, for `also` of `createWorldSound`.
 *
 * ```js
 * import { shareAt } from 'roamwright/motion/towns/place-hours.js';
 * import { createHouseSounds } from 'roamwright/runtime/sound/house-sounds.js';
 * import { createSoundscape } from 'roamwright/runtime/sound/soundscape.js';
 *
 * const sound = createSoundscape({ listenerAt: () => camera.position });
 * const house = createHouseSounds({
 *   ...{ outline: [[0, 0], [0, 8], [10, 8], [10, 0]], floor: 0.4, ears: camera.position },
 *   talk: hour => shareAt([[7, 0], [12, 1], [22, 0.3]], hour),
 *   rows: [
 *     { voice: 'steam', at: [2, 1.4, 3], every: [14, 45], heard: 22 },
 *     { voice: 'glass', at: [[12, 1, 4], [14, 1, 6]], every: [5, 18], heard: 20, isOutside: true },
 *   ],
 * });
 * house.play(sound, 15); // a few times a second
 * ```
 *
 * @level part
 * @need a coffee house, a hall or a shop that is heard from within: talk by its hours, cups, a machine
 * @module
 */
import { insidePolygon } from '../../math/plane/polygon.js';
import { createSoundPlaces } from './sound-places.js';

/**
 * @param {object} o
 * @param {number[][]} o.outline The house's walls, `[x, z]`, metres in the world.
 * @param {number} o.floor The height of its floor. @param {number} [o.high=6] How far over it one is still in it.
 * @param {{ x: number, y: number, z: number }} o.ears Who hears: a camera's position.
 * @param {(import('./sound-places.js').SoundPlace & { isOutside?: boolean })[]} [o.rows=[]] What sounds in it, heard within; those `isOutside`, only from without.
 * @param {(hour: number) => number} [o.talk] How much talk there is within at an hour, 0 to 1; none unless given. @param {number} [o.loud=0.09] And the level of the fullest.
 * @returns {{ isWithin: (x: number, z: number) => boolean, play: (sound: object, hour?: number) => void }} `isWithin`, whether a place lies within the walls, for what a foot falls on.
 */
export function createHouseSounds({ outline, floor, high = 6, ears, rows = [], talk = () => 0, loud = 0.09 }) {
  const isWithin = (x, z) => insidePolygon(outline, x, z),
    isIn = () => ears.y > floor && ears.y < floor + high && isWithin(ears.x, ears.z),
    places = createSoundPlaces(
      rows.map(({ isOutside = false, when = () => true, ...row }) => ({ ...row, when: () => isIn() !== isOutside && when() })),
    );
  let level = 0;
  return {
    isWithin,
    play(sound, hour = 12) {
      places.play(sound, hour);
      const wished = isIn() ? loud * talk(hour) : 0;
      // this bed is the world's own, for its streets: it is taken only while one is in, and given back silent
      if (wished || level) sound.bedTo('talk', wished, 0.4);
      level = wished;
    },
  };
}
