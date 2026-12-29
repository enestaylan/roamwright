/**
 * The shapes of the ears of dogs, wolves, foxes and their kin, breed by breed.
 *
 * ```js
 * const breed = { like: 'hound', ear: { ...CANINE_EARS.jackal } }; // a hound that hears like a jackal
 * ```
 *
 * @level part
 * @need pricked, hanging or folded ears for a breed of dog of my own
 * @module
 */

/**
 * Cupped ear-shell parameter rows for each canid kind (passed to `earShell` in `geometry/animals/animal-ear.js`).
 * Linear sizes are in head-size units; `at` is `[x/wide, y/size, z/size]` on the skull; `tip` is tip
 * roundness (0 pointed to 1 broad rounded lobe); `fold` is the fraction of height where the blade bends
 * forward (1 = upright) by `bend` radians; `fur` is inner ear furring (0..1). A breed whose ears are smaller or larger than its
 * row's says so with `size`, a share of the row's height and width: `{ ...CANINE_EARS.streetDog, size: 0.88 }`.
 */
const CANINE_EARS = {
  // Wolf: upright, broad at the base, compact rounded tips, deeply cupped and furred pale inside, seated high and wide.
  wolf: {
    width: 0.112,
    height: 0.11,
    cup: 0.24,
    tip: 0.8,
    fold: 1,
    bend: 0,
    lean: 0.09,
    tilt: 0.05,
    slope: 0.22,
    thick: 0.017,
    fur: 0.9,
    up: [0.3, 0.95, -0.02],
    front: [0.34, 0.05, 0.94],
    at: [0.054, 0.044, 0.066],
  },
  // Red fox: tall pointed triangles set close on the crown, dark behind, the cup full of long pale hair.
  redFox: {
    width: 0.112,
    height: 0.138,
    cup: 0.28,
    tip: 0.34,
    fold: 1,
    bend: 0,
    lean: 0.05,
    tilt: 0.05,
    slope: 0.22,
    thick: 0.013,
    fur: 0.9,
    up: [0.24, 0.96, -0.05],
    front: [0.32, 0.08, 0.94],
    at: [0.056, 0.047, 0.064],
  },
  // Jackal: tall, pointed, upright acoustic cups seated high on the narrow skull.
  jackal: {
    width: 0.112,
    height: 0.15,
    cup: 0.3,
    tip: 0.16,
    fold: 1,
    bend: 0,
    lean: 0.03,
    tilt: 0.05,
    slope: 0.22,
    thick: 0.013,
    fur: 0.45,
    up: [0.26, 0.95, -0.08],
    front: [0.28, 0.1, 0.95],
    at: [0.06, 0.048, 0.063],
  },
  // Street / pariah dog: medium semi-erect ears with the upper third tipped forward, seated lower than a wolf's.
  streetDog: {
    width: 0.108,
    height: 0.124,
    cup: 0.26,
    tip: 0.48,
    fold: 0.55,
    bend: 1.35,
    lean: 0.05,
    tilt: 0.05,
    slope: 0.26,
    thick: 0.013,
    fur: 0.25,
    up: [0.3, 0.93, -0.1],
    front: [0.36, 0.12, 0.92],
    at: [0.056, 0.036, 0.063],
  },
  // Herding / cattle dog: medium-broad ears folded forward, seated low and wide on the broad skull.
  mastiff: {
    width: 0.114,
    height: 0.124,
    cup: 0.25,
    tip: 0.58,
    fold: 0.48,
    bend: 1.95,
    lean: 0.05,
    tilt: 0.04,
    slope: 0.24,
    thick: 0.016,
    fur: 0.22,
    up: [0.36, 0.91, -0.08],
    front: [0.4, 0.1, 0.91],
    at: [0.06, 0.034, 0.067],
  },
  // Ratter / small terrier: V-shaped button ears rising cleanly then folded forward at the tip.
  terrier: {
    width: 0.1,
    height: 0.118,
    cup: 0.24,
    tip: 0.48,
    fold: 0.45,
    bend: 2.18,
    lean: 0.04,
    tilt: 0.04,
    slope: 0.24,
    thick: 0.012,
    fur: 0.2,
    up: [0.34, 0.92, -0.06],
    front: [0.38, 0.1, 0.92],
    at: [0.062, 0.046, 0.064],
  },
  // Scent hound: a broad lobe draped along the cheek.
  hound: {
    width: 0.142,
    height: 0.205,
    cup: 0.36,
    point: 0,
    tip: 0.86,
    root: 0.42,
    fold: 1,
    bend: 0,
    lean: 0.1,
    tilt: 0,
    slope: 0,
    thick: 0.016,
    fur: 0.08,
    up: [0.19, -0.98, 0.06],
    front: [-0.83, -0.1, 0.55],
    at: [0.086, 0.048, 0.072],
  },
  // Lapdog: long rounded hanging ears (`point: 0` leaf root) draping smoothly beside the cheeks, cup facing inward.
  lapdog: {
    width: 0.108,
    height: 0.18,
    cup: 0.2,
    point: 0,
    tip: 0.85,
    fold: 1,
    bend: 0,
    lean: -0.1,
    tilt: 0,
    slope: 0,
    thick: 0.015,
    fur: 0.15,
    up: [0.26, -0.95, 0.16],
    front: [-0.88, -0.18, 0.44],
    at: [0.068, 0.042, 0.052],
  },
  // Hyena: a broad round upright ear, set wide, furred inside.
  hyena: {
    width: 0.118,
    height: 0.108,
    cup: 0.26,
    tip: 1,
    fold: 1,
    bend: 0,
    lean: 0.05,
    tilt: 0.05,
    slope: 0.2,
    thick: 0.016,
    fur: 0.6,
    up: [0.4, 0.9, -0.02],
    front: [0.4, 0.05, 0.92],
    at: [0.058, 0.04, 0.062],
  },
  // Heavy semi-erect hound ear with its upper half tipped forward.
  half: {
    width: 0.112,
    height: 0.118,
    cup: 0.28,
    tip: 0.48,
    fold: 0.54,
    bend: 1.55,
    lean: 0.05,
    tilt: 0.05,
    slope: 0.26,
    thick: 0.018,
    fur: 0.35,
    up: [0.36, 0.93, -0.08],
    front: [0.34, 0.12, 0.93],
    at: [0.06, 0.036, 0.062],
  },
};

export { CANINE_EARS };
