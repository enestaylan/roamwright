/**
 * A person's arms: each one surface lofted from its shoulder down, bending smoothly at the elbow, its sleeve's cloth and cuff,
 * and the hands at their ends (figure-hands.js).
 *
 * @level part
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { loft } from './figure-sculpt.js';
import { SMOOTH, creases, falls, folded, pouch, refined } from './cloth-folds.js';
import { WRIST, buildHands } from './figure-hands.js';
import { wristShare } from './hand-skin.js';
import { ARM_L, ARM_R, FORE_L, FORE_R, HAND_L, HAND_R, ROOT, SHOULDERS } from '../bodies/figure-bones.js';
import { paint } from '../builder/stuff.js';
import { ARM_SHARE } from './figure-trunk.js';
import { along, armGirth, edged } from './figure-limbs.js';

// A person's arms (figure-body.js): each one surface lofted from its shoulder down, bending smoothly at the elbow,
// its rings following the muscles under the sleeve; a near body's sleeve hangs on it as cloth does. The hands are figure-hands.js's.

const FINE_RING = true;
// The shoulder's round is the arm's own (the deltoid): its top closes over the joint as a dome a little larger than the trunk's
// cap (figure-trunk.js), which it hides, so the arm does not come out from under the cap's rim (a ragged line of teeth where two
// surfaces crossed at a grazing angle). Over the cap's middle it bends with the trunk as much as the cap does (ARM_SHARE in
// figure-trunk.js), so a raised arm does not carry it under the armpit as a ball; under it, the arm takes it over. The dome's
// rings: degrees of latitude about the cap's middle (90 its top, negative under it) and how much of it goes with the arm; and
// how far it stands off the cap, in metres.
const DOME = [
    [80, ARM_SHARE],
    [62, ARM_SHARE, FINE_RING],
    [42, ARM_SHARE],
    [21, ARM_SHARE, FINE_RING],
    [0, ARM_SHARE],
    [-18, lerp(ARM_SHARE, 1, 0.5), FINE_RING],
    [-34, lerp(ARM_SHARE, 1, 0.82)],
  ],
  DOME_OVER = 0.005;
// The arm, for a girth of 1: half-width, half-depth, how far out from the bone's line its middle lies and how far forward,
// and how much of the ring the forearm carries (0 the upper arm's, 1 the forearm's). The upper arm's rings are placed between
// where the shoulder's cap ends on it (0), which is lower on a thick arm, and the elbow (1): the first number is that share.
// The forearm's are at heights below the shoulder's joint.
const FINE = true,
  ELBOW = -0.33,
  UPPER_ARM = [
    [-0.135, 0.053, 0.06, 0, 0, 0], //          under the cap, 4 mm inside it (at its fullest here, the arm came out through
    [0, 0.053, 0.06, 0.003, 0, 0], //            the cap's underside at a grazing angle, in a ragged line round it)
    [0.16, 0.0525, 0.06, 0.003, 0.001, 0, FINE], // the deltoid

    [0.33, 0.0505, 0.059, 0.001, 0.003, 0], //  where it ends: the arm is narrowest across here
    [0.49, 0.049, 0.062, 0, 0.005, 0], //       the biceps' belly, deeper than it is wide and forward of the bone
    [0.67, 0.046, 0.057, 0, 0.004, 0, FINE],
    [0.84, 0.043, 0.05, 0, 0.001, 0.15],
  ],
  ARM = [
    [ELBOW, 0.0435, 0.046, 0, -0.002, 0.5], //   the elbow, wider across than deep
    [-0.37, 0.046, 0.047, 0.002, 0.001, 0.85], // the forearm's swell just under it
    [-0.415, 0.044, 0.045, 0.002, 0.001, 1, FINE],
    [-0.47, 0.038, 0.04, 0.001, 0, 1],
    [-0.535, 0.031, 0.035, 0, 0, 1, FINE],
    [-0.596, 0.0255, 0.031, 0, 0, 1], //         the wrist, flat: the palm faces the thigh
  ],
  // the arm's end within the hand, which takes over at the wrist (figure-hands.js): how high, half its thickness and breadth; farther off only
  // the last, which closes the arm
  INTO_HAND = [
    [-0.643, 0.0162, 0.0235],
    [-0.653, 0.009, 0.0155],
    [-0.6655, 0.002, 0.004],
  ],
  // An arm whose hand was cut off ends in a healed stump a little past the wrist, rounded over and narrower than
  // the wrist where the skin was drawn together: below the wrist's ring, and its share of the wrist's girth.
  STUMP = [
    [0.012, 0.96],
    [0.024, 0.84],
    [0.033, 0.62],
    [0.038, 0.34],
    [0.04, 0.05],
  ],
  SLEEVE = 1.07, //      a sleeve's girth over the arm's,
  CUFF = [0.004, 0.006], // how much wider than the arm its end stands, and how far up it the wrist goes in
  BRACER = [-0.375, 0.0035]; // a leather bracer or a vambrace: where it begins, and how far it stands off the sleeve

/**
 * Half the width and half the depth of a look's arm at the shoulder, which the trunk's cap is sized for (the deltoid's round; the
 * arm's own rings lie inside it).
 *
 * @param {object} look The look.
 * @param {number} look.w How broadly the person is built, 1 for most.
 * @param {boolean} [look.bare] Whether the arm is bare.
 * @param {number} [look.gaunt=0] How starved they are, 0 to 1.
 * @param {0 | 1} look.fem 0 for a man's body, 1 for a woman's.
 */
const SHOULDER = [0.0585, 0.064],
  shoulderOf = ({ w, fem, bare, gaunt = 0 }) => SHOULDER.map(r => r * armGirth(w, fem, gaunt) * (bare ? 1 : SLEEVE));

// How a sleeve of cloth hangs on a near body's arm (the far bodies' sleeves keep the arm's own line, a little larger): how far
// it stands off the arm at heights below the shoulder's joint (metres), where it creases at the elbow, how it falls down the
// upper arm, and how it is stacked on its cuff or pouches over a bracer; and the bands of closer rings its folds need
// ([from, to, metres apart]). A gown's sleeve is cut close; a robe's is wide.
const SLEEVES = {
    cloth: {
      slack: [
        [-0.09, 0],
        [-0.17, 0.008],
        [-0.25, 0.008],
        [ELBOW, 0.009],
        [-0.44, 0.011],
        [-0.55, 0.014],
        [-0.596, 0.007],
      ],
      elbow: { at: ELBOW - 0.005, span: [0.06, 0.065], wave: 0.042, deep: 0.007, round: 0.3 },
      falls: { from: -0.07, to: -0.3, n: 2, deep: 0.004, full: 0.6 },
      stack: { at: -0.556, span: [0.04, 0.05], wave: 0.04, deep: 0.006, round: 0.75, lean: 0.2 },
      over: { tall: 0.08, out: 0.006 },
    },
    gown: {
      slack: [
        [-0.09, 0],
        [-0.2, 0.002],
        [-0.5, 0.002],
        [-0.596, 0.005],
      ],
      elbow: { at: ELBOW - 0.005, span: [0.055, 0.06], wave: 0.04, deep: 0.0035, round: 0.2 },
      falls: { from: -0.07, to: -0.3, n: 2, deep: 0.0015, full: 0.6 },
      stack: { at: -0.56, span: [0.035, 0.04], wave: 0.04, deep: 0.0025, round: 0.7, lean: 0.2 },
      over: { tall: 0.05, out: 0.002 },
    },
    // a robe's: wide, and deeper behind the arm the lower it hangs, so that it falls under a forearm that is raised; its end
    // hangs lower behind the wrist (`dip`), open, the cloth's inner side seen `inside` metres up it
    robe: {
      slack: [
        [-0.09, 0],
        [-0.2, 0.007],
        [ELBOW, 0.009],
        [-0.45, 0.011],
        [-0.596, 0.01],
      ],
      back: [
        [-0.16, 0],
        [ELBOW, 0.014],
        [-0.45, 0.034],
        [-0.596, 0.06],
      ],
      elbow: { at: ELBOW - 0.005, span: [0.06, 0.065], wave: 0.045, deep: 0.006, round: 0.3 },
      falls: { from: -0.12, to: -0.63, n: 3, deep: 0.007, full: 0.7 },
      dip: [0.032, -0.47],
      inside: [0.04, 0.5],
    },
  },
  SLEEVE_OF = { robe: 'robe', gown: 'gown' },
  // A jerkin's shoulder, over the shirt's sleeve: the dome of the arm's own shoulder again, standing `off` it, its rings at
  // these degrees about the cap's middle, and its edge turned under ([how far down, how far in]).
  WING = { off: 0.0075, rings: [80, 52, 26, 0, -15], edge: [0.003, 0.007] },
  SLEEVE_BANDS = [
    [-0.07, -0.596, 0.055],
    [ELBOW + 0.056, ELBOW - 0.056, 0.014],
    [-0.526, -0.596, 0.014],
  ],
  BRACED_BANDS = [
    [-0.07, BRACER[0], 0.055],
    [ELBOW + 0.056, BRACER[0], 0.0135],
  ],
  BRACER_NEAR = { off: 0.0055, pouch: { tall: 0.085, out: 0.0075 }, lip: 0.0035 }, // a near bracer: how far it stands off the sleeve, how the sleeve pouches over its top, and how far its edges are turned out
  CUFF_BAND = [0.014, 0.0018], // a near sleeve's hem: how tall the band of doubled cloth at its end is, and how much thicker
  SLEEVE_SEED = 0x51ee7e5; // the sleeves' own run of chances, from the person's seed

// What a near body's sleeve adds to the arm it is on: how far it stands off at a height, how much deeper it hangs behind the
// arm, and its folds from the shoulder's seam (`seam`) down to where the cloth ends (`end`), over a bracer if one is worn.
function sleeveCloth(sleeve, braced, seam, end, rand) {
  const fields = [
    creases(braced ? { ...sleeve.elbow, span: [ELBOW - BRACER[0] + 0.01, sleeve.elbow.span[1]] } : sleeve.elbow, rand),
    falls(sleeve.falls, rand),
  ];
  if (braced) fields.push(pouch({ at: BRACER[0], ...BRACER_NEAR.pouch }, rand));
  else if (sleeve.stack) fields.push(creases(sleeve.stack, rand), pouch({ at: end, ...sleeve.over }, rand));
  const field = folded(fields, seam);
  return {
    slack: y => along(sleeve.slack, y),
    back: y => (sleeve.back && !braced ? along(sleeve.back, y) : 0),
    relief: (y, a) => (y <= end ? 0 : field.relief(y, a) * Math.min(1, (y - end) / 0.012)),
    crease: field.tight,
  };
}
// How much of the shoulder's dome goes with the arm at so many degrees about the cap's middle (DOME).
function domeShare(degrees) {
  let i = 1;
  while (i < DOME.length - 1 && DOME[i][0] > degrees) i++;
  return lerp(DOME[i - 1][1], DOME[i][1], clamp((DOME[i - 1][0] - degrees) / (DOME[i - 1][0] - DOME[i][0]), 0, 1));
}
// A jerkin's shoulder over the sleeve of the arm at x (WING): the cap's middle is at capY below the shoulders' joints, the
// arm's dome has the radius domeR and the half-depth domeDeep.
function shoulderWing(body, x, capY, domeR, domeDeep, upper, colour) {
  const rings = WING.rings.map(degrees => {
      const a = (degrees * Math.PI) / 180;
      return [
        capY + (domeR + WING.off) * Math.sin(a),
        (domeR + WING.off) * Math.cos(a),
        (domeDeep + WING.off) * Math.cos(a),
        0,
        0,
        colour,
        upper,
        ROOT,
        domeShare(degrees),
      ];
    }),
    last = rings[rings.length - 1];
  rings.push(
    edged(last, last[0] - WING.edge[0], -WING.edge[1] * 0.4, colour),
    edged(last, last[0] - WING.edge[0] * 0.5, -WING.edge[1], colour),
  );
  rings[rings.length - 1].under = true;
  loft(body, x, SHOULDERS, 0, rings, 12, { joined: true, tint: (p, a, ring) => (ring.under ? 0.6 : 1) });
}

/**
 * Both arms of a figure in their sleeves, or bare, from the shoulder to the wrist, with the cuffs and bracers its clothes ask for.
 *
 * @param {object} fig The figure being built.
 */
function arms(fig) {
  const { body, L: look, fem, w, skin, sx, leather, trunk, lod } = fig,
    sleeve = look.bare ? skin : fig.shirt,
    girth = armGirth(w, fem, fig.gaunt),
    worn = look.bare ? 1 : SLEEVE,
    braced = look.garb === 'armor' || look.garb === 'leather',
    fore = braced ? leather : sleeve,
    capFoot = trunk.capFoot - SHOULDERS,
    capY = trunk.capY - SHOULDERS,
    domeR = trunk.capR + DOME_OVER,
    domeDeep = trunk.capDeep + DOME_OVER,
    under = capY - domeR * Math.sin((-DOME[DOME.length - 1][0] * Math.PI) / 180), // the dome's last ring: the arm's own begin below it
    clothed = !lod && !look.bare, // a near body's sleeve hangs as cloth does
    cut = SLEEVES[SLEEVE_OF[look.garb] || 'cloth'],
    own = [...UPPER_ARM.map(([t, ...row]) => [lerp(capFoot, ELBOW, t), ...row]).filter(row => row[0] < under - 0.01), ...ARM],
    rows = clothed ? refined(own, braced ? BRACED_BANDS : SLEEVE_BANDS) : own,
    rand = mulberry32(fig.seed ^ SLEEVE_SEED),
    off = clothed ? BRACER_NEAR.off : BRACER[1],
    wristY = ARM[ARM.length - 1][0];
  for (const [side, upper] of [
    [-1, ARM_L],
    [1, ARM_R],
  ]) {
    const lower = side < 0 ? FORE_L : FORE_R,
      one = look.onearm && side === -1,
      armEnd = look.onearm === 'shoulder' ? -0.042 : ELBOW + 0.06,
      bracer = braced && !one,
      cloth = clothed ? sleeveCloth(cut, bracer, under - 0.012, one ? ELBOW + 0.06 : bracer ? BRACER[0] : wristY, rand) : null,
      wide = cloth && cut.dip && !bracer && !one && !look.handless ? cut : null, // a wide sleeve, open at its end
      rings = DOME.map(([degrees, share, fine]) => {
        const a = (degrees * Math.PI) / 180,
          ring = [capY + domeR * Math.sin(a), domeR * Math.cos(a), domeDeep * Math.cos(a), 0, 0, sleeve, upper, ROOT, share];
        if (fine) ring.fine = true;
        return ring;
      });
    for (const [y, rx, rz, out, fwd, low, fine] of rows) {
      if (one && y < armEnd) break;
      const on = braced && y < BRACER[0] ? off : cloth ? cloth.slack(y) : 0,
        back = wide ? cloth.back(y) : 0,
        ring = [
          y,
          rx * girth * worn + on,
          rz * girth * worn + on + back / 2,
          side * out * girth,
          fwd * girth - back / 2,
          y < BRACER[0] ? fore : sleeve,
          low < 0.5 ? upper : lower,
          low < 0.5 ? lower : upper,
          low < 0.5 ? 1 - low : low,
        ];
      if (fine) ring.fine = true;
      if (wide) ring.dip = sstep(wide.dip[1], wristY, y);
      if (braced && y < BRACER[0] && rings[rings.length - 1][5] !== fore) {
        // the bracer's edge: the sleeve goes in under it
        const under = ring.slice();
        under[0] = BRACER[0];
        under[1] -= on;
        under[2] -= on;
        under[5] = sleeve;
        under.fine = true;
        rings.push(under);
        if (clothed)
          rings.push(edged(ring, BRACER[0] - 0.001, BRACER_NEAR.lip, fore), edged(ring, BRACER[0] - 0.006, BRACER_NEAR.lip, fore)); // its top edge, turned out a little
        rings.push([BRACER[0] - (clothed ? 0.011 : 0.002), ring[1], ring[2], ring[3], ring[4], fore, ring[6], ring[7], ring[8]]);
      }
      rings.push(ring);
    }
    if (one)
      rings.push([look.onearm === 'shoulder' ? armEnd - 0.02 : ELBOW + 0.04, 0.02 * girth, 0.02 * girth, 0, 0, sleeve, upper]); // the sleeve closed over what is left of the arm
    else if (look.handless) {
      const wrist = rings[rings.length - 1];
      for (const [under, share] of STUMP)
        rings.push([wrist[0] - under, wrist[1] * share, wrist[2] * share, wrist[3], wrist[4], skin, lower]);
    } else {
      const end = rings[rings.length - 1],
        hand = side < 0 ? HAND_L : HAND_R;
      let inside = CUFF[1];
      if (!look.bare) {
        // the sleeve's end stands off the wrist, which goes up into it
        end[1] += CUFF[0];
        end[2] += CUFF[0];
        if (clothed && !braced) hemmed(rings, end);
        if (clothed && braced) rings.splice(rings.length - 1, 0, edged(end, end[0] + 0.006, BRACER_NEAR.lip, fore)); // the bracer's lower edge
        if (wide) {
          // the cloth's inner side, up to where the arm fills it
          inside = wide.inside[0];
          const lining = edged(end, end[0] + inside, -0.004, sleeve);
          lining.shade = wide.inside[1];
          rings.push(lining);
        }
        rings.push([end[0] + inside, WRIST[1] * girth + 0.002, WRIST[2] * girth + 0.002, 0, 0, skin, lower]);
        rings[rings.length - 1].fine = true;
      }
      // (a centimetre from the wrist: not farther off, where nobody sees it)
      if (!lod)
        rings.push([
          -0.607,
          lerp(WRIST[1], ARM[ARM.length - 1][1], 0.6) * girth,
          lerp(WRIST[2], ARM[ARM.length - 1][2], 0.6) * girth,
          0,
          0,
          skin,
          lower,
        ]);
      const ends = lod ? INTO_HAND.slice(-1) : INTO_HAND;
      rings.push(...[WRIST, ...ends].map(([y, thick, wide]) => [y, thick, wide, 0, 0, skin, hand, lower, wristShare(y)]));
    }
    loft(body, side * sx, SHOULDERS, 0, rings, 12, {
      joined: true,
      relief: cloth?.relief,
      crease: cloth?.crease ?? (look.bare ? null : SMOOTH),
      kind: fig.shirtCloth,
      // a wide sleeve's end hangs lower behind the wrist
      lay: wide ? (p, a, ring) => ring.dip && (p[1] -= wide.dip[0] * ring.dip * Math.max(0, -Math.sin(a)) ** 2) : null,
      tint: wide ? (p, a, ring) => ring.shade || 1 : null,
    });
    if (clothed && look.garb === 'leather') shoulderWing(body, side * sx, capY, domeR, domeDeep, upper, fig.c1);
    const bands = !lod && look.armBands?.[side < 0 ? 'left' : 'right'];
    if (bands) {
      // bands worn round the arm (createFigureBuilder, `armBands`): of metal or hide, each on the sleeve's nearest ring
      const { heights, width } = bands,
        colour = paint(body, bands.colour);
      for (const y of heights) {
        const base = rings.reduce((nearest, row) => (Math.abs(row[0] - y) < Math.abs(nearest[0] - y) ? row : nearest));
        const band = [
          edged(base, y + width, 0.002, colour),
          edged(base, y + width * 0.7, 0.005, colour),
          edged(base, y + width * 0.25, 0.005, colour),
          edged(base, y, 0.002, colour),
        ];
        loft(body, side * sx, SHOULDERS, 0, band, 12);
      }
    }
  }
  buildHands(fig);
}
// A near sleeve's hem, before its last ring `end` (already in `rings`): a band of doubled cloth, a little thicker.
function hemmed(rings, end) {
  const [tall, thick] = CUFF_BAND;
  rings.splice(rings.length - 1, 0, edged(end, end[0] + tall + 0.001, 0, end[5]), edged(end, end[0] + tall, thick, end[5]));
  end[1] += thick;
  end[2] += thick;
}

export { arms, shoulderOf };
