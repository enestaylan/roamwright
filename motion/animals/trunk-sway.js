/**
 * How the trunk of a four-legged body goes over its legs (motion/animals/quadruped.js): the haunch rolls and turns with the hind legs and the chest with
 * the fore ones, each in its own time, so that the back passes a stride on from one to the other; the spine bends into a turn, the forehand first
 * and the quarters after it; belly and hump come a little late, and the neck gives way under the head, which stays quiet over it all.
 *
 * @level matter
 * @module
 */
import { TAU, clamp } from '../../math/numbers/scalar.js';
import { DUTY, LEADS, footPhase } from './quadruped-gaits.js';
import { GRAVITY } from '../physics/free-fall.js';

/**
 * How far haunch and chest go each way with a stride of a walk, radians, `[roll, turn]`, and how far each half of the spine bends into a turn,
 * for a kind that does not say (`trunk` of its habits). A horse's: its pelvis goes through some 6 degrees of roll and 5 of turn.
 */
export const TRUNK = Object.freeze({ haunch: [0.052, 0.042], chest: [0.032, 0.026], bend: 0.17, late: 0.5 });

const BENDS = 5, // per second: how soon the forehand is in a turn,
  FOLLOWS = 2.4, // and the quarters after it
  SLOW = 0.45, // the least speed a turn is reckoned by, against the leg's length: on the spot it would be endless
  LATE = 9, // per second: how soon belly and hump follow the ribs
  SWINGS_ON = 1.5, // and how much further they go
  STEADY = 0.85; // how much of the chest's roll and turn the neck takes up under the head

/**
 * What a trunk keeps from frame to frame, all radians: above 0 a roll lifts the side of +x and a turn takes the front towards it.
 * @returns {object}
 */
export const createTrunk = () => ({ hipsRoll: 0, hipsYaw: 0, chestRoll: 0, chestYaw: 0, swayYaw: 0, fore: 0, aft: 0, late: 0, ribs: 0 });

// A girdle's stride: 1 in the middle of its left foot's time on the ground and -1 half a stride later, and the same as that foot lands.
const bears = (now, girdle, phase) => Math.cos(TAU * (footPhase(now, girdle * 2, phase) - now[DUTY + girdle] / 2)),
  reaches = (now, girdle, phase) => Math.cos(TAU * footPhase(now, girdle * 2, phase));

/**
 * Brings a trunk to this frame.
 * @param {object} rig The beast (`makeRig`): its trunk, gait, phase and speed are read.
 * @param {number} lively 0 to 1: how much of a stride it goes in.
 * @param {number} left The side of its left legs, 1 or -1 along x.
 * @param {number} dt Seconds.
 */
export function swayTrunk(rig, lively, left, dt) {
  const { trunk, ph: phase } = rig,
    { now } = rig.gait,
    habit = rig.o.trunk ?? TRUNK,
    // in a gait led by one foreleg both sides go nearly together
    share = lively * left * (1 - 0.75 * Math.abs(now[LEADS])),
    slow = SLOW * Math.sqrt(GRAVITY * rig.leg),
    into = clamp((rig.yawRate * rig.span) / 2 / Math.max(rig.v, slow), -habit.bend, habit.bend);
  trunk.fore += (into - trunk.fore) * Math.min(1, dt * BENDS);
  trunk.aft += (trunk.fore - trunk.aft) * Math.min(1, dt * FOLLOWS);
  trunk.hipsRoll = habit.haunch[0] * bears(now, 1, phase) * share;
  trunk.chestRoll = habit.chest[0] * bears(now, 0, phase) * share;
  trunk.swayYaw = -habit.chest[1] * reaches(now, 0, phase) * share;
  trunk.hipsYaw = -habit.haunch[1] * reaches(now, 1, phase) * share - trunk.aft;
  trunk.chestYaw = trunk.swayYaw + trunk.fore;
  const carried = (SWINGS_ON * (trunk.hipsRoll + trunk.chestRoll)) / 2;
  trunk.late += (carried - trunk.late) * Math.min(1, dt * LATE);
  trunk.ribs = (trunk.late - trunk.chestRoll) * habit.late;
}

/**
 * Takes the chest's swing out of the neck, once it is posed: the head goes on its way over a body that rocks.
 * @param {object} rig The beast (`makeRig`), its trunk brought to this frame.
 * @param {object} neck Its lowest neck bone.
 */
export function steadyNeck(rig, neck) {
  neck.rotation.y -= STEADY * rig.trunk.swayYaw;
  neck.rotation.z -= STEADY * rig.trunk.chestRoll;
}
