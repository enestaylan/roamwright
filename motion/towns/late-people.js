/**
 * People of a place that is told of later than its crowd is made: what a worker reads out of a building's rooms comes when the page is open already. Their figures are there from the first, and
 * nobody sees them until their places have come.
 *
 * ```js
 * const people = createLatePeople({
 *   most: 90,
 *   ...{ middle: { x: 40, z: 12 }, reach: 25, seen: 50 },
 *   told: pool.run('people indoors', 'refectory').then(storeys => storeys.map(indoorsOf)),
 * }); // one of the `movers` of `standWorldPeople`
 * ```
 *
 * @level place
 * @need the people of a house made by a worker while the page is open
 * @module
 */
import { createPlacePeople } from './place-people.js';
import { createGaze } from './street-gaze.js';

const TOGETHER = 3; // so many next to one another are never clothed alike

/**
 * @param {object} o
 * @param {number} o.most How many people there are at most; who is told of beyond that is left out.
 * @param {{ x: number, z: number }} o.middle The middle of the ground they are on. @param {number} o.reach And how far it goes from there, metres.
 * @param {number} [o.seen] Metres past that to which they are drawn.
 * @param {Promise<object[]>} o.told The options of `createPlacePeople`, one or a few: a building's storeys (`peopleIndoors`).
 * @param {string[]} [o.looks=[]] What they wear, by the names of the crowd's looks: told here, for a crowd is dressed when it is made.
 * @param {number} [o.hour=12] The hour it begins at.
 * @returns {{ figures: object[], bodies: object[], middle: object, reach: number, seen?: number, ready: Promise<void>, told: () => object[], update: (dt: number, hour?: number) => void }} `ready` once they are there.
 */
export function createLatePeople({ most, middle, reach, seen, told, looks = [], hour: begins = 12 }) {
  const figures = Array.from({ length: most }, (_, i) => ({
      ...{ ax: middle.x, az: middle.z, ground: 0, onGround: false, yaw: 0, speed: 0, travel: 0, gaze: createGaze(), role: 'wait' },
      ...{ ph: i * 0.77, s: 1, kin: 1 + Math.floor(i / TOGETHER), home: -1, out: 0, steady: false },
      ...(looks.length && { look: looks[i % looks.length] }),
    })),
    bodies = [];
  let places = [],
    hour = begins;
  const ready = told.then(all => {
    let from = 0;
    places = all.flatMap(options => {
      const count = Math.min(options.count, most - from),
        own = figures.slice(from, from + count);
      from += count;
      return count > 0 ? [createPlacePeople({ ...options, count, hour, figures: own })] : [];
    });
  });
  return {
    ...{ figures, bodies, middle, reach, ready },
    ...(seen !== undefined && { seen }),
    told: () => places.map(place => place.told()),
    update(dt, at = hour) {
      hour = at;
      bodies.length = 0;
      for (const place of places) {
        place.update(dt, hour);
        for (const body of place.bodies) bodies.push(body);
      }
    },
  };
}
