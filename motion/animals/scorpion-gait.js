/**
 * The walk of a scorpion: eight legs that take turns, the pincers and the tail held.
 *
 * ```js
 * const layout = scorpionLayout({ length: 0.1 });
 * const { bones } = createJointedFigure({ joints: layout.joints, geometry, material });
 * const walk = scorpionGait(layout, bones);
 * walk(seconds, 0.4, 0); // it has gone four tenths of its own length, and threatens nobody
 * ```
 *
 * @level part
 * @need a scorpion or a spider that walks on eight legs
 * @module
 */

import { legAt, poseLeg } from './crawler-legs.js';

/**
 * Walks an eight-legged crawler on a skeleton (geometry/animals/scorpion.js): its legs by the way it goes, claws that open and tail that comes
 * over as it threatens, and at rest a slow stir of both.
 * @param {ReturnType<import('../../geometry/animals/scorpion.js').scorpionLayout>} layout
 * @param {Object<string, import('three').Bone>} bones
 * @returns {(dt: number, distance: number, strike: number, fold?: number) => void} Seconds, the way gone since in its own lengths, how
 *   hard it threatens and how closely its claws are folded (0 to 1).
 */
export function scorpionGait({ legs, palps, tail, gait }, bones) {
  const feet = legs.map(leg => ({ leg, bones: [bones[leg.name], bones[leg.name + 'Knee'], bones[leg.name + 'Toe']] })),
    claws = palps.map(({ name, side }) => ({ base: bones[name], finger: bones[name + 'Finger'], side })),
    links = tail.map((_, i) => bones['tail' + i]);
  let strides = 0,
    threat = 0,
    going = 0,
    time = 0;
  return function step(dt, distance, strike, fold = 0) {
    time += dt;
    strides += distance / gait.stride;
    going += (Math.min(1, (Math.abs(distance) / Math.max(dt, 0.001)) * 6) - going) * Math.min(1, dt * 9);
    // a threatening one draws its tail back and then throws it over its head
    threat += (strike - threat) * Math.min(1, dt * 12);
    const borne = [0.006 * going * Math.sin(6.2832 * strides), 0.004 * Math.sin(time * 1.1) + 0.02 * threat, 0];
    for (const foot of feet) poseLeg(foot.leg, foot.bones, legAt(foot.leg, gait, strides, { lift: going, borne }));
    bones.body.position.set(...borne);
    const stir = Math.sin(time * 0.8);
    for (const claw of claws) {
      const sway = Math.sin(time * 0.9 + claw.side);
      claw.base.rotation.y = claw.side * (0.16 * threat - 0.26 * fold + 0.03 * sway);
      claw.base.rotation.x = -0.2 * threat + 0.02 * sway;
      claw.finger.rotation.y = claw.side * (0.42 * threat + 0.05 * Math.max(0, sway));
    }
    for (let i = 0; i < links.length; i++) {
      links[i].rotation.x = threat * (i < 2 ? 0.24 : 0.11) + 0.012 * Math.sin(time * 0.8 - i * 0.6);
      links[i].rotation.y = 0.016 * stir * (1 - threat);
    }
  };
}
