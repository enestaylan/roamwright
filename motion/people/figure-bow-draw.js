/**
 * An archer's bow in the hands. While the pose is `shoot` the bow is in the bow hand instead of on the back, with an arrow on
 * the string; the string runs from each tip of the stave to where it is drawn, which goes from its rest between the tips to
 * the fingers of the string hand as that hand comes back to the jaw, and the arrow lies from the string to the bow hand. The
 * act `loose` (figure-acts.js) lets it go: the arrow is gone, and the string flies back and hums for a moment. Lengths are
 * figure units in the frame of the bow hand's grip (geometry/people/figure-bow.js).
 *
 * @level part
 * @module
 */
import * as THREE from 'three';
import { BOW, TIP_BACK } from '../../geometry/people/figure-bow.js';
import { gripOn } from './figure-grip.js';

const HIDDEN = 0.001, // the scale of a part that is not shown: too small to see, never zero
  DRAWS = 4.2, // how fast the string comes to the fingers once the bow is up, a second,
  FLIES = 45, //  and how fast it flies back when let go
  FINGERS = -0.082, // the string hand's fingers, down its bone from the wrist,
  STRING_GRIP = 0.005, // and the radius they hook round: the string, with the arrow's nock between them
  HUM = { far: 0.014, beats: 62, dies: 9, lasts: 0.6 }, // the string's hum after it is let go: how far, radians a second, how fast it dies, and for how long
  UP = new THREE.Vector3(0, 1, 0),
  AWAY = new THREE.Vector3(0, -1, 0),
  _hand = new THREE.Vector3(), // scratch
  _nock = new THREE.Vector3(),
  _way = new THREE.Vector3();
// Turns the half of the string on `bone` (which hangs at a tip of the stave) to run to the nock, and stretches it that far.
function stringTo(bone, nock) {
  _way.copy(nock).sub(bone.position);
  const long = _way.length();
  bone.quaternion.setFromUnitVectors(UP, _way.divideScalar(long));
  bone.scale.set(1, long / BOW.half, 1);
}
/**
 * The bow of archer a for this frame (after the arms are posed; the hands are where the last frame left them).
 * @param {object} a - The actor: its `bow` (the figure's), `pose`, `hold`, hands, grips and items; `armed`, `loosed`, `hooked`,
 *   `bowPull` and `bowHum` are kept on it.
 * @param {number} dt - Seconds since the last frame.
 */
function bowInHands(a, dt) {
  const up = a.pose === 'shoot',
    bow = a.bow;
  if (up !== a.armed) {
    a.armed = up;
    a.itemL.scale.setScalar(up ? a.itemSize : HIDDEN);
    if (a.gripL) gripOn(a.gripL, up ? a.hold.r : 0); // the bow hand closes on the stave
    a.sheath.scale.setScalar(up ? HIDDEN : 1);
    a.loosed = false;
    a.bowPull = 0;
  }
  const hooked = up && !a.loosed; // the string hand's fingers hook the string until they let it go
  if (hooked !== a.hooked) {
    a.hooked = hooked;
    if (a.gripR) gripOn(a.gripR, hooked ? STRING_GRIP : 0);
  }
  if (!up) return;
  a.bowHum = a.loosed ? a.bowHum + dt : 0;
  a.bowPull += ((a.loosed ? 0 : 1) - a.bowPull) * Math.min(1, dt * (a.loosed ? FLIES : DRAWS));
  // where the string is drawn to: from its rest between the tips toward the string hand's fingers
  a.itemL.worldToLocal(_hand.set(0, FINGERS, 0).applyMatrix4(a.handR.matrixWorld));
  const hum = a.loosed && a.bowHum < HUM.lasts ? HUM.far * Math.sin(a.bowHum * HUM.beats) * Math.exp(-a.bowHum * HUM.dies) : 0;
  _nock.set(bow.grip.x, bow.grip.y + TIP_BACK + hum, bow.grip.z).lerp(_hand, a.bowPull);
  stringTo(bow.up, _nock);
  stringTo(bow.down, _nock);
  // the arrow from the string to where it lies on the bow hand, until it is let go
  const arrow = a.itemR;
  arrow.scale.setScalar(a.loosed ? HIDDEN : 1);
  arrow.position.copy(_nock);
  _way.set(bow.grip.x + BOW.rest[0], bow.grip.y + BOW.rest[1], bow.grip.z + BOW.rest[2]).sub(_nock);
  arrow.quaternion.setFromUnitVectors(AWAY, _way.normalize());
}

export { bowInHands };
