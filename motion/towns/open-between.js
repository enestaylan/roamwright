/**
 * Whether one can step from one place to another straight on, looked at all the way and not only where one comes to stand: a net, a rail or a pane between the two bars it, however thin.
 *
 * ```js
 * const net = createPrismField([{ points: [[2, -3], [2, 3], [2.02, 3], [2.02, -3]], y0: 0, y1: 2 }]),
 *   isFree = (x, z) => net.clear(x, z, 0, 0.1);
 * isOpenBetween({ x: 1, z: 0 }, { x: 3, z: 0 }, isFree); // false, though there is room at both
 * ```
 *
 * @level part
 * @need somebody who is moved or steps aside and must not come out behind a thin wall
 * @module
 */
import { lerp } from '../../math/numbers/scalar.js';

const FELT = 0.05, // metres between two places looked at
  STEP = 0.25, // and between two of a net laid over the ground, to find what can be walked to
  AROUND = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]]; // prettier-ignore

/**
 * Whoever stands in something may come out of it.
 *
 * @param {{ x: number, z: number }} from Metres.
 * @param {{ x: number, z: number }} to
 * @param {(x: number, z: number) => boolean} isFree Whether there is room at a place, with some centimetres to each side.
 * @returns {boolean}
 */
export function isOpenBetween(from, to, isFree) {
  const many = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / FELT));
  let isOut = false;
  for (let n = 0; n <= many; n++) {
    const isClear = isFree(lerp(from.x, to.x, n / many), lerp(from.z, to.z, n / many));
    if (isOut && !isClear) return false;
    isOut ||= isClear;
  }
  return true;
}

/**
 * What can be walked to from a place, round what stands there: past the end of a rail, but not behind a net whose end is farther off than `far`. Whoever stands in something may come out of it.
 *
 * @param {{ x: number, z: number }} from Metres.
 * @param {number} far How many metres one walks at most.
 * @param {(x: number, z: number) => boolean} isFree As for {@link isOpenBetween}.
 * @returns {(to: { x: number, z: number }) => boolean} Whether a place is among it. The ground is looked over at the first that does not lie open straight ahead.
 */
export function walkedTo(from, far, isFree) {
  let walked = null;
  const placeOf = (i, k) => ({ x: from.x + i * STEP, z: from.z + k * STEP });
  function lookOver() {
    const first = { i: 0, k: 0, long: 0 },
      next = [first];
    walked = new Map([['0,0', first]]);
    for (const here of next)
      for (const [di, dk] of AROUND) {
        const [i, k] = [here.i + di, here.k + dk],
          key = `${i},${k}`,
          long = here.long + Math.hypot(di, dk) * STEP,
          known = walked.get(key);
        if (long > far || known?.long <= long + 1e-9 || !isOpenBetween(placeOf(here.i, here.k), placeOf(i, k), isFree)) continue;
        const found = { i, k, long };
        walked.set(key, found);
        next.push(found);
      }
  }
  return to => {
    if (isOpenBetween(from, to, isFree)) return true;
    if (!walked) lookOver();
    const [i, k] = [Math.round((to.x - from.x) / STEP), Math.round((to.z - from.z) / STEP)];
    return [[0, 0], ...AROUND].some(([di, dk]) => walked.has(`${i + di},${k + dk}`) && isOpenBetween(placeOf(i + di, k + dk), to, isFree));
  };
}
