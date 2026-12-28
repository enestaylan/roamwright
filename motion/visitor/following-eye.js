/**
 * The eye behind a visitor who is seen from outside, as one who flies as a bird is: a little behind and above what it follows, which stands in the lower third of the picture and leaves its
 * middle free. It draws back with speed, comes closer where a wall, a roof or the ground is behind it, swings a little late into a turn, leans a little with it, looks about without turning
 * the visitor, and goes into their own head and out again. It moves a camera that already stands at the visitor's own eyes, so that none of it is seen in one who walks.
 *
 * ```js
 * const eye = createFollowingEye(),
 *   camera = { position: { x: 0, y: 9, z: 0 }, rotation: { x: 0, y: 0, z: 0 } };
 * eye.update(1 / 60, { yaw: 0, pitch: 0, roll: 0, haste: 0, share: 1 });
 * eye.applyTo(camera); // it now stands behind and above (0, 9, 0), and looks the same way
 * ```
 *
 * @level part
 * @need a camera that follows from behind and never stands in a wall
 * @module
 */
import { angleDiff, clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { createSpring } from '../../math/numbers/spring.js';

/** Where the eye stands unless told otherwise: metres and radians; a `rate` is how quickly it follows, a second. */
export const FOLLOWING_EYE = Object.freeze({
  back: 2.5, // behind what it follows,
  up: 0.86, // above it, square to where it looks,
  side: 0, // and to its right
  over: 0.55, // how much higher it stands over one that stoops, so that its back is seen,
  bows: 0.2, // and radians it looks further down then, which keeps that in the picture
  haste: 0.42, // how much further back it is at full speed, as a share
  hasteRate: 1.4,
  swing: 0.13, // radians it hangs back in a turn, at the most,
  swingRate: 7,
  lean: 0.33, // and how much of the bank its horizon takes on; 0 keeps it level
  close: 1.1, // metres: nearer than this it would look through the bird, and goes into its head
  nears: 14, // how quickly it comes in from a wall,
  leaves: 2.2, // and goes out again
  least: 0.55, // of its distance, how near the visitor may bring it before it goes into the head,
  most: 2.6, // and how far away
  enters: 5, // how quickly it goes into the head and out
});

const NARROW = 1.8; // how many times as far off it stands at the most in a picture higher than it is wide, which the wings would fill

/**
 * @param {Partial<typeof FOLLOWING_EYE> & { room?: (x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number) => number }} [options] Changes to
 *   {@link FOLLOWING_EYE}. `room` tells how many metres are free from a point along a direction of length 1, at the most `far`; all of them unless given.
 * @returns {{ update: (seconds: number, about: { yaw: number, pitch: number, roll: number, haste: number, share: number, stoop?: number }) => void,
 *   applyTo: (camera: object) => number, look: (across: number, up: number) => void, letGo: () => void, zoom: (by: number) => void, inHead: (on: boolean, isAtOnce?: boolean) => void, isInHead: () => boolean,
 *   zoomed: () => number, settle: () => void }} `update` takes the way the visitor looks, the bank of what it follows (over 0: its left side up), how fast it is for its fastest, 0 to 1, how much it stoops, and
 *   `share`, 0 at the visitor's own eyes to 1 behind. `applyTo` moves a camera (its `position`, and its `rotation` in the order YXZ) from their eyes and gives the metres it is away. `look`
 *   turns it about, radians, till `letGo`. `zoom` brings it nearer, under 1, or further; `inHead` puts it into the head or out; `settle` puts it where it goes at once.
 */
export function createFollowingEye({ room = (x, y, z, dx, dy, dz, far) => far, ...changes } = {}) {
  const how = { ...FOLLOWING_EYE, ...changes },
    hastens = createSpring(),
    swings = createSpring(),
    leans = createSpring(),
    dives = createSpring(),
    outside = createSpring(1),
    zooming = createSpring(1),
    aside = createSpring(),
    above = createSpring();
  let size = 1,
    isHead = false,
    isFree = false,
    lastYaw = NaN,
    share = 0,
    lost = 0, // metres it is nearer than it wants to be, for a wall behind it
    seconds = 0; // since `applyTo` was last called

  function look(across, up) {
    isFree = true;
    aside.set(aside.at + across);
    above.set(clamp(above.at + up, -1.3, 1.3));
  }
  function zoom(by) {
    if (isHead) {
      if (by > 1) isHead = false;
      return;
    }
    size *= by;
    if (size < how.least) isHead = true;
    size = clamp(size, how.least, how.most);
  }

  return {
    update(passed, about) {
      seconds += passed;
      share = about.share;
      const turned = passed > 0 && lastYaw === lastYaw ? angleDiff(about.yaw, lastYaw) / passed : 0;
      lastYaw = about.yaw;
      hastens.towards(about.haste, how.hasteRate, passed);
      swings.towards(clamp(turned * 0.09, -how.swing, how.swing), how.swingRate, passed);
      leans.towards(-about.roll * how.lean, 5, passed);
      dives.towards(about.stoop ?? 0, 3, passed);
      outside.towards(isHead ? 0 : 1, how.enters, passed);
      zooming.towards(size, 6, passed);
      if (isFree) return;
      aside.towards(0, 4, passed);
      above.towards(0, 4, passed);
    },
    applyTo(camera) {
      const { position, rotation } = camera,
        out = sstep(0, 1, share) * clamp(outside.at, 0, 1);
      if (out < 1e-3) {
        lost = 0;
        seconds = 0;
        return 0;
      }
      const pitch = clamp(rotation.x + above.at * out, -1.5, 1.5),
        yaw = rotation.y + aside.at * out,
        from = yaw - swings.at,
        sinYaw = Math.sin(from),
        cosYaw = Math.cos(from),
        sinPitch = Math.sin(pitch),
        cosPitch = Math.cos(pitch),
        far = Math.min(NARROW, 1 / Math.min(1, camera.aspect ?? 1)) * zooming.at * lerp(1, 1 + how.haste, hastens.at) * out,
        back = how.back * far,
        up = (how.up + how.over * dives.at) * far,
        side = how.side * far,
        // back from where it looks, up and to the right of it
        dx = sinYaw * cosPitch * back + sinYaw * sinPitch * up + cosYaw * side,
        dy = -sinPitch * back + cosPitch * up,
        dz = cosYaw * cosPitch * back + cosYaw * sinPitch * up - sinYaw * side,
        wanted = Math.hypot(dx, dy, dz) || 1e-6,
        wx = dx / wanted,
        wy = dy / wanted,
        wz = dz / wanted,
        free = Math.min(wanted, room(position.x, position.y, position.z, wx, wy, wz, wanted)),
        taken = free < how.close && wanted > how.close ? wanted : wanted - free;
      // what a wall takes from it, it gives up quickly and takes back slowly
      lost += (taken - lost) * (1 - Math.exp(-(taken > lost ? how.nears : how.leaves) * seconds));
      lost = clamp(lost, wanted - free, wanted);
      const reach = wanted - lost;
      seconds = 0;
      position.x += wx * reach;
      position.y += wy * reach;
      position.z += wz * reach;
      rotation.x = Math.max(-1.5, pitch - how.bows * dives.at * out);
      rotation.y = yaw;
      rotation.z += leans.at * out;
      return reach;
    },
    look,
    letGo() {
      if (isFree) aside.set(angleDiff(aside.at, 0)); // and back by the shorter way
      isFree = false;
    },
    zoom,
    inHead(on, isAtOnce = false) {
      isHead = on;
      if (isAtOnce) outside.set(on ? 0 : 1);
    },
    isInHead: () => isHead,
    zoomed: () => size,
    settle() {
      swings.set(0);
      lastYaw = NaN;
      lost = 0;
      hastens.set(0);
    },
  };
}
