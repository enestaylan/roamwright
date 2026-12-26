/**
 * The marks of a cat's coat: the bars of a tabby and the stripes of a tiger, laid across the barrel, round the legs and the tail, and over the brow
 * and the cheeks, with the white round the eyes and the mouth. `mottle` of its build is how strongly they stand out, `patched` how much of it is white.
 *
 * @level part
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { felineHead } from './feline-head.js';
import { mixInto } from '../../math/numbers/vectors.js';

const WHITE = [0.72, 0.68, 0.6],
  PLAIN = [1, 0.2, 0], // how much of its bars a skin leaves out, far to near: its points stand too wide apart to draw them, and it takes their mean colour
  MEAN = 0.3, // the share of the coat they cover
  REACH = 0.06, // how far from its edge, in lengths of the head, a line is as far out as is told apart
  SOFT = 0.35; // how much of that its edge is soft over, where no hair is drawn to part it

// A mark is told by how far within it a point is: 1 well inside, 0 on its edge, -1 well out of it. The lesser of two is what both cover, the greater what
// either does, and the hide's material parts the two colours hair by hair where it is 0 (rendering/materials/coat-marks.js).
const both = Math.min,
  either = Math.max,
  /** How far past `from` a value is, `by` being well past it. */
  past = (value, from, by) => clamp((value - from) / by, -1, 1),
  /** A line `half` to either side of where `away` is nothing. */
  line = (away, half) => clamp((half - Math.abs(away)) / REACH, -1, 1),
  /** Bars across `at`, one to a unit, each `half` of the unit to either side. */
  bars = (at, half) => clamp((half - Math.abs(at - Math.round(at))) / 0.3, -1, 1);

// Lays a mark on the coat: none of it beside, all of it within, or as it lies, as `at.part` asks.
function mark(col, dark, at, within, how, mean) {
  const own = at.part < 0 ? 0 : at.part > 0 ? 1 : sstep(-SOFT, SOFT, within);
  at.within = either(at.within, within);
  mixInto(col, dark, how * lerp(own, mean, PLAIN[at.detail]));
}

/**
 * The marks of a cat's coat at a point: stripes, spots, rings on the tail, a pale belly and chin, laid over its colour in place.
 *
 * @param {number[]} col The linear colour there; changed.
 * @param {import('./beast-coat.js').CoatPlace} at The point.
 * @param {object} coat The coat's colours, linear, and its `seed`.
 * @param {object} build The animal's build.
 */
function felineMarks(col, at, coat, build) {
  const { x, y, z, ny, face, tail, leg, fbm } = at,
    { dark, seed } = coat,
    side = Math.abs(x),
    great = build.great,
    how = build.mottle,
    sideSeed = x > 0 ? 13 : 57, // the two sides of a cat are not alike
    wander = (fbm(z * 3.4 + sideSeed, y * 3.4, 2, seed) - 0.5) * lerp(0.9, 1.5, great);
  // white: under the belly, on the breast, the paws and the muzzle, where its coat is patched
  if (build.patched && !face) {
    const edge = 0.16 * (fbm(z * 5 + sideSeed, y * 5, 2, seed + 9) - 0.5),
      white = Math.max(
        sstep(0.1, 0.16, z - 0.42 * build.long + edge) * sstep(1, 0.6, y),
        leg * sstep(0.34, 0.26, y + edge),
        sstep(0.72, 0.56, y + edge) * (1 - 0.6 * leg),
      );
    mixInto(col, WHITE, build.patched * white);
    if (white > 0.5) return;
  }
  if (face) return felineFace(col, at, coat, build, how);
  if (!how) return;
  if (tail) return mark(col, dark, at, either(bars(tail * lerp(8.5, 9, great), 0.26), past(tail, 0.93, 0.05)), how, 0.5);
  // down the barrel the bars lean back a little and break; over a leg they run round it
  const pitch = lerp(9.5, 8.2, great),
    broken = fbm(z * 6 + sideSeed, y * 7 + 3, 2, seed + 1),
    forked = 0.28 * Math.sin(y * 13 + 5 * fbm(z * 2.5 + sideSeed, 1.7, 1, seed + 2)),
    few = great * sstep(0.12, 0.3, z - 0.12) * sstep(0.95, 0.75, y), // a tiger has few on the shoulder and the foreleg
    barrel = (1 - leg) * sstep(0.1, 0.35, 1.05 - Math.max(0, -ny)),
    flank = bars(
      z * pitch + wander + forked * (0.4 + great) - 0.25 * y,
      lerp(0.2, 0.17, great) * lerp(1.1, 0.6, sstep(0.9, 0.55, y)) + 0.16 * (broken - 0.5),
    ),
    held = both(
      past(broken + 0.25 * sstep(0.75, 0.95, y) + 0.1 * (1 - great) - 0.12 * few, 0.36, 0.12),
      past(y + 0.1 * (1 - great), 0.56, 0.1),
    ),
    rings = both(
      bars(y * lerp(9, 8.5, great) + 0.9 * wander, 0.2 + 0.1 * (broken - 0.5) - (z > 0 ? 0.14 * great : 0)),
      both(past(leg, 0.5, 0.4), past(y, 0.13, 0.04)),
    ),
    spine = great < 0.5 ? both(line(side, 0.028), past(ny, 0.75, 0.2)) : -1;
  mark(
    col,
    dark,
    at,
    either(both(either(both(flank, held), spine), past(barrel, 0.5, 0.4)), rings),
    how,
    MEAN * (1 - 0.7 * leg) * barrel * (1 - 0.65 * few),
  );
}

/**
 * The face: pale round the eyes, on the pads and the chin; and where the coat is marked, the lines of a tabby: four from the brow back over the crown, which
 * meet over the eyes, one from the outer corner of each eye across the cheek and one below it. A great cat has bars over its brow and down its cheek in their place.
 */
function felineFace(col, at, { dark, pale, seed, body }, build, how) {
  const { across, up, along, face, fbm } = at,
    x = Math.abs(across),
    great = build.great,
    headTable = felineHead(build),
    [eyeAcross, eyeUp, eyeAlong] = headTable.eye.at,
    eyeSize = headTable.eye.r,
    { pads } = headTable.whiskers,
    wander = fbm(across * 5 + 7, along * 5 + up * 4, 2, seed) - 0.5,
    ragged = fbm(across * 26 + 3, along * 26 + up * 22, 2, seed + 4) - 0.5, // no colour ends along a ruled line
    white = lerp(pale[0] > 0.3 ? 0.8 : 0.5, 0.9, great) * Math.min(1, 1.5 * build.pale),
    to = pale.map((v, i) => lerp(v, WHITE[i], 0.75 * great)),
    low = pads[0][1], // the top of the pads
    muzzle =
      sstep(eyeAlong + 0.08, eyeAlong + 0.17, along + 0.05 * ragged) *
      sstep(low + 0.05, low - 0.02, up + 0.04 * ragged) *
      sstep(0.02, 0.06, x + (low - up) * 0.4 + 0.06 * great),
    chin = sstep(low - 0.08, low - 0.13, up) * sstep(lerp(0.45, 0.25, great), lerp(0.62, 0.45, great), along),
    away = Math.hypot((x - eyeAcross) * 0.8, up - eyeUp, (along - eyeAlong) * 0.6) / eyeSize,
    round = sstep(1.8, 1.25, away + 0.7 * ragged) * lerp(1, 0.55, sstep(eyeAcross, eyeAcross + eyeSize, x)), // the spectacles
    beneath =
      0.6 * sstep(0.1, 0.03, Math.hypot((x - eyeAcross * 0.9) * 0.6, up - eyeUp + 1.7 * eyeSize)) * sstep(eyeAlong - 0.12, eyeAlong, along),
    over =
      great *
      lerp(0.35, 1, how) *
      sstep(0.075, 0.02, Math.hypot((x - eyeAcross * 0.9) * 0.6, up - eyeUp - 1.65 * eyeSize) + 0.06 * ragged) *
      sstep(eyeAlong - 0.16, eyeAlong - 0.06, along), // a tiger's white brow
    cheek = great * sstep(0.2, 0.28, x) * sstep(0.12, 0.0, up),
    bridge = sstep(eyeAlong + 0.02, eyeAlong + 0.1, along) * sstep(0.1, 0.05, x) * sstep(low, low + 0.06, up);
  mixInto(col, to, face * white * Math.max(muzzle, chin, lerp(0.8, 0.35, great) * round, over, beneath * (1 - 0.6 * great), 0.8 * cheek));
  // the hair of the bridge is the shortest there is, and the warmest in colour
  mixInto(
    col,
    body.map((v, i) => v * [1.05, 0.88, 0.74][i]),
    0.6 * face * bridge,
  );
  if (great > 0.5) {
    // a great cat's tear line, from the inner corner of the eye down beside the nose
    const down = clamp((along - eyeAlong - 0.35 * eyeSize) / 0.14, 0, 1),
      tear =
        sstep(
          0.03,
          0.006,
          Math.hypot(x - lerp(eyeAcross - 0.75 * eyeSize, 0.115, down), 0.7 * (up - lerp(eyeUp - 0.45 * eyeSize, 0.05, down))),
        ) * sstep(1, 0.45, down);
    mixInto(col, dark, 0.8 * face * tear);
  }
  if (build.patched) {
    const blaze =
        sstep(0.03, -0.01, x - 0.02 - 0.3 * Math.max(0, along - eyeAlong + 0.02) + 0.06 * wander + 0.04 * ragged) *
        sstep(0.45, 0.62, along),
      below = sstep(low + 0.06, low + 0.02, up + 0.12 * wander + 0.05 * ragged) * sstep(0.3, 0.5, along);
    mixInto(col, WHITE, face * build.patched * Math.max(below, blaze));
    if (Math.max(blaze, below) > 0.5) return;
  }
  if (!how) return;
  const back = (eyeAlong - 0.03 - along) / 0.4, // 0 at the brow to 1 at the nape
    crown = both(past(up, eyeUp + 0.07 + 0.3 * Math.max(0, x - 0.2), 0.03), past(back, -0.02, 0.05)),
    bend = 0.035 * wander,
    half = lerp(0.02, 0.013, great),
    lines = both(
      crown,
      either(
        either(line(x - lerp(0.04, 0.062, back) + bend, half), line(x - lerp(0.165, 0.135, back) + bend, 1.15 * half)),
        either(
          both(past(back, 0.2, 0.1), line(x - lerp(0.27, 0.21, back) + bend, 1.2 * half)),
          either(
            both(past(back, 0.4, 0.1), line(x + 0.2 * bend, 0.7 * half)),
            // where they meet over the eye
            both(line(back - 0.02 - 1.1 * Math.abs(x - 0.105), 0.03), both(past(x, 0.045, 0.02), past(-x, -0.165, 0.02))),
          ),
        ),
      ),
    ),
    rows =
      great > 0.5 ? both(both(crown, past(back, 0.1, 0.05)), both(bars(along * 8.5 + x * 2.8 + wander, 0.18), past(x, 0.025, 0.03))) : -1,
    behind = both(both(past(eyeAlong - along, 0.06, 0.04), past(x, 0.2, 0.03)), past(up, low - 0.09, 0.03)),
    fall = eyeAlong - along,
    cheeks = both(
      behind,
      great > 0.5
        ? both(bars(along * 7.4 + up * 2.5 + wander, 0.18), past(x, 0.255, 0.03))
        : either(line(up - eyeUp + 0.02 + 0.3 * fall + 0.05 * wander, 0.022), line(up - eyeUp + 0.17 + 0.22 * fall + 0.06 * wander, 0.022)),
    ),
    of = Math.max(great > 0.5 ? rows : lines, cheeks);
  mark(col, dark, at, of, face * how, 0.22 * sstep(eyeAlong, eyeAlong - 0.1, along) * sstep(eyeUp, eyeUp + 0.08, up));
}

/**
 * Where a cat's hair stands out: short all over, longer on the cheeks, the belly, the breeches and the tail.
 *
 * @param {object} build The animal's build.
 * @returns {Function} The growth, asked with a point, the way out and the place on the body.
 */
function felineGrowth(build) {
  const corner = felineHead(build).lip.at(-1); // of the mouth
  return ([, y], [, ny, nz], { face, tail, along, across, up }, out) => {
    // behind the line from the eye's outer corner to the jaw, and under the chin
    const cheek =
        face * Math.max(sstep(0.62, 0.4, along) * sstep(0.2, 0.3, Math.abs(across)), sstep(0.8, 0.6, along) * sstep(-0.18, -0.28, up)),
      belly = sstep(-0.3, -0.8, ny) * sstep(0.4, 0.5, y),
      hams = sstep(-0.3, -0.8, nz) * sstep(0.45, 0.6, y),
      rich = Math.max((0.2 + build.ruff) * cheek * 1.15, 0.6 * belly, 0.6 * hams, tail ? 0.6 : 0);
    // none at the lips, whose dark line it would carry out over the cheek
    if (face && (cheek < 0.1 || (along > corner[2] - 0.1 && Math.abs(up - corner[1]) < 0.07))) return;
    out.dense = (0.6 + 0.8 * rich) * (1 + 2 * cheek); // a head is small, and seen the closest
    out.length = build.fur * lerp(0.035, 0.085, Math.min(1, rich));
    out.half = lerp(0.0022, 0.003, Math.min(1, rich));
    out.lift = lerp(0.08, 0.18, Math.min(1, rich));
  };
}

export { felineGrowth, felineMarks };
