/**
 * People carried on something that moves and turns under them (`createRidersAboard`): a coach's driver on the bench and its guards
 * on the ledges, a crew at their posts. Each keeps a seat given in the vehicle's own frame, so that all of them go round a bend
 * together. It is ticked after the vehicle has been moved, which may be after the cast was posed: the figures are taken along by
 * what the seat has moved since, and no one is a frame behind the plank they stand on. Metres, seconds and radians.
 *
 * ```js
 * const coach = new THREE.Group();
 * const riders = createRidersAboard();
 * riders.board(actor, coach, [0, 2, 4]); // his place on it
 * ```
 *
 * @level whole
 * @need a driver on the bench of a coach, and people who stand on a moving cart
 * @module
 */
import * as THREE from 'three';
import { angleDiff, sstep } from '../../math/numbers/scalar.js';

const HOP = 0.16; // how far a body rises over the line between its two footings as it climbs up or gets down

/**
 * The riders of a world's vehicles.
 * @returns {{ board: Function, alight: Function, isAboard: (a: object) => boolean, clear: () => void, tick: (dt: number) => void }}
 *   `board(a, vehicle, [x, y, z], { yaw, seconds })` gives an actor a seat of an Object3D (its place in the vehicle's frame, and the
 *   way it faces there, 0 the vehicle's own), climbing to it over `seconds` (0: there at once); `alight(a, x, y, z, seconds)` sets it
 *   down at a place of the world, where it stands on the ground again and is free; `clear()` lets everyone go. An actor's `aboard`
 *   is true meanwhile: what it stands on may move under it.
 */
export function createRidersAboard() {
  const riders = [],
    at = new THREE.Vector3(),
    front = new THREE.Vector3(),
    pos = new THREE.Vector3(),
    quat = new THREE.Quaternion(),
    scale = new THREE.Vector3(),
    euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const find = a => riders.find(r => r.a === a);

  function begin(a, seconds) {
    let rider = find(a);
    if (!rider)
      riders.push(
        (rider = {
          a,
          vehicle: null,
          seat: new THREE.Vector3(),
          yaw: 0,
          tilt: 0,
          to: null,
          from: new THREE.Vector3(),
          turn: 0,
          t: 0,
          dur: 0,
        }),
      );
    rider.from.set(a.x, a.fixY ?? a.y ?? 0, a.z);
    rider.turn = a.yaw;
    rider.t = 0;
    rider.dur = seconds;
    rider.to = null;
    a.move = null;
    a.turn = NaN;
    a.aboard = true;
    return rider;
  }
  function board(a, vehicle, [x, y, z], { yaw = 0, seconds = 0, tilt = 0 } = {}) {
    const rider = begin(a, seconds);
    rider.vehicle = vehicle;
    rider.seat.set(x, y, z);
    rider.yaw = yaw;
    rider.tilt = tilt;
  }
  function alight(a, x, y, z, seconds = 0.6) {
    begin(a, Math.max(0.01, seconds)).to = new THREE.Vector3(x, y, z);
  }
  const isAboard = a => !!find(a);
  function clear() {
    for (const r of riders) {
      r.a.aboard = false;
      if (r.tilt) r.a.group.rotation.x = r.a.group.rotation.z = 0;
    }
    riders.length = 0;
  }

  function tick(dt) {
    for (let i = riders.length - 1; i >= 0; i--) {
      const rider = riders[i],
        { a } = rider;
      let yaw = rider.turn,
        pitch = 0,
        roll = 0;
      if (rider.to) at.copy(rider.to);
      else {
        rider.vehicle.updateWorldMatrix(true, false);
        at.copy(rider.seat).applyMatrix4(rider.vehicle.matrixWorld);
        front.set(0, 0, 1).transformDirection(rider.vehicle.matrixWorld);
        yaw = Math.atan2(front.x, front.z) + rider.yaw;
        if (rider.tilt) {
          rider.vehicle.matrixWorld.decompose(pos, quat, scale);
          euler.setFromQuaternion(quat, 'YXZ');
          const cosYaw = Math.cos(rider.yaw),
            s = Math.sin(rider.yaw);
          pitch = (cosYaw * euler.x - s * euler.z) * rider.tilt;
          roll = (s * euler.x + cosYaw * euler.z) * rider.tilt;
        }
      }
      rider.t += dt;
      const share = rider.dur ? Math.min(1, rider.t / rider.dur) : 1;
      if (share < 1) {
        const eased = sstep(0, 1, share);
        at.lerpVectors(rider.from, at, eased);
        at.y += HOP * 4 * share * (1 - share);
        yaw = rider.turn + angleDiff(yaw, rider.turn) * eased;
        if (rider.tilt) {
          const keep = rider.to ? 1 - eased : eased;
          pitch *= keep;
          roll *= keep;
        }
      }
      // What the figure was drawn at this frame is taken along to where it should be.
      a.group.position.x += at.x - a.x;
      a.group.position.y += at.y - (a.fixY ?? a.y ?? at.y);
      a.group.position.z += at.z - a.z;
      a.group.rotation.y += angleDiff(yaw, a.yaw);
      if (rider.tilt) {
        a.group.rotation.order = 'YXZ';
        a.group.rotation.x = pitch;
        a.group.rotation.z = roll;
      }
      a.x = a.px = at.x;
      a.z = a.pz = at.z;
      a.y = a.fixY = at.y;
      a.yaw = yaw;
      if (rider.to && share >= 1) {
        if (rider.tilt) a.group.rotation.x = a.group.rotation.z = 0;
        a.fixY = null;
        a.aboard = false;
        riders.splice(i, 1);
      }
    }
  }
  return { board, alight, isAboard, clear, tick };
}
