/**
 * The height field of mountain relief: the metres each limb of the layout raises the ground at a place, as a range with its
 * spurs, valleys, apron and beds, or as the smooth swell it is where it is not broken enough to be one, and the loose rock
 * (scree and wash) of that place.
 * @module
 */
import { clamp, lerp, sstep } from './scalar.js';

/**
 * The height field of one mountain field.
 * @typedef {object} RangeField
 * @property {(uplands: import('./mountain-ranges-limbs.js').RangeUpland[]) => void} layOut - The uplands the field raises from
 *   now on (`mountain-ranges-limbs.js` makes them from landforms).
 * @property {(x: number, z: number) => number} heightAt - Metres the uplands laid out raise the ground at (x, z). Each call
 *   overwrites `surface.scree` with the loose rock of that place.
 * @property {{ scree: number }} surface - What the last `heightAt` found its place to be: how far it is scree and wash, 0 to 1.
 */

/**
 * Make the height field of one mountain field.
 * @param {import('./mountain-ranges-shape.js').RangeShape} shape - The field's shape figures.
 * @param {ReturnType<import('./noise.js').createNoise>} noise - The field's seeded noise samplers.
 * @param {import('./mountain-ranges-crest.js').RangeCrest} crest - The field's crest arithmetic.
 * @param {import('./mountain-ranges-spurs.js').RangeSpurs} spurs - The field's spur arithmetic.
 * @param {import('./mountain-ranges-flank.js').RangeFlank} flank - The field's flank arithmetic.
 * @returns {RangeField}
 */
export function createRangeField(shape, noise, crest, spurs, flank) {
  const {
      tailReach: TAIL_REACH,
      reach: REACH,
      notch: NOTCH,
      knob: KNOB,
      bow: BOW,
      embayed: EMBAYED,
      cut: CUT,
      ribCut: RIB_CUT,
      crag: CRAG,
      crestRound: CREST_ROUND,
      apron: APRON,
      beds: BEDS,
      swellReach: SWELL_REACH,
      swellWarp: SWELL_WARP,
    } = shape,
    { fbm, ridged, vnoise } = noise,
    { crestShare, crestOffset, leanAt, flankWidth, knotShare, notchAt, warpAt } = crest,
    { near, at: spurAt } = spurs,
    { slope, bedded } = flank;
  // What heightAt found out about the place it worked out last, for the colours: how far it is scree and wash, the apron at a
  // range's foot and the floors of its valleys.
  const range = { scree: 0 };
  let uplands = [], // the uplands laid out, each with the box that holds all it raises
    crag = -1, // the noise every swell is broken by at the place being worked out, once one has asked for it,
    pull = 0; // and what pulls its radius about

  // The swell of an ellipse ({ x, z, rx, rz, h, rough }) at (x, z), in metres: a rise that falls away smoothly all round, broken
  // by noise the more it is rough.
  function swellAt(landform, x, z) {
    const r0 = ((x - landform.x) / landform.rx) ** 2 + ((z - landform.z) / landform.rz) ** 2;
    if (r0 >= SWELL_REACH + SWELL_WARP / 2) return 0;
    if (crag < 0) {
      // the noise is worked out only where a swell is near
      crag = ridged(x * 0.0034, z * 0.0034, 5, 331);
      pull = SWELL_WARP * (fbm(x * 0.0021, z * 0.0021, 2, 337) - 0.5);
    }
    const r = r0 + pull;
    return r < SWELL_REACH ? landform.h * Math.exp(-1.5 * Math.max(r, 0)) * lerp(1, 0.35 + 1.25 * crag, landform.rough) : 0;
  }

  // Metres a limb's range raises the ground at (x, z), and the swell about its crest where it has no ellipse's (`smooth`: how
  // far it is that swell).
  function rangeHeight(limbData, x, z, smooth) {
    const px = x - limbData.x,
      pz = z - limbData.z,
      along = px * limbData.ax + pz * limbData.az;
    if (along < limbData.from || along > limbData.to || Math.abs(pz * limbData.ax - px * limbData.az) > limbData.far) return 0; // before any noise is worked out
    // a range's shape is pulled about, so that no crest, spur or foot is a ruled line; not at its summits (limbData.pin)
    const [from, to] = limbData.pin,
      held = clamp(along / (limbData.len || 1), 0, 1),
      dx = px + limbData.warp * (warpAt(limbData, x, z, 0) - lerp(from[0], to[0], held)),
      dz = pz + limbData.warp * (warpAt(limbData, x, z, 1) - lerp(from[1], to[1], held)),
      u = dx * limbData.ax + dz * limbData.az;
    if (u < -TAIL_REACH * limbData.tail0 || u > limbData.len + TAIL_REACH * limbData.tail1) return 0;
    const off = dz * limbData.ax - dx * limbData.az - crestOffset(limbData, u),
      side = off < 0 ? -1 : 1,
      flankDistance = side * off,
      crestFraction = crestShare(limbData, u),
      crest =
        limbData.h *
        crestFraction *
        knotShare(limbData, u) *
        (1 + limbData.sharp * limbData.rough * NOTCH * (notchAt(limbData, u) - lerp(from[2], to[2], held))),
      swell = smooth > 0 ? crest * Math.exp(-1.5 * (flankDistance / limbData.b) ** 2) : 0,
      wide = flankWidth(limbData, crestFraction, side, u),
      s = flankDistance / wide;
    if (smooth >= 1 || s >= REACH) return swell * smooth;
    near(limbData.spurs[side][clamp(Math.floor((u - limbData.from) / limbData.step), 0, limbData.spurs[side].length - 1)], u, off);
    const spurStrength = spurAt.best,
      scarp = limbData.face ? (limbData.face === side ? 1 : -1) : 0,
      own = sstep(0, 0.25, spurStrength - spurAt.next), // how far the place is one spur's alone: what is its own (its knobs, its gullies) fades out toward the next spur
      knobs = 1 - KNOB * own * vnoise(spurAt.tau / limbData.step + 40 * spurAt.phase, 0, limbData.seed + 8),
      floor = 1 - ((spurStrength * spurStrength) / (spurStrength + 0.15)) * 1.15 * knobs, // how far the place is a valley's floor: a spur's crest is a sharp line, the floor rounded
      round = CREST_ROUND / wide,
      bow = 1 + side * BOW * limbData.rough * leanAt(limbData, u, 10),
      body = slope((Math.sqrt(s * s + round * round) - round) / (1 - EMBAYED * floor * sstep(0.1, 0.5, s)), scarp, bow),
      deep = limbData.rough * CUT * sstep(0.02, 0.3, s) * (scarp < 0 ? 0.5 : 1),
      sides = limbData.rough * RIB_CUT * own * (1 - spurStrength) * sstep(0.1, 0.35, s),
      gully = spurAt.tau / limbData.rib + spurAt.phase + spurAt.side,
      cut = (1 - deep * floor) * (1 - sides * Math.abs(2 * (gully - Math.floor(gully)) - 1)), // what the valleys and gullies leave of the flank
      broken = body > 0 ? 1 + limbData.rough * CRAG * sstep(0, 0.12, s) * (ridged(x * 0.009, z * 0.009, 4, 331) - 0.45) : 1,
      stone = bedded(crest * (1 - APRON) * body * cut * broken, x, z, BEDS.hold * limbData.rough),
      // the apron is banked highest where a valley comes out onto it, in a fan
      apron = crest * APRON * Math.exp(-1.2 * s * s) * (1 + 0.5 * limbData.rough * (floor - 0.5) * sstep(0.6, 1, s)),
      lies = sstep(2, 1.3, s) * Math.max(sstep(0.75, 1.05, s), 0.7 * floor * floor * sstep(0.3, 0.8, s)),
      loose = limbData.sharp * sstep(8, 30, limbData.h * crestFraction) * lies;
    if (loose > range.scree) range.scree = loose;
    return lerp(stone + apron, swell, smooth);
  }
  // Metres a limb raises the ground at (x, z): its range, and where it is not broken enough to be one wholly, its swell.
  function limbHeight(limbData, x, z) {
    if (!limbData.swell) return rangeHeight(limbData, x, z, 1 - limbData.sharp);
    return (
      (limbData.sharp < 1 ? (1 - limbData.sharp) * swellAt(limbData.swell, x, z) : 0) +
      (limbData.sharp > 0 ? limbData.sharp * rangeHeight(limbData, x, z, 0) : 0)
    );
  }
  // The higher of two limbs of one upland, rounded where they meet.
  function joined(firstHeight, secondHeight) {
    const most = Math.max(firstHeight, secondHeight),
      k = 0.25 * most,
      close = k > 0 ? Math.max(k - Math.abs(firstHeight - secondHeight), 0) / k : 0;
    return most + (close * close * k) / 4;
  }
  // The uplands the field raises from now on; none laid out, it raises nothing.
  function layOut(laidOut) {
    uplands = laidOut;
  }
  /**
   * @param {number} x - World X in metres.
   * @param {number} z - World Z in metres.
   * @returns {number} Added elevation in metres. An empty layout contributes zero.
   */
  function heightAt(x, z) {
    let h = 0;
    range.scree = 0;
    crag = -1;
    for (let i = 0; i < uplands.length; i++) {
      const upland = uplands[i];
      if (x < upland.x0 || x > upland.x1 || z < upland.z0 || z > upland.z1) continue;
      let top = 0;
      for (let j = 0; j < upland.limbs.length; j++) top = joined(top, limbHeight(upland.limbs[j], x, z));
      h += top;
    }
    return h;
  }
  return { layOut, heightAt, surface: range };
}
