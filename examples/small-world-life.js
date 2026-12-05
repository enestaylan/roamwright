import * as THREE from 'three';
import {
  createCrowdSystem,
  createShipKit,
  createShipMeshes,
  grazeRound,
  horsePose,
  planTownsfolk,
  rigHorse,
  SHIP_PRESETS,
} from 'roamwright';
import { oneOf } from 'roamwright/geometry/ship-kit.js';
import { YARD_STOWED } from 'roamwright/geometry/ship-rig.js';
import { createBoatSailing, openWaterCourse } from 'roamwright/motion/boat-sailing.js';
import { BIRD_LOOKS } from 'roamwright/rendering/flier-bird-looks.js';
import { createFlock } from 'roamwright/rendering/flocks.js';

/**
 * Builds the living cast of the Small World showcase: walking market crowd,
 * grazing cattle/sheep and rigged horses, moored ships, offshore sailing cog,
 * and coastal gulls.
 */
export function buildSmallWorldLife({ world, worldGroup, rng, noise, hash, groundAt, spaceKit, camera, renderer }) {
  const crowdSystem = createCrowdSystem({ scene: worldGroup, groundAt, spaceKit, camera, renderer });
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
  addCrowd(marketFolk, [0x8c4b3a, 0x4c6c7c, 0x7b6b4b, 0xa88b5a, 0x5c5b6c, 0x6a7a5a], 0, -14, 340, 'city');
  streetBeasts(marketFolk, rng, 3, 1, 0, -14, 240, 'world');

  const cattle = Array.from({ length: 10 }, () => {
    const a = rng() * Math.PI * 2,
      r = rng() * 14;
    return grazeRound(rng, world.pasture.x + Math.cos(a) * r, world.pasture.z + Math.sin(a) * r, 0.9, 0.16);
  });
  addCrowd(cattle, [0xffffff, 0xe8d9c5, 0xd4be9f], world.pasture.x, world.pasture.z, 340, 'herd', herdSkins.herdLook('cow'));
  const sheep = Array.from({ length: 8 }, () => {
    const a = rng() * Math.PI * 2,
      r = rng() * 9;
    return grazeRound(rng, world.pasture.x - 8 + Math.cos(a) * r, world.pasture.z + 7 + Math.sin(a) * r, 0.7, 0.12);
  });
  addCrowd(sheep, [0xf2ece0, 0xe6dfd0], world.pasture.x - 8, world.pasture.z + 7, 340, 'herd', herdSkins.herdLook('sheep'));
  crowdSystem.build();

  // Two rigged horses grazing in the pasture.
  const horseSkin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const horses = [
    {
      beast: rigHorse(horseSkin, 0x6e4326, 0, false, 'riding', true, [2, 0], null, { noise }),
      x: world.pasture.x + 7,
      z: world.pasture.z + 6,
      yaw: -0.9,
    },
    {
      beast: rigHorse(horseSkin, 0xafa79b, 0, false, 'fine', true, [2, 0], null, { noise }),
      x: world.pasture.x + 11,
      z: world.pasture.z + 2,
      yaw: -1.4,
    },
  ];
  for (const h of horses) {
    h.beast.mesh.position.set(h.x, groundAt(h.x, h.z), h.z);
    h.beast.mesh.rotation.y = h.yaw;
    h.beast.mesh.castShadow = true;
    h.beast.mesh.frustumCulled = false;
    h.beast.mesh.updateMatrixWorld(true);
    worldGroup.add(h.beast.mesh);
  }

  // Moored harbour ships and offshore sailing cog.
  const shipKit = createShipKit({ hash });
  const { buildShip } = createShipMeshes({ kit: shipKit });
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

  const sailing = createBoatSailing({
    isOut: () => true,
    wayOut: () => null,
    wayHome: () => null,
    wind: { x: 0.75, z: -0.65, speed: 6 },
    waterLevel: () => world.sea,
    hoursPerSecond: 0,
  });
  const tinted = oneOf(SHIP_PRESETS.cog, rng);
  const course = openWaterCourse(rng, -24, 72, 46, 22, { afloat: (_px, pz) => pz > 48, middle: [-12, 74] });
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
    trader: true,
  };
  sailing.add(Object.assign(boat, sailing.keeping(null, course, 2.5, rng)));

  const flierTime = { value: 0 };
  const gulls = createFlock({ count: 9, color: 0xf0ece0, size: 0.7, look: BIRD_LOOKS.gull, time: flierTime, lens: camera, random: rng });
  worldGroup.add(gulls.mesh);

  return {
    createUpdater: crowdSystem.createUpdater,
    step(dt, elapsed) {
      flierTime.value = elapsed;
      sailing.update(dt, elapsed, camera.position.x, camera.position.z, 1);
      gulls.update(0, 26, 26, 42, 8, elapsed + 1.0, 9);
      for (const h of horses) horsePose(h.beast, dt, elapsed + 1.0, 0);
    },
  };
}
