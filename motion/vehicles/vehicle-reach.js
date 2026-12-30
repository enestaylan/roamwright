/**
 * Where a vehicle's axles are along it, and where those stand that draw it, from the joints of its moving parts: what `layOnWay`
 * (motion/vehicles/vehicle-rolling.js) lays it on its way by. Worker-safe.
 *
 * ```js
 * const houseKit = createHouseKit({ shapes: createUnitShapes() });
 * const { movingVehicle } = createProps({ houseKit, shapes: createUnitShapes(), vnoise: createNoise(5).vnoise, hash: createHash(5) });
 * const wagon = movingVehicle({ kitNew: houseKit.kitNew, takeApart: splitMoving }, mulberry32(4), 'oxWagon');
 * const { beasts, fore, aft } = vehicleReach(wagon);
 * ```
 *
 * @level part
 * @need where a cart's axles are and where its horses stand
 * @module
 */

import { Vector3 } from 'three';

/**
 * @param {import('../../geometry/builder/moving-parts.js').MovingPart[]} parts As `splitMoving` gives them.
 * @returns {{ beasts: Array<{ x: number, z: number }>, aft: number, fore: number, drawn: number }} Metres from its middle: where its beasts
 *   stand, its last axle, its foremost one, and where it is drawn from.
 */
export function vehicleReach(parts) {
  // a part's middle in the vehicle's own frame: what it stands on may stand on another
  const along = ({ on, at }) => at.elements[14] + (on > 0 ? along(parts[on].places[0]) : 0),
    axles = parts.filter(({ how }) => how === 'rolls').flatMap(({ places }) => places.map(along)),
    beasts = [];
  for (const { places, joints } of parts)
    for (const { beasts: standing = [] } of Object.values(joints).flat())
      for (const { at } of [standing].flat()) beasts.push({ x: at.elements[12], z: at.elements[14] + along(places[0]) });
  const aft = Math.min(...axles, 0),
    foremost = Math.max(...axles, 0),
    drawn = beasts.length ? Math.max(...beasts.map(({ z }) => z)) : foremost + 1;
  return { beasts, aft, fore: foremost > aft ? foremost : drawn, drawn };
}

/**
 * Where a joint of a vehicle is that stands level with its axles straight, for `pointOnVehicle` (motion/vehicles/vehicle-rolling.js): the tip of its
 * pole, where ropes or beasts are tied to it.
 *
 * @param {import('../../geometry/builder/moving-parts.js').MovingPart[]} parts As `splitMoving` gives them.
 * @param {string} part The part's name in the vehicle's recipe, such as `'pole'`.
 * @param {string} joint The joint's, such as `'tip'`; the first where there are several.
 * @returns {{ side: number, up: number, ahead: number }} Metres from the vehicle's middle on the ground.
 */
export function jointOnVehicle(parts, part, joint) {
  const holder = parts.find(({ joints }) => joints[part]?.[joint]);
  if (!holder) throw new RangeError(`no joint "${part}.${joint}" on this vehicle`);
  const spot = new Vector3().setFromMatrixPosition([holder.joints[part][joint]].flat()[0].at);
  for (let place = holder.places[0]; place; place = parts[place.on]?.places[place.nth]) spot.applyMatrix4(place.at);
  return { side: spot.x, up: spot.y, ahead: spot.z };
}
