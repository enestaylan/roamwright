/**
 * Where the voices of a country come from: herds in their pens, a farm's dog and cock. Each place is put down once, as its beasts are, and
 * calls now and then while the listener is near, so that a low is heard from the herd that stands there and not from an empty field.
 *
 * ```js
 * const places = createCallPlaces();
 * places.add('meadow', 40, 12, 'low');
 * places.pick('meadow', 0, 0, Math.random); // the place that calls now
 * ```
 *
 * @level part
 * @need a cow heard from the herd that stands there
 * @module
 */

/**
 * Makes the places of a world that call.
 *
 * @param {object} [options]
 * @param {number} [options.reach=150] Metres within which a place is heard.
 * @returns {{ add: (space: string, place: { x: number, z: number, voice: string }) => void, release: (space: string) => void,
 *   pick: (space: string, x: number, z: number, random: () => number) => { x: number, z: number, voice: string } | null }} `add` puts a place
 *   down, once for one voice at one spot; `release` lets a space's places go; `pick` gives any one of those within reach, or null.
 */
export function createCallPlaces({ reach = 150 } = {}) {
  const spaces = new Map();
  return {
    add(space, { x, z, voice }) {
      if (!spaces.has(space)) spaces.set(space, new Map());
      spaces.get(space).set(`${voice} ${Math.round(x)} ${Math.round(z)}`, { x, z, voice });
    },
    release(space) {
      spaces.delete(space);
    },
    pick(space, x, z, random) {
      let found = 0,
        picked = null;
      for (const place of spaces.get(space)?.values() ?? []) {
        if (Math.hypot(place.x - x, place.z - z) > reach) continue;
        found++;
        if (random() * found < 1) picked = place; // each of them as likely as the others
      }
      return picked;
    },
  };
}

/** The hours at which the day breaks, as shares of a day: a cock is loudest then. */
export const DAYBREAK = Object.freeze({ from: 0.21, to: 0.31 });

/**
 * How readily a beast calls at this hour.
 * @param {{ day: number, night: number, dawn: number }} voice Its share of the calls by day, by night and as the day breaks.
 * @param {{ time: number, day: number }} hour The time, 0 to 1 from midnight on, and how much of a day it is, 0 to 1.
 * @param {typeof DAYBREAK} [daybreak=DAYBREAK] When the day breaks.
 * @returns {number} Its share now.
 */
export const callShare = (voice, { time, day }, { from, to } = DAYBREAK) =>
  time > from && time < to ? voice.dawn : voice.night + (voice.day - voice.night) * day;
