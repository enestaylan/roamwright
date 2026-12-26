/**
 * Periodic HUD bounding-box tracker so world-space labels, nameplates, and waypoints avoid
 * overlapping interface chrome without forcing browser layout every frame.
 *
 * ```js
 * const room = createHudRoom({ getElement: id => document.getElementById(id), rightColumn: ['minimap', 'buttons'], readEvery: 0.5 });
 * console.log(Object.keys(room)); // read again now and then, not in every frame
 * ```
 *
 * Worker-safe: DOM lookups and rectangle readers enter via parameters.
 * @level page
 * @need names over the world that keep clear of the buttons
 * @module
 */

/**
 * Creates a throttled HUD exclusion-box tracker.
 *
 * Elements are read in three ordered groups:
 * 1. `rightColumn` — boxes forming the right-hand HUD column; their union is tracked on `room.right`
 *    (`{ left, bottom }`) and counted in `room.shared`.
 * 2. `conditional` — overlay boxes included only when they hold non-empty `textContent` (such as
 *    captions or scene buttons), also counted in `room.shared`.
 * 3. `extra` — remaining HUD controls checked only by `overlapsAll` (or when passing `room.count`).
 *
 * @param {object} [options]
 * @param {(id: string) => { textContent?: string | null, getBoundingClientRect?: () => { left: number, top: number, width: number, height: number } } | null} [options.getElement]
 *   Looks up an element by id (defaults to `document.getElementById` when available).
 * @param {(el: any) => { left: number, top: number, width: number, height: number }} [options.getRect]
 *   Measures an element's box in stage/page pixels (defaults to `el.getBoundingClientRect()`).
 * @param {string[]} [options.rightColumn=[]] Element ids stacked along the right edge.
 * @param {string[]} [options.conditional=[]] Element ids kept only while `el.textContent` is non-empty.
 * @param {string[]} [options.extra=[]] Additional HUD element ids checked by `overlapsAll`.
 * @param {number} [options.readEvery=0.5] Minimum interval in seconds between layout reads.
 * @returns {{ room: { right: { left: number, bottom: number }, boxes: Float32Array, count: number, shared: number, wait: number },
 *   read: () => void, update: (dt: number) => void,
 *   overlaps: (x0: number, y0: number, x1: number, y1: number, count?: number) => boolean,
 *   overlapsAll: (x0: number, y0: number, x1: number, y1: number) => boolean }}
 */
export function createHudRoom({
  getElement = id => (typeof document !== 'undefined' ? document.getElementById(id) : null),
  getRect = el => el.getBoundingClientRect(),
  rightColumn = [],
  conditional = [],
  extra = [],
  readEvery = 0.5,
} = {}) {
  const maxBoxes = rightColumn.length + conditional.length + extra.length;
  const room = {
    right: { left: 1e9, bottom: 0 },
    boxes: new Float32Array(maxBoxes * 4),
    count: 0,
    shared: 0,
    wait: 0,
  };

  function keep(rect) {
    if (!rect || !rect.width || room.count >= maxBoxes) return;
    const offset = room.count++ * 4;
    room.boxes[offset] = rect.left;
    room.boxes[offset + 1] = rect.top;
    room.boxes[offset + 2] = rect.left + rect.width;
    room.boxes[offset + 3] = rect.top + rect.height;
  }

  function read() {
    const right = room.right;
    right.left = 1e9;
    right.bottom = 0;
    room.count = 0;
    for (let i = 0; i < rightColumn.length; i++) {
      const el = getElement(rightColumn[i]);
      if (!el) continue;
      const rect = getRect(el);
      if (!rect || !rect.width) continue;
      right.left = Math.min(right.left, rect.left);
      right.bottom = Math.max(right.bottom, rect.top + rect.height);
      keep(rect);
    }
    for (let i = 0; i < conditional.length; i++) {
      const el = getElement(conditional[i]);
      if (el && el.textContent) keep(getRect(el));
    }
    room.shared = room.count;
    for (let i = 0; i < extra.length; i++) {
      const el = getElement(extra[i]);
      if (el) keep(getRect(el));
    }
  }

  function update(dt) {
    if ((room.wait -= dt) > 0) return;
    room.wait = readEvery;
    read();
  }

  function overlaps(x0, y0, x1, y1, count = room.shared) {
    const boxes = room.boxes;
    for (let i = 0; i < count; i++) {
      const offset = i * 4;
      if (x1 > boxes[offset] && x0 < boxes[offset + 2] && y1 > boxes[offset + 1] && y0 < boxes[offset + 3]) return true;
    }
    return false;
  }

  function overlapsAll(x0, y0, x1, y1) {
    return overlaps(x0, y0, x1, y1, room.count);
  }

  return { room, read, update, overlaps, overlapsAll };
}
