/**
 * An ape (rendering/animals/primate-figure.js) as one of a film's cast. It walks on its knuckles, sits and strikes as its body does of itself; what else a scene asks by a pose is
 * here: `reach`, it lifts one knuckle and beckons; `roar`; `climb`; lying down, it lies on its belly, and one that lies awake and is told whom to `watch` turns its head to them,
 * waits, and then holds up what is in its fist for them to see. Dead, it lies on its side.
 *
 * ```js
 * import { createPrimateActing } from 'roamwright/motion/acting/primate-acting.js';
 * import { createFigurePose } from 'roamwright/motion/people/figure-pose.js';
 *
 * const { poseActor } = createFigurePose({ creatures: { ape: createPrimateActing({ ground: (x, z) => 0 }) } });
 * ```
 *
 * @level part
 * @need an ape that beckons, roars, climbs and shows what it holds
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';
import { caninePose } from '../animals/animal-canine-bearing.js';
import { POSE_LIE } from '../bodies/figure-pose-table.js';
import { layOnSide } from '../people/figure-rest.js';

// How soon each gesture is made, a second.
const EASE = { turn: 1.6, raise: 1.8, beckon: 6, roar: 5, climb: 5 },
  STILL = 0.05, // metres a second under which it stands
  REACHED = 0.1, // the least of a blow's reach that beckons
  LAID = 0.5; // how far down it has to be to look up from there

const easeTo = (from, to, k) => from + (to - from) * k;

/**
 * How such beasts bear themselves in a cast, in the shape `createFigurePose` takes of a kind of creature.
 *
 * @param {object} options
 * @param {(x: number, z: number) => number} options.ground The ground's height in metres.
 * @param {(actor: object) => boolean} [options.squats] Whether this one sits down on its heels whenever it is left alone, as the small ones do.
 * @param {{ after?: number, turn?: number }} [options.shows] Seconds it watches somebody before it holds up what it has, and how far its head turns to them, radians.
 * @returns {{ bearing: Function, place: Function }}
 */
export function createPrimateActing({ ground, squats = () => false, shows: { after = 1.4, turn = 0.9 } = {} }) {
  // How far round to its left whom it watches is, as far as its neck goes.
  function towards(a) {
    const off = Math.atan2(a.watch.x - a.x, a.watch.z - a.z) - a.group.rotation.y;
    return clamp(Math.atan2(Math.sin(off), Math.cos(off)), -turn, turn);
  }
  return {
    bearing(a, work, dt, t, watch) {
      const gesture = (a.gesture ??= { prone: 0, raise: 0, beckon: 0, roar: 0, turn: 0, climb: 0, watched: 0 }),
        { pose } = a,
        toward = (name, on) => (gesture[name] = easeTo(gesture[name], on, Math.min(1, dt * EASE[name])));
      gesture.prone = pose === 'dead' ? 0 : Math.min(1, a.cur?.[POSE_LIE] ?? 0);
      const watching = a.awake && a.watch && gesture.prone > LAID;
      gesture.watched = watching ? gesture.watched + dt : 0;
      toward('turn', watching && a.watch.group ? towards(a) : 0);
      toward('raise', gesture.watched > after ? 1 : 0);
      toward('beckon', pose === 'reach' || (a.fx_?.reach ?? 0) > REACHED ? 1 : 0);
      toward('roar', pose === 'roar' ? 1 : 0);
      toward('climb', pose === 'climb' ? 1 : 0);
      // the body's own pose for this frame, where the scene's is none of its
      if ((squats(a) && a.speed < STILL && (pose === 'idle' || pose === 'reach')) || pose === 'climb') a.pose = 'sit';
      work.bob = caninePose(a, dt, t, work.blow, ground, watch);
      a.pose = pose;
    },
    place(a, w, group) {
      if (a.pose === 'dead') layOnSide(a, w, group, a.cur[POSE_LIE]);
      else group.rotation.set(0, a.yaw, 0);
    },
  };
}
