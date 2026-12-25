/**
 * A beast of any count of limbs (rendering/animals/limbed-figure.js) as one of a film's cast: it goes on its own legs where it is sent and does what a scene asks by a person's
 * pose. `guard` and `strike`; `reach`, a hand goes out and closes; `carry`, it holds up what it has seized; `restrain`, it is held and rakes about it; `point` and `roar`;
 * `prowl` and `crouch`, it slinks; `climb`, it goes up what is before it; `prone`, thrown down and fighting to rise; `lie` and `dead`.
 *
 * ```js
 * import { createLimbedActing } from 'roamwright/motion/acting/limbed-acting.js';
 * import { createFigurePose } from 'roamwright/motion/people/figure-pose.js';
 *
 * const { poseActor } = createFigurePose({ creatures: { troll: createLimbedActing({ ground: (x, z) => 0 }) } });
 * ```
 *
 * @level part
 * @need a many-legged beast of my own that acts in a film
 * @module
 */
import { sstep } from '../../math/numbers/scalar.js';
import { POSE_LIE } from '../bodies/figure-pose-table.js';
import { limbedPose } from '../animals/limbed-pose.js';
import { createPoseWords, strikesNow } from './pose-words.js';

/** The poses each word of a limbed beast answers to. */
export const LIMBED_WORDS = Object.freeze({
  guard: ['guard'],
  strike: ['strike'],
  reach: ['reach'],
  carry: ['carry'],
  held: ['restrain'],
  roar: ['point', 'roar'],
  low: ['crouch', 'prowl', 'cower', 'kneel', 'sit'],
  dead: ['dead', 'lie', 'slump'],
  floored: ['prone'],
});

const OFF_ITS_GROUND = 0.05, // metres over the ground from which a height a scene gave is a floor of its own
  LEAPS = { pace: 1.5, over: [0.12, 0.6] }, // metres a second at which one sent through the air leaps, and how high in its hips' heights
  LAID = 0.6, // how far over it has to be to lie
  nobody = () => false,
  nowhere = () => 0;

/**
 * How such beasts bear themselves in a cast, in the shape `createFigurePose` takes of a kind of creature.
 *
 * @param {object} options
 * @param {(x: number, z: number) => number} options.ground The ground's height in metres.
 * @param {Object<string, string[]>} [options.words=LIMBED_WORDS] The poses its words answer to.
 * @param {(actor: object) => boolean} [options.holds] Asked each frame before it moves: whether it holds somebody, whom it may set in their place meanwhile (held-by-beast.js).
 * @param {(actor: object) => boolean} [options.borne] Whether it hangs limp from what bears it, while it is off the ground.
 * @param {(actor: object) => number} [options.hangs] How many metres one that is borne is lifted in this frame.
 * @returns {{ motion: Function, bearing: Function, place: Function }}
 */
export function createLimbedActing({ ground, words = LIMBED_WORDS, holds = nobody, borne = nobody, hangs = nowhere }) {
  const act = { limp: false, air: 0, climb: 0, watch: null },
    frame = { dt: 0, t: 0, scale: 1, ground: null },
    tell = createPoseWords(words);
  return {
    motion() {}, // its own legs carry it, below
    bearing(a, w, dt, t, watch = null) {
      w.bob = 0;
      if (!a.rig) return; // its body is still being made
      const size = a.group.scale.y,
        over = a.y - ground(a.x, a.z),
        placed = a.fixY != null && over > OFF_ITS_GROUND,
        held = holds(a);
      tell(act, a.pose);
      act.strike ||= strikesNow(a);
      act.carry ||= !!a.hosting || held;
      act.dead ||= (a.cur?.[POSE_LIE] ?? 0) > LAID;
      act.climb = a.pose === 'climb' ? 1 : 0;
      // in the jaws of what bears it it hangs; of itself in the air it leaps
      act.limp = placed && borne(a);
      a.hang = act.limp ? hangs(a) : 0;
      act.air = placed && !act.limp && !act.climb && a.speed > LEAPS.pace ? sstep(...LEAPS.over, over / (size * a.rig.hip)) : 0;
      act.low &&= !act.limp;
      act.watch = watch;
      frame.dt = dt;
      frame.t = t;
      frame.scale = size;
      frame.ground = placed ? null : ground;
      limbedPose(a.rig, a, act, frame);
    },
    place(a, w, group) {
      group.position.y += (a.hang ?? 0) - w.rise * group.scale.y; // its own legs lower its hips, not a person's crouch
      group.rotation.set(0, a.yaw, 0);
    },
  };
}
