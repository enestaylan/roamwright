/**
 * What moves in the small world: its people, its animals and its ships.
 * @module
 */

import * as THREE from 'three';
import {
  createCrowdSystem,
  createSailclothMaterial,
  createShipKit,
  createShipMeshes,
  createTimberMaterial,
  grazeHerd,
  mulberry32,
  planTownsfolk,
  SHIP_PRESETS,
} from 'roamwright';
import { oneOf } from 'roamwright/geometry/ships/ship-kit.js';
import { YARD_STOWED } from 'roamwright/geometry/ships/ship-lateen.js';
import { createBoatSailing, openWaterCourse } from 'roamwright/motion/ships/boat-sailing.js';
import { hullDimensions, hullPeriods } from 'roamwright/motion/ships/hull-hydrostatics.js';
import { createWind } from 'roamwright/motion/weather/wind.js';
import { createBirdFlock } from 'roamwright/rendering/animals/bird-flock.js';
import { createCreature } from 'roamwright/rendering/animals/creature-figure.js';
import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
import { creatureHerd } from 'roamwright/rendering/animals/creature-herd-cast.js';
import { createHerdSkins } from 'roamwright/rendering/animals/crowd-herd.js';
import { stationShip } from 'roamwright/rendering/ships/ship-meshes.js';
import './small-world-creatures.js';
import './small-world-kinds.js';

/**
 * Builds the living cast of the Small World showcase: walking market crowd,
 * grazing cattle/sheep and horses, moored ships, offshore sailing cog,
 * and coastal terns.
 *
 * @param {object} options
 * @param {object} options.world The world's own data (`examples/small-world.js`).
 * @param {{ x: number, z: number, r: number }[]} options.rocks The rocks of its shore: `r`, how far each goes, metres.
 * @param {THREE.Object3D} options.worldGroup What it is put into.
 * @param {() => number} options.rng A number from 0 to 1.
 * @param {object} options.noise The world's noise.
 * @param {Function} options.hash The world's hash.
 * @param {Function} options.groundAt The ground's height.
 * @param {object} options.spaceKit What walkers may not pass.
 * @param {THREE.Camera} options.camera The page's camera.
 * @param {THREE.WebGLRenderer} options.renderer And its renderer.
 */
export function buildSmallWorldLife({ world, rocks, worldGroup, rng, noise, hash, groundAt, spaceKit, camera, renderer }) {
  const crowdSystem = createCrowdSystem({
    scene: worldGroup,
    groundAt,
    spaceKit,
    camera,
    renderer,
    herdMaterial: () => creatureMaterial(),
    herdSkins: createHerdSkins({ creatures: creatureHerd }),
  });
  const { addCrowd, herdSkins, streetBeasts } = crowdSystem;

  const marketFolk = planTownsfolk({
    rng,
    life: {
      stand: world.marketStalls.map(([x, z, ry]) => ({ x: x + Math.sin(ry) * 1.15, z: z + Math.cos(ry) * 1.15, yaw: ry, k: 'sell' })),
      routes: [
        {
          pts: [
            { x: -16, z: -10, w: 3 },
            { x: 16, z: -10, w: 3 },
          ],
          sp: 1.15,
          carry: true,
        },
        {
          pts: [
            { x: 0, z: -32, w: 4 },
            { x: 0, z: 10, w: 4 },
          ],
          sp: 1.2,
        },
      ],
      spots: world.marketStalls.map(([x, z, ry]) => ({ x: x + Math.sin(ry) * 2.2, z: z + Math.cos(ry) * 2.2, yaw: ry + Math.PI })),
      doors: [
        { x: -24, z: -15 },
        { x: 24, z: -12 },
      ],
    },
    bounds: { x0: -26, spanX: 52, z0: -34, spanZ: 44 },
    avenues: [-10, 0, 10],
    crossLane: (k, u, o) => ({ x: (k - 1) * 10 + o, z: u }),
    inTown: (x, z) => Math.abs(x) < 26 && z > -36 && z < 12,
    walkers: 28,
  });
  addCrowd(marketFolk, { tones: [0x8c4b3a, 0x4c6c7c, 0x7b6b4b, 0xa88b5a, 0x5c5b6c, 0x6a7a5a], x: 0, z: -14, range: 340, kind: 'city' });
  streetBeasts(marketFolk, rng, { dog: 3, cat: 1 }, 0, -14, 240, 'world');

  const { x: px, z: pz } = world.pasture,
    cattle = grazeHerd(rng, { count: 10, x: px + 4, z: pz - 2, radius: 13, size: 0.9, spread: 0.16, young: 0.3, inside: x => x > px - 3 });
  addCrowd(cattle, {
    tones: [0x9a6a4c, 0x80553c, 0xbfa07c, 0xddd3c0],
    x: world.pasture.x,
    z: world.pasture.z,
    range: 340,
    kind: 'herd',
    beasts: herdSkins.herdLook('cow'),
  });
  const sheep = grazeHerd(rng, {
    ...{ count: 8, x: px - 12, z: pz + 5, radius: 9, size: 0.7, spread: 0.12, roam: 2.2 },
    ...{ body: [0.6, 0.28], room: [0.9, 2.4], lane: [1.5, 4], inside: x => x < px - 9 },
  });
  addCrowd(sheep, {
    tones: [0xf2ece0, 0xe6dfd0],
    x: world.pasture.x - 8,
    z: world.pasture.z + 7,
    range: 340,
    kind: 'herd',
    beasts: herdSkins.herdLook('sheep'),
  });
  // And beasts of this world's own (small-world-creatures.js), between the fence and the shore; with a chance of their own, so that nothing else moves for them.
  const own = mulberry32(6),
    clear = (x, z) =>
      x > px - 8 &&
      z < world.coastZ - 6 &&
      Math.hypot(x - px, z - pz) > world.pasture.r + 3.5 &&
      rocks.every(rock => Math.hypot(x - rock.x, z - rock.z) > rock.r + 3),
    oxen = grazeHerd(own, {
      ...{ count: 7, x: px + 4, z: pz + 26, radius: 17, aspect: 0.6, size: 0.96, spread: 0.12, young: 0.2, roam: 2 },
      ...{ body: [2.2, 0.8], room: [3, 6], inside: clear },
    });
  addCrowd(oxen, {
    tones: [0xffffff, 0xeadfd2, 0xd2c6b8],
    x: px + 4,
    z: pz + 26,
    range: 340,
    kind: 'herd',
    beasts: herdSkins.herdLook('moorox'),
  });
  crowdSystem.build();
  let hound = null; // until its body is made
  createCreature('moorhound').then(made => worldGroup.add((hound = made).group));
  let wyvern = null;
  createCreature('bay wyvern').then(made => worldGroup.add((wyvern = made).group));
  const round = { x: px - 18, z: pz + 30, r: 4 }; // the dog goes about beside them

  // A riding horse and a pony of this world's own graze in the pasture.
  const horses = [];
  for (const [i, { kind, color, east, south, yaw }] of [
    { kind: 'horse', color: 0x6e4326, east: 7, south: 6, yaw: -0.9 },
    { kind: 'moor pony', color: 0xafa79b, east: 11, south: 2, yaw: -1.4 },
  ].entries())
    createCreature(kind, { told: { coat: { color } }, seed: 0.2 + 0.5 * i }).then(horse => {
      const [x, z] = [world.pasture.x + east, world.pasture.z + south];
      horse.group.position.set(x, groundAt(x, z), z);
      horse.group.rotation.y = yaw;
      worldGroup.add(horse.group);
      horses.push(horse);
    });

  // Moored harbour ships and offshore sailing cog.
  const shipKit = createShipKit({ hash });
  const breeze = createWind({ speed: 1.75, direction: -0.71 }),
    clock = { value: 0 };
  const { buildShip } = createShipMeshes({
    kit: shipKit,
    materials: {
      wood: createTimberMaterial(),
      cloth: createSailclothMaterial({ wind: breeze.uniforms, time: clock }),
      glass: new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0x332211 }),
    },
  });
  for (const [sx, sz, spec] of [
    [-28, 34, SHIP_PRESETS.rowingBoat],
    [-8, 39, SHIP_PRESETS.cog],
    [24, 43, SHIP_PRESETS.galley],
  ]) {
    const ship = buildShip(oneOf({ ...spec, lateenYard: YARD_STOWED }, rng), { riding: true });
    ship.group.position.set(sx, world.sea, sz);
    ship.group.rotation.y = Math.PI;
    if (ship.set && ship.furl) ship.set.visible = !(ship.furl.visible = true);
    ship.group.traverse(o => {
      if (o.isMesh) o.castShadow = true;
    });
    worldGroup.add(ship.group);
  }

  // The world's own kind of ship (small-world-kinds.js), with her side to the quay.
  const trader = buildShip('riverTrader', { riding: true }),
    berth = stationShip(trader, 'riverTrader', {
      x: 9,
      y: world.sea,
      z: 29.5,
      yaw: -Math.PI / 2,
      moored: true,
      wind: { x: 0.75, z: -0.65, speed: 6 },
    });
  trader.set.visible = !(trader.furl.visible = true);
  worldGroup.add(trader.group);

  const sailing = createBoatSailing({
    isOut: () => true,
    wayOut: () => null,
    wayHome: () => null,
    wind: { x: 0.75, z: -0.65, speed: 6 },
    waterLevel: () => world.sea,
    hoursPerSecond: 0,
  });
  const tinted = oneOf(SHIP_PRESETS.cog, rng);
  const course = openWaterCourse(rng, { cx: -24, cz: 72, rx: 46, rz: 22, afloat: (_px, pz) => pz > 48, middle: [-12, 74] });
  const near = buildShip(tinted, { tacks: true });
  const far = buildShip(tinted, { far: true });
  near.group.traverse(o => {
    if (o.isMesh) o.castShadow = true;
  });
  const g = new THREE.Group();
  g.add(near.group, far.group);
  worldGroup.add(g);
  const boat = {
    g,
    near,
    far,
    c: course,
    i: 0,
    s: course.length * 0.2,
    v: 2.5,
    top: 2.5,
    dir: 1,
    hold: 0,
    yaw: null,
    at: {},
    hull: hullPeriods(hullDimensions(tinted)),
    trader: true,
  };
  sailing.add(Object.assign(boat, sailing.keeping(null, course, 2.5, rng)));

  const terns = createBirdFlock({ count: 9, kind: 'moor tern', lens: camera, random: rng });
  worldGroup.add(terns.mesh);

  return {
    breeze,
    createUpdater: crowdSystem.createUpdater,
    step(dt, elapsed) {
      clock.value = elapsed;
      breeze.update(elapsed, 0);
      berth.update(elapsed);
      sailing.update(dt, elapsed, camera.position.x, camera.position.z, 1);
      terns.update(0, 26, 26, 42, 8, elapsed + 1.0, 9);
      for (const [i, horse] of horses.entries()) horse.move(dt, { graze: (elapsed + 9 * i) % 24 < 17 }, groundAt);
      if (wyvern) {
        // it circles high over the bay, leaning into the turn
        const [turn, r, high] = [0.14 * elapsed, 62, 34 + 5 * Math.sin(0.11 * elapsed)];
        wyvern.group.position.set(r * Math.cos(turn), world.sea + high, world.coastZ + 30 - r * Math.sin(turn));
        wyvern.group.rotation.y = Math.atan2(-Math.sin(turn), -Math.cos(turn));
        wyvern.move(dt, { fly: 1, bank: -0.3 });
      }
      if (!hound) return;
      const turn = (1.5 * elapsed) / round.r,
        [x, z] = [round.x + round.r * Math.cos(turn), round.z - round.r * Math.sin(turn)];
      hound.group.position.set(x, groundAt(x, z), z);
      hound.group.rotation.y = Math.atan2(-Math.sin(turn), -Math.cos(turn));
      hound.move(dt, {}, groundAt);
    },
  };
}
