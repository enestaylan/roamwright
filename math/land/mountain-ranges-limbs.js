/**
 * The layout of mountain relief: the landforms a world lays out, each made into limbs (straight stretches of crest with their
 * spurs and what is worked out from them, `mountain-ranges-crest.js`), and the box that holds all each upland raises.
 *
 * @level part
 * @module
 */
import { clamp, lerp, sstep } from '../numbers/scalar.js';
import { ellipseAxis } from './mountain-ranges-shape.js';

/**
 * An upland as laid out: its limbs with the box that holds all they raise.
 * @typedef {object} RangeUpland
 * @property {import('./mountain-ranges-crest.js').RangeLimb[]} limbs - Its limbs.
 * @property {number} x0 - The least X it can raise, in metres.
 * @property {number} x1 - The most X it can raise, in metres.
 * @property {number} z0 - The least Z it can raise, in metres.
 * @property {number} z1 - The most Z it can raise, in metres.
 */

/**
 * The layout of one mountain field.
 * @typedef {object} RangeLayout
 * @property {(list: (import('./mountain-ranges-shape.js').EllipticalUpland | import('./mountain-ranges-shape.js').Ridge)[]) => RangeUpland[]} layOut -
 *   The uplands of a list of landforms. Keep a list's order stable when reproducing a landscape: each landform's seed depends on
 *   its index.
 */

/**
 * Make the layout of one mountain field.
 * @param {import('./mountain-ranges-shape.js').RangeShape} shape - The field's shape figures.
 * @param {ReturnType<import('../numbers/noise.js').createNoise>} noise - The field's seeded noise samplers.
 * @param {ReturnType<import('../numbers/random.js').createHash>} hash - The field's seeded hash.
 * @param {import('./mountain-ranges-crest.js').RangeCrest} crest - The field's crest arithmetic.
 * @param {import('./mountain-ranges-spurs.js').RangeSpurs} spurs - The field's spur arithmetic.
 * @returns {RangeLayout}
 */
export function createRangeLayout(shape, noise, hash, crest, spurs) {
  const {
      rangeFrom: RANGE_FROM,
      tailReach: TAIL_REACH,
      reach: REACH,
      lop: LOP,
      wander: WANDER,
      warp: WARP,
      peakSpacing: PEAK_SPACING,
      peakSpan: PEAK_SPAN,
      ribSpan: RIB_SPAN,
      held: HELD,
      scarp: SCARP,
      hill: HILL,
      swellReach: SWELL_REACH,
      swellWarp: SWELL_WARP,
    } = shape,
    { vnoise } = noise,
    { crestKnots, warpAt, notchAt } = crest,
    { limbSpurs } = spurs,
    hash2 = hash;

  // A limb: a straight stretch of crest from (x, z) along the unit vector (ax, az), `len` metres long and falling away past its
  // ends over tail0 and tail1; k0, k1: its height at each end, as shares of h; b: its half-width; face: the side of an
  // escarpment's steep face (the sign of v), 0 for a range; line: whether it is a stretch of a line the data gave; free0, free1:
  // whether the crest ends at that end of the limb, or another limb carries it on; swell: the ellipse it is the range of, whose
  // swell it is where it is not broken enough to be one (none: a swell about its own crest).
  function limb(spec, seed) {
    const sharp = sstep(RANGE_FROM[0], RANGE_FROM[1], spec.rough),
      limbData = {
        ...spec,
        seed,
        sharp,
        fall: lerp(2, 3, sharp),
        rim: spec.face * SCARP.rim * spec.b,
        wander: WANDER * spec.b * spec.rough * (spec.face ? SCARP.wander : 1),
        strayAt: 0.5,
      };
    limbData.knots = crestKnots(limbData, clamp(PEAK_SPACING * limbData.b, PEAK_SPAN[0], PEAK_SPAN[1]));
    limbData.wave = 3 * limbData.step;
    limbData.warp = WARP[0] * limbData.b * limbData.rough * sharp;
    limbData.warpOver = 1 / (WARP[1] * limbData.step);
    limbData.rib = clamp(0.3 * limbData.step, RIB_SPAN[0], RIB_SPAN[1]);
    // the stretch of its frame outside which the range raises nothing, however it is pulled about (by twice its warp at the most)
    limbData.from = -TAIL_REACH * limbData.tail0 - 2 * limbData.warp;
    limbData.to = limbData.len + TAIL_REACH * limbData.tail1 + 2 * limbData.warp;
    limbData.far = REACH * limbData.b * Math.max(1 + LOP, SCARP.back) + Math.abs(limbData.rim) + 2 * limbData.wander + 2 * limbData.warp;
    // a summit stands where the data puts it, the middle of an ellipse or the points of a line: there the crest has not strayed
    // (crestOffset), nor been pulled about or notched, which `pin` holds for each end of the limb [warp along x, along z, notch]
    const mid = limbData.len / 2,
      pinAt = u => [
        warpAt(limbData, limbData.x + u * limbData.ax, limbData.z + u * limbData.az, 0),
        warpAt(limbData, limbData.x + u * limbData.ax, limbData.z + u * limbData.az, 1),
        notchAt(limbData, u),
      ];
    limbData.pin = limbData.line ? [pinAt(0), pinAt(limbData.len)] : [pinAt(mid), pinAt(mid)];
    if (!limbData.line) limbData.strayAt = vnoise(mid / limbData.wave + 7.3, 0, seed);
    limbData.spurs = { 1: limbSpurs(limbData, 1), [-1]: limbSpurs(limbData, -1) };
    return limbData;
  }

  // An upland's limbs with the box that holds all they raise.
  function boxed(limbs) {
    const box = { limbs, x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity },
      hold = (x, z) => {
        box.x0 = Math.min(box.x0, x);
        box.x1 = Math.max(box.x1, x);
        box.z0 = Math.min(box.z0, z);
        box.z1 = Math.max(box.z1, z);
      };
    for (const limbData of limbs) {
      for (const u of [limbData.from, limbData.to])
        for (const v of [-limbData.far, limbData.far])
          hold(limbData.x + u * limbData.ax - v * limbData.az, limbData.z + u * limbData.az + v * limbData.ax);
      if (limbData.swell) {
        const reach = Math.sqrt(SWELL_REACH + SWELL_WARP / 2);
        hold(limbData.swell.x - reach * limbData.swell.rx, limbData.swell.z - reach * limbData.swell.rz);
        hold(limbData.swell.x + reach * limbData.swell.rx, limbData.swell.z + reach * limbData.swell.rz);
      }
    }
    return box;
  }
  // The side of a limb (the sign of v) that the bearing `face` looks toward; 0 where the upland is no escarpment.
  const faceSide = (face, ax, az) => (face === undefined ? 0 : Math.cos(face) * -az + Math.sin(face) * ax < 0 ? -1 : 1);
  // An upland given as an ellipse ({ x, z, rx, rz, h, rough }): one limb along its long axis. The more broken it is, the longer
  // its crest holds its height before it falls away.
  function ellipseLimb(landform, seed) {
    const [bearing, halfLength, halfWidth] = ellipseAxis(landform),
      held = HELD * sstep(RANGE_FROM[0], RANGE_FROM[1], landform.rough) * Math.max(halfLength - 0.5 * halfWidth, 0.2 * halfLength), // the half-length its crest holds its height over: little of a round one's
      tail = halfLength - 0.95 * held,
      ax = Math.cos(bearing),
      az = Math.sin(bearing),
      crest = {
        x: landform.x - held * ax,
        z: landform.z - held * az,
        ax,
        az,
        len: 2 * held,
        tail0: tail,
        tail1: tail,
        k0: 1,
        k1: 1,
        free0: true,
        free1: true,
      };
    return limb(
      {
        ...crest,
        b: halfWidth,
        h: landform.h,
        rough: landform.rough,
        face: faceSide(landform.face, ax, az),
        line: false,
        swell: landform.axis === undefined ? landform : null,
      },
      seed,
    );
  }
  // An upland given as a line ({ crest: [[x, z, share of h], ...], wide, h, rough }): a limb to each stretch, each running on a
  // little past the point where the next begins.
  function lineLimbs(landform, seed) {
    const limbs = [],
      tail = end => landform.wide * (end ? 0.65 : 0.7);
    for (let i = 0; i + 1 < landform.crest.length; i++) {
      const [x, z, k0] = landform.crest[i],
        [x1, z1, k1] = landform.crest[i + 1],
        len = Math.hypot(x1 - x, z1 - z),
        ax = (x1 - x) / len,
        az = (z1 - z) / len,
        first = i === 0,
        last = i + 2 === landform.crest.length,
        crest = { x, z, ax, az, len, tail0: tail(first), tail1: tail(last), k0, k1, free0: first, free1: last };
      limbs.push(
        limb(
          {
            ...crest,
            b: landform.wide,
            h: landform.h,
            rough: landform.rough,
            face: faceSide(landform.face, ax, az),
            line: true,
            swell: null,
          },
          seed + i * 3,
        ),
      );
    }
    return limbs;
  }
  // A field of hills ({ x, z, rx, rz, h, rough, hills: how many }): small ranges scattered over its ellipse, their crests near one
  // strike (`axis`, or the ellipse's long axis), on a low swell.
  function hillField(landform, seed) {
    const [strike, , lesser] = ellipseAxis(landform),
      chance = (i, n) => hash2(i, n, seed + 2),
      out = [boxed([ellipseLimb({ ...landform, h: landform.h * HILL.base, rough: 0, axis: undefined }, seed)])];
    for (let i = 0; i < landform.hills; i++) {
      const far = 0.85 * Math.sqrt((i + 0.5) / landform.hills),
        round = i * 2.39996 + chance(i, 1), // the golden angle from one to the next, so they fill the ellipse evenly
        long = lesser * lerp(HILL.long[0], HILL.long[1], chance(i, 2)),
        hill = {
          x: landform.x + landform.rx * far * Math.cos(round),
          z: landform.z + landform.rz * far * Math.sin(round),
          rx: long,
          rz: long * lerp(HILL.wide[0], HILL.wide[1], chance(i, 3)),
          h: landform.h * lerp(HILL.high[0], HILL.high[1], chance(i, 4)) * (1 - 0.4 * far * far),
          rough: landform.rough,
          axis: strike + (chance(i, 5) - 0.5) * HILL.turn,
        };
      out.push(boxed([ellipseLimb(hill, seed + 10 + i * 3)]));
    }
    return out;
  }
  // The uplands of the landforms in `list`: each landform's seed depends on its place in it.
  function layOut(list) {
    return list.flatMap((landform, i) => {
      const seed = 400 + i * 41;
      return landform.hills
        ? hillField(landform, seed)
        : [boxed(landform.crest ? lineLimbs(landform, seed) : [ellipseLimb(landform, seed)])];
    });
  }
  return { layOut };
}
