/**
 * Repeatable random streams and coordinate hashes for procedural placement.
 *
 * ```js
 * const random = mulberry32(7);
 * random(); // from 0 to 1; the next call gives the next number, and seed 7 always the same run
 * ```
 *
 * @level matter
 * @need chance that falls the same way on every visit
 * @module
 */

/**
 * Create a repeatable stream of numbers in [0, 1). Save `next.state()` and pass
 * it to a new generator to resume at the next draw, including in a worker.
 * @param {number} state - Integer seed or a previously saved generator state.
 */
function mulberry32(state) {
  const next = function () {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let mixedState = Math.imul(state ^ (state >>> 15), 1 | state);
    mixedState = (mixedState + Math.imul(mixedState ^ (mixedState >>> 7), 61 | mixedState)) ^ mixedState;
    return ((mixedState ^ (mixedState >>> 14)) >>> 0) / 4294967296;
  };
  next.state = () => state;
  return next;
}
/**
 * Pick one item using the supplied random generator.
 *
 * @param {() => number} random Gives the next number from 0 to 1 (`mulberry32`).
 * @param {ArrayLike<any>} items What to pick from; each is as likely as another.
 * @returns {any} One of the items, or undefined of an empty list.
 */
const pickR = (random, items) => items[(random() * items.length) | 0];
/**
 * Draws between two numbers from one stream.
 *
 * @param {() => number} random Gives the next number from 0 to 1 (`mulberry32`).
 * @returns {(from: number, to: number) => number} The next number from `from` up to `to`.
 */
const drawsBetween = random => (from, to) => from + random() * (to - from);
/**
 * A seed for something that has a chance of its own, for one number of a stream.
 *
 * @param {() => number} random The stream, in [0, 1).
 * @returns {number} A whole number from 1 up.
 */
const seedFrom = random => 1 + ((random() * 1e6) | 0);
export { drawsBetween, mulberry32, pickR, seedFrom };

/**
 * Return a repeatable hash in [0, 1) for integer X/Z grid coordinates and a per-sample seed.
 *
 * @param {number} [worldSeed=0] Another seed gives another world of numbers.
 * @returns {(ix: number, iz: number, seed: number) => number} The hash. Unlike a generator it keeps no state, so places can be asked
 *   for in any order and by any worker.
 */
export function createHash(worldSeed = 0) {
  // A random number in 0..1 fixed by two integers and a seed.
  function hash2(ix, iz, seed) {
    let hash = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed + worldSeed, 1442695041)) | 0;
    hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
    hash ^= hash >>> 16;
    return (hash >>> 0) / 4294967296;
  }
  return hash2;
}

const hashParts = createHash();
const FRACTION_STEPS = 65536;

/**
 * Hash a finite scalar by its integer part and its fractional part in 1/65536-unit steps.
 * Neighbouring samples have independent values, including fractional samples within one unit.
 * @param {number} value Sample coordinate, with an integer part in the signed 32-bit range.
 * @param {number} [seed=0] Integer salt for an independent series at the same coordinates.
 * @returns {number} A repeatable value in [0, 1).
 */
export function hashNumber(value, seed = 0) {
  const whole = Math.floor(value);
  return hashParts(whole, Math.floor((value - whole) * FRACTION_STEPS), seed);
}

/**
 * A number from 0 to 1 that two others always give: the fraction of a steep sine, the hash shaders use.
 *
 * @param {number} a
 * @param {number} b
 * @returns {number}
 */
export function sineHash(a, b) {
  const steep = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return steep - Math.floor(steep);
}

/**
 * The seed a text always gives (FNV-1a, 32 bits), the same whatever is made before it.
 *
 * @param {string} text
 * @returns {number} An unsigned 32-bit integer.
 */
export function seedOfText(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return hash >>> 0;
}

/**
 * {@link sineHash} of three numbers.
 *
 * @param {number} a
 * @param {number} b
 * @param {number} c
 * @returns {number} From 0 to 1, the same for the same three.
 */
export function sineHashOfThree(a, b, c) {
  const steep = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453123;
  return steep - Math.floor(steep);
}

/**
 * One of several things, each as often as it is told.
 *
 * @param {Record<string, number>} often By name, against the others. @param {number} chance 0 to 1.
 * @returns {string} Its name; '' where there are none.
 */
export function drawnOf(often, chance) {
  const rows = Object.entries(often);
  let left = chance * rows.reduce((sum, [, weight]) => sum + weight, 0);
  return (rows.find(([, weight]) => (left -= weight) <= 0) ?? rows[0] ?? [''])[0];
}
