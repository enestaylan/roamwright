/**
 * A thing that is costly to work out and large to hold, for as long as somebody goes on asking for it: jobs that come one after another share it, and a while after the last of them it is
 * let go. It is worked out again for whoever asks later.
 *
 * ```js
 * const sheet = heldWhileAsked(() => new Float32Array(1 << 20));
 * sheet().length; // worked out
 * sheet().length; // there still
 * ```
 *
 * @level matter
 * @need a worker that does not hold for good what a few jobs needed once
 * @module
 */
const HELD = 10000; // milliseconds after the last who asked

/**
 * @template T
 * @param {() => T} make Works it out, the same each time.
 * @param {number} [held=10000] For how many milliseconds after it was last asked for it is held.
 * @returns {() => T}
 */
export function heldWhileAsked(make, held = HELD) {
  let thing = null,
    letGo = null;
  return () => {
    clearTimeout(letGo);
    thing ??= { made: make() };
    letGo = setTimeout(() => (thing = null), held);
    letGo.unref?.(); // (outside a browser it keeps nothing awake)
    return thing.made;
  };
}
