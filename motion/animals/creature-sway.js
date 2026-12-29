/**
 * What moves on a creature of one skin beside its gait and its bearing (motion/animals/quadruped.js, motion/animals/animal-bearing.js): the shoulder
 * blades that slide over the ribs with each foreleg's reach, the ribs that breathe, and the long hair. A mane, a forelock and a tail
 * each hang from bones of their own, which are weights on springs: they come to rest pointing at the ground whatever the neck under
 * them does, swing on past it when it stops, lift as the body drops from under them and stream back at speed.
 *
 * ```js
 * const horse = { sway: createSway(), maneSide: 1 }; // kept by the beast for `swayCreature`
 * ```
 *
 * @level part
 * @need a mane and a tail that swing, and shoulders that slide under the hide
 * @module
 */

import { clamp } from '../../math/numbers/scalar.js';
import { windedBy } from './hoofed-ease.js';
import { BONE, MANE_BONES, rememberBoneRest } from './quadruped-rig.js';

const HUNG = MANE_BONES + 1, // the mane's bones and the forelock's
  STIFF = 46, // a lock's spring, per second squared,
  DRAG = 4.2, // and what stops it, per second
  STREAM = 0.75, // radians the hair is blown back at a full gallop
  LYING = 0.56, // how much of the way down a mane hangs from a lowered neck: the rest of it lies along the neck
  // What a lock does besides, once it has swung FULL radians along its lowered neck: from the crest it was built down it comes to lie over another part of
  // the neck, broad at the root and narrow at the poll, and the crest it hangs from has arched. So it is so much wider than built and so much
  // longer, by shares, and its root goes out from the crest, in leg lengths. Fitted to the skins of a riding, a heavy, a fine, a long-maned and a wasted
  // horse at the grass: of their manes 0 to 4 in a hundred points are under the hide, where a mane that only swung had 16 to 22.
  FULL = 1,
  WIDER = [-0.06, -0.01, -0.01, -0.13, -0.16],
  LONGER = [0.32, -0.17, 0.02, -0.33, -0.18],
  RISES = [0.011, 0.046, 0.054, -0.012, -0.051],
  LAID = [0.4, 0.08], // radians out from the neck of one that has fallen, over the neck's own swell: on the side it lies on, and on the side above
  FLY = 0.055, // radians out from the neck for each m/s² the crest drops from under it
  BREATH = 1.35, // radians per second: a horse at rest breathes some twelve times a minute
  BLOWN = 8.5, // and a winded one more than once a second,
  SWELL = 0.013, // how much wider its ribs are at the top of a breath
  TWITCH = [0.03, 0.011]; // how far a shoulder blade and the ribs jerk as the skin over them shivers, radians

/**
 * The state of a creature's hair and shoulders, for `swayCreature`.
 *
 * @returns {object} A new record, all hanging still.
 */
const createSway = () => ({
  back: new Float32Array(HUNG), // each lock's swing along the body, radians from where it was built,
  backSpeed: new Float32Array(HUNG),
  out: new Float32Array(HUNG), // and out from the neck
  outSpeed: new Float32Array(HUNG),
  crest: 0, // the height of the neck's root last frame, and how fast it rose
  rose: 0,
  wind: 0, // 0 to 1: how winded it is, and how far its breath has gone ahead of a quiet one's, radians
  ahead: 0,
  fresh: true,
});

/**
 * Moves what hangs from a posed creature: call after its legs, neck and head are placed.
 * @param {object} rig Its rig (`makeRig`), whose skeleton has `BONE.neck3`.
 * @param {object} horse Its state (`sway`, of `createSway`); `maneSide`, 1 or -1, the side of the neck its mane falls to; and `above`,
 *   which of its sides is uppermost when it has fallen, 1 or -1, or 0 if either may be.
 * @param {object} now
 * @param {number} now.dt Seconds; 0 puts the hair at rest where it now hangs.
 * @param {number} now.time Seconds, for its breath.
 * @param {number} now.run 0 to 1: how near a gallop it goes.
 * @param {number} now.shake Radians its neck is being rolled each way by a shake, which throws the hair out.
 * @param {number} now.fallen 0 to 1: how far it lies on its side, where the hair lies as it fell and hangs no more.
 */
function swayCreature(rig, horse, now) {
  const { sway, maneSide: side, above = 0 } = horse,
    { dt, time, run, shake, fallen } = now,
    bones = rig.bones,
    seed = rig.seed ?? 0,
    height = rig.y,
    laid = fallen * (above ? LAID[above === side ? 1 : 0] : (LAID[0] + LAID[1]) / 2),
    known = dt > 1e-4 && !sway.fresh,
    rose = known ? (height - sway.crest) / dt : 0,
    lift = known ? clamp((rose - sway.rose) / dt, -30, 30) : 0, // the crest's acceleration
    body = bones[BONE.root].rotation.x + bones[BONE.chest].rotation.x,
    low = body + bones[BONE.neck].rotation.x,
    mid = low + bones[BONE.neck2].rotation.x,
    high = mid + bones[BONE.neck3].rotation.x,
    top = high + bones[BONE.head].rotation.x;
  sway.crest = height;
  sway.rose = rose;
  // the hair, in steps short enough for its springs
  const steps = known ? Math.max(1, Math.ceil(dt / 0.02)) : 0,
    step = steps ? Math.min(dt, 0.1) / steps : 0;
  for (let i = 0; i < HUNG; i++) {
    const lock = i === MANE_BONES,
      under = lock ? top : i === 0 ? body : i === 1 ? low : i === 2 ? mid : high, // the first hangs over the withers, which no neck turns
      flutter = run * 0.16 * Math.sin(time * 13 + i * 1.7 + seed),
      hang = -(under > 0 ? under * LYING : under) * (lock ? 0.8 : 1) * (1 - fallen) + (STREAM * run + flutter) * (lock ? 0.6 : i ? 1 : 0.3), // at the withers there is no wind under it
      away = clamp(-lift * FLY * 0.12, -0.05, 0.5) + Math.abs(shake) * 1.1 + laid;
    if (!known) {
      sway.back[i] = hang;
      sway.out[i] = away;
      sway.backSpeed[i] = sway.outSpeed[i] = 0;
    }
    for (let k = 0; k < steps; k++) {
      sway.backSpeed[i] += ((hang - sway.back[i]) * STIFF - sway.backSpeed[i] * DRAG) * step;
      sway.back[i] += sway.backSpeed[i] * step;
      sway.outSpeed[i] += ((away - sway.out[i]) * STIFF * 1.6 - sway.outSpeed[i] * DRAG) * step;
      sway.out[i] = Math.max(-0.06, sway.out[i] + sway.outSpeed[i] * step); // the neck is in the way on the other side
    }
    const hair = bones[lock ? BONE.forelock : BONE.mane + i];
    hair.rotation.set(sway.back[i], 0, side * sway.out[i] * (lock ? 0.3 : 1));
    if (!lock) layLock(rig, hair, i, clamp(-sway.back[Math.max(i, 1)] / FULL, 0, 1)); // the first, over the withers, goes with the next
  }
  sway.fresh = false;
  slideBlades(rig);
  // at rest it breathes slowly; at a gallop its breath is tied to its stride, and one that has galloped blows until it has its wind again
  if (known) {
    sway.wind = windedBy(sway.wind, run, dt);
    sway.ahead += dt * (BLOWN - BREATH) * sway.wind * (1 - run);
  }
  const deep = 1 + 1.5 * sway.wind;
  swellRibs(rig, SWELL * ((1 - run) * deep * Math.sin(time * BREATH + seed * 4 + sway.ahead) + 1.6 * run * Math.sin(rig.ph * Math.PI * 2)));
}

// Lays the `i`th lock of a mane on the neck it has swung along, `swung` 0 to 1 of the way.
function layLock({ joints, leg }, hair, i, swung) {
  const [, y0, z0] = joints[BONE.mane],
    [, y1, z1] = joints[BONE.mane + MANE_BONES - 1],
    out = (RISES[i] * swung * leg) / (Math.hypot(y1 - y0, z1 - z0) || 1), // square to the crest
    rest = rememberBoneRest(hair);
  hair.scale.set(1 + WIDER[i] * swung, 1 + LONGER[i] * swung, 1);
  hair.position.set(rest.x, rest.y + (z1 - z0) * out, rest.z - (y1 - y0) * out);
}

/**
 * Turns each shoulder blade about its own top as the point of the shoulder is carried along the ribs by its leg's reach, and rolls the ribs after
 * the chest.
 *
 * @param {object} rig The beast's skeleton (`makeRig`).
 */
function slideBlades(rig) {
  const bones = rig.bones,
    joints = rig.joints;
  bones[BONE.ribs].rotation.z = rig.trunk.ribs; // belly and hump come after the chest
  for (let s = 0; s < 2; s++) {
    const leg = rig.legs[s],
      blade = BONE.scapulaL + s,
      long = joints[blade][1] - joints[leg.bone][1];
    bones[blade].rotation.x = -Math.atan2(leg.habit.glide * (leg.z - leg.fz), long);
  }
}

/**
 * Jerks the skin over one shoulder or one flank, as `ease` (motion/animals/hoofed-ease.js) has it shiver. Call after the blades are placed.
 *
 * @param {object} rig The beast's skeleton (`makeRig`).
 * @param {object} ease What it does at its ease.
 */
function twitchSkin(rig, ease) {
  const { bones } = rig;
  bones[BONE.scapulaL].rotation.z = ease.side < 0 ? TWITCH[0] * ease.shiver * ease.fore : 0;
  bones[BONE.scapula].rotation.z = ease.side > 0 ? TWITCH[0] * ease.shiver * ease.fore : 0;
  bones[BONE.ribs].rotation.z += TWITCH[1] * ease.shiver * (1 - ease.fore);
}

/**
 * Widens the ribs by a share `breath` of themselves.
 *
 * @param {object} rig The beast's skeleton (`makeRig`).
 */
function swellRibs(rig, breath) {
  rig.bones[BONE.ribs].scale.set(1 + breath, 1 + breath * 0.7, 1);
}

export { createSway, slideBlades, swayCreature, swellRibs, twitchSkin };
