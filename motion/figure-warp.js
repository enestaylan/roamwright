/**
 * A body wrenched out of its shape by a power running through it (a sorcery, a curse): the arms swell and lengthen into
 * misshapen limbs, one more than the other, their muscles heaving, and the trunk hunches and writhes, the chest rolling one
 * way as the hips roll the other, like a snake on hot stones. An actor's `warp` (0 to 1) eases towards its `warpTo`, which a
 * scene sets; at 0 the body is its own again.
 * @module
 */

/**
 * How a warped body moves at a full warp: how fast it comes on and goes (`rate`, a second), how far the chest hunches forward
 * (`hunch`, radians) and writhes (`writhe`: roll, turn and pitch, radians, at their `pace` in radians a second), how far the hips
 * roll against it (`hips`); and each arm's upper and fore bones' swell across and length (`armR`, `armL`: [[across, along]
 * upper, [across, along] fore]), heaving by `heave` of the swell at `heavePace`. The trunk broadens by `broad`.
 */
const WARP = {
  rate: 0.9,
  hunch: 0.34,
  writhe: [0.2, 0.3, 0.09],
  pace: [2.3, 1.7, 3.1],
  hips: 0.12,
  armR: [
    [0.6, 0.26],
    [0.3, 0.1],
  ],
  armL: [
    [0.32, 0.12],
    [0.16, 0.05],
  ],
  heave: 0.16,
  heavePace: 6.5,
  broad: 0.12,
};
const SPENT = 0.002; // a warp this small has passed: the body is put back as it was built

// Swells a limb's bone across and along by its share of the warp, heaving.
function swell(bone, [across, along], k, heave) {
  const wide = 1 + across * k * heave;
  bone.scale.set(wide, 1 + along * k, wide);
}

/**
 * Warps a posed body (after its arms, chest and head are placed for the frame): eases `a.warp` towards `a.warpTo`, then
 * hunches and writhes the chest against the hips and swells the arms. An actor never warped is left alone.
 * @param {object} a - The actor (figure-pose.js figureActor): `warp`, `warpTo`, `seed`, and its `chest`, `head`, `pelvis`,
 *   `armL`/`armR`, `foreL`/`foreR` bones.
 * @param {number} dt - Seconds since the last frame.
 * @param {number} t - The page's clock, in seconds.
 */
function warpFigure(a, dt, t) {
  if (!a.warp && !a.warpTo) return;
  a.warp += (a.warpTo - a.warp) * Math.min(1, dt * WARP.rate);
  if (a.warpTo === 0 && a.warp < SPENT) {
    a.warp = 0;
    for (const bone of [a.armL, a.armR, a.foreL, a.foreR]) if (bone) bone.scale.set(1, 1, 1);
    return;
  }
  const k = a.warp,
    s = a.seed * 6.283,
    { chest, pelvis, head } = a;
  if (chest) {
    chest.rotation.z += k * WARP.writhe[0] * Math.sin(t * WARP.pace[0] + s);
    chest.rotation.y += k * WARP.writhe[1] * Math.sin(t * WARP.pace[1] + s * 0.7);
    chest.rotation.x += k * (WARP.hunch + WARP.writhe[2] * Math.sin(t * WARP.pace[2] + s * 1.3));
    const broad = 1 + WARP.broad * k;
    chest.scale.x *= broad;
    if (head) head.scale.x /= broad; // the head keeps its own size on the broader chest
  }
  if (pelvis) pelvis.rotation.z -= k * WARP.hips * Math.sin(t * WARP.pace[0] + s);
  const heave = 1 + WARP.heave * Math.sin(t * WARP.heavePace + s);
  if (a.armR) swell(a.armR, WARP.armR[0], k, heave);
  if (a.foreR) swell(a.foreR, WARP.armR[1], k, heave);
  const heaveL = 1 + WARP.heave * Math.sin(t * WARP.heavePace * 0.8 + s + 2);
  if (a.armL) swell(a.armL, WARP.armL[0], k, heaveL);
  if (a.foreL) swell(a.foreL, WARP.armL[1], k, heaveL);
}

export { WARP, warpFigure };
