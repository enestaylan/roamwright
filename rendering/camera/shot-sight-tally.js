/**
 * What stands in the way of whom through a shot, for shot-sight-solver.js: marked moment by moment, and answered as a film's judge
 * counts it, by how long each stretch lasts.
 *
 * @level world
 * @module
 */
import { SIGHT_LIMITS } from './shot-sight-lines.js';

/**
 * Keeps count of what was in the way of whom.
 * @param {number} count - Of the shot's moments.
 * @param {number} step - Seconds between two of them.
 * @param {number} [more=0] - By how many steps longer each stretch counts than it was seen for.
 * @returns {{ add: (k: number, target: object, obstacle: object, thin: boolean, until?: number) => void, faults: () => object[] }}
 *   `add` marks the moments from `k` up to `until`; `faults` answers those that last long enough to be seen.
 */
export function createTally(count, step, more = 0) {
  const pairs = new Map(), // by who is hidden and by what
    lines = new Map(); // by who is hidden: every rope and rail together, for they may take turns before a face
  const mark = (into, key, target, obstacle) => {
    let pair = into.get(key);
    if (!pair) into.set(key, (pair = { key, target, obstacle, marks: new Uint8Array(count) }));
    return pair.marks;
  };
  // The stretches of a pair that last long enough to be seen, as a film's judge counts them; null when none does.
  function faultOf({ key, target, obstacle, marks }) {
    let seconds = 0,
      first = -1,
      longest = 0,
      middle = 0;
    for (let k = 0; k < count; k++) {
      if (!marks[k]) continue;
      const from = k;
      let thin = true;
      for (; k < count && marks[k]; k++) if (marks[k] === 1) thin = false;
      const lasts = (k - from + more) * step;
      if (lasts < (thin ? SIGHT_LIMITS.thinSeconds : target.kind === 'aim' ? SIGHT_LIMITS.aimSeconds : 0)) continue;
      seconds += lasts;
      if (k - from > longest) {
        longest = k - from;
        middle = from + (longest >> 1);
      }
      if (first < 0) first = from;
    }
    return first < 0 ? null : { key, target, obstacle, seconds, first, middle, alone: longest === 1 && count > 1 };
  }
  return {
    add(k, target, obstacle, thin, until = k + 1) {
      mark(pairs, `${target.id}|${obstacle.id}`, target, obstacle).fill(thin ? 2 : 1, k, until);
      if (thin && obstacle.kind === 'mesh' && !obstacle.moves) mark(lines, `${target.id}|lines`, target, obstacle).fill(2, k, until);
    },
    /** Those that last long enough to be seen: `{ key, target, obstacle, seconds, first, middle, alone }`, `middle` that of its longest
     *  stretch. What several ropes hide by turns counts where none of them does by itself. */
    faults() {
      const out = [...pairs.values()].map(faultOf).filter(Boolean);
      for (const pair of lines.values()) {
        const fault = out.some(f => f.target.id === pair.target.id && f.obstacle.kind === 'mesh') ? null : faultOf(pair);
        if (fault) out.push(fault);
      }
      return out;
    },
  };
}
