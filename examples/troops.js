import * as THREE from 'three';
import {
  createCrowdSystem,
  createDaylightSky,
  createHouseKit,
  createHouseKitMaterials,
  createHouseKitMeshes,
  createOrbitCamera,
  createRoadTrafficRenderer,
  createSpaces,
  createTroopDirector,
  createTroopMounts,
  createTroopStandards,
  scatterTrees,
  scatterTussocks,
} from 'roamwright';
import { createHeightfieldMesh } from 'roamwright/geometry/heightfield.js';
import { createProps } from 'roamwright/geometry/props.js';
import { sstep } from 'roamwright/math/scalar.js';
import { createVehicleTrains } from 'roamwright/rendering/vehicle-train.js';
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
  fallbackSeed: 42,
  fov: 38,
});

// Gentle sunlit meadow plain ringed by rolling highland ridges so formations read clearly.
function groundHeight(x, z) {
  const r = Math.hypot(x, z);
  const rim = sstep(46, 150, r);
  const ridge = rim * (14 * noise.fbm(x * 0.0085, z * 0.0085, 4, 29) + 5 * noise.ridged(x * 0.006, z * 0.006, 3, 17));
  return 0.22 * Math.sin(x * 0.035 + seed * 0.1) * Math.cos(z * 0.03) + ridge;
}

const meadowCol = new THREE.Color(0x7c8652),
  dryGrassCol = new THREE.Color(0x9a8f63),
  trackCol = new THREE.Color(0xa69473);
const terrain = createHeightfieldMesh({
  size: 420,
  segs: 136,
  heightAt: groundHeight,
  colorAt: (x, y, z, up, out) => {
    const f = noise.fbm(x * 0.038, z * 0.038, 3, 11);
    const onTrack = 1 - sstep(4.5, 11, Math.abs(z + 17));
    out.copy(meadowCol).lerp(dryGrassCol, f);
    out.lerp(trackCol, onTrack * 0.65);
    out.multiplyScalar(0.88 + 0.22 * noise.vnoise(x * 0.15, z * 0.15, 7));
  },
});
worldGroup.add(terrain);

// Trees and tussocks framing the distant ridge while keeping the parade plain clear.
const { material: leafMat } = scatterTrees({
  parent: worldGroup,
  noise,
  hash,
  seed,
  random: rng,
  groundAt: groundHeight,
  attempts: 150,
  maxPerSpecies: 48,
  species: ['broadleaf', 'conifer'],
  scaleRange: [0.85, 0.65],
  sink: 0.15,
  sample: () => {
    const angle = rng() * Math.PI * 2;
    const dist = 42 + rng() * 95;
    const tx = Math.cos(angle) * dist;
    const tz = Math.sin(angle) * dist;
    return Math.abs(tz + 17) < 12 ? null : [tx, tz];
  },
});

scatterTussocks({
  parent: worldGroup,
  seed: seed * 17,
  random: rng,
  groundAt: groundHeight,
  count: 85,
  attempts: 130,
  scaleRange: [0.8, 0.55],
  material: leafMat,
  sample: () => {
    const tx = (rng() - 0.5) * 120;
    const tz = (rng() - 0.5) * 100;
    return Math.hypot(tx, tz) < 22 ? null : [tx, tz];
  },
});

// Kits for standards, supply wagons, and crowd batches.
const houseKit = createHouseKit({ shapes });
const props = createProps({ houseKit, shapes, vnoise: noise.vnoise, hash, horse: () => {} });
const kitMeshes = createHouseKitMeshes({ materials: createHouseKitMaterials({ doubleSide: true }) });
const { makeVehicles } = createVehicleTrains({
  kitNew: houseKit.kitNew,
  kitAt: houseKit.kitAt,
  kitInstanced: kitMeshes.kitInstanced,
  propCart: props.propCart,
  propWagon: props.propWagon,
  propWheel: props.propWheel,
});

const { lightDir } = createDaylightSky({
  scene,
  renderer,
  noise,
  sky: { sunDir: [0.64, 0.36, 0.68] },
  sunPosition: [58, 48, 62],
  shadowRadius: 72,
  shadowFar: 220,
  fogColor: 0xd4dfd9,
  fogDensity: 0.002,
});

const spaceKit = createSpaces({ id: 'plain', ground: groundHeight });
const crowdSystem = createCrowdSystem({ scene: worldGroup, groundAt: groundHeight, spaceKit, camera, renderer });

let elapsed = 0;
let frame = 0;
const updater = crowdSystem.createUpdater({
  getTime: () => elapsed,
  getFrame: () => frame,
  getLightDir: () => lightDir,
  shadowRange: 72,
  shadowFar: 220,
});

const STANDARDS = {
  crimson: [0x762626, 0xd9c28c],
  cobalt: [0x26486c, 0xd8d2c0],
};

// Each body's standard, carried by its troops on the field: none on the rampart or over the heaped dead.
const banneredOf = (id, troop) => (troop?.spec.lift || troop?.spec.heap ? null : STANDARDS[id] || null);
const troopMounts = createTroopMounts({ camera, makeVehicles });
const troopStandards = createTroopStandards({
  kitNew: houseKit.kitNew,
  kitAt: houseKit.kitAt,
  kitInstanced: kitMeshes.kitInstanced,
  propStandard: props.propStandard,
  getFrame: () => frame,
  standardOf: banneredOf,
});

const director = createTroopDirector({
  seed,
  camera,
  getTime: () => elapsed,
  addCrowd: (list, tones, cx, cz, near, kind, _bodyId, spaceId) => crowdSystem.addCrowd(list, tones, cx, cz, near, kind, null, spaceId),
  standardOf: banneredOf,
  makeMounts: troopMounts.makeMounts,
  makeHerd: troopMounts.makeHerd,
  makeWagons: troopMounts.makeWagons,
  makeStandards: troopStandards.makeStandards,
});

const plainSpace = { id: 'plain', group: worldGroup, ground: groundHeight };
const convoySystem = createRoadTrafficRenderer({
  entries: [['supply_road', 'merchant']],
  specs: {
    merchant: {
      pace: 0.95,
      members: [
        ['rider', 6.5, 0.8],
        ['cart', 0, 1.0],
        ['walker', 3.1, 2.1],
      ],
    },
  },
  roads: [
    {
      id: 'supply_road',
      pts: [
        [-120, -28],
        [120, -28],
      ],
    },
  ],
  ground: groundHeight,
  group: worldGroup,
  spaceId: 'plain',
  camera,
  random: rng,
  tones: [0x8a6a48, 0x6a5a44, 0x7a6a4a],
  addCrowd: (list, tones, cx, cz, near, kind, _beasts, spaceId) => crowdSystem.addCrowd(list, tones, cx, cz, near, kind, null, spaceId),
  loadAssets: () => ({
    makeMounts: troopMounts.makeMounts,
    makeHerd: troopMounts.makeHerd,
    orderBeasts: troopMounts.orderBeasts,
    makeVehicles,
  }),
});
// A stretch of rampart for the raised archers: its walk stands RAMPART.height above the meadow.
const RAMPART = { x: -14, z: 16, height: 3.2 };
{
  const base = groundHeight(RAMPART.x, RAMPART.z);
  const rampart = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, RAMPART.height + 1, 12), // its length across the archers' facing
    new THREE.MeshStandardMaterial({ color: 0x8c8474, roughness: 0.95 }),
  );
  rampart.position.set(RAMPART.x, base + RAMPART.height - (RAMPART.height + 1) / 2, RAMPART.z);
  worldGroup.add(rampart);
}

const tickHost = director.raiseHost(
  plainSpace,
  'field',
  [
    {
      originX: 0,
      originZ: 0,
      troops: {
        crimsonFoot: {
          body: 'crimson',
          kind: 'trooper',
          tones: [0x762626, 0x622222, 0x5c362c],
          n: 36,
          wide: 9,
          gap: [1.15, 1.3],
          loose: 0.22,
          at: [-9, 0],
          face: [20, 0],
        },
        crimsonBows: {
          body: 'crimson',
          kind: 'guard',
          tones: [0x6e3a2c, 0x583226],
          n: 16,
          wide: 8,
          gap: [1.2, 1.3],
          loose: 0.25,
          at: [-17, 1],
          face: [20, 1],
        },
        cobaltFoot: {
          body: 'cobalt',
          kind: 'raider',
          tones: [0x2a4a6e, 0x38587a, 0x4b5b6b],
          n: 36,
          wide: 9,
          gap: [1.15, 1.3],
          loose: 0.28,
          at: [8, -1],
          face: [-20, -1],
        },
        cobaltLancers: {
          body: 'cobalt',
          kind: 'plain',
          tones: [0x2a4a6e, 0x3b5878, 0x606c7a],
          n: 9,
          wide: 3,
          gap: [2.2, 3.0],
          loose: 0.2,
          mounted: true,
          lance: true,
          at: [7.5, 8.5],
          face: [-20, 6],
        },
        // archers raised whole by their lift onto the rampart's walk, shooting from it
        rampartBows: {
          body: 'crimson',
          kind: 'guard',
          tones: [0x6e3a2c, 0x583226],
          n: 9,
          wide: 9,
          gap: [1.1, 1.2],
          loose: 0.1,
          lift: RAMPART.height,
          at: [RAMPART.x, RAMPART.z],
          face: [RAMPART.x + 20, RAMPART.z],
        },
        // the dead of an earlier fight heaped into a mound by their heap, highest at its middle
        heapedDead: {
          body: 'cobalt',
          kind: 'raider',
          tones: [0x2a4a6e, 0x38587a, 0x4b5b6b],
          n: 30,
          wide: 6,
          gap: [0.75, 0.7],
          loose: 0.5,
          heap: 1.6,
          down: true,
          turn: 3,
          at: [5, 17],
          face: [5, 40],
        },
        wagons: {
          beast: 'wagon',
          tones: [0x8a6a4a, 0xa89878, 0x5a4636],
          n: 2,
          wide: 1,
          gap: [4.5, 11],
          loose: 0.08,
          at: [-2, -16],
          face: [40, -16],
        },
        herd: {
          beast: 'cattle',
          tones: [0x8a6a4a, 0xa89878, 0x5a4636, 0xc8b89a],
          n: 10,
          wide: 5,
          gap: [1.8, 2.2],
          loose: 0.4,
          at: [11, -16],
          face: [40, -16],
        },
      },
    },
  ],
  400,
);

crowdSystem.build();

const views = {
  line: { eye: [-1, 7.6, 28], target: [0.5, 1.9, -1] },
  cavalry: { eye: [-2, 4.6, 19], target: [7, 1.8, 8] },
  train: { eye: [-16, 5.8, -3], target: [-1, 1.6, -16] },
  overview: { eye: [0, 38, 56], target: [0, 1, -2] },
  raised: { eye: [-4, 7.5, 42], target: [-4, 2.0, 15] },
};

const rig = createOrbitCamera({
  camera,
  canvas,
  renderer,
  scene,
  views,
  initialView: 'line',
  groundAt: groundHeight,
  minClearance: 1.2,
  minDistance: 6,
  maxDistance: 170,
  onDraw: () => {},
});

const anchor = { x: 0, z: 0 };
const fireCue = (verb, targets, ...args) => director.cue('field', [elapsed, 'cue', 'field', verb, targets, ...args], anchor);

document.querySelector('#march').addEventListener('click', () => {
  fireCue('go', 'crimsonFoot', -5, 0, 5, 20, 0);
  fireCue('go', 'cobaltFoot', 5, 0, 5, -20, 0);
  fireCue('go', 'cobaltLancers', 4, 8, 4.5, -20, 4);
  fireCue('go', 'wagons', 8, -17, 10, 40, -17);
  fireCue('go', 'herd', 24, -18, 10, 40, -18);
});
document.querySelector('#fight').addEventListener('click', () => {
  fireCue('fight', ['crimsonFoot', 'cobaltFoot', 'cobaltLancers'], 1.25);
});
document.querySelector('#fall').addEventListener('click', () => {
  fireCue('fall', ['crimsonFoot', 'cobaltFoot'], 0.35, 3);
});
document.querySelector('#reset').addEventListener('click', () => {
  director.resetAll();
});

// Start with a brief opening advance so the first frames show active ranks, lancers, and rolling wagons.
fireCue('go', 'crimsonFoot', -5, 0, 6, 20, 0);
fireCue('go', 'cobaltFoot', 5, -1, 6, -20, -1);
fireCue('go', 'cobaltLancers', 3.5, 7.5, 6, -20, 5);
fireCue('go', 'wagons', 4, -16, 12, 40, -16);
fireCue('go', 'herd', 17, -16, 12, 40, -16);

const clock = new THREE.Timer();
function draw() {
  clock.update();
  const dt = Math.min(clock.getDelta(), 0.1);
  elapsed += dt;
  frame++;
  rig.clampCamera();
  tickHost(dt);
  convoySystem?.tick(dt);
  updater.updateCrowds();
  renderer.render(scene, camera);
  requestAnimationFrame(draw);
}
draw();
