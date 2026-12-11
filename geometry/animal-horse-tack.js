import * as THREE from 'three';
import { TRS } from './primitives.js';
import { SHAPES } from './animal-shapes.js';
import { tube } from './animal-skin.js';
import { bridle } from './animal-horse-bridle.js';
import { headStations } from './animal-horse-head.js';
import { BONE } from '../motion/quadruped.js';

// ════════════════════════════════════════════════════════════════════════
//  A horse's tack, fitted to its own body (animal-horse-body.js): the saddle cloth and the saddle lie on the trunk's sections, the
//  girth goes round the barrel behind the elbows, the stirrups hang from their leathers, the bridle is strapped to
//  the head, and the reins run from the bit back to the rider's hands.
// ════════════════════════════════════════════════════════════════════════
const LEATHER = [0.16, 0.09, 0.05],
  WORN = [0.24, 0.15, 0.09],
  IRON = [0.32, 0.31, 0.3],
  TRUNK = [BONE.hips, BONE.chest, BONE.neck, BONE.neck2, BONE.head],
  POLISHED = 0.9, // tags: leather that has been sat on,
  WOVEN = 0.1, // cloth,
  METAL = 1.6,
  BARREL = 10, // how many of the trunk's stations are the body (the rest are the neck)
  REINS_APART = 0.06; // half the width between the rider's hands, where the reins end, in withers heights

// The trunk's section at z along the body, between the stations either side of it.
function sectionAt(S, z) {
  let i = 1;
  while (i < BARREL - 2 && S[i + 1][1] < z) i++;
  const t = (z - S[i][1]) / (S[i + 1][1] - S[i][1]);
  return S[i].map((v, k) => v + (S[i + 1][k] - v) * t);
}
// That section, standing off the body by `grow`, its top raised by `lift` more.
function over(S, z, grow, lift = 0) {
  const s = sectionAt(S, z);
  s[2] += grow;
  s[3] += grow + lift;
  s[4] += grow;
  return s;
}

// Saddles and bridles a horse. b: the mesh being built, in withers heights; S: the trunk's stations; A: its joints; cloth: the
// saddle cloth's colour; q: the detail (0 far, 1 between, 2 near); HM: the head's place; K: the horse's size.
function tackUp(b, S, A, p, cloth, q, HM, K) {
  const fine = q > 0,
    zF = A.fetlock[1],
    around = fine ? 16 : 8,
    plain = c => col => {
      col[0] = c[0];
      col[1] = c[1];
      col[2] = c[2];
      col[3] = c === cloth ? WOVEN : POLISHED;
    },
    // the cloth: over the back and well down each flank, with a darker border
    woven = (col, x, y, z, nx, ny, nz, a, v) => {
      const edge = Math.min(v, 1 - v) < 0.12 || Math.abs(a - Math.PI / 2) > 1.95 ? 0.6 : 1,
        weave = 0.92 + 0.16 * (Math.sin(z * 260) * Math.sin(y * 260) > 0 ? 1 : 0);
      col[0] = cloth[0] * edge * weave;
      col[1] = cloth[1] * edge * weave;
      col[2] = cloth[2] * edge * weave;
      col[3] = WOVEN;
    };
  if (!p.seatless) {
    tube(
      b,
      [zF - 0.44, zF - 0.34, zF - 0.2, zF - 0.06, zF + 0.0].map(z => over(S, z, 0.008)),
      {
        chain: TRUNK,
        arc: [-0.62, Math.PI + 0.62],
        around,
        sub: fine ? 2 : 1,
        coat: woven,
      },
    );
    // the saddle: a seat between a pommel and a cantle, and a flap down each side
    tube(
      b,
      [
        over(S, zF - 0.37, 0.02, 0.07),
        over(S, zF - 0.33, 0.022, 0.035),
        over(S, zF - 0.22, 0.022, 0.012),
        over(S, zF - 0.1, 0.022, 0.03),
        over(S, zF - 0.06, 0.02, 0.075),
        over(S, zF - 0.035, 0.012, 0.03),
      ],
      {
        chain: TRUNK,
        arc: [0.5, Math.PI - 0.5],
        around: fine ? 12 : 6,
        sub: fine ? 2 : 1,
        coat: plain(LEATHER),
      },
    );
    for (const [a0, a1] of [
      [-0.42, 0.62],
      [Math.PI - 0.62, Math.PI + 0.42],
    ])
      tube(
        b,
        [zF - 0.3, zF - 0.2, zF - 0.1].map(z => over(S, z, 0.017)),
        { chain: TRUNK, arc: [a0, a1], around: fine ? 6 : 4, sub: 1, coat: plain(WORN) },
      );
  }
  // the girth, behind the elbows
  tube(
    b,
    [zF - 0.135, zF - 0.1].map(z => over(S, z, 0.012)),
    { chain: TRUNK, around, sub: 1, coat: plain(LEATHER) },
  );
  // stirrups on their leathers
  const side = sectionAt(S, zF - 0.19),
    out = side[2] - 0.012,
    lift = p.stirrupLift || 0;
  b.bone = BONE.chest;
  for (const s of [-1, 1]) {
    b.tv = POLISHED;
    b.add(SHAPES.box, LEATHER, TRS(s * out, 0.52 + lift / 2, zF - 0.19, 0.008, 0.33 - lift, 0.022));
    b.tv = METAL;
    b.add(SHAPES.box, IRON, TRS(s * out, 0.46 + lift, zF - 0.19, 0.06, 0.008, 0.04));
    for (const e of [-1, 1])
      b.add(SHAPES.box, IRON, TRS(s * out + e * 0.028, 0.46 + lift, zF - 0.19, 0.007, 0.065, 0.026, 0, 0, -e * 0.22));
  }
  // the bridle, on the head, and where the reins are buckled to its bit
  const M0 = b.M;
  b.M = HM;
  const bit = bridle(b, p.head, q);
  b.M = M0;
  // the reins: from each ring of the bit back along the neck to the rider's hands over the withers, slack in the middle. Their
  // far ends follow the crest bone, which a rider's hands carry
  const hand = [REINS_APART, A.hands[0], A.hands[1]],
    SPANS = fine ? 8 : 3,
    v = new THREE.Vector3();
  b.tv = POLISHED;
  for (const s of [-1, 1]) {
    const from = v
        .set(bit[s][0], bit[s][1], bit[s][2])
        .applyMatrix4(HM)
        .toArray()
        .map(c => c / K),
      at = i => {
        const t = i / SPANS,
          sag = 0.05 * Math.sin(Math.PI * t);
        return [
          from[0] + (s * hand[0] - from[0]) * t + s * 0.03 * Math.sin(Math.PI * t),
          from[1] + (hand[1] - from[1]) * t - sag,
          from[2] + (hand[2] - from[2]) * t,
          1 - t,
        ];
      },
      put = (q, dy) => b.raw(q[0], q[1] + dy, q[2], s, 0.2, 0, LEATHER[0], LEATHER[1], LEATHER[2], BONE.head, BONE.crest, q[3]);
    for (let i = 0; i < SPANS; i++) {
      const P = at(i),
        Q = at(i + 1);
      put(P, 0);
      put(Q, 0);
      put(Q, 0.014);
      put(P, 0);
      put(Q, 0.014);
      put(P, 0.014);
    }
  }
}

// A trunk's or a head's stations, from..to, standing off the skin by `grow`.
const grown = (S, from, to, grow) => S.slice(from, to + 1).map(s => [s[0], s[1], s[2] + grow, s[3] + grow, s[4] + grow, ...s.slice(5)]);

/** How many plates a piece of barding is made of, along its length: lames that overlap, each darker at its lower edge. */
const LAMES = { crupper: 7, peytral: 3, crinet: 8, chanfron: 3 };

// Barding: a warhorse's armour over its own body, in plates of `metal` (linear [r, g, b]). The crupper over the croup and down
// the quarters behind the saddle cloth, the peytral across the breast, the crinet of lames up the crest of the neck under the
// mane, and the chanfron down the face. The arguments are tackUp's, the plates' colour for the cloth's.
function bard(b, S, A, p, metal, q, HM) {
  const fine = q > 0,
    zF = A.fetlock[1],
    plates = n => (col, x, y, z, nx, ny, nz, a, v) => {
      const lame = (v * n) % 1,
        shade = (0.78 + 0.3 * ny) * (lame > 0.82 ? 0.62 : 1 - 0.12 * lame);
      col[0] = metal[0] * shade;
      col[1] = metal[1] * shade;
      col[2] = metal[2] * shade;
      col[3] = METAL;
    };
  // the crupper, from the buttocks to the saddle cloth's edge
  tube(b, [...grown(S, 1, 4, 0.016), over(S, zF - 0.42, 0.016)], {
    chain: TRUNK,
    arc: [-0.5, Math.PI + 0.5],
    around: fine ? 14 : 7,
    sub: fine ? 2 : 1,
    coat: plates(LAMES.crupper),
  });
  // the peytral, round the breast below the neck
  tube(b, [over(S, zF + 0.03, 0.018), ...grown(S, 9, 10, 0.018)], {
    chain: TRUNK,
    arc: [-Math.PI - 0.15, 0.15],
    around: fine ? 12 : 6,
    sub: 1,
    coat: plates(LAMES.peytral),
  });
  // the crinet, along the crest
  tube(b, grown(S, 10, 13, 0.012), {
    chain: TRUNK,
    arc: [0.35, Math.PI - 0.35],
    around: fine ? 8 : 4,
    sub: fine ? 2 : 1,
    coat: plates(LAMES.crinet),
  });
  // the chanfron, from the poll down the face to above the nostrils
  const M0 = b.M;
  b.M = HM;
  tube(b, grown(headStations(p.head), 1, 6, 0.006), {
    chain: [BONE.head],
    arc: [0.7, Math.PI - 0.7],
    around: fine ? 6 : 3,
    sub: 1,
    coat: plates(LAMES.chanfron),
  });
  b.M = M0;
}

export { bard, tackUp };
