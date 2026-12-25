/**
 * An ox, a sheep, a goat (rendering/animals/animal-cattle-figure.js `buildCattleFigure`) as one of a film's cast. It walks and grazes of itself, and takes a person's poses in its
 * own way: `search`, its head down at the grass; `strike`, its head flung up as at a blow it gives with its horns; `crawl`, its hindquarters down, dragged by the rest; `kneel`,
 * its forelegs gone too, down on its brisket; `dead`, over on its side.
 *
 * ```js
 * import { createCattleActing } from 'roamwright/motion/acting/cattle-acting.js';
 * import { createFigurePose } from 'roamwright/motion/people/figure-pose.js';
 *
 * const { poseActor } = createFigurePose({ creatures: { ox: createCattleActing({ ground: (x, z) => 0 }) } });
 * ```
 *
 * @level part
 * @need an ox or a sheep that grazes, tosses its horns, goes down and dies in a film
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';
import { horsePose } from '../animals/animal-bearing.js';
import { POSE_LIE } from '../bodies/figure-pose-table.js';
import { layOnSide } from '../people/figure-rest.js';
import { stepRig } from '../animals/quadruped.js';

const ON_SIDE = 1.5, // radians a dead one rolls over
  SUNK = { hind: 0.56, fore: 0.5 }, // how far its rump, and then its chest, sinks, in leg lengths
  GIVES = 3.4, // a second: how fast its legs go under it
  TOSS_EVERY = 1.5, // seconds from one fling of the head to the next
  LAID = 0.6, // how far over it has to be for its legs to be left alone
  STEEPEST = 0.7, // of a slope its back can take
  HOOF = 0.07, // how high the fetlock of a leg that lies is, in leg lengths
  // where a leg goes that has given way: how far behind its place, the two of a pair apart by `odd`, in leg lengths, and how its last joints bend, radians
  UNDER = { hind: { back: 0.46, odd: 0.1, shank: 0.9, foot: 1.1 }, fore: { back: 0.4, odd: 0.06, shank: -1.6, foot: -0.8 } };

/**
 * How such beasts bear themselves in a cast, in the shape `createFigurePose` takes of a kind of creature.
 *
 * @param {object} options
 * @param {(x: number, z: number) => number} options.ground The ground's height in metres.
 * @returns {{ bearing: Function, place: Function }}
 */
export function createCattleActing({ ground }) {
  const at = { x: 0, y: 0, z: 0, yaw: 0, s: 1, ground: null },
    manner = { dy: 0, dz: 0, pitch: 0, roll: 0, hips: 0, chest: 0, legs: [0, 1, 2, 3].map(() => ({ y: 0, z: 0, a3: 0, a4: 0, w: 0 })) },
    fling = { kind: 'toss', time: 0 },
    laid = { roll: ON_SIDE, mesh: null };

  // Sinks its rump by `hind` and its chest by `fore` (0 standing, 1 down), the legs folding under or trailing behind.
  function sink(a, rig, hind, fore) {
    const { leg, legs } = rig,
      zFore = (legs[0].fz + legs[1].fz) / 2,
      zHind = (legs[2].fz + legs[3].fz) / 2,
      chest = fore * SUNK.fore * leg,
      rump = hind * SUNK.hind * leg,
      root = rig.joints[0][2];
    manner.pitch = Math.asin(clamp((chest - rump) / (zFore - zHind), -STEEPEST, STEEPEST));
    manner.dy = -(rump + ((chest - rump) * (root - zHind)) / (zFore - zHind));
    for (let k = 0; k < 4; k++) {
      const foot = manner.legs[k],
        own = legs[k],
        down = own.hind ? hind : fore,
        lies = own.hind ? UNDER.hind : UNDER.fore;
      foot.w = down;
      foot.y = HOOF * leg;
      foot.z = own.fz - (lies.back + lies.odd * (k % 2 ? 1 : -1)) * leg * down;
      foot.a3 = lies.shank * down;
      foot.a4 = lies.foot * down;
    }
    at.x = a.x;
    at.y = a.y;
    at.z = a.z;
    at.yaw = a.yaw;
    at.s = a.group.scale.y;
    at.ground = a.fixY === null ? ground : null;
    stepRig(rig, at, 0, manner); // no time passes: the same step again, the body lower
  }

  return {
    bearing(a, w, dt, t) {
      const { rig: own, pose } = a,
        beast = own.H,
        ease = Math.min(1, dt * GIVES),
        tosses = pose === 'strike';
      w.bob = 0;
      beast.graze = pose === 'search' ? 1 : 0;
      beast.down = pose === 'dead' ? 1 : 0;
      own.hind += ((pose === 'crawl' || pose === 'kneel' ? 1 : 0) - own.hind) * ease;
      own.fore += ((pose === 'kneel' ? 1 : 0) - own.fore) * ease;
      own.fling = tosses ? own.fling + dt : 0;
      fling.time = own.fling % TOSS_EVERY;
      horsePose(beast, dt, t, a.speed, a, ground, tosses ? fling : null);
      if (own.hind > 0.01 && a.cur[POSE_LIE] < LAID) sink(a, beast.rig, own.hind, own.fore);
    },
    place(a, w, group) {
      laid.mesh = a.lo; // its near skin changes with the distance
      layOnSide(a, w, group, a.cur[POSE_LIE], laid);
    },
  };
}
