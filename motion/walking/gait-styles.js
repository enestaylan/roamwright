/**
 * Gait styles: how one person walks unlike another. A style is a set of shares of the engine's plain walk (and two angles), which
 * the stride solver (biped-stride.js), the legs (figure-legs.js), the arms (figure-arms.js) and the head (figure-head.js) take
 * in: a soldier marches with a long, firm, level step and a straight arm; a priest keeps a short, measured pace with the hands
 * still; a giant lopes, rolling over a long stride; the spent trudge, head down. Each person's own draw (its `seed`) then varies
 * the style a little, so that no two of a crowd walk alike, and a robe caps the stride as cloth about the legs does.
 *
 * A gait (the record the pipeline reads) has: `stride`, `lift` (the swing foot's clearance and the heel's kick behind), `hips`
 * (their turn and list with each step), `heel` (the heel strike's toes-up), `sway` (the hips over the bearing foot), `narrow`
 * (how close to the line walked the feet land), `arms` (the arms' swing and the shoulders' turn against the hips) and `elbow`
 * (the walking elbow's bend), all shares of the plain walk; and `lean` (radians the body leans forward walking, from the
 * ankles) and `chin` (radians the head bows walking; less than 0 carries the chin up).
 *
 * And what is not the same on both legs, or is only there in the lame, the hurt and the very old (`uneven-gait.js`), nothing in the
 * plain walk: `spared` (0 to 1: how much a leg is spared the weight), `stiff` (0 to 1: how little its knee bends), `dips` (figure
 * units the hips sink as it bears), `steady` (0 to 1: how much longer both feet stand), `stoop` (radians the back is bent, walking
 * or standing, the head raised to look ahead) and `lame` (the leg: 1 the body's right, -1 its left).
 * And how somebody holds himself where he stands: `upright` (0 to 1: how far the knee that bears is straightened, the shoulders set back,
 * the arms let down by the sides and the chin carried as `chin` has it in the walk), nothing in the plain gait.
 *
 * ```js
 * const gait = resolveGait(createGait(), GAIT_STYLES.stately, 0.4);
 * ```
 *
 * @level matter
 * @need somebody who marches, limps, shuffles or walks stately
 * @module
 */
import { createHash } from '../../math/numbers/random.js';

/** @typedef {{stride: number, lift: number, hips: number, heel: number, sway: number, narrow: number, arms: number,
 *   elbow: number, lean: number, chin: number, spared: number, stiff: number, dips: number, steady: number, stoop: number, upright: number,
 *   lame: number}} Gait */

const SHARES = ['stride', 'lift', 'hips', 'heel', 'sway', 'narrow', 'arms', 'elbow'],
  ANGLES = ['lean', 'chin'],
  ODDS = ['spared', 'stiff', 'dips', 'steady', 'stoop', 'upright'];

/**
 * The engine's styles by name. Shares a style leaves out are 1, angles 0.
 * @type {Object<string, Partial<Gait>>}
 */
const GAIT_STYLES = {
  plain: {},
  // drilled: an even step struck on the heel, the foot no higher than it need be, the hips held square, the arms swung straight from the shoulder, chin up
  march: { stride: 1.04, lift: 0.9, hips: 0.7, heel: 1.3, sway: 0.7, narrow: 0.75, arms: 1.2, elbow: 0.45, chin: -0.04 },
  // unhurried and composed: a short step set down softly, the hips and arms nearly still, the head a little bowed
  measured: { stride: 0.82, lift: 0.75, hips: 0.7, heel: 0.75, sway: 0.8, arms: 0.45, elbow: 1.4, lean: 0.02, chin: 0.06 },
  // tall and at ease: a long level step in no hurry, the back straight, the arms quiet, the head carried high
  stately: { stride: 1.06, lift: 0.8, hips: 0.72, heel: 0.9, sway: 0.7, narrow: 0.7, arms: 0.62, elbow: 0.9, lean: -0.008, chin: -0.05 },
  // one who commands and has no need to show it: a long, slow, heavy step, the body level, and upright and still where he stands
  commanding: { stride: 1.04, lift: 0.8, hips: 0.8, heel: 1.05, sway: 0.95, narrow: 0.6, arms: 0.7, elbow: 0.7, lean: -0.012, chin: -0.03, upright: 1 }, // prettier-ignore
  // a long-legged, easy roll: a long reaching step, the hips and shoulders swinging freely, the arms loose
  loping: { stride: 1.14, lift: 1.15, hips: 1.3, heel: 0.85, sway: 1.4, narrow: 0.85, arms: 1.15, elbow: 1.25, lean: 0.035 },
  // spent: a short dragging step, the body leaning on into it, the arms hanging, the head down
  weary: { stride: 0.84, lift: 0.55, hips: 1.1, heel: 0.6, sway: 1.5, narrow: 0.8, arms: 0.55, elbow: 0.7, lean: 0.07, chin: 0.14 },
  // a leg that hurts or never healed: short steps, off it again as soon as may be, the body dipping onto it, the arms held closer
  limping: { stride: 0.86, lift: 0.85, sway: 1.5, arms: 0.7, lean: 0.03, spared: 0.75, dips: 0.022 },
  // a knee that does not bend: the leg swung round from a hiked hip and set down flat, the body going up over the other foot
  stiffLegged: { stride: 0.84, sway: 1.3, arms: 0.75, spared: 0.4, stiff: 1, dips: 0.006 },
  // hurt in the body and going on: bent over it, slow and short, one leg dragged after, the head down
  wounded: { stride: 0.68, lift: 0.5, hips: 0.7, heel: 0.4, sway: 1.7, narrow: 0.5, arms: 0.35, elbow: 1.3, lean: 0.05, chin: 0.08, spared: 0.5, stiff: 0.35, dips: 0.016, steady: 0.8, stoop: 0.2 }, // prettier-ignore
  // very old: a short flat step, a tenth shorter than a grown man's in the fit old and far less in the frail, both feet long on the
  // ground and further apart, the back bent, the arms hardly swinging
  aged: { stride: 0.72, lift: 0.6, hips: 0.6, heel: 0.45, sway: 1.35, narrow: 0.35, arms: 0.5, elbow: 1.5, lean: 0.02, chin: 0.02, steady: 1, stoop: 0.24 }, // prettier-ignore
};

/**
 * How far one person's own walk strays from its style: each share by up to this share either way, each angle by up to this
 * many radians, and what is uneven in it by up to this share.
 * @type {Gait}
 */
const GAIT_VARIETY = {
  stride: 0.05,
  lift: 0.15,
  hips: 0.2,
  heel: 0.2,
  sway: 0.3,
  narrow: 0.3,
  arms: 0.2,
  elbow: 0.3,
  lean: 0.015,
  chin: 0.035,
  spared: 0.2,
  stiff: 0.1,
  dips: 0.3,
  steady: 0.2,
  stoop: 0.25,
};

/**
 * How a robe holds a stride in, as shares of the walk it would have unrobed: a shorter, lower step, the hips swinging less and
 * the arms less free.
 * @type {Partial<Gait>}
 */
const ROBED_GAIT = { stride: 0.62, lift: 0.5, hips: 0.6, arms: 0.75 };

/**
 * How a load as heavy as a grown body holds a stride in: a shorter, lower, flatter step, both feet longer on the ground and further
 * apart, the hips going well over the foot that bears and the body leaning back from what is carried before it. That a load
 * lengthens the time on both feet and shortens the swing is measured (Kinoshita 1985, Ergonomics 28, 1347: 20 and 40 % of the
 * body's weight); how much of each is an estimate.
 * @type {Partial<Gait>}
 */
const LADEN_GAIT = { stride: 0.82, lift: 0.75, hips: 0.75, heel: 0.7, sway: 1.5, narrow: 0.4, lean: -0.07, steady: 1 };

/**
 * A gait as a load has it.
 * @param {Gait} out - The record written (createGait).
 * @param {Gait} gait - The walker's own.
 * @param {number} load - How heavy the load is, 0 to 1 (LADEN_GAIT).
 * @returns {Gait} out.
 */
function ladenGait(out, gait, load) {
  for (const name of SHARES) out[name] = gait[name] * (1 + ((LADEN_GAIT[name] ?? 1) - 1) * load);
  for (const name of ANGLES) out[name] = gait[name] + (LADEN_GAIT[name] ?? 0) * load;
  for (const name of ODDS) out[name] = Math.max(gait[name], (LADEN_GAIT[name] ?? 0) * load);
  out.lame = gait.lame;
  return out;
}

/**
 * A gait record of the plain walk, to resolve styles into.
 * @returns {Gait}
 */
function createGait() {
  return { stride: 1, lift: 1, hips: 1, heel: 1, sway: 1, narrow: 1, arms: 1, elbow: 1, lean: 0, chin: 0, spared: 0, stiff: 0, dips: 0, steady: 0, stoop: 0, upright: 0, lame: 1 }; // prettier-ignore
}

/** The plain walk, unvaried: what the pipeline takes for anyone not given a gait. @type {Readonly<Gait>} */
const PLAIN_GAIT = Object.freeze(createGait());

const draw = createHash(0x6a17);

/**
 * Resolves a style for one person into `out`: the style's shares, each varied by the person's own draw, times the robe's.
 * @param {Gait} out - The record written (createGait).
 * @param {Partial<Gait>} style - A style (GAIT_STYLES or a world's own).
 * @param {number} seed - The person's own draw in [0, 1).
 * @param {?Partial<Gait>} [robe] - ROBED_GAIT for someone in a robe (or a world's own), or null.
 * @param {Partial<Gait>} [variety] - GAIT_VARIETY, or less (or none, {}) for people who must walk alike.
 * @returns {Gait} out. The leg that is lame is the style's own (`lame`) or else drawn by the seed.
 */
function resolveGait(out, style, seed, robe = null, variety = GAIT_VARIETY) {
  const key = Math.floor(seed * 1e6);
  for (let k = 0; k < SHARES.length; ++k) {
    const name = SHARES[k],
      spread = variety[name] ?? 0;
    out[name] = (style[name] ?? 1) * (1 + spread * (2 * draw(key, k, 1) - 1)) * (robe ? (robe[name] ?? 1) : 1);
  }
  for (let k = 0; k < ANGLES.length; ++k) {
    const name = ANGLES[k],
      spread = variety[name] ?? 0;
    out[name] = (style[name] ?? 0) + spread * (2 * draw(key, k + SHARES.length, 1) - 1) + (robe ? (robe[name] ?? 0) : 0);
  }
  for (let k = 0; k < ODDS.length; ++k) {
    const name = ODDS[k];
    out[name] = (style[name] ?? 0) * (1 + (variety[name] ?? 0) * (2 * draw(key, k + SHARES.length + ANGLES.length, 1) - 1));
  }
  out.spared = Math.min(1, out.spared);
  out.stiff = Math.min(1, out.stiff);
  out.lame = style.lame ?? ((out.spared || out.stiff || out.dips) && draw(key, 0, 2) < 0.5 ? -1 : 1);
  return out;
}

export { GAIT_STYLES, GAIT_VARIETY, LADEN_GAIT, PLAIN_GAIT, ROBED_GAIT, createGait, ladenGait, resolveGait };
