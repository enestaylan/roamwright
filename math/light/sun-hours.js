/**
 * The hours of the sun on a day at a place: when it rises and sets, when it is highest, when the first light comes and the last goes, and when a shadow has grown to a length. By
 * these a lamp is lit, a gate is shut, a muezzin calls and a fast ends. Right to about a minute between the polar circles.
 *
 * ```js
 * const ankara = { latitude: 39.87, longitude: 32.75, zone: 3 };
 * const sun = sunHours({ ...ankara, day: dayOfYear(6, 23) });
 * sun.rises; // 5.35 hours: twenty-one minutes past five
 * sun.shadowOf(1); // when a post's shadow is as much longer than at noon as the post is high
 * sun.below(18); // [3.3, 22.4]: the sun stands 18 degrees under the edge of the land
 * ```
 *
 * @level part
 * @need the hours of sunrise, noon, sunset and twilight for a place and a day
 * @module
 */
import { TAU } from '../numbers/scalar.js';

const RAD = TAU / 360,
  BEFORE = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334],
  EDGE = 0.833; // degrees under the edge at which the sun's upper rim is seen to touch it: its own half width, and what the air bends

/**
 * The number of a day in a common year.
 * @param {number} month 1 to 12. @param {number} date 1 to 31.
 * @returns {number} 1 on the first of January.
 */
export const dayOfYear = (month, date) => BEFORE[month - 1] + date;

/**
 * @param {object} o
 * @param {number} o.latitude Degrees, north of the equator above 0. @param {number} [o.longitude=0] Degrees, east of Greenwich above 0.
 * @param {number} o.day The day of the year, 1 to 365 (`dayOfYear`).
 * @param {number} [o.zone] Hours the clocks are ahead of Greenwich. Left out they go by the sun's own mean time there, as where a world's sky has its noon at twelve.
 * @returns {{ noon: number, rises: number, sets: number, below: (degrees: number) => [number, number], shadowOf: (lengths: number) => number }} Hours of the clock. `below` is when the sun stands so many degrees
 *   under the edge of the land, before it rises and after it has set; `shadowOf` when, after noon, a shadow is longer than at noon by so many times the height of what throws it. NaN where the sun does not come so low or so high that day.
 */
export function sunHours({ latitude, longitude = 0, day, zone = longitude / 15 }) {
  const turn = ((day - 1 + 0.5) / 365) * TAU, // how far the year has gone
    // Spencer's series: how far north the sun stands, and how many minutes a sundial is ahead of a clock
    north =
      0.006918 -
      0.399912 * Math.cos(turn) +
      0.070257 * Math.sin(turn) -
      0.006758 * Math.cos(2 * turn) +
      0.000907 * Math.sin(2 * turn) -
      0.002697 * Math.cos(3 * turn) +
      0.00148 * Math.sin(3 * turn),
    ahead =
      229.18 *
      (0.000075 + 0.001868 * Math.cos(turn) - 0.032077 * Math.sin(turn) - 0.014615 * Math.cos(2 * turn) - 0.040849 * Math.sin(2 * turn)),
    here = latitude * RAD,
    noon = 12 + zone - longitude / 15 - ahead / 60,
    // hours from noon to when the sun stands so high, radians
    from = high => Math.acos((Math.sin(high) - Math.sin(here) * Math.sin(north)) / (Math.cos(here) * Math.cos(north))) / TAU * 24, // prettier-ignore
    below = degrees => [noon - from(-degrees * RAD), noon + from(-degrees * RAD)],
    [rises, sets] = below(EDGE);
  return { noon, rises, sets, below, shadowOf: lengths => noon + from(Math.atan(1 / (lengths + Math.tan(Math.abs(here - north))))) };
}

/**
 * How the hours of prayer are reckoned from the sun's: `dawn` and `night` are how many degrees it stands under the edge, `shadow` how many times its height a post's shadow has grown by the afternoon
 * prayer, and `later` the minutes of care added to each, in the order of `prayerHours`.
 */
export const PRAYER_WAYS = Object.freeze({
  turkey: Object.freeze({ dawn: 18, night: 17, shadow: 1, later: Object.freeze([0, 5, 4, 7, 0]) }),
  league: Object.freeze({ dawn: 18, night: 17, shadow: 1, later: Object.freeze([0, 0, 0, 0, 0]) }),
});

/**
 * The hours at which the five prayers of a day begin in Islam.
 * @param {ReturnType<typeof sunHours>} sun
 * @param {typeof PRAYER_WAYS.turkey} [way=PRAYER_WAYS.turkey] How they are reckoned.
 * @returns {{ dawn: number, noon: number, afternoon: number, sunset: number, night: number }} Hours of the clock.
 */
export function prayerHours(sun, { dawn, night, shadow, later } = PRAYER_WAYS.turkey) {
  const hours = [sun.below(dawn)[0], sun.noon, sun.shadowOf(shadow), sun.sets, sun.below(night)[1]].map((hour, i) => hour + later[i] / 60);
  return { dawn: hours[0], noon: hours[1], afternoon: hours[2], sunset: hours[3], night: hours[4] };
}
