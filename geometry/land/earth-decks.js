/**
 * The surface of earth laid in rows (geometry/land/earth-forms.js) filed as decks (motion/solids/spaces.js `deckTop`), so a body stands on what is drawn.
 *
 * ```js
 * const rows = ridgeRows({ line: [[0, 0], [30, 8]], ground: groundAt, height: 3, base: 6, across: 5 });
 * const decks = [];
 * fileRidgeDecks(rows, decks); // for a place's `decks`
 * ```
 *
 * @level part
 * @need to walk on a bank, a ramp or a ridge of heaped earth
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

/**
 * Files the surface of a ridge as decks across it as well as along it: at each row a strip between each two points of it, sloped as the flank runs
 * from the one to the other, so that a body on the flank stands on it as on the crest.
 * @param {number[][][]} rows - Rows of as many points each, `[x, y, z]`, along the ridge.
 * @param {object[]} decks - The list they are filed in.
 * @param {string} [surface] - What is walked on.
 * @returns {{ deck: object, ends: number[][][], span: number }[]} Each deck with the points at its two ends and the metres between them, for what moves the
 *   rows (`createPosedEarth`).
 */
export function fileRidgeDecks(rows, decks, surface = 'earth') {
  const links = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i],
      next = rows[Math.min(rows.length - 1, i + 1)],
      before = rows[Math.max(0, i - 1)],
      mid = (row.length - 1) >> 1,
      wide = Math.hypot(next[mid][0] - before[mid][0], next[mid][2] - before[mid][2]) / (next === before ? 1 : 2);
    for (let j = 0; j + 1 < row.length; j++) {
      const [ax, ay, az] = row[j],
        [bx, by, bz] = row[j + 1],
        [dx, dz] = [bx - ax, bz - az],
        span = Math.hypot(dx, dz) || 1,
        deck = {
          ...{ x: (ax + bx) / 2, z: (az + bz) / 2, hx: wide / 2 + 0.3, hz: span / 2 + 0.05 },
          ...{ c: dz / span, s: dx / span, y: (ay + by) / 2, k: (by - ay) / span, surface },
        };
      decks.push(deck);
      links.push({ deck, ends: [[row[j]], [row[j + 1]]], span });
    }
  }
  return links;
}

/**
 * The deck of a level top: a rectangle within its outline.
 * @param {{ x: number, z: number, wide: number, stretch?: number, bearing?: number }} form - Its middle, its radius across its bearing, and along it
 *   that times `stretch`.
 * @param {number} y - Its height.
 * @param {object} [options]
 * @param {number} [options.share] - What share of those radii it covers.
 * @param {string} [options.surface]
 * @returns {object}
 */
export const topDeck = ({ x, z, wide, stretch = 1, bearing = 0 }, y, { share = 0.56, surface = 'earth' } = {}) => ({
  ...{ x, z, hx: wide * stretch * share, hz: wide * share * 0.9 },
  ...{ c: Math.cos(bearing), s: -Math.sin(bearing), y, surface },
});
