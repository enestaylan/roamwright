/**
 * A world's own reckoning of time: which units it has, how many of one make the next, what their parts are called, and how a date is
 * written. It gives a timeline its marks at round dates. Without one, time is a number.
 *
 * ```js
 * import { createCalendar } from 'roamwright/runtime/graph/calendar.js';
 *
 * const tides = createCalendar({
 *   units: [{ id: 'year' }, { id: 'moon', of: 3, names: ['Low', 'High', 'Storm'] }, { id: 'day', of: 40 }],
 *   write: ([year, moon, day], { names }) => [day, names.moon, `Year ${year}`].filter(Boolean).join(' '),
 * });
 * tides.say([12, 3, 7]); // '7 Storm Year 12'
 * tides.ticks(10, 12, 6); // round dates between the years 10 and 12, at most six
 * ```
 *
 * @module
 * @level page
 * @need the dates of a world that counts its own years
 */

/**
 * @typedef {number | number[]} Moment When something is: a number of the largest unit (`1161.5`), or a date from the largest unit down
 *   (`[1161, 6]`), as exact as it is known.
 */

/**
 * @typedef {object} CalendarUnit
 * @property {string} id Its id.
 * @property {number} [of] How many of it make one of the unit before it. The first unit has none.
 * @property {string[]} [names] What each of them is called, in order; a number stands for it when left out.
 */

const ROUND = [1, 2, 5]; // steps of the largest unit, and ten, a hundred, … times them
const CLOSE = 1e-7; // a moment as good as on a date

/**
 * Makes a calendar.
 *
 * @param {object} [options]
 * @param {CalendarUnit[]} [options.units] From the largest to the smallest (one `year` when left out). The largest counts from any number, 0
 *   and below among them; the others from 1.
 * @param {(date: number[], info: { names: Record<string, string>, moment: Moment }) => string} [options.write] How a date is written:
 *   `date` has as many numbers as are known, `names` what each unit's part is called.
 * @returns {Calendar}
 */
export function createCalendar(options) {
  return new Calendar(options);
}

/** A calendar; {@link createCalendar} makes one. */
export class Calendar {
  /** @param {Parameters<typeof createCalendar>[0]} [options] */
  constructor({ units = [{ id: 'year' }], write = writeDate } = {}) {
    this.units = units;
    this._write = write;
    let size = 1;
    this._sizes = units.map(({ of }, i) => (size /= i ? of : 1)); // each unit's length in largest units
    if (!this._sizes.every(Number.isFinite))
      throw new Error('a calendar: every unit after the first says how many make the one before: `of`');
  }

  /**
   * A moment as one number, to compare or to draw.
   *
   * @param {Moment} moment
   * @returns {number} In the largest unit.
   */
  at(moment) {
    if (!Array.isArray(moment)) return moment;
    return moment.reduce((sum, count, i) => sum + (i ? count - 1 : count) * this._sizes[i], 0);
  }

  /**
   * A moment as a date.
   *
   * @param {Moment} moment A number, or a date, which is given back as it is.
   * @param {number} [depth] How many units to give: those that are needed, when left out.
   * @returns {number[]}
   */
  date(moment, depth) {
    if (Array.isArray(moment)) return depth ? moment.slice(0, depth) : moment;
    if (this.units.length === 1 && !depth) return [moment]; // with no smaller unit, as a fraction
    const date = [];
    let rest = moment;
    for (const [i, size] of this._sizes.entries()) {
      const count = Math.floor(rest / size + CLOSE);
      date.push(i ? count + 1 : count);
      rest -= count * size;
      if (depth ? date.length === depth : rest < size * CLOSE) break;
    }
    return date;
  }

  /**
   * A moment in words.
   *
   * @param {Moment} moment
   * @param {number} [depth] How many units to name.
   * @returns {string}
   */
  say(moment, depth) {
    const date = this.date(moment, depth),
      names = {};
    for (const [i, { id, names: called }] of this.units.entries())
      if (i < date.length) names[id] = called?.[i ? date[i] - 1 : date[i]] ?? String(date[i]);
    return this._write(date, { names, moment });
  }

  /**
   * From when until when, in words: the dates of a life, of a reign.
   *
   * @param {{ at?: Moment, until?: Moment }} node What has them: one that lasts has both.
   * @returns {string} '' for what has none.
   */
  span({ at, until }) {
    const [start, end] = [at, until].map(moment => (moment === undefined ? '' : this.say(moment)));
    return start && end ? `${start} – ${end}` : start || (end && `– ${end}`);
  }

  /**
   * Round dates to mark between two moments.
   *
   * @param {Moment} from The first moment.
   * @param {Moment} to The last.
   * @param {number} [most=8] At most so many.
   * @returns {{ at: number, name: string }[]} In order.
   */
  ticks(from, to, most = 8) {
    const start = this.at(from),
      end = this.at(to);
    if (!(end > start)) return [{ at: start, name: this.say(start) }];
    let least = (end - start) / Math.max(1, most);
    for (;;) {
      const { step, depth } = this._stepFor(least),
        first = Math.ceil(start / step - CLOSE),
        last = Math.floor(end / step + CLOSE);
      if (last - first < most) {
        const count = Math.max(0, last - first + 1);
        return Array.from({ length: count }, (_, i) => ({ at: (first + i) * step + 0, name: this.say((first + i) * step + 0, depth) }));
      }
      least = step * 1.01; // both ends are on a date: one mark too many
    }
  }

  // The smallest round step that is at least so long, and how many units it takes to name it
  _stepFor(least) {
    for (let i = this.units.length - 1; i > 0; i--) {
      const { of } = this.units[i];
      for (let count = 1; count < of; count++)
        if (of % count === 0 && count * this._sizes[i] >= least) return { step: count * this._sizes[i], depth: i + 1 };
    }
    if (this.units.length === 1 && least < 1) return { step: roundUp(least), depth: undefined };
    return { step: Math.max(1, roundUp(least)), depth: 1 };
  }
}

/**
 * The next round number: 1, 2 or 5, times ten as often as it takes.
 *
 * @param {number} value Above 0.
 * @returns {number} At least `value`.
 */
export function roundUp(value) {
  if (!(value > 0)) return 1;
  const ten = 10 ** Math.floor(Math.log10(value) + CLOSE);
  return (ROUND.find(step => step * ten >= value * (1 - CLOSE)) ?? 10) * ten;
}

// The smallest unit first, as most write a date: "7 Storm 12"
function writeDate(date, { names }) {
  if (date.length === 1) return tidy(date[0]);
  return Object.values(names).reverse().join(' ');
}

const tidy = number => String(Math.round(number * 1e6) / 1e6);
