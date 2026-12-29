/**
 * Shows a town's traffic (`motion/towns/street-traffic.js`) and the cars that stand in its bays with a fleet of vehicles: each on its axles
 * along its way, in its own paint, its lamps by day and night, a tram as cars one behind another.
 *
 * ```js
 * const { plan, heightAt } = planQuarter({ seed: 7 }),
 *   traffic = createStreetTraffic({ net: streetLanes(plan), signals: createSignals(plan), count: 4, seed: 7 }),
 *   fleet = createVehicleFleet({ group: scene, uniforms: cityGlassUniforms(cityUniforms(), null) }),
 *   view = createStreetTrafficView({ fleet, traffic, standing: standingCars(plan, { heightAt, seed: 7 }), heightAt });
 * view.update(camera, seconds, false); // each frame, after the traffic's own
 * ```
 *
 * @level place
 * @need a town's traffic and its parked cars, drawn
 * @module
 */

import * as THREE from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TRAM, VEHICLE_PAINTS, drivenKinds, vehicleKind } from '../../geometry/vehicles/vehicle-kinds.js';
import { STREET_LEVELS } from '../../geometry/towns/street-kinds.js';
import { bicycleStands } from '../../geometry/towns/street-fittings.js';
import { parkingBays } from '../../geometry/towns/street-markings.js';
import { beside, sectionAt } from '../../geometry/towns/street-plan.js';

const ROLLS = Math.PI * 20; // the turning of a wheel is kept within: whole turns of it and of a bicycle's cranks
const BLINK = 1.4; // turns of an indicator lamp a second
const SPRINGS = 0.0062, // how far a body dips and leans, radians for each metre a second and second
  SETTLES = 5; // how quickly it does, shares a second

const colour = new THREE.Color();
// Picks one of a list by how often each is met.
function pickOf(list, often, chance) {
  let left = chance * list.reduce((sum, one) => sum + often(one), 0);
  return list.find(one => (left -= often(one)) <= 0) ?? list[0];
}

function lookOf({ paint }, chance, seed) {
  const [hex, , metal] = pickOf(typeof paint === 'string' ? VEHICLE_PAINTS[paint] : paint, ([, often]) => often, chance);
  colour.set(hex);
  return {
    r: colour.r,
    g: colour.g,
    b: colour.b,
    metal,
    roll: 0,
    steer: 0,
    lights: 0,
    signals: 0,
    seed,
    crew: 0,
    dive: 0,
    lean: 0,
    led: true,
  };
}

// How many sit in one that drives: a car's owner alone more often than not, a bus or a tram at most half full, the driver always there.
const crewOf = ({ crowd, seats }, chance) =>
  crowd ? Math.round(seats.length * (0.14 + 0.36 * chance)) : Math.min(seats.length || 1, chance < 0.62 ? 1 : chance < 0.86 ? 2 : 3);

// A car somebody left: its kind and its look by four draws of 0 to 1.
function leftCar(parked, { which, shade, own, turned }, list) {
  const { name } = pickOf(parked, ({ often }) => often, which),
    look = lookOf(vehicleKind(name, list), shade, own);
  // some were left with their wheels turned
  look.steer = turned < 0.3 ? (turned / 0.3 - 0.5) * 0.9 : 0;
  look.roll = own * 6;
  return { name, look };
}

// How whatever stands lies on the ground under its four wheels: how high, and on a slope with its nose and its left side up or down.
const WHEELS = [1.35, 0.76]; // metres before its middle and beside it
function lieOf(heightAt, x, z, yaw) {
  const [on, out] = WHEELS,
    [sin, cos] = [Math.sin(yaw), Math.cos(yaw)],
    at = (u, v) => heightAt(x + sin * on * u + cos * out * v, z + cos * on * u - sin * out * v),
    [frontLeft, frontRight, rearLeft, rearRight] = [at(1, 1), at(1, -1), at(-1, 1), at(-1, -1)];
  return {
    y: (frontLeft + frontRight + rearLeft + rearRight) / 4,
    pitch: Math.atan((frontLeft + frontRight - rearLeft - rearRight) / (4 * on)),
    tilt: Math.atan((frontLeft + rearLeft - frontRight - rearRight) / (4 * out)),
  };
}

/**
 * Decides which cars stand in a car park, or in any row of bays.
 *
 * @param {{ x: number, z: number, yaw: number, lot?: * }[]} bays The middle of each and the turn of a car that drove into it (`carPark`, geometry/ground/car-park.js). Of those with the same `lot` as
 *   many are taken as `taken` makes, and at least one, and where there are three or more one stays free: however small, no car park stands empty and none is full.
 * @param {object} options
 * @param {(x: number, z: number) => number} options.heightAt The ground's height, metres.
 * @param {number} [options.seed=0] The same seed fills the same bays.
 * @param {number | ((bay: object) => number)} [options.taken=0.7] The share of the bays that are taken, or how likely each is: more by the doors.
 * @param {number} [options.backed=0.18] The share that backed in.
 * @param {number} [options.steepest=0.25] The slope of the ground, metres in a metre, over which nobody parks; of a lot that is steeper all over the flattest bay is taken.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.list] The world's own list of kinds, where a page has more than one world.
 * @returns {ReturnType<typeof standingCars>} The cars, `standing` for `createLineRoad` or `createStreetTrafficView`.
 */
export function carsInBays(bays, { heightAt, seed = 0, taken = 0.7, backed = 0.18, steepest = 0.25, list }) {
  const parked = drivenKinds(list).filter(({ parks }) => parks),
    random = mulberry32(seed + 71993),
    drawn = bays.map(() => Array.from({ length: 8 }, random)),
    shares = bays.map(bay => (typeof taken === 'function' ? taken(bay) : taken)),
    slopeOf = ({ x, z, yaw }) => {
      const { pitch, tilt } = lieOf(heightAt, x, z, yaw);
      return Math.hypot(Math.tan(pitch), Math.tan(tilt));
    },
    isTaken = bays.map((bay, i) => drawn[i][0] <= shares[i] && (bay.lot !== undefined || slopeOf(bay) <= steepest)),
    lots = new Map();
  bays.forEach(({ lot }, i) => lot !== undefined && (lots.get(lot) ?? lots.set(lot, []).get(lot)).push(i));
  // of a car park as many as that makes are taken, those who drew the lowest for their place
  for (const inLot of lots.values()) {
    const many = Math.round(inLot.reduce((sum, i) => sum + shares[i], 0)),
      kept = Math.max(1, Math.min(many, inLot.length < 3 ? inLot.length : inLot.length - 1));
    inLot.sort((a, b) => drawn[a][0] / (shares[a] + 1e-6) - drawn[b][0] / (shares[b] + 1e-6));
    let [left, flattest, least] = [kept, inLot[0], Infinity];
    for (const i of inLot) {
      const slope = left ? slopeOf(bays[i]) : Infinity;
      if (slope < least) [flattest, least] = [i, slope];
      isTaken[i] = slope <= steepest;
      if (isTaken[i]) left--;
    }
    if (left === kept) isTaken[flattest] = true;
  }
  return bays.flatMap((bay, i) => {
    const [, which, shade, slip, skew, own, turned, way] = drawn[i];
    if (!isTaken[i]) return [];
    // none stands quite in the middle, nor quite straight
    const nose = [Math.sin(bay.yaw), Math.cos(bay.yaw)],
      [on, aside] = [(slip - 0.5) * 0.7, (skew - 0.5) * 0.24],
      [x, z] = [bay.x + nose[0] * on - nose[1] * aside, bay.z + nose[1] * on + nose[0] * aside];
    const yaw = bay.yaw + (way < backed ? Math.PI : 0) + (skew + turned - 1) * 0.05;
    return [{ ...leftCar(parked, { which, shade, own, turned }, list), x, z, yaw, ...lieOf(heightAt, x, z, yaw) }];
  });
}

/**
 * What cars that stand are to who walks, for `addHouses`.
 *
 * @param {ReturnType<typeof standingCars>} standing
 * @param {import('../../runtime/kinds/kinds.js').KindList} [list] The world's own list of kinds.
 * @returns {{ points: number[][], y0: number, y1: number }[]}
 */
export function solidsOfCars(standing, list) {
  return standing.map(({ name, x, y, z, yaw }) => {
    const { length, width } = vehicleKind(name, list).street,
      [cos, sin] = [Math.cos(yaw), Math.sin(yaw)],
      corner = (u, v) => [x + sin * length * u + cos * width * v, z + cos * length * u - sin * width * v];
    return { points: [corner(-0.5, -0.5), corner(-0.5, 0.5), corner(0.5, 0.5), corner(0.5, -0.5)], y0: y - 0.2, y1: y + 1.45 };
  });
}

/**
 * Decides which cars stand in the bays of a plan.
 *
 * @param {ReturnType<typeof import('../../geometry/towns/street-plan.js').planStreets>} plan The plan.
 * @param {object} options
 * @param {(x: number, z: number) => number} options.heightAt The ground's height, metres.
 * @param {number} [options.seed=0] The same seed fills the same bays.
 * @param {number} [options.taken=0.72] The share of the bays that are taken.
 * @param {'right' | 'left'} [options.drive='right'] The side of the road vehicles keep to.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.list] The world's own list of kinds, where a page has more than one world.
 * @returns {Array<{ name: string, x: number, y: number, z: number, yaw: number, pitch: number, tilt: number, look: object }>} The cars: of the kinds that park, each on its four wheels: radians its nose
 *   and its left side are up on a slope.
 */
export function standingCars(plan, { heightAt, seed = 0, taken = 0.72, drive = 'right', list }) {
  const cars = [],
    parked = drivenKinds(list).filter(({ parks }) => parks);
  plan.legs.forEach((leg, number) => {
    const random = mulberry32(seed + number * 6151),
      { start, count, bay, offset } = parkingBays(leg);
    for (const side of [1, -1])
      for (let i = 0; i < count; i++) {
        const [here, which, shade, slip, skew, own, turned] = Array.from({ length: 7 }, random);
        if (here > taken) continue;
        const section = sectionAt(leg.way, start + (i + 0.5) * bay + (slip - 0.5) * 0.7),
          [x, z] = beside(section, side * (offset + 0.12 + (skew - 0.5) * 0.14)),
          // each stands the way its side is driven, on both sides the same where all drive one way
          along = !(leg.oneWay || leg.lanes === 1) && side > 0 === (drive === 'right') ? -1 : 1,
          [lx, lz] = section.left,
          left = leftCar(parked, { which, shade, own, turned }, list),
          yaw = Math.atan2(-lz * along, lx * along) + (skew + turned - 1) * 0.045,
          lie = lieOf(heightAt, section.x, section.z, yaw);
        cars.push({ ...left, x, z, yaw, ...lie, y: lie.y + (STREET_LEVELS.gutter * offset) / leg.half });
      }
  });
  return cars;
}

/**
 * Leans bicycles at the stands on the pavements.
 *
 * @param {import('../../geometry/towns/street-fittings.js').Fitting[]} items What stands on the pavements; the kind `bicycles` is a row of stands.
 * @param {object} [options]
 * @param {number} [options.seed=0] The same seed gives the same bicycles.
 * @param {number} [options.share=0.6] How many of the stands are taken.
 * @returns {ReturnType<typeof standingCars>} The bicycles, for `createStreetTrafficView` beside the cars.
 */
export function standingBicycles(items, { seed = 0, share = 0.6 } = {}) {
  const random = mulberry32(seed + 33331),
    bicycles = [];
  for (const item of items) {
    if (item.kind !== 'bicycles') continue;
    for (const along of bicycleStands(item)) {
      const [taken, shade, turned, skew] = [random(), random(), random(), random()];
      if (taken > share) continue;
      const beside = along + 0.09,
        yaw = Math.atan2(-item.az, item.ax) + (turned < 0.5 ? Math.PI : 0);
      bicycles.push({
        name: 'bicycle',
        x: item.x + item.ax * beside,
        y: item.y,
        z: item.z + item.az * beside,
        yaw: yaw + (skew - 0.5) * 0.12,
        look: lookOf(vehicleKind('bicycle'), shade, skew),
      });
    }
  }
  return bicycles;
}

/**
 * Joins traffic and fleet.
 *
 * @param {object} options
 * @param {ReturnType<typeof import('./vehicle-fleet.js').createVehicleFleet>} options.fleet What draws the vehicles.
 * @param {ReturnType<typeof import('../../motion/towns/street-traffic.js').createStreetTraffic>} options.traffic What drives them; a vehicle of the kind
 *   `tram` is drawn as {@link geometry/vehicles/vehicle-kinds!TRAM TRAM}, any other by its kind's name.
 * @param {ReturnType<typeof standingCars>} [options.standing=[]] What stands, bicycles in their stands among it.
 * @param {(x: number, z: number) => number} options.heightAt The road's height, metres.
 * @param {ReturnType<typeof import('./street-beams.js').createStreetBeams>} [options.beams] What throws their lamps on the road by night.
 * @param {number} [options.seed=0] The same seed gives the same paints.
 * @returns {{ update: (camera: THREE.Camera, seconds: number, night: boolean) => void, poseOf: (id: number) => { x: number, y: number, z:
 *   number, yaw: number } }} `update`, once a frame after the traffic's; `poseOf` tells where a vehicle was drawn, for who sits on it.
 */
export function createStreetTrafficView({ fleet, traffic, standing = [], heightAt, beams = null, seed = 0 }) {
  const random = mulberry32(seed + 90001),
    looks = traffic.vehicles.map(({ kind }) => {
      const name = kind.name === 'tram' ? 'tramEnd' : kind.name,
        look = lookOf(fleet.kinds[name], random(), random());
      look.crew = crewOf(fleet.shapeOf(name), random());
      return look;
    }),
    paces = traffic.vehicles.map(({ v }) => v),
    poses = traffic.vehicles.map(() => ({ x: 0, y: 0, z: 0, yaw: 0, steer: 0 })),
    front = {},
    rear = {};
  let clock = 0;

  // Sets a body of a vehicle on its way by two places on it, metres behind the vehicle's front, and `middle`, where its own middle is.
  function lay(vehicle, first, last, middle, pose) {
    traffic.behind(vehicle, first, front);
    traffic.behind(vehicle, last, rear);
    const dx = front.x - rear.x,
      dz = front.z - rear.z,
      long = Math.hypot(dx, dz) || 1,
      ax = dx / long,
      az = dz / long,
      ahead = last - middle,
      out = vehicle.aside;
    pose.x = rear.x + ax * ahead - az * out;
    pose.z = rear.z + az * ahead + ax * out;
    pose.y = heightAt(pose.x, pose.z);
    pose.yaw = Math.atan2(ax, az);
    pose.pitch = Math.asin(Math.max(-0.3, Math.min(0.3, (heightAt(front.x, front.z) - heightAt(rear.x, rear.z)) / long)));
    const turned = Math.hypot(front.dx, front.dz) || 1;
    pose.steer = Math.asin(Math.max(-0.6, Math.min(0.6, (ax * front.dz - az * front.dx) / -turned)));
  }

  // What the lamps of a vehicle throw on the road, and the shade it stands in.
  const thrown = { head: 0, tail: 0, turn: 0 };
  function shine(vehicle, pose) {
    const { kind, braking } = vehicle,
      { signals } = looks[vehicle.id];
    thrown.head = kind.slender ? 0.12 : 1;
    thrown.tail = kind.slender ? 0.05 : braking ? 0.9 : 0.24;
    thrown.turn = signals & 2 ? 1 : signals & 4 ? -1 : 0;
    beams.put(pose.x, pose.z, pose.yaw, kind.width, kind.length, thrown);
  }

  return {
    update(camera, seconds, night) {
      const throws = night && beams;
      if (throws) {
        beams.begin(camera);
        for (const { name, x, z, yaw } of standing) if (!fleet.kinds[name].street?.slender) beams.put(x, z, yaw, 1.8, 4.3);
      }
      const lit = Math.floor(seconds * BLINK * 2) % 2 === 0,
        lights = night ? 2 : 1;
      const dt = Math.min(0.1, Math.max(0, seconds - clock)),
        share = 1 - Math.exp(-SETTLES * dt);
      clock = seconds;
      fleet.begin(camera);
      for (const { name, x, y, z, yaw, pitch = 0, tilt = 0, look } of standing) fleet.put(name, x, y, z, yaw, pitch, look, tilt);
      for (const vehicle of traffic.vehicles) {
        const { kind, turning, travelled, braking, id } = vehicle,
          look = looks[id],
          pose = poses[id];
        // it dips as it brakes and squats as it gains pace
        if (dt > 0) look.dive += (SPRINGS * Math.max(-4, Math.min(4, (vehicle.v - paces[id]) / dt)) - look.dive) * share;
        paces[id] = vehicle.v;
        look.lights = lights;
        look.signals = (braking ? 1 : 0) + (lit && turning === 'left' ? 2 : lit && turning === 'right' ? 4 : 0);
        if (kind.name === 'tram') {
          look.steer = 0;
          look.roll = travelled / 0.3;
          for (const { name, at, long, turned } of TRAM.cars) {
            lay(vehicle, at + 0.8, at + long - 0.8, at + long / 2, pose);
            look.lights = turned ? 0 : lights;
            look.led = !turned;
            fleet.put(name, pose.x, pose.y, pose.z, turned ? pose.yaw + Math.PI : pose.yaw, turned ? -pose.pitch : pose.pitch, look);
            if (throws) {
              thrown.head = at === 0 ? 1 : 0;
              thrown.tail = turned ? (braking ? 0.9 : 0.24) : 0;
              thrown.turn = 0;
              beams.put(pose.x, pose.z, pose.yaw, kind.width, long, thrown);
            }
          }
          continue;
        }
        const { axles, radius } = fleet.shapeOf(kind.name),
          [first, last] = [axles[0], axles[axles.length - 1]];
        lay(vehicle, first, last, kind.length / 2, pose);
        look.steer = pose.steer;
        // and leans out of a bend
        look.lean += ((SPRINGS * vehicle.v * vehicle.v * Math.sin(pose.steer)) / (last - first) - look.lean) * share;
        look.roll = (travelled / radius) % ROLLS;
        fleet.put(kind.name, pose.x, pose.y, pose.z, pose.yaw, pose.pitch, look);
        if (throws) shine(vehicle, pose);
      }
      fleet.end();
    },
    poseOf: id => poses[id],
  };
}
