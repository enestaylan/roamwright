/**
 * Shares out the room of one large buffer: each piece gets a run of its own, and the run of one that has gone is given to the next
 * that fits.
 *
 * @level matter
 * @module
 */

/**
 * Allocate contiguous buffer ranges, reusing the first gap that fits before growing.
 *
 * @param {number} [end=0] The first item that is free: what lies before it is taken already.
 */
export class BatchRuns {
  constructor(end = 0) {
    this.end = end; // the first item after the last run
    this.gaps = []; // [start, count] of let-go runs before `end`, in order
  }
  /**
   * Whether a run of that length can be claimed without growing the buffer.
   *
   * @param {number} count Items wanted.
   * @param {number} capacity Items the buffer holds.
   * @returns {boolean}
   */
  canFit(count, capacity) {
    for (let i = 0; i < this.gaps.length; i++) if (this.gaps[i][1] >= count) return true;
    return this.end + count <= capacity;
  }
  /**
   * Takes the first gap that is long enough, or the end of the buffer, which may lie past what it holds: ask {@link BatchRuns.canFit}
   * first.
   *
   * @param {number} count Items wanted.
   * @returns {number} Where the run starts.
   */
  claim(count) {
    for (let i = 0; i < this.gaps.length; i++) {
      const gap = this.gaps[i];
      if (gap[1] < count) continue;
      const start = gap[0];
      if (gap[1] === count) this.gaps.splice(i, 1);
      else this.gaps[i] = [start + count, gap[1] - count];
      return start;
    }
    const start = this.end;
    this.end += count;
    return start;
  }
  /**
   * Gives a run back. Gaps that touch become one, so that long runs fit again.
   *
   * @param {number} start Where the run started, as `claim` gave it.
   * @param {number} count Its length.
   */
  release(start, count) {
    if (start + count === this.end) {
      this.end = start;
      const last = this.gaps[this.gaps.length - 1];
      if (last && last[0] + last[1] === this.end) this.end = this.gaps.pop()[0];
      return;
    }
    let i = 0;
    while (i < this.gaps.length && this.gaps[i][0] < start) i++;
    this.gaps.splice(i, 0, [start, count]);
    for (const at of [i, i - 1]) {
      const firstGap = this.gaps[at],
        nextGap = this.gaps[at + 1];
      if (firstGap && nextGap && firstGap[0] + firstGap[1] === nextGap[0]) this.gaps.splice(at, 2, [firstGap[0], firstGap[1] + nextGap[1]]);
    }
  }
}
