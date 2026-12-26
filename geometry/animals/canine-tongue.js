/**
 * A canine's tongue as it can come out of its mouth: a thin broad blade that lies on the floor of the jaw behind the lower teeth, its back part moving with the
 * jaw and its front part with a bone of its own (motion/animals/creature-tongue.js), which slides it out over the lip and lets it hang while the animal pants.
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { BONE } from '../../motion/animals/quadruped-rig.js';
import { dropped, faceOf } from './canine-landmarks.js';

const ROWS = 16,
  COLS = 6,
  WET = 1.35, // tag
  FROM = 0.15, // where along the head it begins, on a wolf's muzzle,
  TIP = 0.306, // and ends
  ROOT = 0.232, // where its own bone's joint is,
  RIM = 0.35, // and where that comes to as the tongue is put out: over the front of the lower lip
  OWN = [0.17, 0.275], // from where to where it goes over from the jaw's bone to its own
  HALF = 0.0112, // half its breadth, in lengths of the head
  THICK = 0.0052, // at the middle; it swells as it is put out (motion/animals/creature-tongue.js)
  PINK = [0.42, 0.125, 0.115],
  DEEP = [0.2, 0.05, 0.05]; // its colour at the root and in the furrow down its middle

// The height of its upper side over the floor of the jaw: it lies on the flesh sculpted there.
const lies = along => lerp(-0.0125, -0.0188, sstep(0.17, 0.3, along));

/**
 * Where the joint of a canine's tongue is, and which way it comes out, in withers heights.
 *
 * @param {object} p The animal's build.
 * @param {(x: number, up: number, along: number) => number[]} head The head's frame (`canineHeadFrame`).
 * @returns {{ at: number[], out: number[] }} The joint, and how far and which way it goes to the rim of the lip, both with the jaw hanging open as it is
 *   sculpted.
 */
function tongueJoint(p, head) {
  const { chin, ahead } = faceOf(p),
    at = head(...dropped(0, lies(ROOT) * chin, ahead(ROOT))),
    rim = head(...dropped(0, lies(ROOT) * chin, ahead(RIM)));
  return { at, out: rim.map((v, i) => v - at[i]) };
}

/**
 * Draws the tongue of a canine that stands near.
 *
 * @param {import('../builder/builder.js').GB} builder The animal being built, its frame in withers heights.
 * @param {object} p The animal's build.
 * @param {(x: number, up: number, along: number) => number[]} head The head's frame.
 */
function canineTongue(builder, p, head) {
  const { chin, ahead, snout } = faceOf(p),
    o = head(...dropped(0, 0, 0)),
    up = head(...dropped(0, 1, 0)).map((v, i) => (v - o[i]) / p.head),
    corner = (i, j, side) => {
      const t = 1 - (1 - i / ROWS) ** 1.2, // closer towards the tip, which is round
        s = -1 + (2 * j) / COLS,
        along = lerp(FROM, TIP, t),
        round = Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.72) / 0.28) ** 2.4)),
        x = HALF * snout * lerp(0.8, 1, sstep(0, 0.5, t)) * round * s,
        furrow = Math.exp(-((s / 0.22) ** 2)) * sstep(1, 0.75, t),
        edge = Math.sqrt(Math.max(0, 1 - s * s)),
        rise = side > 0 ? THICK * (0.35 * edge - 0.3 * furrow) : -THICK * 0.65 * edge,
        lean = 0.9 * s,
        n = up.map((v, c) => side * v * Math.sqrt(1 - lean * lean) + (c ? 0 : lean)),
        dark = Math.max(0.55 * furrow, sstep(0.45, 0, t));
      return {
        at: head(...dropped(x, lies(along) * chin + rise, ahead(along))),
        n,
        col: PINK.map((v, c) => lerp(v, DEEP[c], dark) * (side > 0 ? 1 : 0.8)),
        own: sstep(OWN[0], OWN[1], along),
      };
    };
  builder.tv = WET;
  for (const side of [1, -1])
    for (let i = 0; i < ROWS; i++)
      for (let j = 0; j < COLS; j++) {
        const quad = [corner(i, j, side), corner(i, j + 1, side), corner(i + 1, j + 1, side), corner(i + 1, j, side)];
        for (const k of side > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) {
          const { at, n, col, own } = quad[k];
          builder.raw(...at, ...n, ...col, BONE.tongue, BONE.jaw, own);
        }
      }
}

export { canineTongue, tongueJoint };
