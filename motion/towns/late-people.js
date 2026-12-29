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
 * @param {Record<string, number>} [o.dressed={}] How many of them are dressed for what: `{ sport: 20 }`. A crowd is dressed before it is told what each does, and nobody else runs or plays.
 * @param {number} [o.seen] Metres past that to which they are drawn.
 * @param {Promise<object[]>} o.told The options of `createPlacePeople`, one or a few: a building's storeys (`peopleIndoors`).
 * @param {string[]} [o.looks=[]] What they wear, by the names of the crowd's looks: told here, for a crowd is dressed when it is made.
 * @param {number} [o.hour=12] The hour it begins at.
 * @returns {{ figures: object[], bodies: object[], middle: object, reach: number, seen?: number, ready: Promise<void>, told: () => object[], update: (dt: number, hour?: number) => void }} `ready` once they are there.
 */
export function createLatePeople({ most, looks = [], dressed = {}, middle, reach, seen, told, hour: begins = 12 }) {
  const kits = Object.entries(dressed).flatMap(([kit, many]) => Array.from({ length: many }, () => kit)),
    figures = Array.from({ length: most }, (_, i) => ({
      ...{ ax: middle.x, az: middle.z, ground: 0, onGround: false, yaw: 0, speed: 0, travel: 0, gaze: createGaze(), role: 'wait' },
      ...{ ph: i * 0.77, s: 1, kin: 1 + Math.floor(i / TOGETHER), home: -1, out: 0, steady: false },
      ...(i < kits.length && { dressedFor: kits[i] }),
      ...(looks.length && { look: looks[i % looks.length] }),
    })),
    bodies = [];
  let places = [],
    hour = begins;
  const ready = told.then(all => {
    const free = [...figures],
      kitted = free.splice(0, kits.length);
    places = all.flatMap(options => {
      const { dressed: here } = options.manners ?? {},
        mine = here ? kitted.filter(({ dressedFor }) => dressedFor === here.for) : [];
      for (const figure of mine) kitted.splice(kitted.indexOf(figure), 1);
      const own = [...mine, ...free.splice(0, Math.max(0, options.count - mine.length))],
        count = Math.min(options.count, own.length);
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
