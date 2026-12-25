/**
 * Names on a drawing, placed so that none covers another, nor a mark that is kept clear: each goes to the right of its mark, else to its
 * left, else under it, else it is left out. The most important is asked for first, and so always has its place.
 *
 * ```js
 * import { createLabelPlacer } from 'roamwright/runtime/graph/graph-labels.js';
 *
 * const labels = createLabelPlacer();
 * labels.begin(0, 0, 640, 360, { lineHeight: 14, apart: 4 }); // what is in view, the height of a line, and the room round each name
 * labels.keepClear(130, 60, 6); // a mark that no name may cover
 * const side = labels.place(100, 50, 6, 80); // 2: the left, as the mark stands on its right
 * if (side) console.log(labels.left, labels.top); // 10, 43
 * labels.place(104, 50, 6, 200); // 0: no side of it is free
 * ```
 *
 * @module
 * @level page
 * @need names on a drawing that never cover each other
 */

const CELL = 24; // of the grid, in pixels: a label is checked only against what lies in the cells it covers
const BUCKETS = 4096; // the cells share these, so a drawing may be of any size; a power of two
const OFF_MARKS = 1; // pixels between a label and a mark that is kept clear
const BESIDE = 4; // between a mark's rim and its label
const UNDER = 2;
const SIDES = 3; // right, left, under
const ANYWHERE = 0, // where a label may lie: in the view or not,
  WHOLE = 1, // whole in it,
  OVER_THE_EDGE = 2; // or not whole in it
const ANYHOW = Object.freeze({});

/**
 * Makes a placer. It holds its memory from one drawing to the next.
 *
 * @returns {LabelPlacer}
 */
export function createLabelPlacer() {
  return new LabelPlacer();
}

/** Places labels; {@link createLabelPlacer} makes one. */
export class LabelPlacer {
  constructor() {
    /** Where the label last placed stands: its left edge. */
    this.left = 0;
    /** Its top edge. */
    this.top = 0;
    this._view = { left: 0, top: 0, right: 0, bottom: 0 };
    this._mark = { x: 0, y: 0, radius: 0, width: 0 }; // whose label is being placed
    this._lineHeight = 0;
    this._apart = 0;
    this._buckets = new Int32Array(BUCKETS); // each one's newest entry, or -1
    this._entryBox = new Int32Array(256); // an entry: a box in a cell, and the entry before it there
    this._entryNext = new Int32Array(256);
    this._entries = 0;
    this._boxes = new Float64Array(256); // left, top, right, bottom of each
    this._isMark = new Uint8Array(64); // 1 for a box that is a mark's
    this._count = 0;
  }

  /**
   * Begins a drawing: no label stands yet.
   *
   * @param {number} left What is in view: a label goes where it is whole in it, and over its edge only where no such side is free.
   * @param {number} top
   * @param {number} right
   * @param {number} bottom
   * @param {{ lineHeight: number, apart?: number }} look `lineHeight`: the height of every label; `apart`: the pixels kept clear between two (4).
   */
  begin(left, top, right, bottom, { lineHeight, apart = 4 }) {
    Object.assign(this._view, { left, top, right, bottom });
    this._lineHeight = lineHeight;
    this._apart = apart;
    this._buckets.fill(-1);
    this._entries = 0;
    this._count = 0;
  }

  /**
   * Keeps a mark clear of the labels placed after it.
   *
   * @param {number} x Its middle across.
   * @param {number} y And down.
   * @param {number} radius Its radius.
   */
  keepClear(x, y, radius) {
    this._keep(x - radius, y - radius, x + radius, y + radius, 1);
  }

  /**
   * Finds a label's place, which is then taken.
   *
   * @param {number} x The middle of its mark across.
   * @param {number} y And down.
   * @param {number} radius The mark's radius.
   * @param {number} width The label's width, as measured.
   * @param {{ before?: number, always?: boolean }} [how] `before`: the side it had in the drawing before (0), where it stays while there is any
   *   room, so that it does not jump; `always`: even over what stands already, as what the pointer is on (false).
   * @returns {number} Its side, 1 to 3, and `left` and `top` say where; 0 when none is free.
   */
  place(x, y, radius, width, how = ANYHOW) {
    const { before = 0, always = false } = how;
    Object.assign(this._mark, { x, y, radius, width });
    if (before && this._take(before, always ? -1 : this._apart / 2, ANYWHERE)) return before;
    const apart = always ? -1 : this._apart;
    for (let side = 1; side <= SIDES; side++) if (this._take(side, apart, WHOLE)) return side;
    for (let side = 1; side <= SIDES; side++) if (this._take(side, apart, OVER_THE_EDGE)) return side;
    return 0;
  }

  // Takes a side of the mark if it lies in the view as asked and is free with so much room round it (below 0: free or not)
  _take(side, apart, asked) {
    const { x, y, radius, width } = this._mark,
      height = this._lineHeight,
      view = this._view,
      left = side === 1 ? x + radius + BESIDE : side === 2 ? x - radius - BESIDE - width : x - width / 2,
      top = side === 3 ? y + radius + UNDER : y - height / 2,
      right = left + width,
      bottom = top + height;
    if (asked !== ANYWHERE) {
      const isWhole = left >= view.left && top >= view.top && right <= view.right && bottom <= view.bottom;
      if (isWhole !== (asked === WHOLE)) return false;
    }
    if (apart >= 0 && !this._isClear(left, top, right, bottom, apart)) return false;
    this._keep(left, top, right, bottom, 0);
    this.left = left;
    this.top = top;
    return true;
  }

  _isClear(left, top, right, bottom, apart) {
    const boxes = this._boxes,
      room = Math.max(apart, OFF_MARKS), // a label in the next cell can still be nearer than this
      lastColumn = Math.floor((right + room) / CELL),
      lastRow = Math.floor((bottom + room) / CELL);
    for (let row = Math.floor((top - room) / CELL); row <= lastRow; row++)
      for (let column = Math.floor((left - room) / CELL); column <= lastColumn; column++)
        for (let entry = this._buckets[bucketOf(column, row)]; entry >= 0; entry = this._entryNext[entry]) {
          const box = this._entryBox[entry],
            at = box * 4,
            gap = this._isMark[box] ? OFF_MARKS : apart;
          if (left - gap < boxes[at + 2] && boxes[at] < right + gap && top - gap < boxes[at + 3] && boxes[at + 1] < bottom + gap)
            return false;
        }
    return true;
  }

  _keep(left, top, right, bottom, isMark) {
    const box = this._count++;
    if (box * 4 + 4 > this._boxes.length) {
      this._boxes = grown(this._boxes);
      this._isMark = grown(this._isMark);
    }
    this._isMark[box] = isMark;
    this._boxes[box * 4] = left;
    this._boxes[box * 4 + 1] = top;
    this._boxes[box * 4 + 2] = right;
    this._boxes[box * 4 + 3] = bottom;
    const lastColumn = Math.floor(right / CELL),
      lastRow = Math.floor(bottom / CELL);
    for (let row = Math.floor(top / CELL); row <= lastRow; row++)
      for (let column = Math.floor(left / CELL); column <= lastColumn; column++) {
        const entry = this._entries++,
          bucket = bucketOf(column, row);
        if (entry >= this._entryBox.length) {
          this._entryBox = grown(this._entryBox);
          this._entryNext = grown(this._entryNext);
        }
        this._entryBox[entry] = box;
        this._entryNext[entry] = this._buckets[bucket];
        this._buckets[bucket] = entry;
      }
  }
}

const bucketOf = (column, row) => (Math.imul(column, 73856093) ^ Math.imul(row, 19349663)) & (BUCKETS - 1);

// The same numbers with room for as many again
function grown(held) {
  const larger = new held.constructor(held.length * 2);
  larger.set(held);
  return larger;
}
