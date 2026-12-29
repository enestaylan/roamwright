/**
 * How far one word is from another, and which of many is the nearest: for a search that forgives a slip of the finger, and for an error
 * that names what was meant.
 *
 * ```js
 * const meant = nearestWord('sotne', ['stone', 'brick', 'plaster']);
 * ```
 *
 * @level matter
 * @need a mistyped word answered with the one that was meant
 * @module
 */

let _edCap = 64;
let _edRow0 = new Int32Array(_edCap);
let _edRow1 = new Int32Array(_edCap);
let _edRow2 = new Int32Array(_edCap);

function ensureEditScratch(need) {
  if (need <= _edCap) return;
  _edCap = Math.max(_edCap * 2, need);
  _edRow0 = new Int32Array(_edCap);
  _edRow1 = new Int32Array(_edCap);
  _edRow2 = new Int32Array(_edCap);
}

/**
 * Allowed Damerau-Levenshtein edits for a query token of `length` characters.
 *
 * @param {number} length Token length.
 * @returns {number} Letters.
 */
export function allowedEdits(length) {
  if (length < 4) return 0;
  if (length < 7) return 1;
  if (length < 11) return 2;
  return 3;
}

/**
 * Optimal string alignment (Damerau-Levenshtein) distance between `source` and `target`,
 * returning `max + 1` early once every cell in a row exceeds `max`.
 *
 * @param {string} source One word.
 * @param {string} target The other.
 * @param {number} max The most letters of interest.
 * @returns {number} Letters added, left out, changed or swapped with their neighbour.
 */
export function editDistance(source, target, max) {
  if (source === target) return 0;
  const sLen = source.length;
  const tLen = target.length;
  if (Math.abs(sLen - tLen) > max) return max + 1;
  if (sLen === 0) return tLen <= max ? tLen : max + 1;
  if (tLen === 0) return sLen <= max ? sLen : max + 1;

  ensureEditScratch(tLen + 1);
  let prev2 = _edRow0;
  let prev = _edRow1;
  let row = _edRow2;
  let hasPrev2 = false;
  for (let j = 0; j <= tLen; j++) prev[j] = j;

  for (let i = 1; i <= sLen; i++) {
    row[0] = i;
    let rowMin = i;
    const sourceCode = source.charCodeAt(i - 1);
    for (let j = 1; j <= tLen; j++) {
      const targetCode = target.charCodeAt(j - 1);
      const cost = sourceCode === targetCode ? 0 : 1;
      let val = prev[j] + 1;
      const ins = row[j - 1] + 1;
      if (ins < val) val = ins;
      const sub = prev[j - 1] + cost;
      if (sub < val) val = sub;
      if (hasPrev2 && i > 1 && j > 1 && sourceCode === target.charCodeAt(j - 2) && source.charCodeAt(i - 2) === targetCode) {
        const trans = prev2[j - 2] + 1;
        if (trans < val) val = trans;
      }
      row[j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > max) return max + 1;
    const tmp = prev2;
    prev2 = prev;
    prev = row;
    row = tmp;
    hasPrev2 = true;
  }
  return prev[tLen];
}

/**
 * The known word most like one that is not known, whichever of its letters are capitals.
 *
 * @param {string} word What was written.
 * @param {string[]} known The words there are, the first of them preferred where two are as near.
 * @returns {string | undefined} The nearest; undefined if there are none.
 */
export function nearestWord(word, known) {
  const sought = String(word).toLowerCase();
  let nearest,
    least = Infinity;
  for (const other of known) {
    const apart = editDistance(sought, other.toLowerCase(), Math.max(sought.length, other.length));
    if (apart < least) [nearest, least] = [other, apart];
  }
  return nearest;
}

/**
 * Refuses a word that nobody knows, and tells the one most like it.
 *
 * @param {string} what Whose words they are, as the message begins.
 * @param {object} words What was told, by word.
 * @param {string[]} known The words there are.
 * @throws {Error}
 */
export function knownWords(what, words, known) {
  for (const word in words)
    if (!known.includes(word)) throw new Error(`${what} has no "${word}". Did you mean "${nearestWord(word, known)}"?`);
}
