/**
 * What `geometry/plants/plant-creeper.js` grows, each a row of numbers. A world adds its own beside them. Worker-safe.
 *
 * ```js
 * const kinds = Object.keys(CREEPERS);
 * ```
 *
 * @level whole
 * @need ivy, bindweed or beans, or a climbing plant of my own
 * @module
 */

/**
 * The kinds, by name; metres and sRGB colours. Leaf sizes lie within the ranges C. A. Stace's New Flora of the British Isles gives for ivy,
 * hedge bindweed, runner bean and grape-vine; set down from memory, not from a copy at hand. How they are trained is an estimate.
 * - `form`: `wall`, `hang`, `twine` or `stake`; `over`: [half its breadth, its height]; `sway`: beside a blade of grass;
 * - `stems`, `girth` (a half-width), `wood`: their colour; `forks`: the chance of a side shoot at each leaf, `shoot` its most leaves;
 * - `leaf`: [length, half-width]; `notch`: how deep it is cut into three points, or `leaflets`: that it is three; `leaves`: the most
 *   there are; `gap` or `perTurn`: how close they stand along a stem; `reach`: how far its stalk holds a leaf off; `greens`.
 */
export const CREEPERS = Object.freeze({
  ivy: Object.freeze({
    form: 'wall',
    over: Object.freeze([0.85, 2.7]),
    sway: 0.12,
    stems: 6,
    girth: 0.006,
    wood: 0x6b5a48,
    forks: 0.22,
    shoot: 15,
    leaf: Object.freeze([0.1, 0.062]),
    notch: 0.42,
    leaves: 640,
    reach: 0.085,
    greens: Object.freeze([0x3f5a30, 0x4a6637, 0x365029, 0x5d7540, 0x66743f]),
  }),
  /** What spills from a roof's edge, a basket or a tall pot. */
  trailer: Object.freeze({
    form: 'hang',
    over: Object.freeze([0.55, 1.5]),
    sway: 0.3,
    stems: 17,
    girth: 0.0022,
    wood: 0x6d6a40,
    leaf: Object.freeze([0.066, 0.025]),
    gap: 0.042,
    greens: Object.freeze([0x56743a, 0x638344, 0x4a6733, 0x76894a]),
  }),
  /** Old ivy that has come over a wall's top from the bed behind it and hangs down its face in ropes. */
  hangingIvy: Object.freeze({
    form: 'hang',
    over: Object.freeze([0.8, 2.5]),
    sway: 0.16,
    stems: 34,
    girth: 0.005,
    wood: 0x6b5a48,
    leaf: Object.freeze([0.12, 0.077]),
    notch: 0.42,
    gap: 0.054,
    greens: Object.freeze([0x3f5a30, 0x4a6637, 0x365029, 0x56703b, 0x6a7a42]),
  }),
  /** Round a post some hand across that stands there already (`about`: its half-thickness). */
  bindweed: Object.freeze({
    form: 'twine',
    over: Object.freeze([0.2, 2.2]),
    sway: 0.15,
    about: 0.09,
    stems: 4,
    girth: 0.0028,
    wood: 0x6a6a3c,
    pitch: 0.7,
    perTurn: 15,
    leaf: Object.freeze([0.11, 0.05]),
    reach: 0.09,
    greens: Object.freeze([0x5a7a3a, 0x688844, 0x4e6c33]),
    flowers: 7,
    flower: Object.freeze({ size: 0.045, colour: 0xece8ea, throat: 0xd8c8d8 }),
  }),
  /** Beans on their own pole. */
  bean: Object.freeze({
    form: 'twine',
    over: Object.freeze([0.2, 1.75]),
    sway: 0.14,
    pole: Object.freeze({ radius: 0.012, colour: 0x8a7656 }),
    stems: 3,
    girth: 0.0026,
    wood: 0x6f7a40,
    pitch: 0.5,
    perTurn: 11,
    leaf: Object.freeze([0.125, 0.056]),
    leaflets: true,
    reach: 0.13,
    greens: Object.freeze([0x5b7c38, 0x6a8a42, 0x4f6d33]),
    flowers: 7,
    flower: Object.freeze({ size: 0.013, colour: 0xc8432e, throat: 0xa83a2a }),
    pods: Object.freeze({ count: 9, long: 0.16, colour: 0x6d8a48 }),
  }),
  grapevine: Object.freeze({
    form: 'stake',
    over: Object.freeze([0.55, 1.5]),
    sway: 0.16,
    stems: 11,
    girth: 0.026,
    wood: 0x5f4d3c,
    cane: 0x7f7a42,
    stake: 0x8b8070,
    leaf: Object.freeze([0.115, 0.062]),
    notch: 0.34,
    gap: 0.062,
    reach: 0.085,
    greens: Object.freeze([0x5f7d38, 0x6e8c42, 0x547033, 0x84904a]),
    fruit: Object.freeze({ bunches: 6, long: 0.15, berry: 0.0085, berries: 34, colours: Object.freeze([0x3a2a48, 0x4a3252, 0x57405c]) }),
  }),
});
