/**
 * Shows a town's traffic (`motion/towns/street-traffic.js`) and the cars that stand in its bays with a fleet of vehicles: each on its axles
 * along its way, in its own paint, its lamps by day and night, a tram as cars one behind another.
 *
 * ```js
 * const { plan, heightAt } = planQuarter({ seed: 7 }),
 *   traffic = createStreetTraffic({ net: streetLanes(plan), signals: createSignals(plan), count: 4, seed: 7 }),
 *   fleet = createVehicleFleet({ group: scene, uniforms: cityGlassUniforms(cityUniforms(), null) }),
 *   view = createStreetTrafficView({ fleet, traffic, standing: standingCars(plan, { heightAt, seed: 7 }), heightAt });
 * const parked = carsInBays([{ x: 2, z: 3, yaw: 0, lot: 1 }], { heightAt, taken: [0.25, 0.5], byLot: new Map([[1, [0.3, 0.4]]]) });
 * const cab = carsInBays([{ x: 4, z: 8, yaw: 0, directed: true, vehicle: 'taxi', crew: 1 }], { heightAt, taken: 1 });
 * view.update(camera, seconds, false); // each frame, after the traffic's own
 * ```
 *
 * @level place
 * @need a town's traffic and its parked cars, drawn
 * @module
 */

import * as THREE from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { clamp } from '../../math/numbers/scalar.js';
import { shapeOf } from '../../geometry/vehicles/vehicle-build.js';
import { TRAM, VEHICLE_PAINTS, drivenKinds, vehicleKind } from '../../geometry/vehicles/vehicle-kinds.js';
import { STREET_LEVELS } from '../../geometry/towns/street-kinds.js';
import { bicycleStands } from '../../geometry/towns/parked-cycles.js';
import { parkingBays } from '../../geometry/towns/street-markings.js';
import { beside, sectionAt } from '../../geometry/towns/street-plan.js';
import { tyresOf } from './vehicle-ground.js';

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
function leftCar(parked, { which, shade, own, turned, vehicle, crew = 0 }, list) {
  const name = vehicle ?? pickOf(parked, ({ often }) => often, which).name,
    look = lookOf(vehicleKind(name, list), shade, own);
  look.crew = crew;
  // some were left with their wheels turned
  look.steer = turned < 0.3 ? (turned / 0.3 - 0.5) * 0.9 : 0;
  look.roll = own * 6;
  return { name, look };
}

const ASIDE = 0.78, // metres from the middle of a car on its way to its wheels on either side
  STEEPEST = 0.3, // radians
  FAR_OFF = 80, // metres from the eye from which on a vehicle's lean is as good as it was some frames ago
  LEANS = 6; // frames from one look at it there to the next
const slopeOf = rise => Math.asin(Math.max(-STEEPEST, Math.min(STEEPEST, rise)));
// How far a car on its way whose nose goes along `ax, az` lies over on its side.
const bankAt = (x, z, ax, az, heightAt, out = ASIDE) =>
  slopeOf((heightAt(x + az * out, z - ax * out) - heightAt(x - az * out, z + ax * out)) / (2 * out));
// Draw the number first, then sample without replacement. Even the last few bays in a small lot have the same chance as the first.
// `isOpen` tells which bays a car can stand in: of a lot with some that are too steep the count is still its own, as far as it has room.
function sharesOf(bays, [low, high], seed, isOpen, byLot) {
  const check = (low, high) => {
    if (!(0 <= low && low <= high && high <= 1)) throw new RangeError('Parking shares must be ordered between zero and one');
  };
  check(low, high);
  const lots = new Map(),
    random = mulberry32(seed + 2739);
  bays.forEach(({ lot }, i) => {
    if (!lots.has(lot)) lots.set(lot, { all: 0, left: 0, cars: 0 });
    const row = lots.get(lot);
    row.all++;
    if (isOpen[i]) row.left++;
  });
  for (const [lot, row] of lots) {
    const [from, to] = byLot?.get(lot) ?? [low, high];
    if (byLot) check(from, to);
    const least = Math.ceil(row.all * from),
      most = Math.max(least, Math.floor(row.all * to));
    row.cars = Math.min(row.left, least + Math.floor(random() * (most - least + 1)));
  }
  return ({ lot }, draw) => {
    const row = lots.get(lot);
    if (draw * row.left-- >= row.cars) return false;
    row.cars--;
    return true;
  };
}

// A rigid chassis follows the plane nearest to its four contact points. The centre need not be halfway between the axles.
function parkedGrade(heightAt, x, z, yaw, [front, ahead, rear, behind]) {
  if (front < 0 || ahead === behind) return { y: heightAt(x, z), pitch: 0, bank: 0 };
  const sin = Math.sin(yaw),
    cos = Math.cos(yaw),
    at = (along, across) => heightAt(x + sin * along + cos * across, z + cos * along - sin * across),
    fl = at(ahead, -front),
    fr = at(ahead, front),
    rl = at(behind, -rear),
    rr = at(behind, rear),
    grade = (fl + fr - rl - rr) / (2 * (ahead - behind)),
    across = (front * (fr - fl) + rear * (rr - rl)) / (2 * (front * front + rear * rear) || 1),
    pitch = Math.atan(grade);
  // Bank is about the already tilted forward axis.
  return { y: (fl + fr) / 2 - grade * ahead, pitch, bank: Math.atan(across * Math.cos(pitch)) };
}

// Whether each bay is level enough to park in; of a lot that is too steep all over its flattest is.
const ROUGHLY = [0.76, 1.35, 0.76, -1.35]; // the tyres of whatever may come
function openBays(bays, heightAt, steepest) {
  const slopes = bays.map(({ x, z, yaw }) => {
      const { pitch, bank } = parkedGrade(heightAt, x, z, yaw, ROUGHLY);
      return Math.hypot(Math.tan(pitch), Math.tan(bank));
    }),
    isOpen = slopes.map(slope => slope <= steepest),
    flattest = new Map();
  bays.forEach(({ lot }, i) => {
    if (lot !== undefined && !(slopes[flattest.get(lot)] <= slopes[i])) flattest.set(lot, i);
  });
  for (const i of flattest.values()) isOpen[i] = true;
  return isOpen;
}

/**
 * Decides which cars stand in a car park, or in any row of bays. Their pitch and bank follow the ground under the tyres.
 *
 * @param {{ x: number, z: number, yaw: number, directed?: boolean, deep?: number, lot?: number | string, vehicle?: string, crew?: number }[]} bays The middle of each and the turn of a car that drove into it (`carPark`, geometry/ground/car-park.js).
 *   A bay that is `deep` metres long keeps the car within its two ends. It may name its vehicle kind and how many sit in it, starting with the driver. Otherwise a car is drawn from those that park and stands empty.
 * @param {object} options
 * @param {(x: number, z: number) => number} options.heightAt The ground's height, metres.
 * @param {number} [options.seed=0] The same seed fills the same bays.
 * @param {number | number[] | ((bay: object) => number)} [options.taken=0.7] The chance for each bay, fixed or by location, or a pair of
 *   fractions bounding the number taken in each `lot` (all unlabelled bays form one lot). Where no whole count fits, round the lower bound up.
 * @param {Map<number | string, number[]>} [options.byLot] With a pair of shares in `taken`, override the range for each lot named here. Other lots keep the same draws.
 * @param {number} [options.backed=0.18] The share that backed in. A directed bay always keeps its heading.
 * @param {number} [options.steepest=0.25] The slope of the ground, metres in a metre, over which nobody parks; of a `lot` that is steeper all over the flattest bay stays open.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.list] The world's own list of kinds, where a page has more than one world.
 * @returns {Array<{ name: string, x: number, y: number, z: number, yaw: number, pitch: number, bank: number, look: object }>} The cars, tilted to the ground under their tyres (pitch uphill, bank up on the left, radians), `standing` for `createLineRoad` or `createStreetTrafficView`.
 */
export function carsInBays(bays, { heightAt, seed = 0, taken = 0.7, byLot, backed = 0.18, steepest = 0.25, list }) {
  const parked = drivenKinds(list).filter(({ parks }) => parks),
    footprints = new Map(),
    random = mulberry32(seed + 71993),
    isOpen = openBays(bays, heightAt, steepest),
    chosen = Array.isArray(taken) ? sharesOf(bays, taken, seed, isOpen, byLot) : null;
  return bays.flatMap((bay, i) => {
    const [here, which, shade, slip, skew, own, turned, way] = Array.from({ length: 8 }, random);
    if (!isOpen[i]) return [];
    if (chosen ? !chosen(bay, here) : here > (typeof taken === 'function' ? taken(bay) : taken)) return [];
    const car = leftCar(parked, { which, shade, own, turned, vehicle: bay.vehicle, crew: bay.crew }, list),
      // none stands quite in the middle, nor quite straight, and none past the end of its bay
      spare = bay.deep === undefined ? 0.7 : clamp(bay.deep - vehicleKind(car.name, list).street.length, 0, 0.7),
      nose = [Math.sin(bay.yaw), Math.cos(bay.yaw)],
      [on, aside] = [(slip - 0.5) * spare, (skew - 0.5) * 0.24],
      [x, z] = [bay.x + nose[0] * on - nose[1] * aside, bay.z + nose[1] * on + nose[0] * aside],
      yaw = bay.yaw + (!bay.directed && way < backed ? Math.PI : 0) + (skew + turned - 1) * 0.05;
    if (!footprints.has(car.name)) footprints.set(car.name, tyresOf(shapeOf(car.name, { list })));
    return [{ ...car, x, z, yaw, ...parkedGrade(heightAt, x, z, yaw, footprints.get(car.name)) }];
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
 * @returns {Array<{ name: string, x: number, y: number, z: number, yaw: number, pitch: number, bank: number, look: object }>} The cars: of the kinds that park, each on its four wheels: radians its nose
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
          lie = parkedGrade(heightAt, section.x, section.z, yaw, tyresOf(shapeOf(left.name, { list })));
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
      look.crew = look.seated = crewOf(fleet.shapeOf(name), random());
      return look;
    }),
    paces = traffic.vehicles.map(({ v }) => v),
    poses = traffic.vehicles.map(() => ({ x: 0, y: 0, z: 0, yaw: 0, steer: 0, bank: 0 })),
    front = {},
    rear = {};
  let clock = 0,
    frames = 0,
    eye = null;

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
    const isFar = eye && vehicle.kind.name !== 'tram' && Math.hypot(pose.x - eye.x, pose.z - eye.z) > FAR_OFF; // (the cars of a tram share a pose)
    if (!isFar || pose.pitch === undefined || (frames + vehicle.id) % LEANS === 0) {
      pose.bank = bankAt(pose.x, pose.z, ax, az, heightAt);
      pose.pitch = Math.asin(Math.max(-0.3, Math.min(0.3, (heightAt(front.x, front.z) - heightAt(rear.x, rear.z)) / long)));
    }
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
      frames++;
      eye = camera?.position ?? null;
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
      for (const { name, x, y, z, yaw, pitch = 0, bank = 0, look } of standing) fleet.put(name, x, y, z, yaw, pitch, look, bank);
      for (const vehicle of traffic.vehicles) {
        if (vehicle.isOut) continue;
        const { kind, turning, travelled, braking, id } = vehicle,
          look = looks[id],
          pose = poses[id];
        // it dips as it brakes and squats as it gains pace
        if (dt > 0) look.dive += (SPRINGS * Math.max(-4, Math.min(4, (vehicle.v - paces[id]) / dt)) - look.dive) * share;
        paces[id] = vehicle.v;
        // (whose driver has left it stands dark and empty)
        look.lights = vehicle.isLeft ? 0 : lights;
        look.crew = vehicle.isLeft ? 0 : look.seated;
        look.signals = (braking ? 1 : 0) + (lit && turning === 'left' ? 2 : lit && turning === 'right' ? 4 : 0);
        if (kind.name === 'tram') {
          look.steer = 0;
          look.roll = travelled / 0.3;
          for (const { name, at, long, turned } of TRAM.cars) {
            lay(vehicle, at + 0.8, at + long - 0.8, at + long / 2, pose);
            look.lights = turned ? 0 : lights;
            look.led = !turned;
            fleet.put(
              name,
              pose.x,
              pose.y,
              pose.z,
              turned ? pose.yaw + Math.PI : pose.yaw,
              turned ? -pose.pitch : pose.pitch,
              look,
              turned ? -pose.bank : pose.bank,
            );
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
        fleet.put(kind.name, pose.x, pose.y, pose.z, pose.yaw, pose.pitch, look, pose.bank);
        if (throws && !vehicle.isLeft) shine(vehicle, pose);
      }
      fleet.end();
    },
    poseOf: id => poses[id],
  };
}
