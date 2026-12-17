import { TAU, clamp, lerp, sstep } from '../math/scalar.js';
import { DRAGON, dragonMeasures } from '../geometry/dragon-form.js';

// ════════════════════════════════════════════════════════════════════════
//  How a dragon carries itself for a frame: the wingbeat and the fold of the hand, the sway of neck and tail, how it holds
//  itself in its path, and its legs. No Three.js: only the bones' turns are written.
// ════════════════════════════════════════════════════════════════════════
const DIVE = [6, 16], // metres a second of fall over which a dragon going down folds its wings into a stoop
  // how it holds its wings folded in a stoop (shoulders swept back and down along the flanks, elbow and wrist folded, the fingers
  // closed together), and flared to brake as it strikes (raised high and spread forward, the fingers fanned a little past their rest)
  STOOP_WING = { lift: 0.12, sweep: -0.75, elbow: 1.25, wrist: 1.45, close: 0.92 },
  FLARE_WING = { lift: 0.95, sweep: 0.3, spread: 0.08 },
  // skimming low on the wing (the pose 'skim', near the ground or water): the wings held spread a little over level and stroking
  // shallow, and a forefoot's share of its reach held down under it while it carries something
  SKIM_WING = { lift: 0.08, stroke: 0.14 },
  CARRY_REACH = 0.55;

// How a dragon holds itself in its path: it turns over a few wingbeats, rolls into the turn, and noses up or down as it climbs
// or stoops. A blow (a.jolt, set by what struck it) rears it back and rocks it; killed in the air, it rolls over and over as it
// falls. The neck swings the head toward what it breathes on (a.aim, kept fresh by the sorcery it throws) while a.aiming lasts.
function attitude(a, dt, t, air) {
  const dead = a.pose === 'dead',
    ease = Math.min(1, dt * 3);
  let turn = a.yaw - (a.ys ?? a.yaw);
  turn -= Math.round(turn / TAU) * TAU;
  a.ys = (a.ys ?? a.yaw) + turn * Math.min(1, dt * 2.2);
  const climb = dt > 0 ? (a.y - (a.py ?? a.y)) / dt : 0;
  a.py = a.y;
  a.pit = (a.pit || 0) + (clamp(-climb * 0.035, -0.55, 0.55) * air - (a.pit || 0)) * Math.min(1, dt * 2.5);
  a.dive = (a.dive || 0) + (sstep(DIVE[0], DIVE[1], -climb) * air * (dead ? 0 : 1) - (a.dive || 0)) * Math.min(1, dt * 4);
  a.bank = (a.bank || 0) + (clamp(-turn * 1.3, -0.85, 0.85) * air - (a.bank || 0)) * ease;
  a.jolt = Math.max(0, (a.jolt || 0) - dt * 1.5);
  a.limp = (a.limp || 0) + ((dead ? 1 : 0) - (a.limp || 0)) * ease;
  a.tumble = dead ? (a.tumble || 0) + dt * 2.4 * air : 0;
  a.rear = -0.3 * a.jolt * a.jolt;
  a.roll = Math.sin(t * 17) * 0.12 * a.jolt + a.tumble;
  a.aiming = Math.max(0, (a.aiming || 0) - dt);
  let aimYaw = 0,
    aimPitch = 0;
  if (a.aiming > 0) {
    const dx = a.aim.x - a.x,
      dz = a.aim.z - a.z;
    let off = Math.atan2(dx, dz) - a.ys;
    off -= Math.round(off / TAU) * TAU;
    aimYaw = clamp(off, -1.1, 1.1);
    aimPitch = clamp(-Math.atan2(a.aim.y - a.y, Math.hypot(dx, dz)) - a.pit, -0.8, 0.8);
  }
  a.aimYaw = (a.aimYaw || 0) + (aimYaw - (a.aimYaw || 0)) * ease;
  a.aimPitch = (a.aimPitch || 0) + (aimPitch - (a.aimPitch || 0)) * ease;
}

/**
 * The pose of dragons of one form: `createDragonPose(form)` returns `dragonPose(a, dt, t, alt)`, which carries one for a frame
 * and returns how far to lift its body. In the air the legs lie tucked back along the belly and the root of the tail, claws
 * trailing; they come down as it nears the ground, stand on it once it is down (wings held high over the back), and are thrown
 * forward, claws open, when it strikes (the pose 'strike', or a stoop the combat layer drives: `a.fx_.reach` and `a.fx_.tuck`).
 * In the pose 'skim' it keeps the wing however low it goes, skimming level over ground or water with its wings spread and stroking
 * shallow, its legs tucked; while it carries something (`a.hosting`) its forefeet hang down under it. Dead, it falls with its wings
 * streaming up and its legs loose. The pose's state is kept on the figure (its smoothed turning,
 * pitch, bank and the rest), so one figure is one dragon's.
 * @param {typeof DRAGON} [form=DRAGON] - The dragons' proportions, the same their figures were built with.
 * @returns {(a: object, dt: number, t: number, alt: number) => number} `dragonPose(a, dt, t, alt)`: `a` the figure
 *   (`createDragonFigure`'s, with `group`, `pose`, `yaw`, `y`, `x`, `z` and `phase`; `aim`, a point `{ x, y, z }`, while
 *   `aiming`, seconds, lasts, turns its head to what it breathes on), `dt` seconds since the last frame, `t` its clock in
 *   seconds, `alt` how far its body is above the ground in metres; returns the lift in metres (the bob of the beat, or up onto
 *   its feet).
 */
export function createDragonPose(form = DRAGON) {
  const { landRun, stand, legPose, fingerFan } = dragonMeasures(form);
  return function dragonPose(a, dt, t, alt) {
    const h = a.group.scale.y,
      flying = a.pose === 'skim',
      low = 1 - sstep(0, landRun * h, alt - stand * h),
      air = flying ? 1 : 1 - low,
      skim = flying ? low : 0,
      wp = t * 2.6 + a.phase * 0.01;
    attitude(a, dt, t, air);
    const limp = a.limp,
      strike = a.pose === 'dead' ? 0 : Math.max(a.pose === 'strike' ? 1 : 0, a.fx_ ? a.fx_.reach : 0);
    a.clawing = (a.clawing || 0) + (strike - (a.clawing || 0)) * Math.min(1, dt * 5);
    if (a.jaw) a.jaw.rotation.x = 0.08 + 0.48 * a.clawing + 0.24 * limp;
    // folded into a stoop as it drops (or as the combat layer drives it down on its mark), flared wide as the claws go in
    const flare = a.clawing * air,
      tuck = Math.max(a.dive, a.fx_ ? a.fx_.tuck || 0 : 0) * (1 - flare),
      power = air * (1 - limp) * (1 - 0.6 * a.jolt) * (1 - tuck); // how much of the wingbeat is in the wings
    // the wings: the stroke, the tips sweeping and twisting a beat behind it, the hand folding back and the fingers closing on the upstroke
    const held = lerp(1.05 + Math.sin(t * 0.7 + a.phase) * 0.04, 1.2 + Math.sin(t * 9 + a.phase) * 0.1, limp), // raised at rest; streaming up in a fall
      beat = lerp(held, lerp(0.15 + Math.sin(wp) * 0.55, SKIM_WING.lift + Math.sin(wp) * SKIM_WING.stroke, skim), power),
      lift = lerp(lerp(beat, STOOP_WING.lift, tuck), FLARE_WING.lift, flare),
      sweep = lerp(lerp(lerp(-0.25, Math.sin(wp - 0.9) * 0.22, power), STOOP_WING.sweep, tuck), FLARE_WING.sweep, flare),
      twist = Math.cos(wp) * 0.16 * power,
      folding = lerp(0.5 + 0.35 * limp, 0.08 + 0.42 * Math.max(0, Math.cos(wp + 0.4)) ** 1.5, power),
      fold = lerp(folding, STOOP_WING.elbow, tuck) * (1 - flare),
      hand = lerp(folding * 0.6, STOOP_WING.wrist, tuck) * (1 - flare),
      close = lerp(0.12 + folding * 0.9, STOOP_WING.close, tuck) * (1 - flare) - FLARE_WING.spread * flare;
    a.armL.rotation.set(twist, sweep, -lift);
    a.armR.rotation.set(twist, -sweep, lift);
    a.elbowL.rotation.set(0, -fold, -fold * 0.35);
    a.elbowR.rotation.set(0, fold, fold * 0.35);
    a.wristL.rotation.set(0, -hand, -hand * 0.2);
    a.wristR.rotation.set(0, hand, hand * 0.2);
    for (let i = 0; i < fingerFan.length; i++) {
      a.fingersL[i].rotation.y = -fingerFan[i] * close;
      a.fingersR[i].rotation.y = fingerFan[i] * close;
    }
    for (let j = 0; j < 4; j++) {
      a.tail[j].rotation.y = Math.sin(t * 1.1 + a.phase - j * 0.7) * (0.05 + 0.035 * j) - a.bank * 0.12;
      a.tail[j].rotation.x = Math.sin(wp - 0.8 - j * 0.5) * 0.035 * (j + 1) * power - 0.16 * limp * air;
    }
    for (let j = 0; j < 3; j++) {
      a.neck[j].rotation.x = -Math.sin(wp - j * 0.4) * 0.03 * power - a.pit * 0.15 + a.aimPitch / 3 - 0.14 * limp * air;
      a.neck[j].rotation.y = Math.sin(t * 0.6 + a.phase + j * 0.5) * 0.06 + a.bank * 0.12 + a.aimYaw / 3;
    }
    const tucked = sstep(0.3, 1, air) * (1 - 0.55 * limp),
      carrying = a.hosting && air > 0.5 ? CARRY_REACH : 0;
    for (const L of a.limbs) {
      const onFeet = legPose.stand[L.hind],
        inAir = legPose.tuck[L.hind],
        onReach = legPose.reach[L.hind],
        reach = Math.max(a.clawing, L.hind ? 0 : carrying);
      for (let j = 0; j < 4; j++) L.joints[j].rotation.x = lerp(lerp(onFeet[j], inAir[j], tucked), onReach[j], reach);
      // trailing legs ride the beat a little, and lie in under the body
      L.joints[1].rotation.x += Math.sin(wp - 1.2 - L.hind) * 0.05 * tucked;
      L.joints[0].rotation.z = -L.side * 0.1 * tucked * (1 - a.clawing);
    }
    return (flying ? 0 : Math.max(0, stand * h - alt)) + Math.sin(t * 2.6) * 0.8 * power * (1 - 0.75 * skim);
  };
}

/** The pose of dragons of the kit's own form. */
export const dragonPose = createDragonPose();
