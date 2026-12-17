import * as THREE from 'three';
import {
  GeometryBuilder,
  buildPlough,
  fieldTeamAt,
  placeFieldCrew,
  createCampGrid,
  createCrowdSystem,
  createDaylightSky,
  createHouseKit,
  createHouseKitMaterials,
  createHouseKitMeshes,
  createOrbitCamera,
  createSpaces,
  gatherKnots,
  grazeRound,
  haltPacers,
  markCrowdPress,
  planCampWalkers,
  planTownsfolk,
  scatterTrees,
  scatterTussocks,
} from 'roamwright';
import { sharedFields } from 'roamwright/motion/crowd-camp.js';
import { pacer, stander } from 'roamwright/motion/crowd-stander.js';
import { sstep } from 'roamwright/math/scalar.js';
import { C } from 'roamwright/geometry/primitives.js';
import { createProps } from 'roamwright/geometry/props.js';
import { createHeightfieldMesh } from 'roamwright/geometry/heightfield.js';
import { initExample } from './stage.js';

const {
  canvas,
  renderer,
  camera,
  scene,
  worldGroup,
  seed,
  random: rng,
  noise,
  hash,
  shapes,
} = initExample({
  fallbackSeed: 17,
  fov: 40,
});
const houseKit = createHouseKit({ shapes });
const props = createProps({
  houseKit,
  shapes,
  vnoise: noise.vnoise,
  hash,
  horse: () => {},
});

// Gentle valley meadow with surrounding rises outside the market, camp and pasture.
function groundHeight(x, z) {
  const r = Math.hypot(x + 4, z + 4);
  const rim = sstep(56, 155, r);
  const hills = rim * (14 * noise.fbm(x * 0.009, z * 0.009, 4, 31) + 5 * noise.ridged(x * 0.006, z * 0.006, 3, 19));
  return 0.25 * Math.sin(x * 0.028) * Math.cos(z * 0.025) + hills;
}

const grassCol = new THREE.Color(0x6d7d4b),
  meadowCol = new THREE.Color(0x88935b),
  plazaCol = new THREE.Color(0xb8a885),
  campCol = new THREE.Color(0x9a8c6b);
const terrain = createHeightfieldMesh({
  size: 460,
  segs: 140,
  heightAt: groundHeight,
  colorAt: (x, y, z, up, out) => {
    const g = noise.fbm(x * 0.04, z * 0.04, 3, 9);
    const inMarket = 1 - sstep(11, 22, Math.hypot(x, z + 3));
    const inCamp = 1 - sstep(14, 28, Math.hypot(x + 46, z + 26));
    const inGathering = 1 - sstep(10, 24, Math.hypot(x + 36, z - 44));
    out.copy(grassCol).lerp(meadowCol, g);
    out.lerp(plazaCol, inMarket * 0.8);
    out.lerp(campCol, Math.max(inCamp * 0.65, inGathering * 0.72));
    out.multiplyScalar(0.86 + 0.24 * noise.vnoise(x * 0.14, z * 0.14, 13));
  },
});
worldGroup.add(terrain);

// The fine field surface makes furrows visible without increasing the whole meadow's resolution.
const field = createHeightfieldMesh({
  size: 24,
  segs: 120,
  heightAt: (x, z) => groundHeight(x + 60, z - 35) + 0.06 + 0.05 * Math.cos(z * Math.PI),
  colorAt: (_x, _y, z, _up, out) => out.setHex(0x79664e).multiplyScalar(0.9 + 0.1 * Math.cos(z * Math.PI)),
  roughness: 0.95,
});
field.position.set(60, 0, -35);
worldGroup.add(field);

// Build real procedural market stalls, crates, cart, well, camp tents, and braziers using Roamwright's prop kit.
const propKit = houseKit.kitNew();
const marketStalls = [
  [-11, -7, 0.22],
  [-3.8, -9.2, -0.08],
  [4.2, -8.5, 0.14],
  [11.2, -4.8, -0.28],
];
for (const [x, z, ry] of marketStalls) {
  houseKit.kitAt(propKit, x, groundHeight(x, z), z, ry, false, props.propStall, rng);
}
houseKit.kitAt(propKit, -15.5, groundHeight(-15.5, -2), -2, 0.4, false, props.propCart, rng);
houseKit.kitAt(propKit, 14.5, groundHeight(14.5, -0.5), -0.5, -0.6, false, props.propCrates, rng);
houseKit.kitAt(propKit, -14.5, groundHeight(-14.5, 2.5), 2.5, 0.25, false, props.propWell, rng);
houseKit.kitAt(propKit, 8.5, groundHeight(8.5, -13), -13, 0.25, false, (B, R) => props.propWoodpile(B, R), rng);

const campOrigin = { x: -46, z: -26, r: 28, tents: [], fires: [], seats: [] };
for (let i = 0; i < 9; i++) {
  const a = (i / 9) * Math.PI * 2 + 0.25,
    r = 12 + (i % 2) * 5,
    tx = campOrigin.x + Math.cos(a) * r,
    tz = campOrigin.z + Math.sin(a) * r,
    ry = Math.atan2(campOrigin.x - tx, campOrigin.z - tz);
  campOrigin.tents.push({ x: tx, z: tz, ry, hw: 1.5, hl: 2.1 });
  const tone = i % 3 === 0 ? 0xb59c78 : i % 3 === 1 ? 0xc4b596 : 0xa58e72;
  houseKit.kitAt(
    propKit,
    tx,
    groundHeight(tx, tz),
    tz,
    ry,
    false,
    i === 0 ? (B, R) => props.propPavilion(B, R, 7) : (B, R) => props.propTent(B, R, C(tone, 0.08, R)),
    rng,
  );
}
for (const [dx, dz] of [
  [-4, 1],
  [5, -3],
]) {
  const fx = campOrigin.x + dx,
    fz = campOrigin.z + dz;
  campOrigin.fires.push({ x: fx, z: fz });
  campOrigin.seats.push({ x: fx + 2.0, z: fz, yaw: -Math.PI / 2 });
  houseKit.kitAt(propKit, fx, groundHeight(fx, fz), fz, rng() * Math.PI, false, (B, R) => props.propBrazier(B, R), rng);
}
houseKit.kitAt(propKit, -36, groundHeight(-36, 44), 44, 0, false, (B, R) => props.propBrazier(B, R), rng);

createHouseKitMeshes({ materials: createHouseKitMaterials({ doubleSide: true }) }).kitStatic(propKit, worldGroup);

// Trees and grass tussocks framing the meadow, market backdrop and pasture.
const { material: leafMat } = scatterTrees({
  parent: worldGroup,
  noise,
  hash,
  seed,
  random: rng,
  groundAt: groundHeight,
  attempts: 160,
  maxPerSpecies: 55,
  species: ['broadleaf', 'conifer'],
  scaleRange: [0.8, 0.65],
  sink: 0.15,
  sample: () => {
    const angle = rng() * Math.PI * 2;
    const dist = 26 + rng() * 110;
    const tx = Math.cos(angle) * dist;
    const tz = Math.sin(angle) * dist;
    return Math.hypot(tx, tz + 3) < 23 ||
      Math.hypot(tx + 46, tz + 26) < 24 ||
      Math.hypot(tx + 36, tz - 44) < 25 ||
      Math.hypot(tx - 44, tz - 16) < 20 ||
      (Math.abs(tx - 60) < 22 && Math.abs(tz + 35) < 28)
      ? null
      : [tx, tz];
  },
});

scatterTussocks({
  parent: worldGroup,
  seed: seed * 13,
  random: rng,
  groundAt: groundHeight,
  count: 90,
  attempts: 140,
  scaleRange: [0.85, 0.55],
  material: leafMat,
  sample: () => {
    const tx = (rng() - 0.5) * 140;
    const tz = (rng() - 0.5) * 120;
    return Math.hypot(tx, tz + 3) < 15 || Math.hypot(tx + 36, tz - 44) < 22 || (Math.abs(tx - 60) < 14 && Math.abs(tz + 35) < 14)
      ? null
      : [tx, tz];
  },
});

// Wire up Roamwright's crowd system facade.
const spaceKit = createSpaces({ id: 'world', ground: groundHeight });
const crowdSystem = createCrowdSystem({ scene: worldGroup, groundAt: groundHeight, spaceKit, camera, renderer });
const { addCrowd, herdSkins, streetBeasts, beastsAbout, alarms } = crowdSystem;

// 1. Market crowd + street dogs
const marketFolk = planTownsfolk({
  rng,
  life: {
    stand: marketStalls.map(([x, z, ry]) => ({ x: x + Math.sin(ry) * 1.15, z: z + Math.cos(ry) * 1.15, yaw: ry, k: 'sell' })),
    routes: [
      {
        pts: [
          { x: -16, z: 3, w: 3 },
          { x: 16, z: 2.5, w: 4 },
        ],
        sp: 1.15,
        carry: true,
      },
    ],
    spots: marketStalls.map(([x, z, ry]) => ({ x: x + Math.sin(ry) * 2.25, z: z + Math.cos(ry) * 2.25, yaw: ry + Math.PI })),
    doors: [
      { x: -19, z: -12 },
      { x: 19, z: -10 },
    ],
  },
  bounds: { x0: -20, spanX: 40, z0: -16, spanZ: 30 },
  avenues: [-4, 4, 10],
  crossLane: (k, u, o) => ({ x: (k - 1) * 11 + o, z: u }),
  inTown: (x, z) => Math.hypot(x, z) < 25,
  walkers: 32,
});
addCrowd(marketFolk, [0x8c4b3a, 0x4c6c7c, 0x7b6b4b, 0xa88b5a, 0x5c5b6c, 0x6a7a5a], 0, 0, 260, 'city');

// Townsfolk standing about before the stalls, each put down alone at a spot of its own: drawn together into knots of two to
// four who turn to one another and talk, the rest waiting, facing the nearest stall; and passers-by who stop a while at each
// end of their way (gatherKnots, haltPacers).
const idlers = [];
for (let i = 0; i < 16; i++) {
  const x = -13 + rng() * 26,
    z = 1 + rng() * 11;
  idlers.push(
    stander(x, z, rng() * Math.PI * 2, rng, { steady: false, size: { min: 0.92, spread: 0.14 }, role: rng() < 0.6 ? 'talk' : 'wait' }),
  );
}
for (let i = 0; i < 6; i++) {
  const x = -14 + rng() * 28,
    z = 3 + rng() * 9;
  idlers.push(pacer(x, z, x + (rng() - 0.5) * 16, z + (rng() - 0.5) * 6, 1.1 + rng() * 0.3, undefined, rng, { steady: false, phase: 40 }));
}
const nearestStall = (x, z) => {
  let best = null,
    bd = 14;
  for (const [sx, sz] of marketStalls) {
    const d = Math.hypot(sx - x, sz - z);
    if (d < bd) [best, bd] = [{ x: sx, z: sz }, d];
  }
  return best;
};
gatherKnots(idlers, seed * 31 + 7, { businessAt: nearestStall });
haltPacers(idlers, seed * 31 + 11);
addCrowd(idlers, [0x7b4a3c, 0x4e6470, 0x857150, 0x9c8458, 0x5e5a68, 0x6c7656], 0, 4, 260, 'city');
streetBeasts(marketFolk, rng, 4, 2, 0, 0, 220, 'world');

// 2. Camp crowd
const campGrid = sharedFields(createCampGrid(campOrigin));
const campWalkers = planCampWalkers(campOrigin, campGrid, rng, {
  fires: campOrigin.fires,
  seats: campOrigin.seats,
  tents: campOrigin.tents,
  walkers: 14,
  idle: 4,
  tend: true,
  cast: [],
  stations: [{ along: [-10, 10, 16, 4, Math.PI], role: 'buy', w: [8, 18] }],
});
addCrowd(campWalkers, [0x5a5248, 0x4f4a44, 0x6a3530, 0x45423c], campOrigin.x, campOrigin.z, 260, 'camp');

// 3. Grazing cattle herd and poultry flock
const cattle = Array.from({ length: 12 }, () => {
  const a = rng() * Math.PI * 2,
    r = rng() * 14;
  return grazeRound(rng, 44 + Math.cos(a) * r, 16 + Math.sin(a) * r, 0.9, 0.16);
});
addCrowd(cattle, [0xffffff, 0xe8d9c5, 0xd4be9f], 44, 16, 260, 'herd', herdSkins.herdLook('cow'));
beastsAbout('hen', [[14, 11, 6, 4]], rng, 14, 11, 160, 'world');

// A four-person team draws one implement up and down a pair of furrows.
const offsets = [
  [-0.75, 2.7],
  [0, 2.85],
  [0.75, 2.7],
  [0, -1.75],
];
const crew = offsets.map((_, i) => ({
  ax: 60,
  az: -35,
  bx: 60,
  bz: -35,
  sp: 1e-6,
  yaw: 0,
  ph: rng() * 100,
  s: 1,
  walkSpeed: 0.7,
  steady: true,
  role: i === 3 ? 'guidePlough' : 'pullPlough',
  travel: 0,
  speed: 0,
}));
const fieldRoute = { xW: 52, xE: 68, zA: -36, spacing: 2, pace: 0.7, ease: 1.4, turn: 7 };
const fieldSpot = { x: 0, z: 0, yaw: 0, T: 0 };
const ploughBuilder = new GeometryBuilder();
buildPlough(ploughBuilder, { yoke: { ahead: 2.55, height: 1.12, padSpacing: 0.75 } });
const fieldPlough = ploughBuilder.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), worldGroup);
addCrowd(crew, [0x6f6554, 0x86755e, 0x6c5b4c], 60, -35, 120, 'camp');

// 5. Dense circular gathering using press-depth far forms: front ring holds full detail up close, deep press uses the packed silhouette.
const gatheringCenter = [-36, 44];
const gathering = [];
for (let r = 6.5; r <= 18.5; r += 1.35) {
  for (let a = rng() * 0.4; a < Math.PI * 2; a += (0.85 + rng() * 0.35) / r) {
    const rr = r + (rng() - 0.5) * 0.65;
    const x = gatheringCenter[0] + Math.sin(a) * rr;
    const z = gatheringCenter[1] + Math.cos(a) * rr;
    // each stands facing the middle (stander)
    gathering.push(
      stander(x, z, Math.atan2(gatheringCenter[0] - x, gatheringCenter[1] - z) + (rng() - 0.5) * 0.4, rng, {
        size: { min: 0.96, spread: 0.14 },
      }),
    );
  }
}
markCrowdPress(gathering, {
  center: gatheringCenter,
  frontRadius: 0,
  deepRadius: 9.2,
  shadow: false,
  shadowFromRadius: 16.5,
});
addCrowd(gathering, [0x7a5c46, 0x5d4c3e, 0x8c7056, 0x664e44, 0x4f5a4a, 0x8a523c], gatheringCenter[0], gatheringCenter[1], 280, 'city');

crowdSystem.build();

const { lightDir } = createDaylightSky({
  scene,
  renderer,
  noise,
  sky: { sunDir: [0.68, 0.34, 0.65] },
  sunPosition: [62, 46, 58],
  shadowRadius: 88,
  shadowFar: 250,
  fogColor: 0xd2ddd9,
  fogDensity: 0.0022,
});

let elapsed = 0,
  frame = 0;
const updater = crowdSystem.createUpdater({
  getTime: () => elapsed,
  getFrame: () => frame,
  getLightDir: () => lightDir,
  shadowRange: 88,
  shadowFar: 250,
});

const views = {
  market: { eye: [-13, 5.4, 16.5], target: [0.5, 1.5, -4.5] },
  standing: { eye: [-3, 1.7, 19], target: [0, 1.3, 4] },
  camp: { eye: [-26, 8.5, -6], target: [-46, 1.5, -26] },
  herd: { eye: [28, 6.2, 31], target: [44, 1.4, 16] },
  field: { eye: [60, 6, -15], target: [60, 0.8, -35] },
  gathering: { eye: [-10, 9.5, 70], target: [-36, 1.6, 44] },
  overview: { eye: [8, 44, 82], target: [-6, 1, -6] },
};

const rig = createOrbitCamera({
  camera,
  canvas,
  renderer,
  scene,
  views,
  initialView: 'market',
  groundAt: groundHeight,
  minClearance: 1.2,
  minDistance: 4,
  maxDistance: 190,
  onDraw: () => {},
});

document.querySelector('#alarm').addEventListener('click', () => {
  alarms.raise(0, 0, elapsed, 22);
});

const clock = new THREE.Timer();
function draw() {
  clock.update();
  const dt = Math.min(clock.getDelta(), 0.1);
  elapsed += dt;
  frame++;
  fieldTeamAt(fieldRoute, elapsed, fieldSpot);
  fieldPlough.position.set(fieldSpot.x, groundHeight(fieldSpot.x, fieldSpot.z), fieldSpot.z);
  fieldPlough.rotation.y = fieldSpot.yaw;
  placeFieldCrew(crew, 0, offsets, fieldSpot.x, fieldSpot.z, fieldSpot.yaw, dt, 1 - Math.exp(-6 * dt), 3);
  rig.clampCamera();
  updater.updateCrowds();
  renderer.render(scene, camera);
  requestAnimationFrame(draw);
}
draw();
