/**
 * The hours a place keeps: how much of something there is by the clock, as a table of hours and shares; such a table for a place that is run by a timetable of lessons or
 * shifts, whose ways fill when one ends and the next begins; and one for a hall where people gather at set hours, a prayer, a service or a concert, and that is quiet between.
 *
 * ```js
 * const out = lessonHours({ first: 8.5, long: 5 / 6, gap: 1 / 6, count: 9, during: 0.4, between: 1 });
 * const bell = { first: 9, long: 0.75, gap: 0.25, count: 7 };
 * lessonHours({ ...bell, periods: [0, 2, 5] }); // one classroom
 * lessonHours({ ...bell, periods: [1, 3], during: 0.6 }); // a smaller class
 * lessonHours({ first: 6, long: 3, gap: 0.5, count: 4, periods: [0, 3] }); // split shift
 * shareAt(out, 9.4); // 1: a lesson has just ended
 * const sung = gatheringHours([{ at: 9, long: 0.5, share: 0.3 }, 11], { long: 1.2 }); // two services on a Sunday
 * shareAt(sung, 10.8); // a third of them are there already
 * ```
 *
 * @level part
 * @need a place that is busy at the change of a lesson, at noon and when offices close
 * @need a hall that fills for a prayer, a service or a concert and empties after it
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
 * @param {number[]} [o.periods] When supplied, fill a room only for these zero-based periods. It empties between them and ignores the street and lunch shares.
 * @param {number} [o.during] Share during a lesson (1 with `periods`, 0.4 on the street).
 * @param {number} [o.between=1] Share on the street between lessons.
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
  periods,
  during = periods ? 1 : 0.4,
  between = 1,
  before = 0.05,
  evening = 0.3,
  night = 0.05,
  noon,
  atNoon = 0.85,
}) {
  if (periods) {
    const rows = [];
    for (let i = 0; i < count; i++) {
      if (!periods.includes(i)) continue;
      const from = first + i * (long + gap);
      rows.push(
        [Math.max(0, from - gap * 0.8), 0],
        [Math.max(0, from - gap * 0.2), during],
        [from + long, during],
        [from + long + gap * 0.06, 0],
      );
    }
    return rows.length ? rows : [[0, 0]];
  }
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
 * A day of gatherings as such a table: they come in the last minutes before each, are there while it is held, and go when it is over.
 *
 * @param {(number | { at: number, long?: number, share?: number })[]} held The hour each begins, 0 to 24; or that with how long this one is, hours, and how full the hall is at it, 0 to 1.
 *   So the prayers of a day by the sun (`prayerHours`, math/light/sun-hours.js), a Sunday's services, a film at eight.
 * @param {object} [o]
 * @param {number} [o.long=0.25] Hours each lasts, unless it tells its own. @param {number} [o.share=1] And how full the hall is.
 * @param {number} [o.before=0.3] Hours before it that the first come. @param {number} [o.after=0.2] And after it until the last have gone.
 * @param {number} [o.quiet=0] How much there is between them, 0 to 1: a few who stay on, or come for the quiet.
 * @returns {[number, number][]} For `shareAt`. Where two overlap it is as full as the fuller.
 */
export function gatheringHours(held, { long = 0.25, share = 1, before = 0.3, after = 0.2, quiet = 0 } = {}) {
  const round = hour => ((hour % 24) + 24) % 24,
    all = held.map(one => ({ long, share, ...(typeof one === 'number' ? { at: one } : one) })),
    much = hour =>
      all.reduce((most, one) => {
        const past = round(hour - one.at + before),
          left = before + one.long + after - past;
        return Math.max(most, lerp(quiet, one.share, Math.max(0, Math.min(1, past / before, left / after))));
      }, quiet),
    hours = all.flatMap(one =>
      [one.at - before, one.at, one.at + one.long, one.at + one.long + after].map(hour => Number(round(hour).toFixed(4))),
    );
  if (!all.length) return [[0, quiet]];
  return [...new Set(hours)].sort((a, b) => a - b).map(hour => [hour, much(hour)]); // prettier-ignore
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

/**
 * Total occupancy and the share staying at each change of hour, from the expected numbers sitting or passing.
 *
 * @param {object[]} seated Groups with a count in `many` and optional hours as for `shareAt`.
 * @param {object[]} passes Groups passing through, in the same form.
 * @returns {{out: number[][], stay: number[][]}} The tables of a place's day.
 */
export function occupancyHours(seated, passes) {
  const whole = Math.max(
      1,
      [...seated, ...passes].reduce((sum, { many }) => sum + many, 0),
    ),
    times = [
      ...new Set([0, ...[...seated, ...passes].flatMap(({ hours }) => (Array.isArray(hours) ? hours.map(([hour]) => hour) : []))]),
    ].sort((a, b) => a - b),
    [sitting, going] = [seated, passes].map(rows =>
      times.map(hour => rows.reduce((sum, { many, hours = 1 }) => sum + many * shareAt(hours, hour), 0)),
    );
  return {
    out: times.map((hour, i) => [hour, (sitting[i] + going[i]) / whole]),
    // (whoever only passes finds no seat for them, and goes on)
    stay: times.map((hour, i) => [hour, sitting[i] > 0 ? (going[i] > 0 ? 0.97 : 1) : 0]),
  };
}

/**
 * Reserve the peak attendance of groups sharing seats in shifts. Linear schedules peak at one of their knots.
 *
 * @param {object[]} seated Groups in one connected space, as for `occupancyHours`. Mark the groups sharing seats with `inShifts: true`.
 * @returns {object[]} The ordinary groups and their shared neighbours as a single timetable with the same attendance by hour.
 */
export function shiftRoster(seated) {
  if (!seated.some(row => row.inShifts)) return seated;
  const shifts = seated.filter(row => row.inShifts),
    others = seated.filter(row => !row.inShifts),
    total = shifts.reduce((sum, row) => sum + row.many, 0);
  if (!total) return others;
  const { out } = occupancyHours(shifts, []),
    peak = Math.max(...out.map(([, share]) => share));
  if (peak) others.push({ many: Math.max(1, total) * peak, hours: out.map(([hour, share]) => [hour, share / peak]) });
  return others;
}
