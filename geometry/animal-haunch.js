// ════════════════════════════════════════════════════════════════════════
//  The haunch of a hind leg: the mass of a thigh, from the croup down to the hock. Every quadruped of the kit (a horse, an ox, a
//  camel, a dog, a rat, a bear, a cat) builds its hind legs this way.
//
//  The bones: the femur runs forward and down from the hip to the stifle, which sits up by the belly line; the tibia runs back
//  and down from the stifle to the hock, which is the heel, points backwards and stands well above the ground (about a third of
//  the leg's height in a horse, higher in a dog or a cat); the cannon runs down from the hock near vertical. Round them the gluteal
//  and hamstring muscles fill the rump's rear and the back of the thigh, so that from the side a thigh is a rounded triangle: its
//  front edge falls from the flank fold to the stifle, its back line (the hamstring) runs straight from the buttock to the point
//  of the hock, and it is as wide as the rump at the top and as narrow as the gaskin at the hock. Never a stick under a box.
//
//  Such a shape is described by its edges at each height rather than by sections across a bone, so a thigh's sections lie level
//  (animal-skin.js, a station's `level`): a kind writes them as slices from the top down, and `haunchStations` binds them to the
//  bones and lays them out as stations. The leg's own stations, across its path, carry on below the hock.
//
//  A thigh is a skin of its own, hung inside the rump. Where it stood outside the rump's side it would show a shelf along the
//  rump, which no animal has (a thigh creases against the flank, in front, not along its own top), so above the rump's floor its
//  slices are kept just inside the rump's own section, and the thigh steps outside it only where the rump turns under, in a fold.
//  A kind's rump is therefore built with full sections (a high squareness), its sides near vertical down to the floor.
//
//  The heights the kit builds to, as fractions of the withers height (the joint's centre; a point of hock or of buttock is a
//  little above or behind its joint): a horse's hip 0.80, stifle 0.63, hock 0.37; a cow's 0.83, 0.57, 0.35; a dromedary's 0.87,
//  0.54, 0.37 (its thigh thin, its legs set close, its stifle free of the body); a dog's 0.84, 0.55, 0.26; a rat's and a bear's
//  hocks are low, for they walk on the whole sole of the foot; a cat's hip 0.80, stifle 0.55 (forward under the belly), hock 0.30.
//  Each kind's own numbers are beside its slices.
// ════════════════════════════════════════════════════════════════════════

/**
 * A slice of a haunch as a kind writes it, in the body's own lengths: the height above the ground; the front edge and the back
 * edge along the body (towards the nose and towards the tail); the half-width to each side of the slice's centre; how far that
 * centre leans from the leg's own line (inboard when negative, as the top of a thigh does inside the rump); optionally the
 * squareness of the section (2 an ellipse, more boxier, as `tube` reads it); and optionally how level the section lies (1 level
 * in the rump, easing to 0 perpendicular to the sloping gaskin). A slice with no width closes the skin at a point.
 * @typedef {[number, number, number, number, number, number?, number?]} HaunchSlice
 */

/** How far the top of a thigh stays inside the rump's upper dome near the spine, in the body's lengths. */
const INSIDE = 0.008;

/**
 * The stations of a hind leg's thigh for `tube` (geometry/animal-skin.js), from a kind's slices: each lies level at its height
 * (or eases towards perpendicular along the sloping gaskin when `level < 1`), `rise` towards the nose and `fall` towards the
 * tail, and follows the leg's bones by its height. The rump's own mass, above the hip joint, follows the hips; the thigh follows
 * the femur; below the stifle the skin passes from the femur to the tibia over the gaskin's height. The change from the hips to
 * the femur is spread over the first quarter of the femur's height above its joint, so the buttock moves a little with the leg
 * and never tears from the rump. Below the hock the kind's own stations carry on (half the tibia's and half the cannon's at the
 * hock itself).
 *
 * Given the rump's section, slices above the rump's widest line (`y > rump.y`) stay tucked inside the upper croup's curve so the
 * top of the thigh melts smoothly into the rump with no shelf; at and below `rump.y` the thigh keeps its full rounded muscle
 * width so its outer surface emerges tangentially from the rump's side without flattening into a plank.
 * @param {HaunchSlice[]} slices From the top down, ending above the hock.
 * @param {{ x: number, hip: number, stifle: number, hock: number }} leg The leg's line to the side of the body, and the heights of
 *   its hip, stifle and hock joints, in the slices' lengths.
 * @param {{ y: number, h: number, w: number, n: number } | null} [rump] The rump's section at the hip: its centre's height, its
 *   half-depth downwards, its half-width and its squareness; or null to keep the slices as written.
 * @param {boolean} [sparse=false] For a far skin, which a herd draws by the hundred: the second slice and the last but one (one
 *   hidden in the rump, one in the gaskin) are left out, and the spline carries the shape between those about them.
 * @returns {number[][]} The stations: [y, z, half-width, rise, fall, bone, squareness, lean, level], the bone a place in the leg's
 *   chain [hips, femur, tibia].
 */
function haunchStations(slices, leg, rump = null, sparse = false) {
  const { x, hip, stifle, hock } = leg,
    crown = hip + 0.25 * (hip - stifle); // from here up the skin is the rump's own
  return slices
    .filter((_, i) => !sparse || (i !== 1 && i !== slices.length - 2))
    .map(([y, front, back, wide, lean = 0, square = 2.2, level = 1]) => {
      let bone;
      if (y >= crown) bone = 0;
      else if (y >= hip) bone = 1 - (y - hip) / (crown - hip);
      else if (y >= stifle) bone = 1;
      else bone = 1 + Math.min(1, (stifle - y) / (stifle - hock));
      const open = wide > 0;
      if (rump && open && y > rump.y) {
        // Above the rump's widest line the croup curves inward toward the spine, so keep the thigh's upper edge inside that dome
        // (no shelf on top of the croup). At and below rump.y, let the thigh hold its full rounded elliptical thickness so it
        // emerges tangentially from the rump wall instead of punching through the belly underside as a flat clamped wedge.
        const up = (y - rump.y) / rump.h,
          side = (up < 0.98 ? rump.w * (1 - up ** rump.n) ** (1 / rump.n) : 0) - INSIDE * Math.min(1, up * 2);
        wide = Math.min(wide, Math.max(0.008, side - x - lean));
      }
      const half = open ? (front - back) / 2 : 0;
      return [y, (front + back) / 2, open ? Math.max(0, wide) : 0, half, half, bone, square, lean, level];
    });
}

export { haunchStations };
