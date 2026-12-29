/**
 * Lines written as short text, for what a place has worked out once and never changes: the way from each point to the next in whole steps, a figure or
 * two for each number. A tenth of the same lines as numbers of a script, and read in no time. Pure arithmetic, worker-safe.
 *
 * ```js
 * const text = packLines([[[0, 0], [1.25, 0.5]]]); // two points, to the millimetre
 * const [line] = readPackedLines(text); // [[0, 0], [1.25, 0.5]]
 * ```
 *
 * @level matter
 * @need lines worked out beforehand kept in a data file
 * @module
 */

const FIGURES = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_',
  VALUES = new Uint8Array(128),
  GOES_ON = 32; // a figure that is not the last of its number
[...FIGURES].forEach((figure, value) => (VALUES[figure.charCodeAt(0)] = value));

function writeNumber(value) {
  let left = value < 0 ? -value * 2 - 1 : value * 2,
    text = '';
  for (; left >= GOES_ON; left = Math.floor(left / GOES_ON)) text += FIGURES[(left % GOES_ON) + GOES_ON];
  return text + FIGURES[left];
}

/**
 * @param {number[][][]} lines Nonempty lines of points, all of as many numbers.
 * @param {number} [step=0.001] What the numbers are rounded to, metres.
 * @returns {string} The lines one after another, a space between them.
 */
export const packLines = (lines, step = 0.001) =>
  lines
    .map(line => {
      if (!line.length) throw new RangeError('A packed line needs a point');
      let last = line[0].map(() => 0);
      return line
        .map(point => {
          const at = point.map(value => Math.round(value / step)),
            text = at.map((value, axis) => writeNumber(value - last[axis])).join('');
          last = at;
          return text;
        })
        .join('');
    })
    .join(' ');

/**
 * @param {string} text What {@link packLines} gave. @param {number} [axes=2] How many numbers a point has. @param {number} [step=0.001] As it was written with.
 * @returns {number[][][]}
 */
export function readPackedLines(text, axes = 2, step = 0.001) {
  if (!text) return [];
  const each = 1 / step; // a whole number divided by this is the nearest there is to what was meant
  return text.split(' ').map(row => {
    const last = new Array(axes).fill(0),
      line = [];
    let [at, axis] = [0, 0];
    while (at < row.length) {
      let [value, worth, figure] = [0, 1, 0];
      do {
        figure = VALUES[row.charCodeAt(at++)];
        value += (figure % GOES_ON) * worth;
        worth *= GOES_ON;
      } while (figure >= GOES_ON);
      last[axis] += value % 2 ? -(value + 1) / 2 : value / 2;
      if (++axis < axes) continue;
      line.push(last.map(number => number / each));
      axis = 0;
    }
    return line;
  });
}
