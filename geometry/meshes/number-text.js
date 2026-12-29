/**
 * Whole numbers as text: each a character, those near nought the shortest ones, so that measures written as small differences can be
 * kept in a script and squeeze well on their way to the page.
 *
 * ```js
 * const text = numbersAsText([0, -3, 12, 400]);
 * const numbers = textAsNumbers(text);
 * ```
 *
 * @level matter
 * @need a table of whole numbers small enough to keep in a script
 * @module
 */
const FIRST = 35, // the character nought is written as: past the quotation mark
  MOST = 0xd7ff - FIRST; // before the halves of pairs, which are no characters by themselves

/**
 * Whole numbers written as one string, a character to each, which packs well: for shapes made ahead of time and kept with the page.
 *
 * @param {ArrayLike<number>} numbers - Each no further from nought than about 27000.
 * @returns {string} The string.
 */
function numbersAsText(numbers) {
  let text = '';
  for (let i = 0; i < numbers.length; i++) {
    const n = numbers[i],
      v = n < 0 ? -2 * n - 1 : 2 * n;
    if (!(v <= MOST) || v % 1) throw new RangeError(`${n} cannot be written as a character`);
    text += String.fromCharCode(FIRST + v);
  }
  return text;
}

/**
 * The numbers read back from the string {@link numbersAsText} wrote.
 *
 * @param {string} text The string.
 * @returns {Int32Array} The numbers.
 */
function textAsNumbers(text) {
  const out = new Int32Array(text.length);
  for (let i = 0; i < out.length; i++) {
    const v = text.charCodeAt(i) - FIRST;
    out[i] = v & 1 ? -(v + 1) / 2 : v / 2;
  }
  return out;
}

export { numbersAsText, textAsNumbers };
