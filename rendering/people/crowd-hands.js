/**
 * The bones of a crowd's near hands (geometry/people/crowd-hands.js): from what somebody does, how each of their fingers lies in this frame. A hand
 * hangs slack and never quite still, opens as its owner speaks with it, types on a telephone's glass, holds what it holds, or closes about the book, the cup or
 * the pen its owner passes the time with (motion/people/pastime-grasps.js).
 *
 * @level place
 * @module
 */
import * as THREE from 'three';
import { sstep } from '../../math/numbers/scalar.js';
import { BONES, HAND_L, HAND_R } from '../../geometry/bodies/figure-bones.js';
import { handOf, slackPose, tapPose } from '../../motion/people/figure-fingers.js';
import { BOOKED, EARED, cradlePose, shutPose } from '../../motion/people/hand-grasp.js';
import { FINGERS, chainCount, chainOf } from '../../geometry/people/hand-bones.js';
import { GRASPS, fingersAbout } from '../../motion/people/pastime-grasps.js';
import { graspOf } from '../../motion/people/pastimes.js';
import { turnsOf } from '../../motion/people/figure-grip.js';
import { speechAt } from '../../motion/people/crowd-idle.js';
import { tapsAt } from '../../motion/crowds/crowd-today-poses.js';

const RIGHT = 1,
  STIRS = 0.19, // radians a second at which a slack hand wanders between two ways of hanging
  OPENS = [0.25, 0.75], // how far open a speaking hand is as it is made ready, and at the end of its stroke
  _q = [0, 0, 0, 1],
  _turn = new THREE.Quaternion(),
  _bone = new THREE.Matrix4(),
  _chain = new THREE.Matrix4();

/** How many bones a skeleton needs for a body and its two near hands, however many fingers they have. */
const HAND_BONES = BONES + 2 * handOf(undefined, FINGERS.most).count;

// How a hand's bones are turned for each of the ways it may lie.
function waysOf(hand, s, holds, own) {
  const turned = pose => {
    const out = new Float32Array(hand.count * 4);
    turnsOf({ hand, s }, pose, out);
    return out;
  };
  if (holds !== undefined && holds !== 'slack') {
    const laid = {
      cradle: () => cradlePose(hand),
      listen: () => cradlePose(hand, EARED),
      book: () => cradlePose(hand, BOOKED),
      flat: () => hand.flat,
    }[holds];
    return { held: turned(laid ? laid() : shutPose(hand, holds, 1, hand.shut)) };
  }
  return {
    held: null,
    about: new Map(), // by the grasp of what they pass their time with, as it is first held
    of: grasp => turned(fingersAbout(hand, GRASPS[grasp], own)),
    slack: turned(slackPose(hand, own)),
    other: turned(slackPose(hand, (own + 0.43) % 1)),
    open: turned(hand.open),
    taps: turned(tapPose(hand)),
  };
}

const mixInto = (out, to, k, share) => {
  if (share <= 0) return;
  THREE.Quaternion.slerpFlat(_q, 0, out, k, to, k, share);
  for (let n = 0; n < 4; n++) out[k + n] = _q[n];
};

// Which of a hand's bones hang on the hand itself.
function rootsOf(hand) {
  const roots = new Uint8Array(hand.count);
  for (let c = 0; c < chainCount(hand); c++) roots[chainOf(hand, c).first] = 1;
  return roots;
}

/**
 * What a near hand keeps while its owner has one.
 * @param {import('../../geometry/people/crowd-hands.js').CrowdHands} hands
 * @param {{ look?: object }} variant - The look: `hands.hold`, what each hand does (geometry/people/hand-poses.js), and whether it has a `phone`.
 * @param {number} phase - The figure's own phase.
 * @returns {object}
 */
function crowdHandsState(hands, variant, phase) {
  const hand = handOf(hands.joints, hands.fingers);
  return {
    hands,
    phone: !!variant.look?.phone,
    arms: hands.arms.map(({ s, first, at }) => ({
      s,
      first,
      at,
      roots: rootsOf(hand),
      ways: waysOf(hand, s, variant.look?.hands?.hold?.[s < 0 ? 0 : 1], (((phase * 0.37 + s * 0.21) % 1) + 1) % 1),
      turns: new Float32Array(hand.count * 4),
    })),
  };
}

function aboutOf(ways, grasp) {
  let turns = ways.about.get(grasp);
  if (!turns) ways.about.set(grasp, (turns = ways.of(grasp)));
  return turns;
}

/**
 * Writes the matrices of a near hand's bones.
 * @param {ReturnType<typeof crowdHandsState>} state
 * @param {Float32Array} matrices - The skeleton's; those of the hands' own bones are there already.
 * @param {{ g: object, focus: string | undefined, t: number }} now - The figure, what it is about, and the clock.
 */
function poseCrowdHands(state, matrices, { g: owner, focus, t }) {
  const speech = focus === 'talk' ? speechAt(owner, t) : null,
    stirs = 0.5 + 0.5 * Math.sin(t * STIRS + owner.ph * 2.3),
    busy = owner.at ? sstep(0.15, 0.85, owner.doing ?? 0) : 0,
    taps = state.phone && focus === 'phone' ? tapsAt(t, owner.ph) : 0;
  for (const { s: side, first, at, roots, ways, turns } of state.arms) {
    const which = side < 0 ? 0 : RIGHT,
      count = at.length / 3;
    if (ways.held) turns.set(ways.held);
    else {
      const open = speech?.hand === which ? speech.speaking * (OPENS[0] + (OPENS[1] - OPENS[0]) * speech.stroke) : 0;
      turns.set(ways.slack);
      for (let k = 0; k < turns.length; k += 4) {
        mixInto(turns, ways.other, k, stirs);
        mixInto(turns, ways.open, k, open);
        if (which !== RIGHT) mixInto(turns, ways.taps, k, sstep(0, 0.6, taps));
      }
      const grasp = busy > 0 ? graspOf(owner.at, focus, owner.table > 0, which === RIGHT) : null;
      if (grasp) {
        const about = aboutOf(ways, grasp);
        for (let k = 0; k < turns.length; k += 4) mixInto(turns, about, k, busy);
      }
    }
    for (let k = 0; k < count; k++) {
      // each bone turns about its joint, on the one before it; the first of a chain on the hand
      const root = roots[k],
        x = at[k * 3],
        y = at[k * 3 + 1],
        z = at[k * 3 + 2];
      _chain.fromArray(matrices, (root ? (side < 0 ? HAND_L : HAND_R) : first + k - 1) * 16);
      _bone.makeRotationFromQuaternion(_turn.fromArray(turns, k * 4));
      const e = _bone.elements;
      e[12] = x - (e[0] * x + e[4] * y + e[8] * z);
      e[13] = y - (e[1] * x + e[5] * y + e[9] * z);
      e[14] = z - (e[2] * x + e[6] * y + e[10] * z);
      _chain.multiply(_bone).toArray(matrices, (first + k) * 16);
    }
  }
}

export { HAND_BONES, crowdHandsState, poseCrowdHands };
