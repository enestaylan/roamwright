/**
 * The eye behind a visitor who is seen from outside, as one who flies as a bird is: behind and above what it follows, and looking the same way. It never moves of itself: no swing, no lean, no
 * drawing back with speed. It only comes nearer along its own line where a wall, a roof, the ground or the leaves of a tree are behind it, looks about without turning the visitor, and is brought
 * nearer or further. It moves a camera that already stands at the visitor's own eyes, so that none of it is seen in one who walks.
 *
 * ```js
 * const eye = createFollowingEye(),
 *   camera = { position: { x: 0, y: 9, z: 0 }, rotation: { x: 0, y: 0, z: 0 } };
 * eye.update(1 / 60, { share: 1 });
 * eye.applyTo(camera); // it now stands behind and above (0, 9, 0), and looks the same way
 * ```
 *
 * @level part
 * @need a camera that follows from behind and never stands in a wall
 * @module
 */
import { angleDiff, clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { createSpring } from '../../math/numbers/spring.js';

/** Where the eye stands unless told otherwise: metres; a `rate` is how quickly it follows, a second. */
export const FOLLOWING_EYE = Object.freeze({
  back: 6.8, // behind the visitor's place,
  up: 1.45, // above it, square to where it looks,
  side: 0, // and to its right
  indoors: 0.32, // of its distance, within a building
  nears: 14, // how quickly it comes in from a wall,
  leaves: 2.2, // and goes out again
  least: 0.5, // of its distance, how near the visitor may bring it,
  most: 2.4, // and how far away
  slips: 12, // how quickly it comes nearer before the leaves of a tree, and goes back
});

const SHARES = [1, 0.8, 0.6, 0.45, 0.3], // of its distance at which it may stand, the first that is free of leaves
  OPEN = 0.5, // metres it keeps from leaves
  SOON = [0, 0.1, 0.2, 0.3, 0.4], // seconds ahead at which it is asked,
  FAST = 200, // metres a second at the most: one who goes further has been put somewhere else
  KEEPS = 0.15; // seconds it keeps to one share before it looks for a better

const NARROW = 1.8; // how many times as far off it stands at the most in a picture higher than it is wide, which what it follows would fill

/**
 * @param {Partial<typeof FOLLOWING_EYE> & { room?: (x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number) => number, leavesAt?: ((x: number, y: number, z: number) => number) | null }} [options]
 *   Changes to {@link FOLLOWING_EYE}. `room` tells how many metres are free from a point along a direction of length 1, at the most `far`; all of them unless given.
 *   `leavesAt` tells how many metres a point is from the leaves of a tree, 0 among them; none unless given.
 * @returns {{ update: (seconds: number, about: { share: number, under?: number, close?: number }) => void, applyTo: (camera: object) => number, look: (across: number, up: number) => void, letGo: () => void, zoom: (by: number) => void,
 *   zoomed: () => number, settle: () => void }} `update` takes how far it is out, `share`: 0 at the visitor's own eyes, 1 behind; how many metres `under` their place hangs what it follows, for before a wall the eye comes nearer to that and keeps it in the picture; and how `close` the walls about are, 0 to 1. `applyTo` moves a camera (its `position`, and its `rotation` in the order YXZ)
 *   from their eyes and gives the metres it is away. `look` turns it about, radians, till `letGo`. `zoom` brings it nearer, under 1, or further; `settle` puts it where it goes at once.
 */
export function createFollowingEye({ room = (x, y, z, dx, dy, dz, far) => far, leavesAt = null, ...changes } = {}) {
  const how = { ...FOLLOWING_EYE, ...changes },
    zooming = createSpring(1),
    aside = createSpring(),
    above = createSpring(),
    nearing = createSpring(1),
    was = { x: NaN, y: 0, z: 0 }; // where the visitor was
  let size = 1,
    isFree = false,
    share = 0,
    under = 0,
    near = 1, // of its distance, for the walls about
    lost = 0, // metres it is nearer than it wants to be, for a wall behind it
    seconds = 0, // since `applyTo` was last called
    keeps = SHARES[0],
    held = 0, // seconds it keeps to that share yet
    turning = 0, // radians a second the visitor comes round at
    lastYaw = NaN;

  // Comes nearer before leaves that are in its line, or soon will be.
  function slip({ x, y, z }, yaw, dx, dy, dz) {
    const turned = seconds > 0 && lastYaw === lastYaw ? angleDiff(yaw, lastYaw) / seconds : 0;
    turning += (turned - turning) * (1 - Math.exp(-10 * seconds));
    lastYaw = yaw;
    const isOn = seconds > 0 && Math.hypot(x - was.x, y - was.y, z - was.z) < FAST * seconds,
      vx = isOn ? (x - was.x) / seconds : 0,
      vy = isOn ? (y - was.y) / seconds : 0,
      vz = isOn ? (z - was.z) / seconds : 0;
    Object.assign(was, { x, y, z });
    held -= seconds;
    if (held <= 0) {
      let best = -1;
      for (const one of SHARES) {
        let open = 0;
        for (const t of SOON) {
          const [sin, cos] = [Math.sin(turning * t), Math.cos(turning * t)],
            [ex, ez] = [(dx * cos + dz * sin) * one, (dz * cos - dx * sin) * one];
          open += Math.min(OPEN, leavesAt(x + vx * t + ex, y + vy * t + dy * one, z + vz * t + ez));
        }
        if (open <= best + 1e-3) continue;
        best = open;
        if (one !== keeps) held = KEEPS;
        keeps = one;
        if (open >= OPEN * SOON.length) break;
      }
    }
    nearing.towards(keeps, how.slips, seconds);
  }

  return {
    update(passed, { share: out, under: hangs = 0, close = 0 }) {
      seconds += passed;
      share = out;
      under = hangs;
      near = lerp(1, how.indoors, close);
      zooming.towards(size, 6, passed);
      if (isFree) return;
      aside.towards(0, 4, passed);
      above.towards(0, 4, passed);
    },
    applyTo(camera) {
      const { position, rotation } = camera,
        out = sstep(0, 1, share);
      if (out < 1e-3) {
        lost = 0;
        seconds = 0;
        return 0;
      }
      const far = Math.min(NARROW, 1 / Math.min(1, camera.aspect ?? 1)) * zooming.at * near * out,
        pitch = clamp(rotation.x + above.at * out, -1.5, 1.5),
        yaw = rotation.y + aside.at * out,
        [sinYaw, cosYaw, sinPitch, cosPitch] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)],
        [back, up, side, down] = [how.back * far, how.up * far, how.side * far, under * out],
        // back from where it looks, up and to the right of the visitor, from what it follows
        dx = sinYaw * cosPitch * back + sinYaw * sinPitch * up + cosYaw * side,
        dy = -sinPitch * back + cosPitch * up + down,
        dz = cosYaw * cosPitch * back + cosYaw * sinPitch * up - sinYaw * side;
      position.y -= down;
      if (leavesAt) slip(position, yaw, dx, dy, dz);
      const whole = Math.hypot(dx, dy, dz) || 1e-6,
        [wx, wy, wz] = [dx / whole, dy / whole, dz / whole],
        wanted = whole * nearing.at,
        free = Math.min(wanted, room(position.x, position.y, position.z, wx, wy, wz, wanted)),
        taken = wanted - free;
      // what a wall takes from it, it gives up quickly and takes back slowly
      lost += (taken - lost) * (1 - Math.exp(-(taken > lost ? how.nears : how.leaves) * seconds));
      lost = clamp(lost, taken, wanted);
      const reach = wanted - lost;
      seconds = 0;
      position.x += wx * reach;
      position.y += wy * reach;
      position.z += wz * reach;
      rotation.x = pitch;
      rotation.y = yaw;
      return reach;
    },
    look(across, up) {
      isFree = true;
      aside.set(aside.at + across);
      above.set(clamp(above.at + up, -1.3, 1.3));
    },
    letGo() {
      if (isFree) aside.set(angleDiff(aside.at, 0)); // and back by the shorter way
      isFree = false;
    },
    zoom: by => (size = clamp(size * by, how.least, how.most)),
    zoomed: () => size,
    settle() {
      nearing.set(1);
      keeps = SHARES[0];
      held = 0;
      lost = 0;
      lastYaw = NaN;
    },
  };
}
