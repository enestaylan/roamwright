/**
 * The people of a world as its doors know them: who is in the room and where their walk takes them (`createDoorBodies`), for the
 * doors' swing (`door-swing.js`), and the hand a person lays on the leaf that opens for them (`createDoorHands`). Neither makes
 * anything in a frame once each person has been met.
 *
 * ```js
 * const bodies = createDoorBodies({ actors: [actor], space: () => 'hall', visitor: () => eye });
 * const { list, count } = bodies(dt); // each frame, for the doors that swing
 * ```
 *
 * @level place
 * @need doors that open for the people of the world too, their hand on the handle
 * @module
 */
import * as THREE from 'three';
import { clamp, sstep } from '../../math/numbers/scalar.js';

const PERSON = 0.27, // metres round a person's middle, at full size
  BEAST = 0.42, // round a beast's or a horse's
  thrownBack = a => !!a.fx_ && (a.fx_.fl > 0 || a.fx_.thrown > 0 || a.fx_.br > 0), // by a blow (`motion/fights/melee-reactions.js`): it opens no door
  PUSHED = 0.3; // metres a second under which a body with no walk of its own stands

/**
 * Who the doors open for.
 * @param {object} options
 * @param {object[]} options.actors - The world's people (`motion/films/cast-manager.js`): their place, their `move` and their `group`.
 * @param {() => string} options.space - The id of the space being shown.
 * @param {() => object | null} [options.visitor] - The visitor (`{ x, y, z, vx, vz }`, y at the eye) while they go about on
 * their own; null while they do not.
 * @returns {(dt: number) => { list: object[], count: number }} The bodies in the space now, in a list kept from frame to frame.
 */
export function createDoorBodies({ actors, space, visitor = () => null }) {
  const known = new WeakMap(),
    now = { list: [], count: 0 },
    guest = { x: 0, y: 0, z: 0, vx: 0, vz: 0, radius: 0.34, stopX: NaN, stopZ: NaN, visitor: true, actor: null };

  function bodyOf(a, dt) {
    let body = known.get(a);
    if (!body) {
      body = { x: a.x, y: a.y, z: a.z, vx: 0, vz: 0, radius: PERSON, stopX: NaN, stopZ: NaN, visitor: false, actor: a };
      known.set(a, body);
    }
    const move = a.move,
      gone = Math.hypot(a.x - body.x, a.z - body.z);
    body.stopX = body.stopZ = NaN;
    if (move && !move.ride && move.t >= move.wait) {
      // on a walk: it is at its end when its time is up
      const left = Math.max(move.dur - move.t, 0.1);
      body.vx = (move.x1 - a.x) / left;
      body.vz = (move.z1 - a.z) / left;
      if (move.out !== 0) {
        body.stopX = move.x1;
        body.stopZ = move.z1;
      }
    } else if (!move && dt > 0 && !thrownBack(a) && gone > PUSHED * dt && gone < 12 * dt) {
      body.vx = (a.x - body.x) / dt;
      body.vz = (a.z - body.z) / dt;
    } else body.vx = body.vz = 0;
    body.x = a.x;
    body.y = a.y;
    body.z = a.z;
    body.radius = (a.kind === 'human' && !a.mount ? PERSON : BEAST) * clamp(a.group.scale.y, 0.3, 2);
    return body;
  }

  return dt => {
    const id = space();
    let count = 0;
    for (let i = 0; i < actors.length; i++) {
      const a = actors[i];
      if (a.space === id && a.group.visible) now.list[count++] = bodyOf(a, dt);
    }
    const who = visitor();
    if (who) {
      guest.x = who.x;
      guest.y = who.y;
      guest.z = who.z;
      guest.vx = who.vx;
      guest.vz = who.vz;
      now.list[count++] = guest;
    }
    now.count = count;
    return now;
  };
}

const HEIGHT = 0.62, // of a person's own height: where a hand is laid on a door
  REACH = 0.46, // of it: how far from the shoulder a hand is laid without stretching
  LETS_GO = 0.56, // of it: and where it leaves the leaf
  PALM = 0.13, // metres from the leaf's middle to the middle of a hand laid on it, whose fingers reach on before it
  ON = 0.22, // seconds: a hand comes to the leaf
  OFF = 0.35; // and leaves it

/**
 * The hand on the door: whoever a leaf opens for lays the hand nearer its free edge on it, and lets go as they are through.
 * @param {object} options
 * @param {(arm: object, fore: object, hand: object, rest: THREE.Vector3, grip: THREE.Vector3, target: THREE.Vector3, side: number, weight: number) => void} options.reachArm -
 * The figure's arm solver, which leaves an arm that a link poses alone (`motion/people/figure-pose.js`).
 * @param {(actor: object, radius: number, out: THREE.Vector3, left: boolean) => THREE.Vector3} options.inHand - Where the hand holds, in the world.
 * @returns {(swing: object, dt: number) => void} Called once a frame, after the cast is posed, for each door that is opening for
 * someone or stands open (`createRoomDoors`'s `onSwing`).
 */
export function createDoorHands({ reachArm, inHand }) {
  const holds = new WeakMap(),
    shoulder = new THREE.Vector3(),
    other = new THREE.Vector3(),
    target = new THREE.Vector3(),
    grip = new THREE.Vector3(),
    none = new THREE.Vector3();

  const full = grip => !!grip && grip.r > 0; // closed on something

  // The arm that is laid on the leaf: the free one, and of two the one nearer its free edge. Null if both are taken.
  function handFor(a, door, angle) {
    if (!a.armL || !a.armR || !a.handL || !a.handR || a.mount || a.hosting) return null;
    const left = !full(a.gripL),
      right = !full(a.gripR);
    if (!left && !right) return null;
    if (left !== right) return left;
    const c = Math.cos(angle) * door.width,
      s = Math.sin(angle) * door.width,
      x = door.x + door.ux * c + door.nx * s,
      z = door.z + door.uz * c + door.nz * s;
    a.armL.getWorldPosition(shoulder);
    a.armR.getWorldPosition(other);
    return Math.hypot(shoulder.x - x, shoulder.z - z) < Math.hypot(other.x - x, other.z - z);
  }

  return function lay(swing, dt) {
    const { door } = swing;
    let hold = holds.get(swing);
    if (!hold) holds.set(swing, (hold = { actor: null, left: false, weight: 0 }));
    const a = swing.by?.actor ?? null;
    if (a && a !== hold.actor && hold.weight <= 0) {
      const left = a.built ? handFor(a, door, swing.angle) : null;
      hold.actor = left === null ? null : a;
      hold.left = left === true;
    }
    const who = hold.actor;
    if (!who) return;
    if (!who.group.visible || !who.built) {
      hold.weight = 0;
      hold.actor = null;
      return;
    }
    const arm = hold.left ? who.armL : who.armR,
      fore = hold.left ? who.foreL : who.foreR,
      hand = hold.left ? who.handL : who.handR,
      size = who.group.scale.y,
      tall = 1.72 * size,
      cosAngle = Math.cos(swing.angle),
      sinAngle = Math.sin(swing.angle),
      lx = door.ux * cosAngle + door.nx * sinAngle, // along the leaf as it stands
      lz = door.uz * cosAngle + door.nz * sinAngle,
      side = swing.side,
      fx = side * (door.ux * -sinAngle + door.nx * cosAngle), // the way it is pushed
      fz = side * (door.uz * -sinAngle + door.nz * cosAngle);
    arm.parent.updateWorldMatrix(true, false);
    arm.getWorldPosition(shoulder);
    // where on the leaf the hand falls: straight before the shoulder, short of the leaf's edge, on the face it is pushed by
    const on = clamp((shoulder.x - door.x) * lx + (shoulder.z - door.z) * lz, door.width * 0.45, door.width - 0.1),
      behind = (shoulder.x - door.x) * fx + (shoulder.z - door.z) * fz;
    target.set(
      door.x + lx * on - fx * PALM * size,
      who.y + Math.min(tall * HEIGHT, door.height * 0.8),
      door.z + lz * on - fz * PALM * size,
    );
    const far = shoulder.distanceTo(target),
      holding = swing.by?.actor === who && behind < -0.08 && far < tall * (hold.weight > 0 ? LETS_GO : REACH);
    hold.weight = clamp(hold.weight + (holding ? dt / ON : -dt / OFF), 0, 1);
    if (hold.weight <= 0) {
      if (swing.by?.actor !== who) hold.actor = null;
      return;
    }
    inHand(who, 0.03 * size, grip, hold.left);
    hand.worldToLocal(grip);
    reachArm(arm, fore, hand, none, grip, target, hold.left ? -1 : 1, sstep(0, 1, hold.weight));
    arm.updateWorldMatrix(false, true);
  };
}
