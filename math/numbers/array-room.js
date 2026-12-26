/**
 * Typed arrays that grow and end without waiting for the collector. An array that outgrew its room, or whose work is over, stays in
 * memory until the browser next collects, and a browser counts such arrays late: a builder that doubles its room holds two and three
 * times what it needs, and a phone ends a page for it. These hand the memory back at once.
 *
 * ```js
 * let heights = new Float32Array(1024);
 * heights = roomier(heights, 4096); // the numbers carried over; the old array is empty now
 * letGo(heights);
 * ```
 *
 * @level matter
 * @need arrays that never stand twice in memory
 * @module
 */

// Whether `array` is all there is of its buffer, so that nobody else's numbers go with it. An empty one may be shared by many.
const isWhole = ({ buffer, byteLength }) => byteLength > 0 && buffer instanceof ArrayBuffer && buffer.byteLength === byteLength;

/**
 * The numbers of `array` in one with room for `room` of them, the rest nought. `array` is let go of at once where it has its buffer to
 * itself: neither it nor a view of it may be read afterwards.
 *
 * @template {ArrayBufferView & { length: number }} T
 * @param {T} array
 * @param {number} room How many numbers the new one holds; fewer than before cuts the end off.
 * @returns {T}
 */
export function roomier(array, room) {
  if (isWhole(array)) return new array.constructor(array.buffer.transfer(room * array.BYTES_PER_ELEMENT));
  const grown = new array.constructor(room);
  grown.set(array.subarray(0, room));
  return grown;
}

/**
 * Hands the memory of arrays back at once instead of at the next collection. Each is empty afterwards, and so is every view of it: only
 * for the one who made them and gave them to nobody. A part of a larger buffer is left alone.
 *
 * @param {...(ArrayBufferView | null | undefined)} arrays
 */
export function letGo(...arrays) {
  for (const array of arrays) if (array && isWhole(array)) array.buffer.transfer(0);
}
