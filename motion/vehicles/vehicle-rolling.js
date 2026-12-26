/**
 * How a vehicle that is drawn or driven lies on its way: its body along the line between its axles, on the slope there, its foremost axle
 * turned to where it is drawn, and a little rocking on a rough road. All of it follows from the way and the metres gone, so that a scene can
 * be wound back. Worker-safe.
 *
 * ```js
 * const road = straightWay((x, z) => Math.sin(z / 9) * 0.5);
 * const lie = layOnWay(ahead => road(20 + ahead), { fore: 1.2, aft: -1.2, drawn: 3.4 }, 20, vehicleLie());
 * const lantern = pointOnVehicle(lie, { side: 0.9, up: 1.8, ahead: 1 });
 * ```
 *
 * @level matter
 * @need how a vehicle lies on its way, on slopes and round bends
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';

/**
 * How a vehicle rolls, in metres and radians.
 *
 * @property {number} rough How far a rough road lifts a wheel: 0 for a made one, 0.02 for a track over fields.
 * @property {number} turn The farthest a foremost axle turns before its wheels touch the bed.
 * @property {number} give How far a body goes up and down on its springs, where it has any, on a road as rough as that.
 */
export const ROLLING = Object.freeze({ rough: 0.008, turn: 0.75, give: 0.018 });

// Stones and ruts, by the metres gone: three waves that do not repeat together, -1 to 1.
const ruts = metres => (Math.sin(metres * 5.1) + Math.sin(metres * 8.3 + 1.7) + Math.sin(metres * 13.9 + 0.6)) / 3;

// How a body on springs follows them: slower than the wheels, and never quite the same.
const swings = metres => (Math.sin(metres * 1.3) + Math.sin(metres * 2.1 + 2.2) + 0.5 * Math.sin(metres * 0.47 + 0.9)) / 2.5;

/**
 * Where a vehicle is, for whoever draws it.
 * @typedef {object} VehicleLie
 * @property {number} x Its middle on the ground, metres; `y` and `z` likewise.
 * @property {number} y
 * @property {number} z
 * @property {number} yaw The way it faces, radians, 0 to +z.
 * @property {number} pitch How far it leans down in front.
 * @property {number} roll How far it leans to the side.
 * @property {number} steer How far its foremost axle is turned from the way it faces.
 * @property {number} give How far its body is up or down on its springs, metres; `nod` how far it leans down in front there, and `sway` to
 *   the side, radians. Only a body that `gives` has them.
 * @property {number} nod
 * @property {number} sway
 */

/**
 * Lays a vehicle on its way.
 *
 * @param {(ahead: number) => { x: number, y: number, z: number }} placeAt The way: its place on the ground so many metres before the
 *   vehicle's middle (behind it where below 0). It may give the same object each time.
 * @param {{ fore: number, aft: number, drawn: number }} reach Metres before its middle: the foremost axle, the last one, and where it is
 *   drawn from. A cart has one axle, and lies on that and on its beast: `fore` is where the beast is.
 * @param {number} travel Metres it has gone.
 * @param {VehicleLie} lie Written.
 * @param {{ rough: number, turn: number, give?: number }} [rolling] As {@link ROLLING}.
 * @returns {VehicleLie} `lie`.
 */
export function layOnWay(placeAt, { fore, aft, drawn }, travel, lie, { rough, turn, give = 0 } = ROLLING) {
  const back = placeAt(aft),
    { x, y, z } = back,
    front = placeAt(fore),
    dx = front.x - x,
    dy = front.y - y,
    dz = front.z - z,
    flat = Math.hypot(dx, dz) || 1,
    long = Math.hypot(flat, dy);
  lie.yaw = Math.atan2(dx, dz);
  lie.pitch = -Math.atan2(dy, flat);
  // its middle on the line through both, as far from the last axle as it is built
  lie.x = x - (dx / long) * aft;
  lie.y = y - (dy / long) * aft;
  lie.z = z - (dz / long) * aft;
  const lifted = rough * ruts(travel);
  lie.y += lifted * 0.5;
  lie.pitch += lifted * 0.6;
  lie.roll = rough * ruts(travel * 0.83 + 40);
  lie.give = give * swings(travel) - lifted * 0.4; // the wheel goes over the stone and the body stays
  lie.nod = give * 0.9 * swings(travel * 0.87 + 11) - lifted * 0.5;
  lie.sway = give * 1.3 * swings(travel * 0.71 + 23) - lie.roll * 0.8;
  lie.steer = 0;
  if (drawn > fore) {
    const { x: pinX, z: pinZ } = placeAt(fore),
      pull = placeAt(drawn),
      way = Math.atan2(pull.x - pinX, pull.z - pinZ) - lie.yaw;
    lie.steer = clamp(Math.atan2(Math.sin(way), Math.cos(way)), -turn, turn);
    lie.sway += lie.steer * give * 3; // out of the bend
  }
  return lie;
}

/** @returns {VehicleLie} A place to write one in, made once. */
export const vehicleLie = () => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, steer: 0, give: 0, nod: 0, sway: 0 });

/**
 * Where a point of a vehicle is that lies on its way: the tip of its pole, a seat, a lantern on its side. Its foremost axle is taken as
 * straight.
 *
 * @param {VehicleLie} lie As {@link layOnWay} writes it.
 * @param {{ side?: number, up?: number, ahead?: number }} point The point on the vehicle as it is built, metres from its middle on the ground.
 * @param {{ x: number, y: number, z: number }} [out] Written.
 * @returns {{ x: number, y: number, z: number }} `out`.
 */
export function pointOnVehicle({ x, y, z, yaw, pitch, roll }, { side = 0, up = 0, ahead = 0 }, out = { x: 0, y: 0, z: 0 }) {
  const across = side * Math.cos(roll) - up * Math.sin(roll),
    over = side * Math.sin(roll) + up * Math.cos(roll),
    on = over * Math.sin(pitch) + ahead * Math.cos(pitch);
  out.x = x + across * Math.cos(yaw) + on * Math.sin(yaw);
  out.y = y + over * Math.cos(pitch) - ahead * Math.sin(pitch);
  out.z = z - across * Math.sin(yaw) + on * Math.cos(yaw);
  return out;
}

/**
 * A straight way over the ground, for {@link layOnWay}.
 *
 * @param {(x: number, z: number) => number} heightAt The ground's height, metres.
 * @param {{ x?: number, z?: number, heading?: number, origin?: { x: number, z: number } }} [line] Where it begins and the way it goes,
 *   radians, 0 to +z. With `origin` all of it is measured from the ground at that place, as in a group that stands there.
 * @returns {(metres: number) => { x: number, y: number, z: number }} The way's place so many metres on: the same object each time.
 */
export function straightWay(heightAt, { x = 0, z = 0, heading = 0, origin } = {}) {
  const fromX = origin?.x ?? 0,
    fromZ = origin?.z ?? 0,
    base = origin ? heightAt(fromX, fromZ) : 0,
    place = { x, y: 0, z };
  return metres => {
    place.x = x + Math.sin(heading) * metres;
    place.z = z + Math.cos(heading) * metres;
    place.y = heightAt(fromX + place.x, fromZ + place.z) - base;
    return place;
  };
}
