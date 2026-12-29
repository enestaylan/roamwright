/**
 * The feet of a company on foot. Its keeper moves the members by formation, melee and spacing; their steps are taken from where
 * each body really went, so that whoever is pushed aside, gives ground or runs to catch up steps that way and as far, and no
 * foot that bears slides over the ground.
 *
 * ```js
 * const isMoving = treadTroop([], dt); // each frame, after they were moved
 * ```
 *
 * @level place
 * @need marching feet that go as far as the soldier was really moved
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';
import { MARCH_PACE, crowdStride } from '../walking/crowd-stride.js';
import { TROOP_UNSEEN } from './troop-director.js';

/** How a company's feet go where a plain forward stride does not say it. */
export const TREAD = Object.freeze({
  response: 9, //    1/s: how soon the feet take up a change of the body's pace
  leap: 14, //       metres a second above which a body was set down elsewhere, and did not walk there
  still: 0.02, //    metres a second below which it stands
  back: 0.7, //      the length of a stride backwards, against one forward
  aside: 0.5, //     metres of a stride to the side at full size: the feet do not cross
  slowest: 0.55, //  strides a second of the slowest: whoever is only shifted takes short steps, and does not hang on one leg
  scuffle: 1.1, //   and of one who fights
  shortest: 0.28, // metres of the shortest stride
  quickest: 2.4, //  strides a second nobody exceeds
});

/**
 * Takes the steps of a company's members after they were moved and spaced for the frame. Each `treads` member gets its real
 * `speed`, the shares of its planned stride that a step covers ahead and aside (`ahead`, `aside`: ahead is below 0 for a step
 * back, aside is above it for a step to +X when facing +Z), and `travel`, whose passing is the passing of its strides.
 * @param {object[]} list Members (`CrowdFigure`), moved in place.
 * @param {number} dt Seconds since the last frame.
 * @returns {boolean} Whether any of them still moves.
 */
export function treadTroop(list, dt) {
  const k = 1 - Math.exp(-TREAD.response * dt);
  let moving = false;
  for (let i = 0; i < list.length; i++) {
    const member = list[i];
    if (!member.treads) continue;
    const dx = member.ax - member.trodX,
      dz = member.az - member.trodZ;
    if (dt > 0 || member.trodX !== member.trodX) {
      member.trodX = member.ax;
      member.trodZ = member.az;
    }
    if (member.home === TROOP_UNSEEN || member.fall || !(dx * dx + dz * dz < (TREAD.leap * dt) ** 2)) {
      if (dt > 0) member.goesX = member.goesZ = member.speed = 0;
      continue;
    }
    member.goesX += (dx / dt - member.goesX) * k;
    member.goesZ += (dz / dt - member.goesZ) * k;
    const speed = Math.sqrt(member.goesX * member.goesX + member.goesZ * member.goesZ);
    if (speed < TREAD.still) {
      member.speed = 0;
      moving ||= speed > 1e-4;
      continue;
    }
    moving = true;
    const yaw = member.yaw + member.sway,
      sin = Math.sin(yaw),
      cos = Math.cos(yaw),
      ahead = (member.goesX * sin + member.goesZ * cos) / speed,
      aside = (member.goesX * cos - member.goesZ * sin) / speed,
      full = crowdStride(speed, member.s),
      along = ahead / (ahead < 0 ? full * TREAD.back : full),
      across = aside / (TREAD.aside * member.s);
    let stride = 1 / Math.sqrt(along * along + across * across);
    stride = Math.min(stride, Math.max(TREAD.shortest * member.s, speed / (member.reach ? TREAD.scuffle : TREAD.slowest)));
    stride = Math.max(stride, speed / TREAD.quickest);
    const share = stride / crowdStride(MARCH_PACE, member.s);
    member.speed = speed;
    member.ahead = share * ahead;
    member.aside = share * aside;
    member.travel += (speed * dt) / clamp(share, 0.05, 4);
  }
  return moving;
}
