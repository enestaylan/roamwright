/**
 * Long hair over what their wearer has on: a near head is made without a body (crowd-head.js), so its hair would hang
 * through a collar, a roll neck or a scarf. Here every point of it that is within the clothes, or as good as on them, goes out to lie on
 * the outermost of them.
 *
 * @level part
 * @module
 */
import { sstep } from '../../math/numbers/scalar.js';
import { STRAND } from './hair-ribbon.js';

const CELL = 0.02, // metres: how fine the clothes are sorted
  BESIDE = 0.02, // how near the line outward from a point the cloth lies that is over it
  OFF = 0.006, // how far off the cloth hair lies
  MOST = 0.075, // the farthest a point goes
  HIGHEST = 1.625, // metres: hair above that hangs clear of any collar
  LOWEST = 1.1,
  MIDDLE = -0.012, // the middle of the neck lies so far before the body's
  SHOULDER = { from: 1.5, to: 1.41, half: 0.12, up: 0.045 }, // between which heights the neck passes into the shoulders, how broad their ridge is to either side, and how much hair is held up by it
  // What lies lower down moves the hair above it too, by a share, so that a lock bends out over an edge and does not break there.
  AHEAD = [
    [0, 1],
    [0.018, 0.9],
    [0.036, 0.66],
    [0.054, 0.36],
    [0.072, 0.14],
  ];

const keyOf = (x, y, z) => ((x + 64) * 128 + (y + 64)) * 128 + (z + 64);
const cellOf = v => Math.floor(v / CELL);

// Which way is out of the clothes at a place: away from the neck's middle, and lower down up off the shoulders' ridge.
function outward(x, y, z, way) {
  const down = sstep(SHOULDER.from, SHOULDER.to, y),
    ridge = SHOULDER.half * down;
  way[0] = x - Math.max(-ridge, Math.min(ridge, x));
  way[1] = SHOULDER.up * down;
  way[2] = z - MIDDLE;
  const long = Math.hypot(way[0], way[1], way[2]) || 1;
  way[0] /= long;
  way[1] /= long;
  way[2] /= long;
}

/**
 * Sorts what somebody wears about the neck and shoulders, for hair to be laid on it.
 *
 * @param {{ position: ArrayLike<number>, aTag: ArrayLike<number> }} parts Their body, bald, as figure-body.js makes it.
 * @returns {(hair: { position: Float32Array, aRun: ArrayLike<number> }) => void} Moves the points of the hair that hangs out onto it. A beard
 *   and short hair stay as they grew: a scarf is wound over them.
 */
export function overCloth({ position, aTag }) {
  const cells = new Map(),
    way = [0, 0, 0];
  for (let i = 0; i < position.length; i += 3) {
    const [x, y, z] = [position[i], position[i + 1], position[i + 2]];
    if (y < LOWEST - MOST || y > HIGHEST + CELL || aTag[i / 3] >= 0) continue; // (cloth has a tag below 0)
    const key = keyOf(cellOf(x), cellOf(y), cellOf(z)),
      cell = cells.get(key);
    if (cell) cell.push(x, y, z);
    else cells.set(key, [x, y, z]);
  }

  // How far out of a place, the way `way`, the outermost cloth over it is.
  function reachFrom(x, y, z) {
    let far = -OFF;
    const seen = new Set();
    for (let step = 0; step <= MOST; step += CELL * 0.7) {
      const [a, b, c] = [cellOf(x + way[0] * step), cellOf(y + way[1] * step), cellOf(z + way[2] * step)];
      for (let i = a - 1; i <= a + 1; i++)
        for (let j = b - 1; j <= b + 1; j++)
          for (let k = c - 1; k <= c + 1; k++) {
            const key = keyOf(i, j, k),
              cell = cells.get(key);
            if (!cell || seen.has(key)) continue;
            seen.add(key);
            for (let q = 0; q < cell.length; q += 3) {
              const [dx, dy, dz] = [cell[q] - x, cell[q + 1] - y, cell[q + 2] - z],
                out = dx * way[0] + dy * way[1] + dz * way[2];
              if (out > far && out < MOST && dx * dx + dy * dy + dz * dz - out * out < BESIDE * BESIDE) far = out;
            }
          }
    }
    return far + OFF;
  }

  return ({ position: points, aRun }) => {
    for (let i = 0; i < points.length; i += 3) {
      if (aRun[(i / 3) * 4 + 3] !== STRAND.heavy) continue;
      const [x, y, z] = [points[i], points[i + 1], points[i + 2]];
      if (y > HIGHEST || y < LOWEST) continue;
      outward(x, y, z, way);
      let push = 0;
      for (const [lower, share] of AHEAD) push = Math.max(push, share * reachFrom(x, y - lower, z));
      for (let k = 0; k < 3; k++) points[i + k] += way[k] * push;
    }
  };
}
