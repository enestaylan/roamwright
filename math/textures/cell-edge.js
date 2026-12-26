/**
 * Cracked and cobbled patterns: how far a point is from the edge of its cell, in a pattern of jittered cells that tiles.
 *
 * @level matter
 * @module
 */

/**
 * Distance (in texture units) from (u, v) to the nearest edge of a tileable pattern of `period` jittered cells per side; `site`, when
 * given, is told which cell (u, v) lies in, wrapped to the tile.
 *
 * @param {(ix: number, iz: number, seed: number) => number} hash2 Repeatable 0 to 1 for a grid cell (`createHash`).
 * @param {number} u Place across the tile, 0 to 1.
 * @param {number} v Place up the tile, 0 to 1.
 * @param {number} period Cells along a side of the tile, a whole number.
 * @param {number} seed Another seed gives another pattern.
 * @param {number[]} [site] Filled with the cell's column and row.
 * @returns {number} 0 on an edge, growing towards the middle of a cell; at most about half a cell, `0.5 / period`.
 */
export function cellEdge(hash2, u, v, period, seed, site) {
  const gx = u * period,
    gz = v * period,
    ix = Math.floor(gx),
    iz = Math.floor(gz);
  let nearest = 9,
    nextNearest = 9,
    ax = 0,
    az = 0,
    bx = 0,
    bz = 0;
  for (let offsetZ = -1; offsetZ <= 1; offsetZ++)
    for (let offsetX = -1; offsetX <= 1; offsetX++) {
      const cx = ix + offsetX,
        cz = iz + offsetZ,
        wx = ((cx % period) + period) % period,
        wz = ((cz % period) + period) % period;
      const sx = cx + 0.15 + 0.7 * hash2(wx, wz, seed),
        sz = cz + 0.15 + 0.7 * hash2(wx, wz, seed + 1),
        distanceSquared = (sx - gx) ** 2 + (sz - gz) ** 2;
      if (distanceSquared < nearest) {
        if (site) {
          site[0] = wx;
          site[1] = wz;
        }
        nextNearest = nearest;
        bx = ax;
        bz = az;
        nearest = distanceSquared;
        ax = sx;
        az = sz;
      } else if (distanceSquared < nextNearest) {
        nextNearest = distanceSquared;
        bx = sx;
        bz = sz;
      }
    }
  const ex = bx - ax,
    ez = bz - az,
    l = Math.hypot(ex, ez) || 1;
  return (((ax + bx) * 0.5 - gx) * ex + ((az + bz) * 0.5 - gz) * ez) / l / period;
}
