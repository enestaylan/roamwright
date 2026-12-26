/**
 * A person's stride without memory, for the many: each frame is worked out from the share of the stride alone, by the same
 * measured curves as a near figure's (human-gait.js, biped-stride.js), so that near and far people walk alike.
 *
 * @level matter
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { ankleOffset, bentLegLength, heelRise, solveBipedLeg } from './biped-leg.js';
import { createHumanStride } from './human-gait.js';

/**
 * The stride createBipedCycle samples, to fill in place and pass each call. Lengths are in the rig's units. `stride` is the
 * distance of a whole cycle; `speed` the dimensionless speed (human-gait.js, gaitSpeed) and `run` how far the walk has become a
 * run, by which the measured curves are picked; `going` how far the figure walks (0 stands, 1 walks); `lift` how high the
 * swinging foot goes, as a share of the measured; `grade` the rise per unit forward; `hipHeight` a stander's hips, the most they
 * ride at; `stagger` how far apart fore and aft a stander's feet are, the right one ahead, and `wide` how much
 * further apart than the hips they are; `shift` how far the hips are borne forward over the feet. A `stride` below 0 steps back,
 * and `aside` is the distance a cycle goes to the side of +X. The hips' own motion is told, so that the feet hold the ground
 * under it: `sway` how far they are borne to +X, `turn` and `list` their angles about +Y and +Z (radians, the turn over the
 * list), `half` how far each hip is from their middle, and `stance` how far the feet of a stander are turned with them.
 * @returns {{stride: number, speed: number, run: number, going: number, lift: number, grade: number, hipHeight: number,
 *   stagger: number, wide: number, aside: number, shift: number, sway: number, turn: number, list: number, stance: number, half: number}}
 */
export function bipedCycleStride() {
  return {
    stride: 0,
    speed: 0.45,
    run: 0,
    going: 1,
    lift: 1,
    grade: 0,
    hipHeight: 0,
    stagger: 0,
    wide: 0,
    aside: 0,
    shift: 0,
    sway: 0,
    turn: 0,
    list: 0,
    stance: 0,
    half: 0,
  };
}

const BACK_ROLL = 0.4; // how far a sole rolls when it steps back, against a step forward
const LEVELS = 0.35; // the share of its swing by which a sole has only the stride's own pitch
/**
 * @param {{rig: object}} options - The leg's lengths (human-gait.js, createHumanStride).
 * @returns {function(number, object): {hipHeight: number, left: object, right: object}} sample(phase, stride): the hips' height
 *   over the ground and each leg's angles about +X (thigh, knee, foot) and the thigh's about +Z (`splay`), its ankle's place forward of the hips, aside and its
 *   height, and `down`, whether it bears. Forward is +Z. The result is reused by the next call.
 */
export function createBipedCycle({ rig }) {
  const human = createHumanStride(rig),
    leg = () => ({ thigh: 0, knee: 0, foot: 0, splay: 0, forward: 0, aside: 0, wide: 0, stagger: 0, height: 0, down: true });
  const pose = { hipHeight: 0, stance: 0.6, left: leg(), right: leg() };
  const ankle = [0, 0],
    angles = [0, 0];
  const reach = rig.thigh + rig.shin - 0.0005;
  let carried = 0, // how high the leg last placed carries the hips
    reaches = 1, // how long the stride is against the measured one of its speed
    rolls = 1; // and how far the soles roll with it

  // Where a leg's foot is at its share of the stride, as if the hips rode at the measured height.
  // `rise` is how far the hips' list has its hip over their middle, which rides the lower for it.
  function place(leg, phase, gait, slope, stagger, wide, ride, rise) {
    const { stance } = human,
      down = phase < stance,
      part = down ? phase / stance : (phase - stance) / (1 - stance),
      lands = stance * human.landing,
      share = down ? lands - phase : lerp(lands - stance, lands, human.way(part)), // of the stride: where the foot is on its way
      track = stagger - gait.shift + gait.stride * share,
      ground = gait.grade * track;
    let pitch = gait.going * rolls * (down ? human.stood(part) : human.sole(part));
    if (down && part > 0.5 && gait.going > 0)
      pitch = heelRise(rig, pitch, slope, -track, ride - ground, bentLegLength(rig, human.knee(part)));
    else if (!down && part < LEVELS) {
      // what the heel was raised beyond the measured as the foot left the ground, it loses in the air
      const left = gait.stride * (lands - stance),
        own = gait.going * rolls * human.stood(1),
        high = rig.hipHeight + human.hips((2 * stance) % 1, reaches);
      pitch +=
        (heelRise(rig, own, slope, -left, high - gait.grade * left, bentLegLength(rig, human.knee(1))) - own) * sstep(LEVELS, 0, part);
    }
    ankleOffset(ankle, rig, pitch, slope);
    leg.down = down;
    leg.forward = track + ankle[0];
    leg.aside = wide + gait.aside * share;
    leg.wide = wide;
    leg.stagger = stagger;
    leg.height = ground + ankle[1] + (down ? 0 : gait.going * gait.lift * Math.min(1, reaches) * human.air(part));
    leg.foot = pitch + slope;
    if (!down) return;
    const past = sstep(0.35, 0.6, part),
      bent = Math.min(reach, bentLegLength(rig, human.knee(part))),
      across = leg.aside - gait.sway;
    carried = lerp(leg.height + Math.sqrt(Math.max(0.05, bent * bent - leg.forward * leg.forward - across * across)), ground + ride, past);
    carried -= rise;
  }
  // Bends a leg from its hip, wherever the hips' sway, turn and list have it, to its foot. `side` is -1 or 1, its side in X.
  function solve(leg, gait, side) {
    let { forward, aside } = leg,
      drop = pose.hipHeight - leg.height;
    if (gait.sway || gait.turn || gait.list || gait.stance) {
      const cosTurn = Math.cos(gait.turn),
        sinTurn = Math.sin(gait.turn),
        cosList = Math.cos(gait.list),
        sinList = Math.sin(gait.list),
        cosStance = Math.cos(gait.stance),
        sinStance = Math.sin(gait.stance),
        hip = side * gait.half,
        stood = hip + leg.wide;
      // from the hip to the foot as the ground has it, and then as the hips have it
      const x = aside - leg.wide + stood * cosStance + leg.stagger * sinStance - gait.sway - hip * cosList * cosTurn,
        z = forward - leg.stagger - stood * sinStance + leg.stagger * cosStance + hip * cosList * sinTurn,
        across = x * cosTurn - z * sinTurn,
        down = drop + hip * sinList;
      forward = x * sinTurn + z * cosTurn;
      aside = across * cosList - down * sinList;
      drop = across * sinList + down * cosList;
    }
    solveBipedLeg(angles, rig, forward, aside ? -Math.sqrt(drop * drop + aside * aside) : -drop);
    leg.thigh = angles[0];
    leg.knee = angles[1];
    leg.splay = 0;
    if (aside) {
      // the thigh is set to the side first and swung after: what is left of the leg's length in the plane it swings in is turned
      // to the foot
      const along = rig.thigh + rig.shin * Math.cos(leg.knee),
        sin = clamp(aside / along, -0.9, 0.9);
      leg.splay = Math.asin(sin);
      leg.thigh = Math.atan2(rig.shin * Math.sin(leg.knee), along * Math.sqrt(1 - sin * sin));
      leg.thigh = -Math.atan2(forward, drop) - leg.thigh;
    }
    leg.foot -= leg.thigh + leg.knee;
  }
  // The highest the hips may ride for this leg to reach its foot.
  const most = (leg, sway, rise) =>
    leg.height - rise + Math.sqrt(Math.max(0, reach * reach - leg.forward * leg.forward - (leg.aside - sway) * (leg.aside - sway)));
  const lands = phase => (phase < human.stance ? 1 : sstep(0.55, 1, (phase - human.stance) / (1 - human.stance)));
  return function sample(phase, gait) {
    const cycle = phase - Math.floor(phase),
      slope = -Math.atan(gait.grade),
      opposite = (cycle + 0.5) % 1;
    human.set(gait.speed, gait.run);
    pose.stance = human.stance;
    const goes = Math.hypot(gait.stride, gait.aside);
    reaches = clamp(goes / human.stride, 0.3, 1.25);
    rolls = reaches * (gait.stride < 0 ? BACK_ROLL : 1) * (gait.aside ? Math.abs(gait.stride) / goes : 1); // (a step aside lands flat)
    const ride = rig.hipHeight + human.hips((2 * cycle) % 1, reaches),
      rise = gait.half * Math.sin(gait.list),
      both = Math.max(0.02, human.stance - 0.5);
    place(pose.left, cycle, gait, slope, -gait.stagger, -gait.wide, ride, -rise);
    const onLeft = carried;
    place(pose.right, opposite, gait, slope, gait.stagger, gait.wide, ride, rise);
    const onRight = carried,
      leftLands = cycle < opposite,
      over =
        pose.left.down && pose.right.down
          ? leftLands
            ? lerp(onRight, onLeft, sstep(0, both, cycle))
            : lerp(onLeft, onRight, sstep(0, both, opposite))
          : pose.left.down
            ? onLeft
            : pose.right.down
              ? onRight
              : ride;
    let hips = Math.min(gait.hipHeight, lerp(gait.hipHeight, over, clamp(gait.going, 0, 1)));
    // no higher than the legs reach, and down towards a foot about to land, so that they do not drop as it does
    hips = Math.min(
      hips,
      lerp(hips, most(pose.left, gait.sway, -rise), lands(cycle)),
      lerp(hips, most(pose.right, gait.sway, rise), lands(opposite)),
    );
    pose.hipHeight = hips;
    solve(pose.left, gait, -1);
    solve(pose.right, gait, 1);
    return pose;
  };
}
