/**
 * The hair of a far body (and of the light one a crowd draws furthest off): one close layer over the scalp, as full as a near
 * head's hair with its locks, ending in the hairline; the fall of long hair as one sheet; and what a tied cut gathers behind
 * the head, each a plain rope or knot. A near body's hair is figure-hair.js's.
 *
 * @level part
 * @module
 */
import { sstep, TAU } from '../../math/numbers/scalar.js';
import { TRS, plainUnitShapes } from '../builder/primitives.js';
import { SKULL } from './head-presets.js';
import { capFn, loft, sculptMesh } from './figure-sculpt.js';

const SHAPES = plainUnitShapes();

/** How far a layer of hair that lies close stands off the skull, as shares of it: across, up, and fore and aft. */
const OVER = [1.045, 1.02, 1.035]; // a layer of hair that lies close on the skull: across, up, and fore and aft

// The fall of long hair down the back: rings of [height above the ground, half-width, half-depth, middle fore and aft] from
// above the ears down, and the height it ends at.
// How much further behind this trunk's back lies at a height than that of a build of depth 1, which the fall's rings down the
// back are shaped for (figure-trunk.js: a broad or rotund build is deep too, not a board). The fall moves back with it and lies
// over the back as it does on a build of 1. A build no deeper than 1 is not moved at all.
const deeper = (trunk, y) => (trunk.depth > 1 ? trunk.at(y).zb * (1 - 1 / trunk.depth) : 0);

/**
 * The outline of long hair hanging down a figure's back, ring under ring.
 *
 * @param {object} fig The figure being built.
 * @param {object} cut The hair's cut.
 * @returns {{ rings: number[][], end: number }} Each ring's height, half-width, half-depth and middle, and how low it hangs, metres.
 */
function fallShape(fig, cut) {
  const { HY, trunk } = fig,
    k = cut.thick || 1,
    end = cut.falls + (fig.hairPick - 0.5) * 0.2,
    // the rings down the back, moved behind the back as this trunk is made
    down = ([y, rx, rz, cz]) => [y, rx, rz, cz - deeper(trunk, y)],
    rings = [
      [HY + 0.04, 0.082 * k, 0.098, -0.006],
      [HY - 0.07, 0.088 * k, 0.096, -0.014],
      ...(end < 1.44
        ? [
            [1.47, 0.108 * k, 0.083, -0.03],
            [(1.47 + end) / 2, 0.122 * k, 0.073, -0.05],
            [end, 0.108 * k, 0.058, -0.062],
          ]
        : [[end, 0.098 * k, 0.094, -0.02]]), // a fall that ends above the shoulders
    ].map((ring, i) => (i < 2 ? ring : down(ring)));
  return { rings, end };
}

/**
 * Long hair laid out under a figure that lies on its back (a look's `laid`): what would hang below the fall's top is turned up
 * past the crown instead and pressed flat on the ground under the back of the head, as one soft mass: it reaches `reach` of
 * the length it hung, less at its sides than down its middle (`round` less at the very edge), so its end is rounded, not
 * square; it widens `fan` of its width by the square root of the metres it reaches, so it spreads out from the head at
 * once; it is pressed to `flat` of its depth, and lies `under` metres below the hair at the back of the head.
 */
const LAID = { reach: 0.8, round: 0.45, fan: 0.7, flat: 0.28, under: 0.004 };

/**
 * Where a point of the fall lies laid out: `x` across it, `below` metres below the fall's top, where the fall is `half` wide
 * either side of its middle. Sets out[0] to its new place across and returns how far past the crown it reaches and how much
 * wider it lies there.
 */
function laidAt(x, below, half, out) {
  const side = Math.min(1, Math.abs(x) / Math.max(1e-6, half)),
    reach = below * LAID.reach * (1 - LAID.round * side * side),
    wide = 1 + LAID.fan * Math.sqrt(reach);
  out[0] = x * wide;
  return { reach, wide };
}

// The rings of a fall laid out (LAID), from the fall's: each as far past the top as its middle reaches, flat on the ground,
// its middle on the ground (the sheet is drawn round the front half, so it bows up from the ground and faces up); the last
// narrows to round the end off.
const laidRings = rings => {
  const [top, , rz, cz] = rings[0],
    ground = cz - rz - LAID.under,
    last = rings.length - 1;
  return rings.map(([y, rx, depth], i) => {
    const reach = (top - y) * LAID.reach;
    return [top + reach, rx * (1 + LAID.fan * Math.sqrt(reach)) * (i === last ? 1 - LAID.round : 1), depth * LAID.flat, ground];
  });
};

/**
 * The fall as one sheet: down the back, or laid out past the crown.
 *
 * @param {object} cut The hair's cut.
 * @param {object} fig The figure being built: its look, its builder and its measures.
 */
function fall(fig, cut) {
  const { body, hair } = fig,
    { rings } = fallShape(fig, cut),
    laid = !!fig.L.laid,
    A0 = laid ? 0.1 : Math.PI + 0.1,
    A1 = laid ? Math.PI - 0.1 : TAU - 0.1;
  loft(
    body,
    0,
    0,
    0,
    (laid ? laidRings(rings) : rings).map(r => [r[0], r[1], r[2], 0, r[3], hair, 1, 0, sstep(1.4, 1.5, r[0])]),
    12,
    { a0: A0, a1: A1, fold: (v, a) => 1 + 0.05 * Math.cos(a * 17) + v * 0.05 * Math.cos(a * 9) },
  );
}

/**
 * The leather that binds a tail or a knot on the crown. It is not hair: it is drawn untagged, with the shading of leather.
 *
 * @param {string} style The cut's style.
 * @param {object} fig The figure being built: its look, its builder and its measures.
 * @param {object} head Its head ({@link geometry/people/figure-head!buildHead | buildHead}).
 */
function bind(fig, head, style) {
  const { body, leather, HY } = fig,
    tag = body.tv,
    at =
      style === 'swept' || style === 'tail'
        ? TRS(0, HY - 0.062, -0.106, 0.036, 0.013, 0.036, 0, 0.5)
        : style === 'topknot'
          ? TRS(0, HY + 0.108, -0.03, 0.03, 0.012, 0.03)
          : null;
  if (!at) return;
  body.tv = 0;
  head.hd.add(SHAPES.cyl6, leather, at);
  body.tv = tag;
}

// What a tied cut gathers behind the head: a queue, a tail, a bun, a plait, a knot on the crown, or braids.
function tie(fig, head, style) {
  const { body, hair, HY: headHeight } = fig,
    { hd: headBuilder } = head,
    strand = (y, rx, rz, cz, bone, weight) => [y, rx, rz, 0, cz, hair, bone, 0, weight],
    rope = (rings, fold, x = 0, z = -0.1) => loft(body, x, 0, z, rings, 6, { fold });
  if (style !== 'topknot') bind(fig, head, style);
  if (style === 'swept')
    rope(
      [
        strand(headHeight - 0.045, 0.019, 0.019, -0.004, 1, 1),
        strand(headHeight - 0.085, 0.024, 0.021, -0.014, 1, 1),
        strand(headHeight - 0.135, 0.017, 0.015, -0.018, 1, 1),
        strand(headHeight - 0.17, 0.004, 0.004, -0.016, 1, 1),
      ],
      (v, a) => 1 + 0.08 * Math.cos(a * 5),
    );
  if (style === 'tail')
    rope(
      [
        strand(headHeight - 0.045, 0.021, 0.021, -0.004, 1, 1),
        strand(headHeight - 0.09, 0.029, 0.025, -0.018, 1, 1),
        strand(1.47, 0.026, 0.022, -0.03, 1, 0.5),
        strand(1.38, 0.018, 0.016, -0.036, 0, 1),
        strand(1.3, 0.004, 0.004, -0.034, 0, 1),
      ],
      (v, a) => 1 + 0.1 * Math.cos(a * 5 + v * 3),
    );
  if (style === 'bun')
    headBuilder.sc(
      sculptMesh('bun', 5, capFn(0.043, 0.038, 0.043, { noise: 0.06, ahead: 0, lower: 0, margin: null, strands: { grain: 2 } })),
      hair,
      hair,
      null,
      headHeight + 0.07,
      1,
      -0.094,
    );
  if (style === 'topknot') {
    headBuilder.sc(
      sculptMesh('knot', 4, capFn(0.027, 0.032, 0.027, { noise: 0.06, ahead: 0, lower: 0, margin: null, strands: { grain: 2 } })),
      hair,
      hair,
      null,
      headHeight + 0.135,
      1,
      -0.03,
    );
    bind(fig, head, style);
  }
  if (style === 'plait')
    rope(
      [
        strand(headHeight - 0.03, 0.027, 0.025, 0, 1, 1),
        strand(1.5, 0.027, 0.023, -0.02, 1, 0.5),
        strand(1.32, 0.023, 0.02, -0.036, 0, 1),
        strand(1.14, 0.017, 0.015, -0.036, 0, 1),
        strand(1.06, 0.005, 0.005, -0.034, 0, 1),
      ],
      v => 1 + 0.22 * Math.cos(v * 48),
    );
  if (style === 'braids')
    for (const side of [-1, 0, 1])
      rope(
        [
          strand(headHeight + 0.0, 0.017, 0.017, 0, 1, 1),
          strand(1.5, 0.016, 0.016, -0.02, 1, 0.5),
          strand(1.3, 0.015, 0.015, -0.03, 0, 1),
          strand(1.12, 0.008, 0.008, -0.03, 0, 1),
        ],
        v => 1 + 0.25 * Math.cos(v * 40),
        side * 0.05,
        -0.085 + Math.abs(side) * 0.02,
      );
}

/**
 * Grows a far head's hair in its cut (head.cut, from hairCut).
 *
 * @param {object} fig The figure being built: its look, its builder and its measures.
 */
function farHair(fig, head) {
  const { hair, HY: headHeight } = fig,
    { style, key, cut, inHair } = head.cut;
  head.hd.sc(
    sculptMesh(
      'hair:' + key,
      9,
      capFn(OVER[0] * cut.far, OVER[1] * cut.far, OVER[2] * cut.far, {
        noise: cut.n,
        ahead: 0,
        lower: cut.drop || 0,
        margin: inHair,
        strands: {
          grain: cut.grain,
          skull: SKULL.skull,
        },
      }),
    ),
    hair,
    hair,
    (x, y, z) => inHair(x, y, z) < -0.22,
    headHeight + 0.002,
  );
  if (cut.falls) fall(fig, cut);
  tie(fig, head, style);
}

export { LAID, OVER, bind, fall, fallShape, farHair, laidAt };
