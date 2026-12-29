/**
 * The kinds of human head a figure's face is varied from (`HEAD_PRESETS`: man, woman, child, heavy, skull), and the skull that caps,
 * helmets, hoods and hair lie over (`SKULL`). A world adds heads of its own peoples beside these (figure-body.js, `heads`).
 *
 * ```js
 * const broadJawed = { ...HEAD_PRESETS.woman, jaw: 0.6, brow: 0.3 };
 * ```
 *
 * @level part
 * @need the shape of a man's, a woman's, a child's or a heavy face, to vary for my own people
 * @module
 */
import { headFn } from './head-shape.js';

/**
 * Kinds of head, as how strongly each feature is drawn; a figure's own face is one of these varied by its seed and look.
 * jaw 0..1 the breadth at the jaw's angle; chin, chinW its jut and breadth; nose its reach, noseW, noseL, bridge (a hump, or a
 * dip below 0); brow the ridge; socket how deep the eyes sit; cheek the cheekbones; hollow the cheeks under them; lips their
 * fullness; mouthW; eye how far the lids open; tilt the outer corners raised; slope the forehead leaning back; fold the crease
 * from nose to mouth; wide and tall: the whole head's breadth and height; age and fat 0..1; scar: a seam from [x, y] to [x, y]
 * (millimetres from the head's middle, x to the person's left), then its width and how far its middle bows down; dead: a dried
 * face, with pits for eyes; oneEye: the two eyes healed over and one large faceted eye in the middle of the brow, under a
 * jutting ridge. The shape itself is head-shape.js's `headFn`.
 * @type {Record<string, object>}
 */
const HEAD_PRESETS = {
  man: {
    jaw: 0.55,
    chin: 1,
    chinW: 1,
    nose: 1,
    noseW: 1,
    noseL: 1,
    bridge: 0.25,
    brow: 1,
    socket: 1,
    cheek: 1,
    hollow: 0.35,
    lips: 0.88,
    mouthW: 1,
    eye: 0.94,
    tilt: 0,
    slope: 1,
    fold: 1,
  },
  woman: {
    jaw: 0.2,
    chin: 0.7,
    chinW: 0.84,
    nose: 0.86,
    noseW: 0.88,
    noseL: 0.96,
    bridge: -0.25,
    brow: 0.3,
    socket: 0.8,
    cheek: 1.12,
    hollow: 0.1,
    lips: 1.22,
    mouthW: 0.93,
    eye: 1.06,
    tilt: 0.35,
    slope: 0.3,
    fold: 0.6,
  },
  // a child's: a small nose and chin under a high, round forehead, full cheeks, large eyes and a soft brow
  child: {
    jaw: 0.05,
    chin: 0.5,
    chinW: 0.78,
    nose: 0.6,
    noseW: 0.84,
    noseL: 0.76,
    bridge: -0.7,
    brow: 0.1,
    socket: 0.55,
    cheek: 1.28,
    hollow: 0,
    lips: 1.02,
    mouthW: 0.84,
    eye: 1.2,
    tilt: 0.1,
    slope: 0.1,
    fold: 0.15,
    wide: 1.03,
    tall: 0.96,
  },
  heavy: {
    jaw: 1,
    chin: 1.35,
    chinW: 1.25,
    nose: 1.05,
    noseW: 1.3,
    noseL: 1,
    bridge: 0.5,
    brow: 1.8,
    socket: 1.3,
    cheek: 1.3,
    hollow: 0.4,
    lips: 0.8,
    mouthW: 1.1,
    eye: 0.88,
    tilt: 0,
    slope: 1.6,
    fold: 1.4,
  },
  skull: {
    dead: 1,
    jaw: 0.45,
    chin: 0.9,
    chinW: 0.9,
    nose: 0.2,
    noseW: 0.9,
    noseL: 0.8,
    bridge: 0,
    brow: 1.7,
    socket: 2.1,
    cheek: 1.7,
    hollow: 2.6,
    lips: 0,
    mouthW: 1.05,
    eye: 1.3,
    tilt: 0,
    slope: 1.2,
    fold: 0,
    age: 1,
  },
};

/** The skull caps and hair are laid over: a man's head with its forehead leaning back less. */
const SKULL = headFn({ ...HEAD_PRESETS.man, slope: 0.65 });

export { HEAD_PRESETS, SKULL };
