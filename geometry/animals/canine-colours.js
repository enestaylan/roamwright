/**
 * The colours of a canine's coat, skin and mouth, from its look and its breed.
 *
 * @level matter
 * @module
 */

import { hashNumber, mulberry32 } from '../../math/numbers/random.js';
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { mixed } from '../../math/numbers/vectors.js';
import { BODY, POINTS, UNDER } from './coat-shares.js';
import { COAT_FAR, LONG_COAT_FAR } from './coat-tags.js';
import { C } from '../builder/primitives.js';

/**
 * The colours of a canine that are the same on every breed, linear: nose, lip, mouth, tongue, bare hide, a scar's welt, white and grey hair, sinew;
 * and the tags its skin is marked with.
 */
const GAIN = 1.25, // a coat's colour is given as it looks; in the sun's exposure it needs this much to keep its form
  NOSE = [0.013, 0.012, 0.013],
  LIP = [0.016, 0.013, 0.013],
  MOUTH = [0.2, 0.055, 0.05],
  TONGUE = [0.42, 0.13, 0.12],
  HIDE = [0.27, 0.19, 0.17], // bare hide where the coat has gone
  WELT = [0.33, 0.25, 0.22], // an old scar
  WHITE = [0.62, 0.59, 0.53],
  GREY = [0.34, 0.33, 0.32],
  WET = 1.35, // tag: the leather of the nose
  BARE = 1,
  SINEW = [0.17, 0.125, 0.08], // dried tendon and bone, where the hide of one long dead has split
  EMPTY = [0.012, 0.01, 0.009], // what lies open under it
  SHAGGY = 0.55; // the fur of a breed from which its coat is a long one

/**
 * The colours of a canine's coat.
 *
 * @param {object} look Its look: c1 the body, c2 the darker back and c3 the pale parts (sRGB hex); with c1 'shared', the shares of a coat
 *   (geometry/animals/coat-shares.js) for a skin that dogs of many colours wear.
 * @param {object} build Its breed's numbers.
 * @param {(x: number, y: number, octaves: number, seed: number) => number} fbm The world's noise.
 * @returns {object} The coat: its colours and what gives the colour at a point.
 */
function canineCoat(look, build, fbm) {
  const shared = look.c1 === 'shared',
    paint = hex => C(hex).map(v => v * GAIN),
    body = shared ? BODY : paint(look.c1 ?? 0x6a5c4c),
    dark = shared ? POINTS : paint(look.c2 ?? 0x2a2420).map(v => v * 0.62),
    light = Math.max(...body),
    // the pale parts of a dark coat stay in its own range unless they are painted
    pale = shared
      ? UNDER
      : look.c3 === undefined
        ? body.map((v, i) => lerp(v * 1.25, 0.5 * v + [0.27, 0.235, 0.185][i], sstep(0.02, 0.2, light)))
        : paint(look.c3),
    // the lips, the cheeks, the chin and the throat of a wild one
    bright = mixed(pale, WHITE, shared ? 0 : 0.85),
    seed = shared ? 7 : ((look.c1 ?? 7) % 97) + 3,
    R = mulberry32(seed * 131),
    white = shared ? 0 : build.white * hashNumber(seed * 7.7 + (look.h ?? 1) * 311),
    scars = Array.from({ length: build.scars }, () => {
      const z = -0.42 + 0.95 * R(),
        y = 0.62 + 0.3 * R(),
        a = (R() - 0.5) * 2.2,
        l = 0.03 + 0.05 * R();
      return [R() < 0.5 ? -1 : 1, z - Math.cos(a) * l, y - Math.sin(a) * l, z + Math.cos(a) * l, y + Math.sin(a) * l];
    }),
    long = build.fur > SHAGGY;
  return {
    paint,
    body,
    dark,
    pale,
    bright,
    seed,
    scars,
    white,
    fbm,
    long,
    shared,
    lid: mixed(shared ? HIDE : body, LIP, 0.55),
    ear: mixed(body, dark, Math.max(build.mask > 0.5 ? 0.75 : 0.3 + 0.25 * build.saddle, build.socks)),
    earInside: mixed(shared ? HIDE : mixed(pale, WHITE, 0.6 * build.cheeks), HIDE, 0.35 - 0.2 * build.cheeks),
    earHair: mixed(pale, WHITE, shared ? 0 : 0.85 * build.cheeks),
    whisker: mixed(dark, LIP, 0.6),
    earTag: long ? LONG_COAT_FAR : COAT_FAR,
  };
}

export { BARE, EMPTY, GREY, HIDE, LIP, MOUTH, NOSE, SINEW, TONGUE, WELT, WET, WHITE, canineCoat };
