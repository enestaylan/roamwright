/**
 * What stands in the streets of a quarter whose ground is the world's own: what a world puts there row by row, and lanterns on the walls of its houses, as
 * the fittings and pieces `createCityQuarterView` draws. The sister of `planFittings`, which furnishes a plan of streets with kerbs. Worker-safe.
 *
 * @level place
 * @module
 */

const TILE = 40, // metres a side of what is drawn or left out at once
  LEAST_WALL = 3, // metres of a front that bears a lantern
  CORNER = 0.35; // and how far from its end it hangs

/**
 * @param {object[]} rows Things as `buildFitting` takes them, by `kind`, `x` and `z`, with `yaw`, the way they look, radians; `y` is the ground's unless given.
 * @param {object} o
 * @param {(x: number, z: number) => number} o.heightAt The ground's height, metres. @param {() => number} o.random Seeded random numbers.
 * @returns {{ items: object[], pieces: object[] }} The things as fittings, and the squares they are drawn by.
 */
export function placeThings(rows, { heightAt, random }) {
  const tiles = new Map(),
    items = rows.map(({ yaw = 0, ...row }) => {
      const at = `${Math.floor(row.x / TILE)},${Math.floor(row.z / TILE)}`;
      if (!tiles.has(at)) tiles.set(at, tiles.size);
      // what a fitting looks out to is a quarter turn from the way along it
      return { y: heightAt(row.x, row.z), pick: random(), ax: Math.cos(yaw), az: -Math.sin(yaw), ...row, leg: tiles.get(at) };
    });
  return {
    items,
    pieces: [...tiles].map(([at, of]) => {
      const [i, j] = at.split(',').map(Number);
      return { kind: 'fittings', of, x: (i + 0.5) * TILE, z: (j + 0.5) * TILE };
    }),
  };
}

/**
 * Lanterns on the houses' walls, one so many metres, each at a corner of a front where neither window nor bay is in its way.
 *
 * @param {object[]} houses As `planMappedQuarter` plans them. @param {object} o
 * @param {number} [o.every=17] Metres between two. @param {number} [o.up=3.9] How high they hang. @param {(x: number, z: number) => number} o.heightAt The ground's height.
 * @returns {object[]} Rows for {@link placeThings}.
 */
export function wallLanterns(houses, { every = 17, up = 3.9, heightAt }) {
  const hung = [];
  for (const { footprint, sides } of houses)
    footprint.forEach(([x0, z0], i) => {
      const [x1, z1] = footprint[(i + 1) % footprint.length],
        long = Math.hypot(x1 - x0, z1 - z0);
      if (sides[i] !== 'street' || long < LEAST_WALL) return;
      const [ux, uz] = [(x1 - x0) / long, (z1 - z0) / long],
        [x, z] = [x0 + ux * CORNER, z0 + uz * CORNER];
      if (hung.some(other => Math.hypot(other.x - x, other.z - z) < every)) return;
      // the houses lie to the left of their sides, the street to the right
      hung.push({ kind: 'bracket', x, z, up, y: heightAt(x - uz * 0.5, z + ux * 0.5), out: [-uz, ux] });
    });
  return hung.map(({ out: [nx, nz], ...row }) => ({ ...row, yaw: Math.atan2(nx, nz) }));
}
