/**
 * A great reptile on two legs (rendering/animals/saurian-figure.js), with arms or with wings, as one of a film's cast. What a scene asks by a person's pose: `guard` and `strike`
 * (after `carry` it hurls what it held); `reach`, a hand goes out and closes; `carry`, it holds up what it has seized; `restrain`, something has hold of it and it staggers and
 * claws; `prone`, thrown down and fighting to rise; `point`, it roars; `dead`. In the mood `pain` one arm hangs broken.
 *
 * ```js
 * import { createSaurianActing } from 'roamwright/motion/acting/saurian-acting.js';
 * import { createFigurePose } from 'roamwright/motion/people/figure-pose.js';
 *
 * const { poseActor } = createFigurePose({ creatures: { raptor: createSaurianActing({ ground: (x, z) => 0 }) } });
 * ```
 *
 * @level part
 * @need a great reptile that fights, carries and flies in a film
 * @module
 */
import * as THREE from 'three';
import { TAU, sstep } from '../../math/numbers/scalar.js';
import { flightAttitude } from '../animals/flight-attitude.js';
import { saurianPose } from '../animals/saurian-pose.js';
import { createPoseWords, strikesNow } from './pose-words.js';

/** The poses each word of a reptile on two legs answers to. */
export const SAURIAN_WORDS = Object.freeze({
  guard: ['guard'],
  strike: ['strike'],
  reach: ['reach'],
  carry: ['carry'],
  held: ['restrain'],
  roar: ['point'],
  dead: ['dead'],
  floored: ['prone'],
});

const ALOFT = [0.2, 0.9], // metres over the ground, at size 1, between which one with wings takes to them
  ON_ITS_GROUND = 0.05; // metres: a height a scene gives over this (a roof, a leap) is its own floor

/**
 * How such beasts bear themselves in a cast, in the shape `createFigurePose` takes of a kind of creature.
 *
 * @param {object} options
 * @param {(x: number, z: number) => number} options.ground The ground's height in metres.
 * @param {Object<string, string[]>} [options.words=SAURIAN_WORDS] The poses its words answer to.
 * @param {(actor: object) => boolean} [options.maimed] Whether one arm hangs broken; in the mood `pain` if not given.
 * @returns {{ motion: Function, bearing: Function, place: Function }} One with wings needs `flier: true` beside them.
 */
export function createSaurianActing({ ground, words = SAURIAN_WORDS, maimed = ({ mood }) => mood === 'pain' }) {
  const act = { maimed: false, air: 0, climb: 0, watch: null },
    frame = { dt: 0, t: 0, scale: 1, ground: null },
    hips = new THREE.Vector3(),
    tell = createPoseWords(words),
    isWinged = rig => rig.manner.arms === 'wings';
  return {
    motion() {}, // its own legs carry it, below
    bearing(a, w, dt, t, watch = null) {
      w.bob = 0;
      if (!a.rig) return; // its body is still being made
      const size = a.group.scale.y,
        over = a.y - ground(a.x, a.z);
      tell(act, a.pose);
      act.maimed = maimed(a);
      act.strike ||= strikesNow(a);
      act.carry ||= !!a.hosting;
      act.watch = watch;
      act.air = 0;
      act.climb = 0;
      if (isWinged(a.rig)) {
        act.air = sstep(...ALOFT, over / size);
        act.climb = dt > 0 ? (a.y - (a.py ?? a.y)) / dt : 0;
        flightAttitude(a, dt, t, act.air);
      }
      frame.dt = dt;
      frame.t = t;
      frame.scale = size;
      frame.ground = a.fixY == null || over < ON_ITS_GROUND ? ground : null;
      saurianPose(a.rig, a, act, frame);
    },
    place(a, w, group) {
      group.position.y -= w.rise * group.scale.y; // its own legs lower its hips, not a person's crouch
      if (!a.rig || !isWinged(a.rig)) {
        group.rotation.set(0, a.yaw, 0);
        return;
      }
      // in the air it turns, noses and banks about its hips, on the ground it stands
      const { air, rest } = a.rig,
        up = rest * group.scale.y,
        behind = a.ys - a.yaw;
      group.rotation.set((a.pit + a.rear) * air, a.yaw + (behind - Math.round(behind / TAU) * TAU) * air, (a.bank + a.roll) * air, 'YXZ');
      group.position.y += up;
      group.position.sub(hips.set(0, up, 0).applyEuler(group.rotation));
    },
  };
}
