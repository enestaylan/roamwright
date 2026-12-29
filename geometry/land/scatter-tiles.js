/**
 * Which square tiles of ground about a moving eye hold small scenery, ring within ring: finer tiles close by, coarser ones
 * beyond. A tile is filled once and stands until the eye has left it, so each can be culled by itself, and walking fills a tile
 * or two at a time. Worker-safe; nothing is allocated by an update in which no tile comes or goes.
 *
 * ```js
 * const cover = createScatterTiles({ rings: [{ cell: 2, side: 8, reach: 40 }], fill() {}, empty() {} });
 * cover.update(eye.x, eye.z); // each frame
 * ```
 *
 * @level matter
 * @need grass, pebbles or flowers only round the viewer, wherever he goes
 * @module
 */

/** How the tiles come and go; metres unless said. */
export const SCATTER_TILES = Object.freeze({
  /** The eye's travel after which the tiles are told over again. */
  step: 1.5,
  /** How far beyond its ring's reach a tile is asked for, and how far beyond that it is kept. */
  lead: 6,
  keep: 4,
  /** From this share of a ring's reach on its scenery fades out, and that of the ring beyond it in. */
  fade: 0.7,
  /** How much more a metre of height counts than one along the ground: from above, scenery fades sooner. */
  lift: 1.48,
});

/**
 * @typedef {object} ScatterTile
 * @property {number} level - Its ring, 0 the finest.
 * @property {number} col - Its column and row: it starts at `col * side * cell` along x and `row * side * cell` along z.
 * @property {number} row
 * @property {number} away - Metres from the eye to its nearest point when last told over.
 * @property {boolean} filled
 * @property {boolean} seen - Whether the eye stands where any of its scenery is drawn.
 */

/**
 * @param {object} o
 * @param {{ cell: number, side: number, reach: number }[]} o.rings - Finest first. `cell`: metres across a cell; `side`: cells
 *   across a tile; `reach`: metres from the eye to which the ring's scenery stands at full density.
 * @param {(tile: ScatterTile) => void} o.fill - Fills a tile, or fills it anew after `invalidate`.
 * @param {(tile: ScatterTile) => void} o.empty - Lets go of what a tile holds, if anything.
 * @param {(tile: ScatterTile, seen: boolean) => void} [o.show] - Told of a filled tile whether its scenery has come within its ring's
 *   reach or left it.
 * @param {Partial<typeof SCATTER_TILES>} [o.shape]
 * @returns {{ update: (x: number, z: number, density?: number, height?: number) => void,
 *   invalidate: (x0?: number, z0?: number, x1?: number, z1?: number) => void, clear: () => void, tiles: Map<number, ScatterTile>[] }}
 *   `update` fills every tile the eye already sees scenery in and one more of those it is coming to; `density` scales each ring's
 *   reach, `height` is the eye's over the ground. `invalidate` has the filled tiles overlapping a box of ground (or all) filled
 *   anew at the next update. `clear` empties every tile.
 */
export function createScatterTiles({ rings, fill, empty, show = () => {}, shape = {} }) {
  const { step, lead, keep, fade, lift } = { ...SCATTER_TILES, ...shape },
    tiles = rings.map(() => new Map()),
    waiting = [],
    nearestFirst = (a, b) => b.away - a.away; // the nearest last
  let atX = Infinity,
    atZ = Infinity,
    atHeight = Infinity,
    atDensity = -1;
  const keyOf = (col, row) => (col + 32768) * 65536 + row + 32768;
  // The metres from the eye to the nearest or the farthest point of a tile, height and all.
  const away = (tile, farthest) => {
      const { cell, side } = rings[tile.level],
        width = cell * side,
        dx = tile.col * width - atX,
        dz = tile.row * width - atZ,
        reach = d => (farthest ? Math.max(Math.abs(d), Math.abs(d + width)) : Math.max(d, -d - width, 0));
      return Math.hypot(reach(dx), reach(dz), atHeight * lift);
    },
    wanted = (tile, slack) => {
      const outer = rings[tile.level].reach * atDensity,
        inner = tile.level ? rings[tile.level - 1].reach * atDensity * fade : 0;
      tile.away = away(tile, false);
      return tile.away < outer + slack && (inner === 0 || away(tile, true) > inner - slack);
    };

  function tell() {
    waiting.length = 0;
    rings.forEach(({ cell, side, reach }, level) => {
      const held = tiles[level],
        width = cell * side,
        span = reach * atDensity + lead;
      for (const [key, tile] of held)
        if (!wanted(tile, lead + keep)) {
          empty(tile);
          held.delete(key);
        }
      if (!(atDensity > 0)) return;
      for (let col = Math.floor((atX - span) / width); col <= Math.floor((atX + span) / width); col++)
        for (let row = Math.floor((atZ - span) / width); row <= Math.floor((atZ + span) / width); row++) {
          const key = keyOf(col, row);
          if (held.has(key)) continue;
          const tile = { level, col, row, away: 0, filled: false, seen: true };
          if (wanted(tile, lead)) held.set(key, tile);
        }
      for (const tile of held.values()) {
        const seen = wanted(tile, step);
        if (seen !== tile.seen && tile.filled) show(tile, seen);
        tile.seen = seen;
      }
      for (const tile of held.values()) if (!tile.filled) waiting.push(tile);
    });
    waiting.sort(nearestFirst);
  }

  function update(x, z, density = 1, height = 0) {
    if (density !== atDensity || Math.hypot(x - atX, z - atZ) > step || Math.abs(height - atHeight) > step) {
      atX = x;
      atZ = z;
      atHeight = height;
      atDensity = density;
      tell();
    }
    // the tiles in sight at once (at the first fill, or after a leap), and of those the eye is coming to the nearest
    if (!waiting.length) return;
    let spare = 1,
      left = 0;
    for (let i = waiting.length - 1; i >= 0; i--) {
      const tile = waiting[i];
      if (tile.away > rings[tile.level].reach * atDensity * 0.98 && spare-- <= 0) continue;
      fill(tile);
      tile.filled = true;
      if (!tile.seen) show(tile, false);
    }
    for (const tile of waiting) if (!tile.filled) waiting[left++] = tile;
    waiting.length = left;
  }

  function invalidate(x0 = -Infinity, z0 = -Infinity, x1 = Infinity, z1 = Infinity) {
    tiles.forEach((held, level) => {
      const width = rings[level].cell * rings[level].side;
      for (const tile of held.values()) {
        const x = tile.col * width,
          z = tile.row * width;
        if (!tile.filled || x > x1 || x + width < x0 || z > z1 || z + width < z0) continue;
        tile.filled = false;
        waiting.push(tile);
      }
    });
    waiting.sort(nearestFirst);
  }

  function clear() {
    for (const held of tiles) {
      for (const tile of held.values()) empty(tile);
      held.clear();
    }
    waiting.length = 0;
    atX = Infinity;
    atDensity = -1;
  }
  return { update, invalidate, clear, tiles };
}
