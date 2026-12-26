/**
 * Bones of beasts that lie on open ground and follow it: the skull of one with a long parted beak, and the finger of a wing or a tail, bone by
 * bone. Like the rest of the remains (`remains.js`) they write into a geometry builder or into `createRemains`. Worker-safe.
 *
 * ```js
 * import { createUnitShapes, GeometryBuilder } from 'roamwright';
 * import { beakedSkull, fingerBones } from 'roamwright/geometry/props/beast-bones.js';
 *
 * const into = new GeometryBuilder(), shapes = createUnitShapes(), tone = [0.5, 0.45, 0.36];
 * beakedSkull(into, shapes, { x: 0, y: 0, z: 0, yaw: 0.6, tone, dark: [0.05, 0.04, 0.04] });
 * fingerBones(into, shapes, { x: 1, z: 0, yaw: 0, tone, groundAt: () => 0 });
 * ```
 *
 * @level part
 * @need the skull of a great bird or a beaked lizard, the bones of a wing or a tail on the ground
 * @module
 */
import { TRS, stick } from '../builder/primitives.js';

/**
 * The skull of a beast or a reptile with a long parted beak, lying at (x, y, z): its round braincase, an eye socket on either side, and the two
 * narrow bones of its jaw with their hooked ends on the ground.
 * @param {{ add: Function }} sink A geometry builder or `createRemains`.
 * @param {{ sph: THREE.BufferGeometry, taper: THREE.BufferGeometry, cone6: THREE.BufferGeometry }} shapes
 * @param {object} options
 * @param {number} options.x
 * @param {number} options.y Ground height at (x, z).
 * @param {number} options.z
 * @param {number} options.yaw Radians: the way the beak points.
 * @param {number} [options.long=1] Metres from the back of the head to the tip of the beak.
 * @param {number[]} options.tone The bone's colour.
 * @param {number[]} options.dark The sockets' colour.
 * @param {(x: number, z: number) => number} [options.groundAt] The ground under its beak, where that slopes.
 */
export function beakedSkull(sink, shapes, { x, y, z, yaw, long = 1, tone, dark, groundAt = () => y }) {
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)],
    at = (across, ahead) => [x + (cos * across + sin * ahead) * long, z + (cos * ahead - sin * across) * long];
  sink.add(shapes.sph, tone, TRS(x, y + 0.16 * long, z, 0.44 * long, 0.39 * long, 0.67 * long, yaw));
  for (const side of [-1, 1]) {
    const [ex, ez] = at(side * 0.18, 0),
      [jx, jz] = at(side * 0.14, 0),
      [px, pz] = at(side * 0.082, 0.66),
      tip = [px, groundAt(px, pz) + 0.18 * long, pz];
    sink.add(shapes.sph, dark, TRS(ex, y + 0.21 * long, ez, 0.13 * long, 0.155 * long, 0.2 * long, yaw));
    stick(sink, [jx, y + 0.24 * long, jz], tip, 0.17 * long, tone, shapes.taper);
    stick(sink, tip, [px, tip[1] - 0.17 * long, pz], 0.064 * long, tone, shapes.cone6);
  }
}

/**
 * The long finger of a wing, or a tail: a string of thinner and thinner bones in a shallow curve over the ground.
 * @param {{ add: Function }} sink A geometry builder or `createRemains`.
 * @param {{ taper: THREE.BufferGeometry }} shapes
 * @param {object} options
 * @param {number} options.x Where its thick end lies, metres; `z` likewise.
 * @param {number} options.z
 * @param {number} options.yaw The way it sets out, radians from +x towards +z.
 * @param {number} [options.joints=5] How many bones.
 * @param {number} [options.long=2] Metres.
 * @param {number} [options.thick=0.12] Metres across at its thick end.
 * @param {number} [options.bow=0.38] How far its tip strays from straight, a share of its length.
 * @param {number[]} options.tone The bone's colour.
 * @param {(x: number, z: number) => number} options.groundAt The height of the ground, metres.
 */
export function fingerBones(sink, shapes, { x, z, yaw, joints = 5, long = 2, thick = 0.12, bow = 0.38, tone, groundAt }) {
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)],
    at = share => {
      const [out, aside] = [share * long, share * share * bow * long],
        [px, pz] = [x + cos * out + sin * aside, z + sin * out - cos * aside];
      return [px, groundAt(px, pz) + thick * 0.4, pz];
    };
  for (let i = 0; i < joints; i++) stick(sink, at(i / joints), at((i + 1) / joints), thick * (1 - (i / joints) * 0.75), tone, shapes.taper);
}
