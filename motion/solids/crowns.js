/**
 * The crowns of trees, for an eye that is to keep out of the leaves: a walker passes beneath them and a bird may fly through, so nothing here stops anybody. Each is an egg of leaves on a bare
 * trunk; whoever plants trees tells of them (`createSpaces(...).crowns`).
 *
 * ```js
 * const crowns = createCrowns();
 * crowns.add([{ x: 0, y: 0, z: 0, tall: 10, wide: 8 }]);
 * crowns.distance(0, 14, 0, 30); // 4: metres from a point over it to the nearest leaves
 * crowns.distance(0, 1.7, 0, 30); // and beneath it, some two
 * ```
 *
 * @level matter
 * @need an eye behind something that flies kept out of the trees
 * @module
 */
import { cellKey } from '../../math/plane/cell-key.js';

const CELL = 16, // metres
  BARE = 0.36, // how much of a tree's height is trunk
  FULL = 0.92; // how much of its breadth is thick with leaves

/**
 * @returns {{ add: (trees: Iterable<{ x: number, y: number, z: number, tall: number, wide: number }>) => void, distance: (x: number, y: number, z: number, far: number) => number }} `add` takes trees by
 *   the foot of their trunk, their height and their breadth, metres. `distance` is how far a point is from the leaves of the nearest, under 0 among them, and `far` where none is nearer; it is
 *   reckoned within a cell of 16 metres and those about it.
 */
export function createCrowns() {
  const cells = new Map();
  return {
    add(trees) {
      for (const { x, y, z, tall, wide } of trees) {
        const key = cellKey(Math.floor(x / CELL), Math.floor(z / CELL)),
          high = (tall * (1 - BARE)) / 2,
          list = cells.get(key);
        const crown = [x, y + tall - high, z, (wide / 2) * FULL, high];
        if (list) list.push(crown);
        else cells.set(key, [crown]);
      }
    },
    distance(x, y, z, far) {
      let nearest = Math.min(far, CELL);
      if (!cells.size) return far;
      const i = Math.floor(x / CELL),
        j = Math.floor(z / CELL);
      for (let di = -1; di <= 1; di++)
        for (let dj = -1; dj <= 1; dj++) {
          const list = cells.get(cellKey(i + di, j + dj));
          if (!list) continue;
          for (let n = 0; n < list.length; n++) {
            const crown = list[n],
              level = Math.hypot(x - crown[0], z - crown[2]),
              up = y - crown[1],
              reach = Math.hypot(level, up);
            if (reach - Math.max(crown[3], crown[4]) > nearest) continue;
            // along the line from its middle: how far out the egg goes that way
            const share = Math.hypot(level / crown[3], up / crown[4]);
            nearest = Math.min(nearest, share > 0 ? reach - reach / share : -Math.min(crown[3], crown[4]));
          }
        }
      return nearest >= CELL ? far : nearest;
    },
  };
}

/**
 * The crowns of trees of one form, for `add`.
 *
 * @param {{ boundingBox: ?{ min: object, max: object }, computeBoundingBox: () => void }} form The form's geometry, its foot at the origin.
 * @param {readonly { x: number, y: number, z: number, grown?: number }[]} trees Where they stand, and how many times as large as the form each is.
 * @returns {{ x: number, y: number, z: number, tall: number, wide: number }[]}
 */
export function crownsOf(form, trees) {
  if (!form.boundingBox) form.computeBoundingBox();
  const { min, max } = form.boundingBox,
    wide = (max.x - min.x + max.z - min.z) / 2;
  return trees.map(({ x, y, z, grown = 1 }) => ({ x, y, z, tall: max.y * grown, wide: wide * grown }));
}
