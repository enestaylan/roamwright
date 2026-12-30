/**
 * The hours a place keeps: how much of something there is by the clock, as a table of hours and shares, and such a table for a place that is run by a timetable of lessons or
 * shifts, whose ways fill when one ends and the next begins.
 *
 * ```js
 * const out = lessonHours({ first: 8.5, long: 5 / 6, gap: 1 / 6, count: 9, during: 0.4, between: 1 });
 * shareAt(out, 9.4); // 1: a lesson has just ended
 * ```
 *
 * @level part
 * @need a place that is busy at the change of a lesson, at noon and when offices close
 * @module
 */
import { lerp } from '../../math/numbers/scalar.js';

/**
 * How much there is at an hour, straight between the rows of a table and round midnight.
 *
 * @param {number | readonly (readonly [number, number])[]} table `[hour, share]` rows, the hours rising; or one share for the whole day.
 * @param {number} hour 0 to 24.
 * @returns {number}
 */
export function shareAt(table, hour) {
  if (typeof table === 'number') return table;
  const next = table.findIndex(([at]) => at > hour),
    [from, to] = next > 0 ? [table[next - 1], table[next]] : [table.at(-1), table[0]],
    long = (to[0] - from[0] + 24) % 24 || 24,
    past = (hour - from[0] + 24) % 24;
  return lerp(from[1], to[1], Math.min(1, past / long));
}

/**
 * A day of lessons as such a table.
 *
 * @param {object} o Hours, and shares 0 to 1.
 * @param {number} o.first When the first begins. @param {number} o.long How long each is. @param {number} o.gap How long lies between two. @param {number} o.count How many.
 * @param {number} [o.during=0.4] How much there is while they are held, and `between` them.
 * @param {number} [o.between=1]
 * @param {number} [o.before=0.05] And before the day begins, `evening` two hours after it ends, and `night` from eleven.
 * @param {number} [o.evening=0.3]
 * @param {number} [o.night=0.05]
 * @param {number} [o.noon] Which of them is none but the hour everybody eats, 0 the first; `atNoon` how much there is then.
 * @param {number} [o.atNoon=0.85]
 * @returns {[number, number][]} For `shareAt`.
 */
export function lessonHours({
  first,
  long,
  gap,
  count,
  during = 0.4,
  between = 1,
  before = 0.05,
  evening = 0.3,
  night = 0.05,
  noon,
  atNoon = 0.85,
}) {
  const held = nth => (nth === noon ? atNoon : during);
  const rows = [[Math.max(0.1, first - 1.2), before], [first - gap, between], [first + gap * 0.4, during]], // prettier-ignore
    end = first + count * long + (count - 1) * gap;
  for (let i = 0; i < count - 1; i++) {
    const over = first + (i + 1) * long + i * gap;
    rows.push([over - gap * 0.3, held(i)], [over + gap * 0.2, between], [over + gap * 0.8, between], [over + gap * 1.4, held(i + 1)]);
  }
  rows.push([end - gap * 0.3, during], [end + gap * 0.3, between], [end + gap * 3, (during + between) / 2]);
  if (end + 2 < 23) rows.push([end + 2, evening], [23, night]);
  return rows.filter(([hour]) => hour < 24);
}

/**
 * One of a list of places, by how busy each is at an hour.
 *
 * @template {{ busy: number, told: { hours?: number | [number, number][] } }} Place
 * @param {Place[]} places
 * @param {number} hour
 * @param {() => number} random
 * @param {(place: Place) => number} [weigh] How busy one is beside the others, in place of its `busy`.
 * @returns {?Place} Null where none of them is used then.
 */
export function drawByHour(places, hour, random, weigh = ({ busy }) => busy) {
  const weights = places.map(place => weigh(place) * shareAt(place.told.hours ?? 1, hour)),
    whole = weights.reduce((sum, weight) => sum + weight, 0);
  if (!(whole > 0)) return null;
  let left = random() * whole;
  return places.find((_, i) => weights[i] > 0 && (left -= weights[i]) <= 0) ?? null;
}
