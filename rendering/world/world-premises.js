/**
 * The buildings of a world that are walked into, in that world's own light: its sky by the hour in their panes and their rooms, its visitor at their doors.
 *
 * ```js
 * import { createWorld } from 'roamwright/rendering/world/world.js';
 * import { standWorldPremises } from 'roamwright/rendering/world/world-premises.js';
 *
 * const school = {
 *   name: 'School',
 *   at: [0, 0],
 *   outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
 *   storeys: [{ height: 3.4, rooms: { name: 'class', use: 'classroom', doors: [{ at: [6, 8], wide: 1.2 }] } }],
 * };
 * let premises;
 * await createWorld({
 *   name: 'The square',
 *   build: world => (premises = standWorldPremises(world, { plans: [school] })),
 *   onFrame: seconds => premises?.update(seconds),
 * });
 * ```
 *
 * @level place
 * @need buildings of a world that one walks into
 * @module
 */
import * as THREE from 'three';
import { sketchFloor, storeyAt } from '../../geometry/premises/floor-sketch.js';
import { lampsAt } from '../light/lamp-light.js';
import { shellSamples } from '../premises/drawn-shell.js';
import { createWalkInBuilding } from '../premises/walk-in-building.js';
import { createWalkInKit } from '../premises/walk-in-kit.js';
import { SKY_MEAN } from '../materials/returned-light.js';
import { awakeAt } from '../towns/city-glass.js';
import { mainDoor } from '../../geometry/premises/doors-out.js';
import { createHouseFronts } from '../../geometry/premises/house-fronts.js';
import { withNeighbours } from '../../geometry/premises/houses-beside.js';
import { createForesight } from '../../motion/visitor/foresight.js';
import { createCloseQuarters } from '../../motion/visitor/close-quarters.js';
import { createDoorLights } from './door-lights.js';
import { createWayOut } from './way-out.js';

const OVERHEAD = new THREE.Vector3(0, 1, 0),
  PLAIN = new THREE.Color(1, 1, 1); // the sun of a sky that does not tell where it stands
const HOVER = 0.1, // metres over the ground at which one who comes out of a house flies on
  CLEAR = 1.2; // metres from the wall at which they are out
const CORNERS = 0.3; // of the picture's own darkening of corners: a room's baked light has it already
const RISE = 32, // steps of the mirrored sky from the horizon to overhead, and as many below it, which no pane reads
  LIGHT = { through: 0.22, dayWindow: 1.3, sunBounce: 0.5, dayLamp: 0.32 }, // under a world's own sun, which is stronger than a bare scene's
  CHANGED = 0.004, // how much a colour of the sky changes before the panes mirror another
  SMALL_HOURS = 5, // till when an hour belongs to the evening before
  // the light that falls in at a window, and that of a house front mirrored in it, linear: at night, and by day
  DAYLIGHT = [[0.012, 0.015, 0.024], [0.9, 0.95, 1]], // prettier-ignore
  FACING = [[0.02, 0.017, 0.016], [0.16, 0.14, 0.12]]; // prettier-ignore

const between = ([low, high], share) => low.map((value, i) => value + (high[i] - value) * share);

// The sky as panes mirror it: only how it goes over from the horizon to overhead.
function createMirroredSky() {
  const data = new Uint16Array(RISE * 2 * 4),
    texture = new THREE.DataTexture(data, 1, RISE * 2, THREE.RGBAFormat, THREE.HalfFloatType),
    last = { horizon: new THREE.Color(-1, -1, -1), zenith: new THREE.Color() },
    shade = new THREE.Color(),
    isLike = (one, other) => Math.max(Math.abs(one.r - other.r), Math.abs(one.g - other.g), Math.abs(one.b - other.b)) < CHANGED;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  return {
    texture,
    paint({ horizon, zenith }) {
      if (isLike(last.horizon, horizon) && isLike(last.zenith, zenith)) return;
      last.horizon.copy(horizon);
      last.zenith.copy(zenith);
      for (let row = 0; row < RISE * 2; row++) {
        const high = Math.max(0, (row + 0.5 - RISE) / RISE);
        shade.lerpColors(horizon, zenith, Math.sqrt(high));
        for (const [i, value] of [shade.r, shade.g, shade.b, 1].entries()) data[row * 4 + i] = THREE.DataUtils.toHalfFloat(value);
      }
      texture.needsUpdate = true;
    },
  };
}

// The doors that lead in from the open, one of each house the main one.
function lightDoors({ worldGroup: parent, camera, spaces }, plans, fronts, look) {
  const topAt = (x, z) => Math.max(spaces.space.ground(x, z), spaces.overhead.ground(x, z, Infinity)),
    doors = plans.flatMap(plan => {
      const own = fronts.doorsOf(plan),
        main = mainDoor(own);
      // the leaves shine, not the glazed front they stand in
      return own.flatMap(door =>
        door.leaves.map((leaf, i) => ({ ...door, ...leaf, isMain: door === main && i === door.leaves.length >> 1 })),
      );
    });
  return createDoorLights({ parent, camera, doors, topAt, groundAt: (x, z) => spaces.space.ground(x, z), look });
}

/**
 * Stands them.
 *
 * @param {object} world What `createWorld` hands to its `build`: `worldGroup`, `spaces`, `camera`, `land`, `sky`, `visitor`, `workers` and `quality` are read.
 * @param {object} o
 * @param {object[]} o.plans Each as `readBuilding` takes it.
 * @param {object} [o.kit] More for `createWalkInKit`: `stuffs`, and other than here `through`, `dayWindow`, `sunBounce`, `dayLamp` ... Its `uniforms` are the land's, if that has any.
 * @param {object} [o.list] The world's own kinds of things. @param {object} [o.reach] As `createWalkInBuilding` takes it.
 * @param {(hour: number) => number[]} [o.awake] The share of homes and of offices alight at an hour, as `awakeAt` (city-glass.js) gives it, which it is unless given: a place where one works late.
 * @param {object | false} [o.doorLights] The light that tells the doors one can go in by, on unless `false`: a `look` of its own for `createDoorLights`.
 * @param {number} [o.eye=1.7] How high the visitor's eye is over their feet, metres.
 * @returns {{ kit: ReturnType<typeof createWalkInKit>, buildings: ReturnType<typeof createWalkInBuilding>[], ready: Promise<void>, update: (seconds: number, bodies?: object[]) => void, floor: () => object | null, leave: () => boolean, isIn: () => boolean, home: () => object | null, furnished: (plan: object) => boolean, doorOf: (place: { x: number, z: number, reach?: number }) => object | null, isOf: (place: object) => boolean, dispose: () => void }} `ready` once their outsides stand, which workers make and the world's title waits for; `update` once a frame, with
 *   whoever else may come to a door (`{ x, y, z, vx, vz, radius }`, `y` at their feet); `floor` is the floor the visitor stands on, null out of doors, for the world's
 *   map. `home` gives the plan around the visitor or a fixed camera, null outside. `furnished` tells a plan with `peopleAtDoors` when its first rooms are ready for their occupants. For the map use `map: { sheet: { floor: () => premises?.floor() } }`; `isIn` says whether the visitor is in one of them, and `leave` sets them before the door they came in by, and
 *   says whether there was any to leave; `doorOf` is the main door (one of `doorsOut`) of the house a place of the world is, null for one that is none of them, and `isOf`
 *   whether the visitor is in that house just now: Esc and the button of the world's page ask for it, for the world keeps this as `world.premises`. Whoever
 *   comes out, by a door or by `leave`, goes on in flight close over the ground, in a world whose visitor can fly.
 */
export function standWorldPremises(world, { plans, kit: more = {}, list, reach, awake = awakeAt, doorLights = {}, eye = 1.7 }) {
  const { worldGroup: parent, spaces, camera, land, visitor } = world,
    mirrored = createMirroredSky(),
    kit = createWalkInKit({
      mirrored: mirrored.texture,
      workers: world.workers,
      toCard: meshes => world.toCard?.(meshes), // (behind the title nobody waits for a frame)
      whole: world.quality?.getLevel?.().reach === Infinity,
      ...LIGHT,
      ...(land?.uniforms && { uniforms: land.uniforms }),
      ...more,
    }),
    fronts = createHouseFronts(plans, { buildingOf: plan => buildings[plans.indexOf(plan)].building ?? undefined }),
    buildings = withNeighbours(plans).map(plan => createWalkInBuilding({ plan, kit, parent, spaces, list, reach })),
    out = createWayOut(
      buildings.map((house, i) => ({
        plan: plans[i],
        get building() {
          return house.building;
        },
      })),
    ),
    body = { x: 0, y: 0, z: 0, vx: 0, vz: 0, radius: 0.3, visitor: true },
    light = { day: 1, dusk: 0, wet: 0, dust: 0, nightSky: 1, time: 0 },
    paneLight = new THREE.Color(),
    samples = shellSamples(kit);
  parent.add(samples);
  const foresight = createForesight();
  let lights = null,
    isGone = false,
    corners = 1,
    isInside = false, // until they are clear of the door again
    sill = null;
  // whoever comes out of a house goes on in flight, close over the ground
  function takeWing() {
    isInside = false;
    sill = null;
    if (!visitor?.begin || visitor.going() === 'fly') return;
    visitor.begin(true);
    Object.assign(visitor.player, { y: visitor.player.y + HOVER, vy: 0 });
  }
  function mindTheDoor(x, z) {
    if (out.isIn()) {
      isInside = true;
      sill = null;
      return;
    }
    if (!isInside) return;
    sill ??= [x, z];
    if (Math.hypot(x - sill[0], z - sill[1]) > CLEAR) takeWing();
  }
  function lightBy({ env, getHour }) {
    const { day, dusk = 0, wet = 0, dust = 0, moonLit = 1, horizon, zenith, sunDir = OVERHEAD, sunCol = PLAIN } = env, // a world's own sky may tell less
      window = env.window ?? paneLight.copy(horizon).lerp(zenith, SKY_MEAN),
      hour = getHour();
    Object.assign(light, { day, dusk, wet, dust, nightSky: moonLit, window, sunDir, sunColor: sunCol });
    mirrored.paint(env);
    kit.glass.uNight.value = lampsAt(1 - day);
    kit.glass.uDaylight.value = between(DAYLIGHT, day);
    kit.glass.uFacing.value = between(FACING, day);
    kit.glass.uHour.value = hour < SMALL_HOURS ? hour + 24 : hour;
    kit.glass.uAwake.value = awake(kit.glass.uHour.value);
  }
  // A fixed view can be in a room even when nobody is walking.
  const feet = [0, 0, 0];
  function home() {
    if (visitor?.going?.()) return out.home();
    const { x, y, z } = camera.position;
    feet[0] = x;
    feet[1] = y - eye;
    feet[2] = z;
    for (let i = 0; i < buildings.length; i++) {
      const { building } = buildings[i];
      if (building && storeyAt(building, feet) !== null) return plans[i];
    }
    return null;
  }
  function update(seconds, bodies = []) {
    const player = visitor?.player,
      comesIn = visitor?.going?.() === 'walk' || player?.close > 0; // on foot, or in flight at a door or within
    light.time += seconds;
    if (player && visitor.going?.()) {
      out.follow([player.x, player.y - eye, player.z]);
      mindTheDoor(player.x, player.z);
    }
    const wished = buildings.some(({ told }) => told.within) ? CORNERS : 1;
    corners += (wished - corners) * Math.min(1, seconds * 3);
    world.picture?.shade?.(corners);
    lightBy(world.sky);
    const { lightDir = light.sunDir } = world.sky.env;
    kit.update(seconds, light);
    world.people?.lightRooms?.(kit.lampLight);
    camera.updateMatrixWorld();
    const soon = foresight.follow(seconds, camera.position);
    lights?.update?.(seconds, { night: kit.glass.uNight.value, isShown: !home() });
    if (!comesIn) for (const each of buildings) each.update(seconds, { camera, bodies, soon, lightDir });
    else {
      Object.assign(body, { x: player.x, y: player.y - eye, z: player.z, vx: player.vx, vz: player.vz });
      for (const each of buildings) each.update(seconds, { camera, bodies: [body, ...bodies], visitor: body, soon, lightDir });
      // a door that turns takes them along
      if (body.y !== player.y - eye) player.y = body.y + eye; // a lift bore them up
      if (body.vx !== player.vx || body.vz !== player.vz) Object.assign(player, { vx: body.vx, vz: body.vz });
    }
    kit.stock?.update(camera);
  }
  // the floor the visitor stands on, as the world's map takes it (`map: { sheet: { floor } }`); one sketch to a storey
  const sketches = new Map();
  function floor() {
    const { x, y, z } = visitor?.where?.() ?? camera.position;
    for (const house of buildings) {
      const { building } = house,
        storey = building && storeyAt(building, [x, y - eye, z]);
      if (storey === null) continue;
      const key = `${building.name} ${building.at} ${storey}`;
      if (!sketches.has(key)) sketches.set(key, sketchFloor(house.whole(), storey));
      return sketches.get(key);
    }
    return null;
  }
  // out of the house and before the door they came in by
  function leave() {
    const to = visitor?.going?.() ? out.spot() : null;
    if (!to) return false;
    visitor.stand({ ...to, y: to.y + eye });
    out.follow([to.x, to.y, to.z]);
    takeWing();
    return true;
  }
  // the house a place of the world is, by where its name stands
  const { doorOf, houseOf } = fronts,
    isOf = place => out.isIn() && houseOf(place) === out.home();
  const waiting = new Map();
  for (const [i, plan] of plans.entries()) if (plan.peopleAtDoors != null) waiting.set(plan.at ?? plan, buildings[i].told);
  // What asks for their doors, once all of them stand.
  function begin() {
    if (isGone) return;
    if (doorLights) lights = lightDoors(world, plans, fronts, doorLights);
    // one who flies at a door flies in
    spaces.space.quarters = createCloseQuarters(
      buildings.map(house => () => house.building),
      { eye },
    );
  }
  const isThere = buildings.every(({ building }) => building),
    ready = isThere ? Promise.resolve() : Promise.all(buildings.map(house => house.ready)).then(begin);
  if (isThere) begin();
  const premises = {
    furnished: plan => waiting.get(plan.at ?? plan)?.furnished ?? true,
    ...{ kit, buildings, ready, update, floor, leave, home, isIn: out.isIn, doorOf, isOf },
    dispose() {
      isGone = true;
      if (world.premises === premises) world.premises = null;
      delete spaces.space.quarters;
      lights?.dispose?.();
      for (const each of buildings) each.dispose();
      samples.removeFromParent();
      samples.children.at(-1).material.dispose(); // (the others are the kit's)
      kit.dispose();
      mirrored.texture.dispose();
    },
  };
  world.premises = premises; // the page's Esc and its button to leave ask it
  return premises;
}
