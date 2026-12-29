/**
 * A horse's tack, laid on its own skin (animal-horse-body.js, creature-drape.js): the saddle cloth and the saddle over the back, the
 * girth round the barrel behind the elbows, the stirrups hanging from their leathers, the bridle on the head, the reins from the bit
 * back to the rider's hands; and a warhorse's plates.
 *
 * ```js
 * const { x, y, z } = ironsOf(horseBuild('horse')); // where its stirrups hang, in withers heights
 * ```
 *
 * @level part
 * @need a saddle, a bridle, stirrups or a warhorse's armour on a horse of my own build
 * @module
 */

import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { TRS } from '../builder/primitives.js';
import { SHAPES } from './animal-shapes.js';
import { bridle } from './animal-horse-bridle.js';
import { neckBones } from './animal-horse-hair.js';
import { onSkin, sheet, strap } from './creature-drape.js';
import { wayOut } from './creature-hair.js';
import { BONE } from '../../motion/animals/quadruped-rig.js';

const LEATHER = [0.1, 0.054, 0.03],
  SEAT_LEATHER = [0.085, 0.045, 0.024],
  FLAP_LEATHER = [0.105, 0.058, 0.032],
  IRON = [0.32, 0.31, 0.3],
  POLISHED = 0.9, // tags: leather that has been sat on,
  WOVEN = 0.1, // cloth,
  METAL = 1.6,
  LEATHER_Z = 0.205, // where the leathers come out from under the saddle's flaps, and where the irons hang,
  STIRRUP_Z = 0.268,
  LEG = 0.39, // how far below the seat a person's sole is, on a horse of their own size,
  SEAT_FROM = -0.115, // the saddle along the back, from the cantle
  SEAT_TO = 0.225, // to the pommel
  UP = Math.PI / 2,
  REINS_APART = 0.06; // half the width between the rider's hands, where the reins end, in withers heights

// The bones the trunk's hide follows at a place along it, as horse-anatomy.js gives them.
const TRUNK = [
  [-0.155, BONE.hips],
  [-0.075, BONE.root],
  [0.01, BONE.root],
  [0.11, BONE.ribs],
  [0.2, BONE.ribs],
  [0.28, BONE.chest],
];
function trunkBones(z) {
  let i = 0;
  while (i < TRUNK.length - 2 && TRUNK[i + 1][0] < z) i++;
  return [TRUNK[i][1], TRUNK[i + 1][1], 1 - clamp((z - TRUNK[i][0]) / (TRUNK[i + 1][0] - TRUNK[i][0]), 0, 1)];
}
const alongTrunk = p => trunkBones(p[2]);

// A point over the trunk's section at z: `a` round it from the side x > 0 over the back, `lift` off the skin.
const over = (field, z, a, lift, y = 0.77) => onSkin(field, [0, y, z], [Math.cos(a), Math.sin(a), 0], lift);

// Rows of points over the back from z0 to z1 and from the angle a0 to a1; lift(v, a) gives how far off the skin each stands.
const rowsOver = (field, [z0, z1, rows], [a0, a1, cols], lift) =>
  Array.from({ length: rows + 1 }, (_, i) =>
    Array.from({ length: cols + 1 }, (_, j) => {
      const v = i / rows,
        a = lerp(a0, a1, j / cols);
      return over(field, lerp(z0, z1, v), a, lift(v, a));
    }),
  );

/**
 * Saddles and bridles the horse being built.
 * @param {import('../builder/builder.js').GB} builder Its frame in withers heights.
 * @param {object} options
 * @param {object} options.field The horse's own field.
 * @param {object} options.landmarks Its landmarks.
 * @param {object} options.build Its build.
 * @param {number[]} options.cloth The saddle cloth's colour, linear.
 * @param {number} options.detail The detail (0 far, 1 between, 2 near).
 * @param {Function} options.head The head's frame.
 */
function tackUp(builder, { field, landmarks, build, cloth, detail, head }) {
  const fine = detail > 0,
    inside = [0, 0.77, 0.08];
  if (!build.seatless) saddle(builder, field, cloth, detail, inside);
  // the girth, behind the elbows
  builder.tv = POLISHED;
  const girth = [];
  for (let i = 0, n = fine ? 20 : 10; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    girth.push([...over(field, 0.185, a, [0.012, 0.006, 0.004][detail]), Math.cos(a), Math.sin(a), 0]);
  }
  strap(builder, girth, { half: 0.02, thick: 0.005, colour: LEATHER, edges: fine, bind: alongTrunk, ring: true });
  stirrups(builder, field, build, fine);
  reins(builder, field, landmarks, bridle(builder, field, head, build.head, detail), fine);
}

/**
 * Where the treads of a build's stirrups are, in withers heights: how far out from the middle, how high, and how far forward.
 *
 * @param {object} p The animal's build.
 */
const ironsOf = p => ({ x: 0.05 + 0.158 * p.girth, y: 1.02 - (LEG * (p.leathers ?? 1)) / p.size, z: STIRRUP_Z });

// Each stirrup: its leather out from under the flap's edge and down to the iron, which hangs with its tread under the ball of the rider's
// foot, as far below the seat as their leg reaches.
function stirrups(builder, field, build, fine) {
  const { x: out, y: tread } = ironsOf(build),
    high = 0.085,
    [side, top] = over(field, LEATHER_Z, 0.5, 0.03),
    n = fine ? 10 : 4,
    chest = () => [BONE.chest, BONE.chest, 1];
  for (const sign of [-1, 1]) {
    builder.tv = POLISHED;
    strap(
      builder,
      [0, 0.5, 1].map(t => [sign * lerp(side, out, t), lerp(top, tread + high, t), lerp(LEATHER_Z, STIRRUP_Z, t), sign, 0.3, 0]),
      { half: 0.011, thick: 0.004, colour: LEATHER, edges: fine, bind: chest, back: fine },
    );
    builder.tv = METAL;
    // a bow from one end of the tread up round the instep to the other, and the tread
    strap(
      builder,
      Array.from({ length: n + 1 }, (_, i) => {
        const a = lerp(-0.25, Math.PI + 0.25, i / n),
          c = Math.cos(a),
          h = Math.sin(a);
        return [
          sign * out + 0.041 * c * (1 - 0.35 * Math.max(0, h) ** 2),
          tread + 0.012 + (high - 0.012) * Math.max(-0.1, h),
          STIRRUP_Z,
          c,
          h,
          0,
        ];
      }),
      { half: 0.008, thick: 0.005, colour: IRON, edges: fine, bind: chest, back: fine },
    );
    builder.bone = BONE.chest;
    builder.add(SHAPES.box, IRON, TRS(sign * out, tread, STIRRUP_Z, 0.082, 0.008, 0.036));
  }
}

// The cloth over the back and well down each flank, with a darker border; and the saddle on it: a seat dipping between the cantle
// and the pommel, and a flap down each side.
function saddle(builder, field, cloth, detail, inside) {
  const fine = detail > 0,
    clear = [0.02, 0.008, 0.003][detail], // off a skin of few triangles, whose flats lie outside the round they are cut from
    col = [cloth, cloth.map(v => v * 0.6)],
    woven = (out, p, u, v) => {
      const edge = Math.min(v, 1 - v) < 0.07 || Math.min(u, 1 - u) < 0.045 ? 1 : 0,
        weave = 0.93 + 0.14 * (Math.sin(p[2] * 260) * Math.sin(p[1] * 260) > 0 ? 1 : 0);
      for (let i = 0; i < 3; i++) out[i] = col[edge][i] * weave;
      out[3] = WOVEN;
    },
    hide = colour => (out, p, u, v) => {
      const worn = 0.85 + 0.3 * sstep(0.5, 0.2, Math.abs(v - 0.45)) * sstep(0.5, 0.1, Math.abs(u - 0.5));
      for (let i = 0; i < 3; i++) out[i] = colour[i] * worn;
      out[3] = POLISHED;
    },
    down = -0.52;
  sheet(
    builder,
    rowsOver(field, [-0.19, 0.265, fine ? 12 : 5], [down, Math.PI - down, fine ? 24 : 10], (v, a) => {
      const hem = Math.min(v, 1 - v, (a - down) / 1.6, (Math.PI - down - a) / 1.6);
      return clear + 0.007 * sstep(0, 0.05, hem) + 0.006 * sstep(0.7, 1, v); // it stands clear of the shoulder blade in front
    }),
    woven,
    { bind: alongTrunk, inside },
  );
  // the seat's height over the back: high at the cantle, low where the rider sits, up again to the pommel, its sides falling to the flaps
  const rise = v => 0.026 + 0.062 * sstep(0.34, 0.03, v) ** 1.4 + 0.05 * sstep(0.68, 0.94, v) - 0.03 * sstep(0.95, 1, v),
    round = v => lerp(0.95, 0.5, sstep(0.25, 0.85, v)); // broad behind, narrow in front, radians to either side of the spine
  const rows = fine ? 14 : 6,
    cols = fine ? 14 : 6;
  sheet(
    builder,
    Array.from({ length: rows + 1 }, (_, i) =>
      Array.from({ length: cols + 1 }, (_, j) => {
        const v = i / rows,
          u = (j / cols) * 2 - 1,
          body = sstep(0, 0.06, v) * sstep(0, 0.04, 1 - v);
        return over(field, lerp(SEAT_FROM, SEAT_TO, v), UP - u * round(v), clear + 0.009 + rise(v) * body * (1 - Math.abs(u) ** 3));
      }),
    ),
    hide(SEAT_LEATHER),
    { bind: alongTrunk, inside },
  );
  for (const side of [1, -1])
    sheet(
      builder,
      Array.from({ length: (fine ? 8 : 3) + 1 }, (_, i, n = fine ? 8 : 3) =>
        Array.from({ length: (fine ? 6 : 3) + 1 }, (_, j, m = fine ? 6 : 3) => {
          // the flap: broad under the seat, forward at the knee, its lower edge round
          const v = i / n,
            u = j / m,
            z = lerp(lerp(-0.05, 0.02, v ** 2), lerp(0.19, 0.225, Math.sin(v * 2.4)) - 0.05 * v ** 4, u),
            a = lerp(1.0, -0.36 + 0.24 * (2 * u - 1) ** 2, v);
          return over(field, z, side > 0 ? a : Math.PI - a, clear + 0.016 + 0.006 * Math.min(1, 6 * Math.min(u, 1 - u, 1 - v)));
        }),
      ),
      hide(FLAP_LEATHER),
      { bind: alongTrunk, inside },
    );
}

// The reins: from each ring of the bit back along the neck to the rider's hands over the withers, slack in the middle. Their far ends
// follow the crest bone, which a rider's hands carry.
function reins(builder, field, landmarks, bits, fine) {
  const spans = fine ? 14 : 5,
    out = [0, 0, 0];
  builder.tv = POLISHED;
  for (const side of [-1, 1]) {
    const from = bits[side],
      to = [side * REINS_APART, landmarks.hands[0], landmarks.hands[1]],
      line = [];
    for (let i = 0; i <= spans; i++) {
      const t = i / spans,
        sag = Math.sin(Math.PI * t);
      const at = [lerp(from[0], to[0], t) + side * 0.03 * sag, lerp(from[1], to[1], t) - 0.05 * sag, lerp(from[2], to[2], t)];
      // they lie along the side of the neck, never in it, and are buckled round the ring itself
      while (i && wayOut(field, at[0], at[1], at[2], out) < 0.012) at[0] += side * 0.006;
      line.push([...at, side, 0.15, 0, t]);
    }
    strap(builder, line, {
      half: 0.007,
      thick: 0.003,
      colour: LEATHER,
      edges: fine,
      bind: p => [BONE.head, BONE.crest, 1 - p[6]],
      back: fine,
    });
  }
}

/** How many plates a piece of barding is made of, along its length: lames that overlap, each darker at its lower edge. */
const LAMES = { crupper: 7, peytral: 4, crinet: 8, chanfron: 3 };

/**
 * Barding: a warhorse's armour over its own body, in plates of `metal` (linear [r, g, b]): the crupper over the croup and down the
 * quarters behind the saddle cloth, the peytral across the breast, the crinet of lames up the crest of the neck, and the chanfron down
 * the face. The arguments are `tackUp`'s, the plates' colour for the cloth's.
 *
 * @param {import('../builder/builder.js').GB} builder Takes the plates.
 * @param {object} options
 * @param {object} options.field The body's field.
 * @param {object} options.landmarks The body's landmarks.
 * @param {object} options.build The horse's build.
 * @param {number[]} options.metal The plates' colour, linear.
 * @param {number} options.detail The detail: 0 far.
 * @param {Function} options.head The head's frame (`headFrame`).
 */
function bard(builder, { field, landmarks, build, metal, detail, head }) {
  const fine = detail > 0,
    plates = n => (out, at, u, v) => {
      const lame = (v * n) % 1,
        shade = lame > 0.86 ? 0.55 : 1.05 - 0.2 * lame;
      for (let i = 0; i < 3; i++) out[i] = metal[i] * shade;
      out[3] = METAL;
    },
    // each lame stands out over the next, so that the light catches their edges
    step = (v, n) => 0.007 * (1 - ((v * n) % 1)),
    crupper = fine ? 28 : 7;
  sheet(
    builder,
    rowsOver(field, [-0.47, -0.17, crupper], [-0.42, Math.PI + 0.42, fine ? 20 : 8], v => 0.012 + step(v, LAMES.crupper)),
    plates(LAMES.crupper),
    { bind: alongTrunk, inside: [0, 0.77, -0.3] },
  );
  // the peytral hangs round the breast from one shoulder to the other
  const rows = fine ? 12 : 4,
    cols = fine ? 16 : 7;
  sheet(
    builder,
    Array.from({ length: rows + 1 }, (_, i) =>
      Array.from({ length: cols + 1 }, (_, j) => {
        const v = i / rows,
          a = lerp(-1.45, 1.45, j / cols);
        return onSkin(
          field,
          [0, lerp(0.84, 0.58, v) + 0.05 * Math.abs(a) ** 2 * 0.4, 0.27],
          [Math.sin(a), 0, Math.cos(a)],
          0.016 + 0.026 * Math.sin(a) ** 2 + step(v, LAMES.peytral), // clear of the points of the shoulder as they swing
        );
      }),
    ),
    plates(LAMES.peytral),
    { bind: () => [BONE.chest, BONE.chest, 1], inside: [0, 0.7, 0.3] },
  );
  // the crinet along the crest, each lame on the bones of the neck under it
  const [y0, z0] = landmarks.neck,
    [y1, z1] = landmarks.poll,
    length = Math.hypot(y1 - y0, z1 - z0),
    crinet = fine ? 32 : 8;
  sheet(
    builder,
    Array.from({ length: crinet + 1 }, (_, i) =>
      Array.from({ length: (fine ? 10 : 4) + 1 }, (_, j) => {
        const v = i / crinet,
          u = lerp(0.08, 0.95, v),
          a = lerp(-1.1, 1.1, j / (fine ? 10 : 4));
        return onSkin(
          field,
          [0, lerp(y0, y1, u), lerp(z0, z1, u)],
          [Math.sin(a), (Math.cos(a) * (z1 - z0)) / length, (-Math.cos(a) * (y1 - y0)) / length],
          0.009 + step(v, LAMES.crinet),
        );
      }),
    ),
    plates(LAMES.crinet),
    {
      bind: at => neckBones(((at[1] - y0) * (y1 - y0) + (at[2] - z0) * (z1 - z0)) / (length * length)),
      inside: [0, lerp(y0, y1, 0.5), lerp(z0, z1, 0.5)],
    },
  );
  // the chanfron, from the poll down the face to above the nostrils, narrowing past the eyes
  const face = fine ? 15 : 4,
    o = head(0, -0.02, 0),
    way = a => {
      const v = head(Math.sin(a), -0.02 + Math.cos(a), 0).map((c, i) => c - o[i]),
        n = Math.hypot(...v);
      return v.map(c => c / n);
    };
  sheet(
    builder,
    Array.from({ length: face + 1 }, (_, i) =>
      Array.from({ length: (fine ? 8 : 4) + 1 }, (_, j) => {
        const v = i / face,
          wide = lerp(0.95, 0.62, sstep(0.08, 0.35, v));
        return onSkin(
          field,
          head(0, -0.02, lerp(0.03, 0.335, v)),
          way(lerp(-wide, wide, j / (fine ? 8 : 4))),
          0.006 + step(v, LAMES.chanfron) * 0.6,
        );
      }),
    ),
    plates(LAMES.chanfron),
    { bind: () => [BONE.head, BONE.head, 1], inside: head(0, -0.03, 0.15) },
  );
}

export { bard, ironsOf, tackUp };
