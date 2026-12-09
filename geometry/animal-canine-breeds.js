import { clamp, sstep } from '../math/scalar.js';
import { mulberry32 } from '../math/random.js';
import { NO_ANIMAL_OPTIONS, presetOf } from './animal-options.js';
import { C } from './primitives.js';

// ════════════════════════════════════════════════════════════════════════
//  The kinds of canine, as numbers on one skeleton (animal-canine-body.js), and the colours of a coat.
//  A look names its breed (`breed`); everything a breed sets, a look may set again for one animal (a lean one, a heavy one).
//  Lengths are in withers heights. leg: the elbow's height (the rest is chest); depth, girth: the ribcage; tuck: how far the
//  belly is drawn up; bone: the limbs' thickness; long: the body's length; neck: [length, thickness, carriage, 0 level to 1
//  upright]; head: its size; muzzle: its length; stop: the step from brow to muzzle; skull: its breadth; jowl: hanging lips;
//  ear: ['prick' | 'half' | 'fold' | 'drop' | 'round', size]; tail: [length, carriage, brush]; fur: the coat's length; ruff:
//  the mane round the neck; fang: the canines; hock: the hock's height against the elbow's; hump: the shoulders raised over the
//  withers; croup: the hips raised over a dog's (a cat's back rises to its rump). Colours: saddle (a darker back),
//  pale (a lighter belly, throat and inner leg), mask (a dark muzzle), socks (dark feet), mottle (blotches of the second
//  colour), grizzle (a muzzle flecked with grey), mange (bare patches), scars.
// ════════════════════════════════════════════════════════════════════════
/**
 * Cupped ear-shell parameter rows for each canid kind (passed to `earShell` in `geometry/animal-ear.js`).
 * Linear sizes are in head-size units; `at` is `[x/wide, y/size, z/size]` on the skull; `tip` is tip
 * roundness (0 pointed to 1 broad rounded lobe); `fold` is the fraction of height where the blade bends
 * forward (1 = upright) by `bend` radians; `fur` is inner ear furring (0..1).
 */
export const CANINE_EARS = {
  // Wolf: upright, broad at the base, compact rounded tips, deeply cupped and furred pale inside, seated high and wide.
  wolf: {
    width: 0.12,
    height: 0.132,
    cup: 0.28,
    tip: 0.8,
    fold: 1,
    bend: 0,
    lean: 0.04,
    tilt: 0.05,
    slope: 0.22,
    thick: 0.017,
    fur: 0.9,
    up: [0.24, 0.96, -0.12],
    front: [0.3, 0.12, 0.94],
    at: [0.06, 0.048, 0.04],
  },
  // Jackal: tall, pointed, upright acoustic cups seated high on the narrow skull.
  jackal: {
    width: 0.112,
    height: 0.184,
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
    at: [0.062, 0.048, 0.044],
  },
  // Street / pariah dog: medium semi-erect ears with the upper third tipped forward, seated lower than a wolf's.
  cur: {
    width: 0.108,
    height: 0.144,
    cup: 0.26,
    tip: 0.48,
    fold: 0.62,
    bend: 1.1,
    lean: 0.05,
    tilt: 0.05,
    slope: 0.26,
    thick: 0.013,
    fur: 0.25,
    up: [0.3, 0.93, -0.1],
    front: [0.36, 0.12, 0.92],
    at: [0.074, 0.044, 0.042],
  },
  // Herding / cattle dog: medium-broad ears folded forward, seated low and wide on the broad skull.
  cattle: {
    width: 0.114,
    height: 0.146,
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
    at: [0.072, 0.04, 0.042],
  },
  // Ratter / small terrier: V-shaped button ears rising cleanly then folded forward at the tip.
  ratter: {
    width: 0.1,
    height: 0.138,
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
    at: [0.068, 0.046, 0.046],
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
  // Heavy semi-erect hound ear (used by legacy `['half', size]` breed rows).
  half: {
    width: 0.12,
    height: 0.148,
    cup: 0.28,
    tip: 0.48,
    fold: 0.64,
    bend: 1.05,
    lean: 0.05,
    tilt: 0.05,
    slope: 0.26,
    thick: 0.018,
    fur: 0.35,
    up: [0.28, 0.94, -0.12],
    front: [0.34, 0.12, 0.93],
    at: [0.07, 0.046, 0.04],
  },
};

/**
 * Resolves a breed's `ear` value (an explicit parameter row or a legacy `[kind, size]` tuple) into an
 * `earShell` parameter row, or `null` for non-canid round/cat ear kinds handled elsewhere.
 * @param {object | [string, number]} earSpec
 */
function resolveEar(earSpec) {
  if (!earSpec) return CANINE_EARS.wolf;
  if (!Array.isArray(earSpec)) return { ...CANINE_EARS.wolf, ...earSpec };
  const [kind, size = 1] = earSpec;
  if (kind === 'round' || kind === 'cat') return null;
  const base =
    CANINE_EARS[kind] ??
    (kind === 'prick' ? CANINE_EARS.wolf : kind === 'fold' ? CANINE_EARS.ratter : kind === 'drop' ? CANINE_EARS.lapdog : CANINE_EARS.cur);
  return size === 1 ? base : { ...base, width: base.width * size, height: base.height * size };
}

/** The numbers every canine starts from, which a breed and then a look set again (see above). */
export const CANINE_BASE = {
  leg: 0.53,
  depth: 1,
  girth: 0.95,
  tuck: 1,
  bone: 1,
  long: 1,
  neck: [1, 1, 0.45],
  head: 1,
  muzzle: 1,
  stop: 0.8,
  skull: 1,
  jowl: 0.15,
  ear: CANINE_EARS.wolf,
  tail: [1, 0.08, 1.15],
  fur: 1,
  ruff: 1,
  fang: 1,
  hock: 0.47,
  hump: 0,
  croup: 0,
  paw: 1,
  saddle: 0.55,
  pale: 0.6,
  mask: 0,
  socks: 0,
  mottle: 0,
  grizzle: 0,
  mange: 0,
  scars: 0,
  leer: 0, // a snarl it always wears,
  tilt: 0, // and a head carried askew
};
/** The breeds the kit knows, by name: `wolf`, `jackal`, `fox` (an arctic fox), `cattle` (a herding dog), `lapdog`, `cur`, `cat`,
 * `ratter`, `rat` and `bear`; a world passes breeds of its own in `canineBreeds` (geometry/animal-options.js), each a row of `CANINE_BASE`'s keys. */
export const CANINE_BREEDS = {
  // a desert wolf: long in the leg, narrow, deep in the chest, a brush of a tail
  wolf: { saddle: 0.85, pale: 0.8, mottle: 0.3, grizzle: 0.3 },
  // a jackal-like beast: slighter, big upright ears, a pointed muzzle
  jackal: {
    leg: 0.57,
    depth: 0.88,
    girth: 0.82,
    tuck: 1.1,
    bone: 0.82,
    neck: [1, 0.85, 0.5],
    head: 0.94,
    muzzle: 1.1,
    stop: 0.65,
    skull: 0.9,
    jowl: 0,
    ear: CANINE_EARS.jackal,
    tail: [0.8, 0.05, 1.25],
    fur: 0.7,
    ruff: 0.5,
    saddle: 0.8,
    pale: 0.8,
  },
  // an arctic fox: low and long on short legs under a deep coat, a heavy brush carried low, small rounded ears and a short
  // muzzle; its coat one colour (white in winter, grey-brown in summer) with little saddle or pale belly
  fox: {
    leg: 0.46,
    depth: 0.92,
    girth: 0.92,
    tuck: 0.8,
    bone: 0.72,
    long: 1.1,
    neck: [0.85, 1.1, 0.5],
    head: 1.02,
    muzzle: 0.82,
    stop: 0.75,
    skull: 0.95,
    jowl: 0,
    ear: { width: 0.1, height: 0.094, cup: 0.3, tip: 1, fur: 1 },
    tail: [1.15, 0.12, 1.6],
    fur: 1.35,
    ruff: 1.3,
    fang: 0.6,
    paw: 0.95,
    saddle: 0.15,
    pale: 0.3,
  },
  // a herding dog of the cattle plains: huge and muscular, broad in the skull, mottled and tawny
  cattle: {
    leg: 0.5,
    depth: 1.08,
    girth: 1.25,
    tuck: 0.6,
    bone: 1.3,
    neck: [0.85, 1.35, 0.45],
    head: 1.22,
    muzzle: 0.8,
    stop: 1.5,
    skull: 1.3,
    jowl: 1,
    ear: CANINE_EARS.cattle,
    tail: [0.9, 0.3, 0.55],
    fur: 0.55,
    ruff: 0.5,
    fang: 1.2,
    paw: 1.15,
    saddle: 0.3,
    pale: 0.35,
    mask: 0.8,
    mottle: 0.6,
    scars: 3,
  },
  // a lapdog: soft shaggy coat, short muzzle, hanging ears, curved tail over the back
  lapdog: {
    leg: 0.4,
    depth: 0.9,
    girth: 1.15,
    tuck: 0.3,
    bone: 1.05,
    long: 1.02,
    neck: [0.7, 1.15, 0.6],
    head: 1.4,
    muzzle: 0.38,
    stop: 1.9,
    skull: 1.2,
    jowl: 0.45,
    ear: CANINE_EARS.lapdog,
    tail: [0.75, 0.85, 0.55],
    fur: 1.35,
    ruff: 0.75,
    fang: 0.55,
    saddle: 0.15,
    pale: 0.3,
    mask: 0.45,
    mange: 0.15,
  },
  // a street cur: rangy, short in the coat, a tail carried in a curve
  cur: {
    leg: 0.56,
    girth: 0.9,
    bone: 0.9,
    ear: CANINE_EARS.cur,
    tail: [0.95, 0.5, 0.35],
    fur: 0.45,
    ruff: 0.3,
    saddle: 0.3,
    pale: 0.5,
    mottle: 0.4,
    mange: 0.25,
  },
  // a cat, on the same bones: low and long in the body, a shallow chest over short, well-muscled legs, the hind foot long; a short
  // thick neck carrying a large round head low (animal-canine-head.js, catFace) with upright triangular ears set wide, and a long tail
  // carried low with its tip lifted; fine short fur, striped (mottle) in the tabby's way
  cat: {
    leg: 0.43,
    depth: 0.82,
    girth: 1.15,
    tuck: 0.4,
    bone: 1.4,
    long: 1.3,
    neck: [0.42, 1.35, 0.32],
    face: 'cat',
    head: 1.22,
    skull: 1,
    jowl: 0,
    ear: ['cat', 1],
    tail: [1.35, 0.3, 0.6],
    fur: 0.4,
    ruff: 0.25,
    fang: 0.35,
    hock: 0.62,
    croup: 0.06,
    paw: 0.95,
    saddle: 0.45,
    pale: 0.55,
    mottle: 0.5,
  },
  // a ratter: small, wiry, quick, a docked tail held up
  ratter: {
    leg: 0.5,
    girth: 1,
    bone: 1,
    neck: [0.9, 1.05, 0.6],
    head: 1.15,
    muzzle: 0.9,
    stop: 1.2,
    ear: CANINE_EARS.ratter,
    tail: [0.4, 0.9, 0.3],
    fur: 0.9,
    ruff: 0.6,
    saddle: 0.5,
    pale: 0.5,
    mottle: 0.3,
  },
  // a rat: low and pear-shaped, pointed snout, rounded cup ears, dark bead eyes, short tucked legs, long bare tapered tail
  rat: {
    leg: 0.28,
    depth: 1.05,
    girth: 1.32,
    tuck: 0.1,
    bone: 0.68,
    long: 1.0,
    neck: [0.42, 1.25, 0.14],
    head: 0.98,
    muzzle: 0.74,
    stop: 0.28,
    skull: 0.86,
    jowl: 0,
    ear: ['round', 1.25],
    tail: [1.85, 0.06, 0.24],
    fur: 0.25,
    ruff: 0.08,
    fang: 0.35,
    croup: 0.08,
    paw: 0.68,
    darkEye: 1,
    saddle: 0.3,
    pale: 0.4,
  },
  // a bear, on the same bones: a great barrel on sturdy limbs with broad ursine paws, humped shoulder, small round ears, stubby tail
  bear: {
    leg: 0.44,
    depth: 1.12,
    girth: 1.5,
    tuck: 0.2,
    bone: 1.65,
    long: 0.96,
    neck: [0.62, 1.65, 0.22],
    head: 1.12,
    muzzle: 0.78,
    stop: 1,
    skull: 1.32,
    jowl: 0.25,
    ear: ['round', 0.78],
    tail: [0.15, 0, 0.5],
    fur: 1.2,
    ruff: 0.85,
    fang: 1.2,
    hock: 0.34,
    paw: 1.15,
    hump: 0.07,
    saddle: 0.35,
    pale: 0.2,
    mask: -0.5,
  },
};

/**
 * The numbers of one animal: its breed's (the world's own, else the kit's, else the world's `canineFallback` or a cur), with
 * whatever its look sets for itself.
 * @param {{ breed?: string }} L Its look: a breed's name and any of `CANINE_BASE`'s keys.
 * @param {import('./animal-options.js').AnimalKitOptions} [options]
 */
function breedOf(L, options = NO_ANIMAL_OPTIONS) {
  const p = { ...CANINE_BASE, ...presetOf(L.breed, options.canineBreeds, CANINE_BREEDS, options.canineFallback ?? 'cur') };
  for (const key in CANINE_BASE) if (L[key] !== undefined) p[key] = L[key];
  return p;
}

const hair = (x, y, z) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
const TRUNK = 0,
  HEAD = 1,
  LIMB = 2,
  TAIL = 3,
  SKIN = [0.3, 0.2, 0.18], // bare hide where the coat has gone
  GREY = [0.36, 0.35, 0.34],
  WELT = [0.34, 0.27, 0.25]; // an old scar

// The colour of the coat at a point of the body, by region: returns coat(region) for the mesh builder (see animal-skin.js, o.coat).
// Positions are in withers heights; a head's are along the head (z from the back of the skull to the nose). fbm: the world's
// fractal noise, for blotches and mange.
function coatOf(L, p, head, fbm) {
  const c1 = C(L.c1 ?? 0x4a4038),
    c2 = C(L.c2 ?? 0x241f1b),
    pale = L.c3 !== undefined ? C(L.c3) : [c1[0] * 0.5 + 0.34, c1[1] * 0.5 + 0.31, c1[2] * 0.5 + 0.26],
    seed = ((L.c1 ?? 7) % 97) + 3,
    R = mulberry32(seed * 131),
    // old wounds: each a line on one side of the body, from [z, y] to [z, y]
    scars = Array.from({ length: p.scars }, () => {
      const z = -0.5 + R(),
        y = 0.6 + 0.3 * R(),
        a = (R() - 0.5) * 2.2,
        l = 0.06 + 0.1 * R();
      return [R() < 0.5 ? -1 : 1, z - Math.cos(a) * l, y - Math.sin(a) * l, z + Math.cos(a) * l, y + Math.sin(a) * l];
    });
  return region => (col, x, y, z, nx, ny) => {
    const ax = Math.abs(x);
    let dark = 0,
      light = 0,
      grey = 0;
    if (region === TRUNK) {
      dark = p.saddle * sstep(0.58, 0.97, y) * (0.45 + 0.55 * sstep(-0.3, 0.6, ny)); // a cape over the back, fading down the flanks
      light = p.pale * sstep(-0.05, -0.7, ny) * sstep(0.95, 0.7, y);
    } else if (region === LIMB) {
      dark = Math.max(p.socks * sstep(0.32, 0.08, y), p.saddle * 0.5 * sstep(0.7, 0.95, y));
      light = p.pale * 0.8 * sstep(0.1, -0.5, nx * Math.sign(x)) * sstep(0.85, 0.5, y);
    } else if (region === TAIL) dark = p.saddle * 0.7 * sstep(0, 0.6, ny) + 0.5 * sstep(0.5, 0.2, y) * p.saddle;
    else if (region === HEAD) {
      const muzzle = sstep(head.stop - 0.03, head.stop + 0.05, z);
      dark = clamp(p.mask, 0, 1) * muzzle + p.saddle * 0.5 * sstep(0.2, 0.9, ny) * (1 - muzzle);
      light = Math.max(p.pale * sstep(0, -0.7, ny), -p.mask * muzzle * 0.8);
      grey = p.grizzle * muzzle * (0.3 + 0.5 * hair(x * 9, y * 9, z * 9));
    }
    const blotch = p.mottle ? p.mottle * sstep(0.44, 0.6, fbm(z * 6.5 + x * 2.2 + 11, (y + ax * 0.7) * 6.5, 3, seed)) : 0,
      mange = p.mange ? p.mange * sstep(0.62, 0.7, fbm(z * 9 + x * 5 + 40, y * 9 + 7, 2, seed + 5)) : 0,
      shade = 0.9 + 0.2 * hair(x * 3, y * 3, z * 3);
    dark = Math.max(dark, blotch);
    let welt = 0;
    if (region === TRUNK)
      for (const [side, z0, y0, z1, y1] of scars) {
        if (side * x < 0.02) continue;
        const t = clamp(((z - z0) * (z1 - z0) + (y - y0) * (y1 - y0)) / ((z1 - z0) ** 2 + (y1 - y0) ** 2), 0, 1);
        welt = Math.max(welt, sstep(0.02, 0.006, Math.hypot(z - z0 - (z1 - z0) * t, y - y0 - (y1 - y0) * t)));
      }
    const bare = Math.max(mange, welt);
    for (let i = 0; i < 3; i++) {
      let v = c1[i] + (c2[i] * 0.75 - c1[i]) * dark;
      v += (pale[i] - v) * light * (1 - blotch * 0.5);
      v += (GREY[i] - v) * grey;
      v *= shade;
      col[i] = v + ((welt > mange ? WELT[i] : SKIN[i]) - v) * bare;
    }
    col[3] = (p.fur < 0.5 ? 0.5 : 0.25) + 0.5 * bare; // a short coat is sleek, and takes the light
  };
}

export { HEAD, LIMB, TAIL, TRUNK, breedOf, coatOf, hair, resolveEar };
