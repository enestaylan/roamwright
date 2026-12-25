/**
 * How long a level of quality that missed the target is left alone before it is tried again: a load that has gone is to be forgotten
 * within the minute, and a level that truly does not hold is not to come and go before the visitor's eye.
 *
 * @level part
 * @module
 */

const WITH_ROOM_MS = 5000, // after a first miss, where the frames show room
  SEVERAL_MS = 30000, // after several, and after any number once the load is seen to have gone
  // … and by the count of misses otherwise: up to so many, so long. A load that comes and goes is thus followed ever more seldom.
  WAITS = [
    { misses: 1, ms: 15000 },
    { misses: 9, ms: SEVERAL_MS },
    { misses: 11, ms: 180000 },
    { misses: Infinity, ms: 600000 },
  ],
  HELD_WAIT_MS = 180000, // and never longer for a level that has held on this page: the load that took it may go
  IN_VAIN = 2, // a try that never held a moment counts so many misses
  NEVER_HELD = 8; // and a level that has not held on this page stands so many misses further from the start

/**
 * One count of misses for a page, and what follows from it.
 *
 * ```js
 * const patience = createQualityPatience();
 * patience.missed(3, { inVain: true }); // the fourth level was tried and did not hold
 * patience.waits({ hasHeld: true }); // 30000: so long after the last late frame may it be tried again
 * patience.stood(3); // it has held for a minute since: forgotten
 * ```
 *
 * @returns {{ missed: (level: number, how?: { inVain?: boolean }) => void, stood: (level: number) => void, isFirst: () => boolean,
 *   waits: (to: { hasHeld?: boolean, hasRoom?: boolean, hasEased?: boolean }) => number }} `missed`: a level (its place from the lowest) lost the target; the steps
 *   further down that one load makes are no misses of their own. `stood`: a level has held for long, which forgets the misses of it and of those below it, never of one
 *   above. `isFirst`: nothing or one thing alone was missed. `waits`: the milliseconds after the last late frame before a higher level is tried: one that `hasHeld`
 *   on this page, for which the frames show room (`hasRoom`), or where the level in use costs clearly less than when the other was missed (`hasEased`).
 */
export function createQualityPatience() {
  let misses = 0,
    highest = -1; // the highest level that has missed
  return {
    missed(level, { inVain = false } = {}) {
      misses += inVain ? IN_VAIN : 1;
      highest = Math.max(highest, level);
    },
    stood(level) {
      if (level < highest) return;
      misses = 0;
      highest = -1;
    },
    isFirst: () => misses <= 1,
    waits({ hasHeld = false, hasRoom = false, hasEased = false }) {
      if (misses === 0) return 0;
      if (misses === 1 && hasRoom) return WITH_ROOM_MS;
      const count = misses + (hasHeld || hasRoom ? 0 : NEVER_HELD);
      const { ms } = WAITS.find(wait => count <= wait.misses);
      return Math.min(ms, hasEased ? SEVERAL_MS : hasHeld ? HELD_WAIT_MS : Infinity);
    },
  };
}
