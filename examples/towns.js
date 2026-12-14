import * as THREE from 'three';
import {
  createDaylightSky,
  createHouseKit,
  createHouseKitMaterials,
  createHouseKitMeshes,
  createOrbitCamera,
  createQuarterStream,
  createSettlementSwitch,
  createSkyPanorama,
  createStainMaterial,
  createStreetLamps,
  createTowns,
  createTownCompounds,
  createWallRuns,
  burnHouse,
  GeometryBuilder,
  layVillage,
  mulberry32,
  scatterTrees,
} from 'roamwright';
import { createPieceBatch, TIGHT } from 'roamwright/rendering/piece-batch.js';
import { C, TRS } from 'roamwright/geometry/primitives.js';
import { compoundLots } from 'roamwright/geometry/town-compound.js';
import { litShare } from 'roamwright/math/lit-share.js';
import { sstep } from 'roamwright/math/scalar.js';
import { createHeightfieldMesh } from 'roamwright/geometry/heightfield.js';
import { initExample } from './stage.js';
import { CANAL_QUARTER, buildCanalQuarter, canalQuarterGround } from './towns-canal.js';

const { canvas, renderer, camera, scene, worldGroup, seed, random, noise, hash, shapes } = initExample({
  fallbackSeed: 7,
  fov: 42,
});
const params = new URL(location.href).searchParams;
let night = params.has('night');

const road = {
  w: 6,
  fine: Array.from({ length: 121 }, (_, i) => [i * 3 - 180, 14 * Math.sin(i * 0.05)]),
};
const COMPOUND = { x: 160, z: -62, r: 22 }; // the round compound, south-east of the village, metres
const TERRACE = { x: -215, z: -55, r: 30 }; // the terraced camp, west of the village beyond the road's end, metres
const roadZ = x => 14 * Math.sin(((x + 180) / 3) * 0.05);
const roadNear = (x, z) => Math.min(...road.fine.map(([rx, rz]) => Math.hypot(rx - x, rz - z)));

// Keep the road corridor gently graded while surrounding meadows roll up into low hills.
function ground(x, z) {
  const fromRoad = Math.abs(z - roadZ(x));
  const valley = sstep(28, 120, fromRoad);
  const hills =
    valley * (14 * noise.fbm(x * 0.008, z * 0.008, 4, 19) + 6 * noise.ridged(x * 0.005, z * 0.005, 3, 29)) +
    0.45 * Math.sin(x * 0.015) * Math.cos(z * 0.014) * sstep(10, 45, fromRoad);
  return canalQuarterGround(x, z, hills);
}

// Rolling meadow ground with worn roadside verges.
const grassCol = new THREE.Color(0x6d7c4c),
  meadowCol = new THREE.Color(0x88915c),
  vergeCol = new THREE.Color(0xa69874),
  hillCol = new THREE.Color(0x5b6b45);
const groundMesh = createHeightfieldMesh({
  size: 1600,
  segs: 200,
  heightAt: ground,
  colorAt: (x, y, z, up, out) => {
    const grain = noise.fbm(x * 0.035, z * 0.035, 3, 5);
    const dRoad = Math.abs(z - roadZ(x));
    out.copy(grassCol).lerp(meadowCol, grain);
    out.lerp(hillCol, sstep(4, 16, y) * 0.65);
    out.lerp(vergeCol, (1 - sstep(2.5, 11, dRoad)) * 0.55);
    out.multiplyScalar(0.84 + 0.28 * noise.vnoise(x * 0.12, z * 0.12, 11));
  },
});
worldGroup.add(groundMesh);

// The road strip conforming to the ground height.
const strip = [];
road.fine.forEach(([x, z], i) => {
  const [ax, az] = road.fine[Math.max(0, i - 1)],
    [bx, bz] = road.fine[Math.min(road.fine.length - 1, i + 1)],
    l = Math.hypot(bx - ax, bz - az),
    nx = (-(bz - az) / l) * (road.w / 2),
    nz = ((bx - ax) / l) * (road.w / 2);
  strip.push(x + nx, ground(x + nx, z + nz) + 0.08, z + nz, x - nx, ground(x - nx, z - nz) + 0.08, z - nz);
});
const roadGeo = new THREE.BufferGeometry();
roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(strip, 3));
roadGeo.setIndex(road.fine.slice(1).flatMap((_, i) => [2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3]));
roadGeo.computeVertexNormals();
const roadMat = new THREE.MeshStandardMaterial({ color: 0x9b8c6e, roughness: 0.98 });
const roadMesh = new THREE.Mesh(roadGeo, roadMat);
roadMesh.receiveShadow = true;
worldGroup.add(roadMesh);

const styles = {
  cottage: {
    material: 'wall',
    storey: 2.8,
    timber: 0.55,
    shutters: 0.65,
    windowW: 0.85,
    windowH: 1.15,
    frame: 0x4a3524,
    door: 0x35241a,
    trim: 0xb9ae98,
  },
  // the terraced camp's stone houses, most with round-headed windows under stone arches
  camp: {
    material: 'stone',
    storey: 3,
    timber: 0,
    shutters: 0.3,
    windowW: 0.8,
    windowH: 1.7,
    frame: 0x3b2c20,
    door: 0x3a2618,
    trim: 0xc2b498,
    archedWindows: 0.75,
  },
};
const houseKit = createHouseKit({ shapes, styles });
const materials = createHouseKitMaterials({ roughness: 0.9 });
const glass = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, emissive: 0xffb058, emissiveIntensity: 0 });
materials.glass = glass;
materials.stain = createStainMaterial(); // soot, runoff and wear, drawn on their own layer
camera.layers.enable(1);
const far = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
const gables = new THREE.MeshStandardMaterial({ roughness: 0.95 });
const { Town } = createTowns({ shapes, farMaterial: () => far, gableMaterial: () => gables });
const PieceBatch = createPieceBatch({ renderer, camera });
const handOver = { anyFrameDrawn: () => true, countHanded: () => {}, frameFull: () => false, shareLeft: () => 8e6 };
const { Quarter, updateQuarters } = createQuarterStream({
  houseKit,
  materials,
  arriving: { value: 1 },
  PieceBatch,
  batchOptions: TIGHT,
  camera,
  ground,
  reach: { near: 190, far: { reach: 360, rise: 4, most: 700, bytes: 60e6 } },
  handOver,
});

const town = new Town(new THREE.MeshStandardMaterial({ roughness: 0.95 }), new THREE.MeshStandardMaterial({ roughness: 0.9 }));
const near = new THREE.Group();
worldGroup.add(near);
const quarter = new Quarter(town, near);
const builder = houseKit.kitNew();
const linear = hex => new THREE.Color(hex).toArray();
const walls = [0xd8c8a8, 0xc9b38e, 0xe2d6bc, 0xb9a27e],
  roofs = [0x824a36, 0x5c4a40, 0x925b3a, 0x6b4739];

layVillage({
  centre: { x: 0, z: 0, r: 140, houses: 42 },
  roads: [road],
  random: mulberry32(seed),
  crossRandom: mulberry32(seed + 1),
  yardRandom: mulberry32(seed + 2),
  ground,
  roadDistance: roadNear,
  riverDistance: () => Infinity,
  waterLevel: -10,
  town,
  quarter,
  space: null,
  addBox: () => {},
  kit: houseKit,
  builder,
  shapes,
  transform: TRS,
  color: C,
  noise: noise.vnoise,
  dress: (_i, rng) => ({
    style: 'cottage',
    col: linear(walls[(rng() * walls.length) | 0]),
    rc: linear(roofs[(rng() * roofs.length) | 0]),
    rise: 2.2 + rng() * 1.1,
  }),
  woodpile: () => {},
});
town.build(worldGroup);
town.buildFar(worldGroup);
// West of the village a terraced camp: one curved terrace of stone houses round the inside of a high ring wall, their
// blank backs on it, every door and window looking in on the open hub (town frame: v runs north, -z).
const terraceCamp = {
  id: 'terrace',
  u: TERRACE.x,
  v: -TERRACE.z,
  r: TERRACE.r,
  gate: 0,
  terrace: true,
  terraceDepth: 8.5,
  wall: 5.2,
  well: true,
  col: 0x9d927d,
};
const campRandom = mulberry32(seed + 4);
const terraceLots = compoundLots({ town: { camps: [terraceCamp], districts: [] } }, campRandom);
terraceLots.forEach((lot, i) => {
  const x = lot.u,
    z = -lot.v,
    y = Math.min(...[-1, 1].map(b => ground(x + lot.du * b * (lot.d / 2), z - lot.dv * b * (lot.d / 2)))),
    n = 2 + (i % 3 === 1 ? 1 : 0),
    h = n * 3;
  houseKit.genHouse(builder, {
    x,
    y: ground(x + lot.du * (lot.d / 2), z - lot.dv * (lot.d / 2)),
    z,
    w: lot.w,
    d: lot.d,
    h,
    n,
    rot: Math.atan2(lot.du, -lot.dv),
    form: i % 4 === 2 ? 'dome' : 'flat',
    style: 'camp',
    col: linear([0xd6cbb2, 0xcdbf9f, 0xe0d7c2][i % 3]),
    rc: linear(0x8f8775),
    seed: (campRandom() * 1e9) | 0,
    // its back on the wall and its sides against its neighbours': windows only on its face to the hub
    party: [h + 0.4, i > 0 ? h + 0.4 : 0, i < terraceLots.length - 1 ? h + 0.4 : 0],
    found: Math.max(0, ground(x, z) - y) + 0.6,
  });
});
const { kitStatic } = createHouseKitMeshes({ materials, PieceBatch });
kitStatic(builder, near);

// A hamlet fire went through, where the road runs out east of the village: some houses burned to shells, the rest standing
// scorched, soot climbing from their windows, none lit (`burnHouse`, as a town style's `burned` does it).
const ashes = houseKit.kitNew();
const hamletRandom = mulberry32(seed + 3);
for (let i = 0; i < 9; i++) {
  const x = 194 + i * 7.5 + hamletRandom() * 2,
    side = i % 2 ? 1 : -1,
    z = roadZ(x) + side * (10 + hamletRandom() * 3),
    w = 6.5 + hamletRandom() * 2,
    d = 7 + hamletRandom() * 2;
  const spec = {
    x,
    y: ground(x, z),
    z,
    w,
    d,
    h: 2.8 * (1 + (hamletRandom() < 0.4)),
    rot: side > 0 ? Math.PI : 0,
    style: 'cottage',
    form: 'gable',
    pitched: true,
    rise: 2.2 + hamletRandom() * 1.1,
    chim: i % 3 === 0,
    col: linear(walls[(hamletRandom() * walls.length) | 0]),
    rc: linear(roofs[(hamletRandom() * roofs.length) | 0]),
    seed: (hamletRandom() * 1e9) | 0,
    ruin: 1,
  };
  houseKit.genHouse(ashes, burnHouse(spec, { share: 0.45 }));
}
kitStatic(ashes, near);

// A stone-walled courtyard at the eastern end of the village, and beyond it to the south-east a self-contained round
// compound: a ring wall with its gate toward the village, an open hub and a well pool (town frame: v runs north, -z).
const stone = new GeometryBuilder();
createWallRuns({ ground }).wallRect(stone, null, 118, 22, 24, 18, 2.8, C(0xa39784), 'w', 5);
createTownCompounds().townCompounds({ stone, grey: stone, Y: (u, v) => ground(u, -v), solid: () => {} }, mulberry32(seed + 3), {
  town: { camps: [{ id: 'round', u: COMPOUND.x, v: -COMPOUND.z, r: COMPOUND.r, gate: Math.PI, well: true, col: 0xa39784 }] },
});
createTownCompounds().townCompounds({ stone, grey: stone, Y: (u, v) => ground(u, -v), solid: () => {} }, mulberry32(seed + 5), {
  town: { camps: [terraceCamp] },
});
const wallMesh = new THREE.Mesh(stone.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
wallMesh.castShadow = wallMesh.receiveShadow = true;
worldGroup.add(wallMesh);

// Navigable canal quarter (cut canals, mooring rings, lock, street & high tower bridges, tiered galleries,
// bulging old stonework) and a subsiding palace wing with an unfinished scaffolded dome and leaning tower.
const canalQuarter = buildCanalQuarter({ worldGroup, ground, houseKit, kitStatic, shapes, seed });

// Trees framing the pastures around the village.
scatterTrees({
  parent: worldGroup,
  noise,
  hash,
  seed,
  random,
  groundAt: ground,
  attempts: 150,
  maxPerSpecies: 60,
  scaleRange: [0.85, 0.65],
  sink: 0.15,
  sample: () => {
    const x = (random() - 0.5) * 340;
    const z = (random() - 0.5) * 240;
    return Math.abs(z - roadZ(x)) < 26 ||
      Math.hypot(x - 118, z - 22) < 22 ||
      Math.hypot(x - COMPOUND.x, z - COMPOUND.z) < COMPOUND.r + 4 ||
      Math.hypot(x - CANAL_QUARTER.x, z - CANAL_QUARTER.z) < 72 ||
      Math.hypot(x + 42, z - 34) < 34
      ? null
      : [x, z];
  },
});

// Street lamps along the road, lit at night.
const lightUniforms = { night: { value: night ? 1 : 0 }, time: { value: 0 }, sky: { value: new THREE.Color(0x223344) } };
const lampAt = road.fine
  .filter((_, i) => i >= 12 && i <= 108 && i % 8 === 4)
  .map(([x, z]) => ({ x, y: ground(x, z + 4.8) + 4.4, z: z + 4.8 }));
const lamps = createStreetLamps({
  lamps: lampAt,
  color: new THREE.Color(1, 0.74, 0.44),
  uniforms: lightUniforms,
  pointScale: { value: 600 },
  shapes,
  postMaterial: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }),
});
worldGroup.add(lamps.panes, lamps.mantles, lamps.posts, lamps.points);

const { update: updateSettlements } = createSettlementSwitch({
  camera,
  ground,
  rise: () => 1,
  settlements: [{ x: 0, z: 0, range: 460, town, near: [near] }],
});

const {
  sky: daySky,
  sun,
  hemi,
} = createDaylightSky({
  scene,
  renderer,
  noise,
  sky: { sunDir: [-0.72, 0.28, 0.63] },
  sunPosition: [-95, 56, 72],
  shadowRadius: 150,
  shadowFar: 420,
  fogColor: 0xd0dcd8,
  fogDensity: 0.0014,
});
const nightSky = createSkyPanorama(noise, {
  zenith: [0.04, 0.07, 0.15],
  horizon: [0.1, 0.14, 0.24],
  ground: [0.06, 0.08, 0.12],
  cloudColor: [0.16, 0.2, 0.3],
  sunGlow: [0.42, 0.52, 0.78],
  sunDir: [-0.5, 0.42, -0.75],
  cloudCover: 0.6,
  stars: 0.85,
});

const hourBtn = document.querySelector('#hour');
function applyHour() {
  lightUniforms.night.value = night ? 1 : 0;
  glass.emissiveIntensity = night ? 1.8 * litShare(1, 21 / 24) : 0;
  scene.background = night ? nightSky : daySky;
  scene.fog.color.setHex(night ? 0x11192a : 0xd2ddd9);
  scene.fog.density = night ? 0.0018 : 0.0013;
  hemi.color.setHex(night ? 0x3a4d74 : 0xe3eef8);
  hemi.groundColor.setHex(night ? 0x1a1e24 : 0x6c6750);
  hemi.intensity = night ? 0.42 : 1.25;
  sun.color.setHex(night ? 0x8ea6dc : 0xffe0b5);
  sun.intensity = night ? 0.45 : 2.65;
  roadMat.color.setHex(night ? 0x454038 : 0x9b8c6e);
  hourBtn.setAttribute('aria-pressed', String(night));
  hourBtn.textContent = night ? 'Day' : 'Night';
}
hourBtn.addEventListener('click', () => {
  night = !night;
  applyHour();
});
applyHour();

const views = {
  street: { eye: [-54, 17, 44], target: [8, 3.5, 2] },
  approach: { eye: [-185, 54, 130], target: [0, 4, 0] },
  yard: { eye: [86, 15, 54], target: [118, 3, 22] },
  compound: { eye: [118, 26, -18], target: [160, 2, -62] },
  terrace: { eye: [-190, 30, -44], target: [-224, 4, -58] },
  burned: { eye: [184, 10, 26], target: [216, 3, 4] },
  ...canalQuarter.views,
};
const requestedView = params.get('view');

const flyBtn = document.querySelector('#fly');
let flying = false,
  flyStart = 0;
const flyFrom = new THREE.Vector3(-280, 75, 190),
  flyTo = new THREE.Vector3(-54, 17, 44);

const rig = createOrbitCamera({
  camera,
  canvas,
  renderer,
  scene,
  views,
  initialView: Object.hasOwn(views, requestedView) ? requestedView : 'street',
  groundAt: ground,
  minClearance: 2,
  minDistance: 8,
  maxDistance: 420,
  far: 2400,
  onDraw: () => {},
});

flyBtn.addEventListener('click', () => {
  flying = !flying;
  flyStart = performance.now();
  flyBtn.setAttribute('aria-pressed', String(flying));
  flyBtn.textContent = flying ? 'Stop flight' : 'Fly in';
});
rig.controls.addEventListener('start', () => {
  if (flying) {
    flying = false;
    flyBtn.setAttribute('aria-pressed', 'false');
    flyBtn.textContent = 'Fly in';
  }
});

// Stream the opening village immediately so the first rendered frame shows finished houses with shadows.
for (let i = 0; i < 8; i++) {
  updateSettlements();
  updateQuarters();
}
near.traverse(obj => {
  if (obj.isMesh) {
    obj.castShadow = true;
    obj.receiveShadow = true;
  }
});

function frame(ms) {
  if (flying) {
    const t = Math.min(1, (ms - flyStart) / 12000);
    const eased = sstep(0, 1, t);
    camera.position.lerpVectors(flyFrom, flyTo, eased);
    rig.controls.target.set(8, 3.5, 2);
    rig.controls.update();
    if (t >= 1) {
      flying = false;
      flyBtn.setAttribute('aria-pressed', 'false');
      flyBtn.textContent = 'Fly in';
    }
  }
  lightUniforms.time.value = ms / 1000;
  updateSettlements();
  updateQuarters();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
