/**
 * Articulated footing across a rolling sill.
 *
 * ```js
 * const shore = new THREE.Matrix4().makeRotationY(Math.PI).setPosition(7, 1.9, 9),
 *   ship = new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(-2, 1.18, 0);
 * const look = { h: 1, w: 1, skin: 0xb98f6e, hair: 0x2a2018, c1: 0x445566, c2: 0x332211, garb: 'tunic', grip: true };
 * const [far, near] = [0, 1].map(level => buildBody(look, 7, level)).map(body => ({ ...body, geo: geometryOf(body.parts) }));
 * const pose = bindGangwayPassenger(assembleFigure(look, 'human', near, far), createMovingGangway({ shore, shoe: ship, length: 4 }));
 * ```
 *
 * @level whole
 * @need somebody who steps from a rocking boat onto the quay
 * @module
 */
import * as THREE from 'three';
import { clamp, sstep } from '../../math/numbers/scalar.js';
import { solveBipedLeg } from '../walking/biped-leg.js';
import { createArmReach } from '../bodies/arm-reach.js';
import { FIGURE_ARM_REACH } from './figure-pose.js';
import { ANKLE, BOOT_HEEL, BOOT_TOE, FOREARM, SHANK, THIGH, UPPER_ARM } from '../../geometry/bodies/figure-bones.js';
import { gripMiddle } from './hand-grasp.js';
import { easeGrip, gripOn } from './figure-grip.js';
import { acrossOf, turnInWorld } from '../bodies/body-side.js';

const legRig = { thigh: THIGH, shin: SHANK };
const reach = THIGH + SHANK - 0.002;
const armReach = createArmReach(FIGURE_ARM_REACH);
const zero = new THREE.Vector3();
const angles = [0, 0];
const front = new THREE.Vector3(),
  back = new THREE.Vector3(),
  normal = new THREE.Vector3(),
  across = new THREE.Vector3();
const rotation = new THREE.Matrix4(),
  inverse = new THREE.Matrix4();
const twist = new THREE.Quaternion(),
  target = new THREE.Vector3();

function limb(leg, shin, foot) {
  return { leg, shin, foot, ankle: new THREE.Vector3(), sole: new THREE.Quaternion() };
}

// Tilt the whole chain sideways to reach its ankle. The knee still folds in
// its own plane, and the ankle cancels both rotations to keep the sole flat.
function bend({ leg, shin, foot, ankle, sole }, drop) {
  const up = ankle.y - drop;
  solveBipedLeg(angles, legRig, ankle.z, -Math.hypot(ankle.x, up));
  leg.rotation.set(angles[0], 0, Math.atan2(ankle.x, -up), 'ZXY');
  shin.rotation.x = angles[1];
  foot.quaternion.copy(leg.quaternion).multiply(shin.quaternion).invert().multiply(sole);
}

/**
 * Bind a standing human from createFigureAssembler to a moving gangway. Use an unladen
 * right hand whose fingers bend (look.grip, or look.leftGrip for a left-handed one), with world axes at the figure group's parent. Walk on
 * the right in each direction. Pass a sampled passage queue row and time in seconds
 * after updating the gangway. Seeks need no previous frame.
 *
 * @param {object} figure
 * @param {ReturnType<typeof import('../../rendering/ships/moving-gangway.js').createMovingGangway>} span
 * @param {number} [load] Carried load from zero to one (full pack).
 * @returns {(row: object, time: number) => void} Poses the figure for one passenger's row at a time.
 */
export function bindGangwayPassenger(figure, span, load = 0) {
  const { group, root, chest, pelvis, head, armR, foreR, armL, foreL } = figure,
    mirror = acrossOf(figure),
    // the rail is on the walker's right: the strong hand of most, and the other of a left-handed one
    [grip, arm, fore, hand] = mirror < 0 ? [figure.gripR, armR, foreR, figure.handR] : [figure.gripL, armL, foreL, figure.handL];
  if (!grip || span.width < 2 || !(load >= 0 && load <= 1))
    throw new RangeError('Two lanes require a two metre span, a free grip and a load in [0,1]');
  const left = limb(figure.legL, figure.shinL, figure.footL),
    right = limb(figure.legR, figure.shinR, figure.footR);
  const { sample, length, railHeight } = span;
  const rail = span.width / 2 - 0.05,
    lane = rail - 0.43;
  const scale = group.scale.y;
  const radius = span.railRadius / scale;
  const middle = gripMiddle(radius, grip.girth, [0, 0, 0]);
  const offset = new THREE.Vector3(middle[0], middle[1] + UPPER_ARM + FOREARM, middle[2]).multiplyScalar(scale * grip.girth);
  // Prepare the open and closed finger poses once. Play the blend by distance,
  // including backwards, instead of starting a new timed gesture on every seek.
  gripOn(grip, radius);

  function place(chain, boot, direction) {
    const { leg, ankle, sole } = chain;
    const station = boot.station,
      x = direction * (mirror * leg.position.x * group.scale.x - lane);
    sample(ankle, station, x);
    sample(front, station + direction * BOOT_TOE * scale, x);
    sample(back, station - direction * BOOT_HEEL * scale, x);
    // If the boot bridges the hinge, support it on the higher of the chord
    // under heel and toe and the lip under the arch.
    ankle.y = Math.max(ankle.y, back.y + ((front.y - back.y) * BOOT_HEEL) / (BOOT_TOE + BOOT_HEEL));
    front.sub(back).normalize();
    sample(across, station, x + direction * 0.1)
      .sub(sample(back, station, x))
      .normalize();
    normal.crossVectors(front, across).normalize();
    across.crossVectors(normal, front);
    sole.setFromRotationMatrix(rotation.makeBasis(across, normal, front));
    sole.premultiply(twist.copy(group.quaternion).invert());
    sole.set(sole.x, mirror * sole.y, mirror * sole.z, sole.w);
    ankle.addScaledVector(normal, ANKLE * scale);
    ankle.y += boot.lift;
    ankle.applyMatrix4(inverse);
    ankle.x *= mirror;
    ankle.sub(leg.position);
    ankle.x -= root.position.x;
    return ankle.y + Math.sqrt(Math.max(0, reach * reach - ankle.x * ankle.x - ankle.z * ankle.z));
  }

  function hold(s, direction) {
    const station = s + direction * 0.16;
    const blend = sstep(-0.38, 0.13, station) * sstep(length + 0.38, length - 0.13, station);
    grip.eased = 0;
    easeGrip(grip, blend * grip.takes);
    hand.quaternion.identity();
    if (!blend) return;
    const at = clamp(station, 0.08, length - 0.08);
    sample(target, at, -direction * rail, railHeight);
    sample(front, length, -direction * rail, railHeight)
      .sub(sample(back, 0, -direction * rail, railHeight))
      .multiplyScalar(direction)
      .normalize();
    across.set(front.z, 0, -front.x).normalize();
    normal.crossVectors(front, across);
    twist.setFromRotationMatrix(rotation.makeBasis(across, normal, front));
    // Solve to the wrist, with the knuckle axis parallel to the rail.
    target.sub(back.copy(offset).applyQuaternion(twist));
    chest.updateWorldMatrix(true, false);
    armReach(arm, fore, hand, zero, zero, target, -mirror, blend);
    turnInWorld(hand, twist, mirror);
    twist.copy(hand.quaternion);
    hand.quaternion.identity().slerp(twist, blend);
  }

  return function pose(row, time) {
    const { station, direction, swing, lean, sway } = row;
    const x = -direction * lane;
    sample(group.position, station, x);
    sample(front, station + direction * 0.24, x).sub(sample(back, station - direction * 0.24, x));
    group.rotation.y = Math.atan2(front.x, front.z);
    group.updateMatrix();
    inverse.copy(group.matrix).invert();
    const breathing = Math.sin(2.4 * time + row.delay * 17);
    root.position.x = 0.041 * sway + 0.006 * breathing;
    const limit = Math.min(place(left, row.left, direction), place(right, row.right, direction));
    root.position.y = Math.min(limit, -0.018 - 0.013 * Math.abs(swing)) - 0.022 * load;
    bend(left, root.position.y);
    bend(right, root.position.y);
    pelvis.rotation.set(0, 0.065 * swing, 0.04 * sway);
    chest.rotation.set(lean + 0.11 * load + 0.01 * breathing, -0.09 * swing, -0.035 * sway);
    head.rotation.set(0.1 - lean * 0.6, 0.06 * Math.sin(time + row.delay * 11), 0.025 * sway);
    armL.rotation.set(-0.28 * swing + 0.09, 0, -0.15);
    foreL.rotation.x = -0.31 + 0.1 * swing;
    armR.rotation.set(0.28 * swing + 0.09, 0, 0.15);
    foreR.rotation.x = -0.31 - 0.1 * swing;
    hold(station, direction);
  };
}
