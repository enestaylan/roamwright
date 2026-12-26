/**
 * The surface of earth laid in rows (geometry/land/earth-forms.js) filed as decks (motion/solids/spaces.js `deckTop`), so a body stands on what is drawn.
 *
 * @level part
 * @module
 */

/**
 * Files the surface of rows of points as decks of a few rows each, every one with its own rows in it: the height under a foot is the drawn
 * triangle's, flanks and all, and follows the rows when their heights are moved. Neighbours share a row, so there is no gap between two.
 * @param {number[][][]} rows - Rows of as many points each, `[x, y, z]`, along the form.
 * @param {object[]} decks - The list they are filed in.
 * @param {object} [options]
 * @param {number} [options.span] - How many rows long one is.
 * @param {string} [options.surface] - What is walked on.
 * @returns {object[]} The decks filed.
 */
export function fileRowDecks(rows, decks, { span = 4, surface = 'earth' } = {}) {
  const filed = [],
    mid = (rows[0].length - 1) >> 1;
  for (let i = 0; i + 1 < rows.length; i += span) {
    const part = rows.slice(i, i + span + 1),
      a = part[0][mid],
      b = part.at(-1)[mid],
      len = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1,
      cos = (b[2] - a[2]) / len,
      sin = (b[0] - a[0]) / len;
    let x0 = Infinity,
      x1 = -Infinity,
      z0 = Infinity,
      z1 = -Infinity;
    for (const row of part)
      for (const [x, , z] of row) {
        const across = x * cos - z * sin,
          along = x * sin + z * cos;
        x0 = Math.min(x0, across);
        x1 = Math.max(x1, across);
        z0 = Math.min(z0, along);
        z1 = Math.max(z1, along);
      }
    const across = (x0 + x1) / 2,
      along = (z0 + z1) / 2;
    filed.push({
      x: across * cos + along * sin,
      z: along * cos - across * sin,
      hx: (x1 - x0) / 2,
      hz: (z1 - z0) / 2,
      c: cos,
      s: sin,
      y: 0,
      rows: part,
      surface,
    });
  }
  decks.push(...filed);
  return filed;
}
