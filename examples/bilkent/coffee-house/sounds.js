/** What is heard in the coffee house: talk that grows with its guests, cups, and the steam of the machine. @module */
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { shareAt } from 'roamwright/motion/towns/place-hours.js';
import { createSoundPlaces } from 'roamwright/runtime/sound/sound-places.js';
import { BEHIND } from './inside.js';
import { outsideTables } from './outside.js';
import { GUESTS } from './people.js';
import { OUTLINE } from './shape.js';

const HIGH = 6; // metres over its floor within which one is in it

/**
 * @param {{ onMap: (x: number, z: number) => number[], FLOOR: number }} where Its place on the map and the height of its floor.
 * @param {{ x: number, y: number, z: number }} ears
 * @returns {{ isInside: (x: number, z: number) => boolean, play: (sound: object, hour: number) => void }} `play`, a few times a second.
 */
export function soundsOfHouse({ onMap, FLOOR }, ears) {
  const walls = OUTLINE.map(([x, z]) => onMap(x, z)),
    isInside = (x, z) => insidePolygon(walls, x, z),
    within = () => isInside(ears.x, ears.z) && ears.y > FLOOR && ears.y < FLOOR + HIGH,
    spot = (x, z, y = 0.8) => {
      const [mx, mz] = onMap(x, z);
      return [mx, FLOOR + y, mz];
    },
    machine = spot(...BEHIND[1].spots[0], 1.2);
  const places = createSoundPlaces([
    { voice: 'steam', at: machine, every: [14, 45], heard: 22, hours: [7.5, 23.5], when: within, with: random => ({ long: 3 + 4 * random() }) }, // prettier-ignore
    { voice: 'glass', at: [[-3, 2.6], [2.8, 3], [4.4, -1], [7, 2.6], [0.4, -4.6]].map(at => spot(...at)), every: [2, 9], heard: 24, hours: [8, 23.5], when: within }, // prettier-ignore
    { voice: 'glass', at: outsideTables.map(({ x, z, y }) => spot(x, z, y + 0.75)), every: [5, 18], heard: 20, hours: [8.5, 23], when: () => !within() }, // prettier-ignore
  ]);
  let level = 0;
  return {
    isInside,
    play(sound, hour) {
      places.play(sound, hour);
      const wished = within() ? 0.09 * shareAt(GUESTS, hour) : 0;
      // this bed is the world's own, for its streets: it is taken only while one is in, and given back silent
      if (wished || level) sound.bedTo('talk', wished, 0.4);
      level = wished;
    },
  };
}
