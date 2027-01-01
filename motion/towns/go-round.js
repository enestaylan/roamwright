/**
 * The way round what stands across somebody's line: a counter, a table, a flower box. They leave their line before it, keep to its side with their shoulder, and take the line up again behind it.
 *
 * ```js
 * const counter = createPrismField([{ points: [[2, -1], [2, 1], [3, 1], [3, -1]], y0: 0, y1: 1.1 }]),
 *   isClear = (x, z) => counter.clear(x, z, 0, 0.16),
 *   way = { x: [0, 6], y: [0, 0], z: [0, 0], at: [0, 6] };
 * const round = wayRound({ way, gone: 1.7, x: 1.7, z: 0, isClear });
 * round.gone > 3; // true: where their line is free again, metres along it
 * round.points.length > 1; // true: the corners they walk by
 * ```
 *
 * @level place
 * @need somebody walks round a thing that stands across their way
 * @module
 */
import { footPlace } from './pavement-ways.js';

const STEP = 0.2, // metres between two places looked at
  FAR = 7, // how far along their line its free end may lie
  WIDE = 5, // and how far aside of it they go
  BACK = 0.4, // how far on along it they come back to a line that is free itself
  LEDGE = 0.45, // metres of height between two places looked at that are no stair but an edge
  AROUND = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]]; // prettier-ignore

/**
 * @param {object} o
 * @param {{ x: number[], y: number[], z: number[], at: number[] }} o.way Their line, as `createFootLayer` lays it.
 * @param {number} o.gone Metres they have gone along it.
 * @param {number} o.x Where they are.
 * @param {number} o.z
 * @param {(x: number, z: number) => boolean} o.isClear Whether one can stand at a place.
 * @param {(x: number, z: number) => number} [o.heightAt] The height one walks at there, metres: nobody is led over the edge of a floor, down from it or up on to it. Level if not given.
 * @returns {{ gone: number, points: number[][] } | null} The places `[x, z]` to walk by, the last one on their line again, `gone` metres along it; null where there is no way round nearby, or where nothing stands between them and a line that is free.
 */
export function wayRound({ way, gone, x, z, isClear, heightAt = () => 0 }) {
  const place = { x: 0, y: 0, z: 0 },
    whole = way.at.at(-1) ?? 0;
  let end = gone + STEP,
    isBlocked = false;
  for (; end < Math.min(whole, gone + FAR); end += STEP) {
    footPlace(way, end, place);
    const isFree = isClear(place.x, place.z);
    if (isFree && isBlocked) break;
    isBlocked ||= !isFree;
  }
  const isStep = (from, to) => Math.abs(heightAt(...to) - heightAt(...from)) < LEDGE;
  // their line is free, and the thing stands between it and them: a corner cut too short leaves them beside a flight of steps, say
  if (!isBlocked) end = gone + BACK;
  footPlace(way, Math.min(end, whole), place);
  if (!isClear(place.x, place.z) || (!isBlocked && isOpen([x, z], [place.x, place.z], isClear, isStep))) return null;
  const points = search([x, z], [place.x, place.z], isClear, isStep);
  return points && { gone: Math.min(end, whole), points };
}

// The nearest way over a fine net of places, nearest to the end first.
function search([x, z], [toX, toZ], isClear, isStep) {
  const most = Math.ceil((WIDE + Math.hypot(toX - x, toZ - z)) / STEP),
    left = (i, k) => Math.hypot(toX - x - i * STEP, toZ - z - k * STEP),
    seen = new Map([['0,0', { i: 0, k: 0, long: 0, from: null }]]),
    open = [seen.get('0,0')];
  while (open.length) {
    let best = 0;
    for (let n = 1; n < open.length; n++) if (open[n].whole < open[best].whole) best = n;
    const [here] = open.splice(best, 1);
    // The samples can straddle a thin barrier. Check every edge, including the last short one back to the line.
    const from = [x + here.i * STEP, z + here.k * STEP];
    if (left(here.i, here.k) < STEP && isOpen(from, [toX, toZ], isClear, isStep))
      return straightened(here, [x, z], [toX, toZ], isClear, isStep);
    here.isDone = true;
    for (const [di, dk] of AROUND) {
      const [i, k] = [here.i + di, here.k + dk],
        key = `${i},${k}`,
        long = here.long + Math.hypot(di, dk) * STEP,
        known = seen.get(key);
      if (known ? known.isDone || known.long <= long : Math.max(Math.abs(i), Math.abs(k)) > most || !isClear(x + i * STEP, z + k * STEP))
        continue;
      const to = [x + i * STEP, z + k * STEP];
      if (!isStep(from, to) || !isOpen(from, to, isClear, isStep)) continue;
      const next = known ?? { i, k };
      Object.assign(next, { long, whole: long + left(i, k), from: here });
      if (!known) {
        seen.set(key, next);
        open.push(next);
      }
    }
  }
  return null;
}

// Only its corners, from which one sees the next.
function straightened(last, [x, z], end, isClear, isStep) {
  const all = [end];
  for (let at = last; at.from; at = at.from) all.unshift([x + at.i * STEP, z + at.k * STEP]);
  const points = [];
  let from = [x, z];
  while (all.length) {
    let n = all.length - 1;
    while (n > 0 && !isOpen(from, all[n], isClear, isStep)) n--;
    from = all[n];
    points.push(from);
    all.splice(0, n + 1);
  }
  return points;
}

function isOpen([ax, az], [bx, bz], isClear, isStep) {
  const parts = Math.ceil(Math.hypot(bx - ax, bz - az) / (STEP / 2));
  let last = [ax, az];
  for (let n = 1; n <= parts; n++) {
    const next = [ax + ((bx - ax) * n) / parts, az + ((bz - az) * n) / parts];
    if ((n < parts && !isClear(...next)) || !isStep(last, next)) return false;
    last = next;
  }
  return true;
}
