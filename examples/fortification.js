import * as THREE from 'three';
import {
  buildPoleScaffold,
  buildPortalGateway,
  CITY_WALL,
  createCityFortification,
  createDaylightSky,
  createHouseKit,
  createHouseKitMaterials,
  createHouseKitMeshes,
  createOrbitCamera,
  createRoadCanal,
  createSeawall,
  createSimpleWater,
  createSpaces,
  mulberry32,
  scatterTrees,
  stainTowerFaces,
  stainWallFaces,
  stainWallNearPoints,
  TOWN_HOUSE_METRICS,
} from 'roamwright';
import { townFrame } from 'roamwright/geometry/land-town-ground.js';
import { C } from 'roamwright/geometry/primitives.js';
import { sstep } from 'roamwright/math/scalar.js';
import { createHeightfieldMesh } from 'roamwright/geometry/heightfield.js';
import { initExample } from './stage.js';

const { canvas, renderer, camera, scene, worldGroup, seed, noise, hash, shapes } = initExample({
  fallbackSeed: 11,
  fov: 41,
});
const params = new URL(location.href).searchParams;
const style = ['great', 'round', 'square', 'faced'].includes(params.get('style')) ? params.get('style') : 'great';
const styleInput = document.querySelector('#style-input');
if (styleInput) styleInput.value = style;

for (const btn of document.querySelectorAll('[data-style]')) {
  btn.setAttribute('aria-pressed', String(btn.dataset.style === style));
  btn.addEventListener('click', () => {
    const url = new URL(location.href);
    url.searchParams.set('style', btn.dataset.style);
    url.searchParams.set('seed', String(seed));
    location.href = url.toString();
  });
}

const styles = {
  stone: {
    material: 'wall',
    storey: 3.1,
    timber: 0.15,
    shutters: 0.4,
    windowW: 0.85,
    windowH: 1.3,
    frame: 0x4b3b2c,
    door: 0x35261a,
    trim: 0xc8bba2,
  },
};
const houseKit = createHouseKit({ shapes, styles });

// In 'great' style the fortress overlooks a sheltered harbour (z > 90 dips below sea level);
// inland styles sit on a low ridge ringed by dry Mediterranean hills.
const coastal = style === 'great';
const SEA = -2.2;
function ground(x, z) {
  const inFootprint = Math.max(Math.abs(x) / 118, Math.abs(z) / 96);
  const gentle = 0.75 * Math.sin(x * 0.014 + seed * 0.3) * Math.cos(z * 0.013);
  if (coastal && z > 84) {
    const drop = sstep(84, 128, z) * 6.5;
    return gentle * (1 - sstep(84, 110, z)) - drop;
  }
  const surround = sstep(1.05, 2.4, inFootprint);
  const hills =
    surround *
    (22 * noise.fbm(x * 0.0045, z * 0.0045, 4, 13) + 12 * noise.ridged(x * 0.0032, z * 0.0032, 3, 27)) *
    (coastal ? 1 - sstep(20, 95, z) : 1);
  return gentle + hills;
}

const { addBox } = createSpaces({ ground });
const fort = createCityFortification({ ground, addBox, shapes, houseKit });

const plan = {
  yaw: 0,
  half: 108,
  depth: 176,
  // 'faced': a stone core faced in fired brick, square towers and arched gates
  wall: { round: 0xc0966b, faced: 0xa8735a }[style] ?? 0xc0b49c,
  round: style === 'round' || style === 'faced',
  squareTowers: style === 'faced',
  facing: style === 'faced' ? { core: 0xc4bcaa } : undefined,
  wallWalk: coastal,
  inland: !coastal,
  gates: [
    { side: 'back', u: 0, great: coastal },
    { side: 'left', v: 92 },
    { side: 'right', v: 92 },
    ...(!coastal ? [{ side: 'front', u: 0, ajar: true }] : []),
  ],
};

const frame = townFrame({ id: 'walled-town', plan, x: 0, z: 88, water: SEA });
const decks = [];
const space = { id: 'walled-town', decks, grid: new Map(), ground };
const K = fort.cityKit(space, frame);
const rng = mulberry32(seed);

fort.cityWalls(K, rng);
fort.courtWall(K, 0, 94, 68, 56, 8.5, C(plan.wall), 3);

// Weather the sunlit north-east curtain and a crenellated watchtower behind it with vertex-coloured stain skins.
const wallCol = C(plan.wall);
const sootCol = [0, 0, 0];
const streakCol = C(0xeeeadf);
const weatherU = 62;
const weatherV = 154;
const towerW = 10 * TOWN_HOUSE_METRICS.towerShare;
const towerH = 4 * TOWN_HOUSE_METRICS.storey + TOWN_HOUSE_METRICS.towerLift;
const towerY = K.Y(weatherU, weatherV);
K.stone.box(weatherU, towerY - 1, -weatherV, towerW, towerH + 1, towerW, C(plan.wall, 0.04, rng));
K.stone.box(weatherU, towerY + towerH - 0.5, -weatherV, towerW + 0.65, 0.55, towerW + 0.65, C(plan.wall, 0.06, rng));
// Crenellations and slit openings on the watchtower so its silhouette reads cleanly beside the ramparts.
for (const side of [-1, 1]) {
  for (let m = -towerW / 2 + 0.8; m <= towerW / 2 - 0.8; m += 2.1) {
    K.stone.box(weatherU + m, towerY + towerH + 0.05, -(weatherV + side * (towerW / 2 - 0.3)), 1.1, 1.0, 0.55, wallCol);
    K.stone.box(weatherU + side * (towerW / 2 - 0.3), towerY + towerH + 0.05, -(weatherV + m), 0.55, 1.0, 1.1, wallCol);
  }
  K.stone.box(weatherU + side * 1.8, towerY + towerH - 4.2, -(weatherV + towerW / 2 + 0.02), 0.36, 1.5, 0.14, C(0x23201c));
}
stainTowerFaces(K.stone, rng, weatherU, weatherV, towerY + towerH - TOWN_HOUSE_METRICS.towerCorbels, towerW, wallCol, streakCol, {
  count: [3, 5],
  dark: 0.08,
});
// Match the outer face of the active wall style (great walls are 4.6 m thick and 11.5 m high; city walls use CITY_WALL).
const wallT = coastal ? 4.6 : CITY_WALL.thickness;
const wallH = coastal ? 11.5 : CITY_WALL.height;
const wallOuterV = plan.depth + wallT / 2;
const wallInnerV = plan.depth - wallT / 2;
const weatheredFaces = [
  [18, wallOuterV, 1, 0, 0, 1, plan.half - 24],
  [18, wallInnerV, 1, 0, 0, -1, plan.half - 24],
];
stainWallFaces(K.stone, rng, K.Y, wallCol, sootCol, weatheredFaces, {
  step: 6,
  odds: 0.72,
  width: [3.6, 8.2],
  height: [3.6, wallH - 1.2],
  skin: { off: 0.05, dark: 0.16 },
  foot: { faces: weatheredFaces, step: 6, height: [2.4, 3.8], skin: { off: 0.04, sides: false, dark: 0.14 } },
});
stainWallNearPoints(
  K.stone,
  rng,
  K.Y,
  [{ a: [-plan.half, plan.depth], b: [plan.half, plan.depth] }],
  [{ u: weatherU, v: weatherV }],
  wallCol,
  streakCol,
  { wallHeight: wallH, wallThickness: wallT, reach: 28, odds: 0.75, off: 0.06, dark: 0.1, skip: u => Math.abs(u) < 16 },
);
// Mason's pole scaffold erected against the weathered north-east outer face for repair work.
buildPoleScaffold(K.wood, {
  axis: 'x',
  x: 42,
  z: -(wallOuterV + 1.15),
  length: 11,
  depth: 2.1,
  bays: 4,
  baseAt: (u, negV) => K.Y(u, -negV) - 0.15,
  poleHeight: wallH - 0.6,
  poleSpread: 1.2,
  levels: 3,
  deckSpacing: 3.1,
  random: mulberry32(seed + 91),
  shapes,
});
if (coastal) fort.quayGate(K, 0, 10, ground(...frame.world(0, 10)));
// On the coast, a straight mole runs out from the shore and turns across the harbour's mouth, a beacon at its head.
if (coastal)
  createSeawall({ shapes }).moleRun(
    K,
    rng,
    SEA,
    {
      pts: [
        [72, -6],
        [88, -60],
        [22, -92],
      ],
      top: 4.2,
    },
    C(plan.wall),
  );
// Inland, a canal runs beside the road out of the front gate, a field track crossing it on a culvert.
const ROAD = [
  [0, -8],
  [0, -70],
  [-36, -150],
];
if (!coastal) createRoadCanal().roadCanal(K, { pts: ROAD, offset: 8, crossings: [40] });

// Monumental recessed pointed-arch portal carved in weathered masonry facing the inner court.
const [px, pz] = frame.world(0, 116);
houseKit.kitAt(
  K.kit,
  px,
  ground(px, pz),
  pz,
  0,
  false,
  kit =>
    buildPortalGateway(kit, 0, C(style === 'round' ? 0xc2a179 : 0xb8ad97), C(0xd6cab2), C(0x747c74), C(0x4c3a2a), {
      archRing: houseKit.archRing,
      box: shapes.box,
    }),
  rng,
);

const stoneMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.91 });
const woodMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
const wallMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93 });
for (const [builder, mat] of [
  [K.stone, stoneMat],
  [K.grey, stoneMat],
  [K.rock, stoneMat],
  [K.wood, woodMat],
  [K.kit.stone, stoneMat],
  [K.kit.wall, wallMat],
  [K.kit.wood, woodMat],
]) {
  if (!builder.count) continue;
  const mesh = new THREE.Mesh(builder.build(), mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  worldGroup.add(mesh);
}
const poolMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12 });
for (const order of K.orders) if (order.mat === 'pool') worldGroup.add(new THREE.Mesh(order.mesh.build(), poolMat));

// Fill the town wards flanking the inner citadel so the fortress feels inhabited and scaled.
const linear = hex => new THREE.Color(hex).toArray();
const wallTones = style === 'round' ? [0xd6b892, 0xc9a67d, 0xe0c8a4] : [0xdad0ba, 0xcabca0, 0xe3dac6];
const roofTones = [0x91563c, 0x774c3a, 0xa26849, 0x69594b];
const houseSpecs = [];
const wards = [
  [-68, -42],
  [-52, -40],
  [-72, -16],
  [-54, -10],
  [-66, 20],
  [-50, 32],
  [68, -42],
  [52, -38],
  [72, -14],
  [56, -8],
  [66, 22],
  [50, 34],
  [-24, 52],
  [26, 52],
  [-28, -58],
  [28, -58],
];
wards.forEach(([hx, hz], i) => {
  const forms = ['flat', 'dome', 'hip', 'courtyard', 'gable'];
  const form = forms[(i + Math.abs(seed)) % forms.length];
  houseSpecs.push({
    x: hx + (rng() - 0.5) * 4,
    y: ground(hx, hz) - 0.3,
    z: hz + (rng() - 0.5) * 4,
    w: 9 + rng() * 3.5,
    d: 8 + rng() * 3,
    h: 5.5 + rng() * 3.5,
    n: 2,
    rot: ((i % 4) * Math.PI) / 2 + (rng() - 0.5) * 0.12,
    rise: 2.2,
    form,
    style: 'stone',
    col: linear(wallTones[i % wallTones.length]),
    rc: linear(roofTones[i % roofTones.length]),
    brick: linear(0xa37758),
    party: [0, 0, 0],
    seed: seed * 41 + i,
    ...(form === 'courtyard' ? { court: [4, 3.5] } : {}),
  });
});
createHouseKitMeshes({ materials: createHouseKitMaterials({ roughness: 0.92 }) }).kitMeshes(
  houseKit.housesFromSpecs(houseSpecs).kits,
  worldGroup,
);

// Rolling warm coastal/Mediterranean terrain.
const earthCol = new THREE.Color(0xbca881),
  sageCol = new THREE.Color(0x888f64),
  plazaCol = new THREE.Color(0xcabca0),
  rockCol = new THREE.Color(0x8c8172),
  sandCol = new THREE.Color(0xd5c49b);
const terrain = createHeightfieldMesh({
  size: 1600,
  segs: 180,
  heightAt: ground,
  colorAt: (x, y, z, up, out) => {
    const g = noise.fbm(x * 0.015, z * 0.015, 3, 7);
    const inTown = (1 - sstep(96, 114, Math.abs(x))) * (1 - sstep(78, 92, Math.abs(z)));
    out.copy(earthCol).lerp(sageCol, g * 0.72);
    out.lerp(rockCol, 1 - sstep(0.65, 0.9, up));
    out.lerp(plazaCol, inTown * 0.75);
    if (coastal) out.lerp(sandCol, sstep(72, 92, z) * 0.8);
    out.multiplyScalar(0.86 + 0.24 * noise.vnoise(x * 0.08, z * 0.08, 17));
  },
});
worldGroup.add(terrain);

let waterTick = null;
if (coastal) {
  // Wide sea sheet extending well into the coastal haze so the horizon fades seamlessly into the sky.
  const { mesh, timeUniform } = createSimpleWater({
    width: 4800,
    depth: 3600,
    segs: 112,
    level: SEA,
    depthAt: (x, z) => Math.max(0, SEA - ground(x, z + 1850)),
    shallowColor: 0x6ea39e,
    deepColor: 0x24586a,
    opacity: 0.94,
  });
  mesh.position.z = 1850;
  worldGroup.add(mesh);
  waterTick = timeUniform;
}

// Sparse cypress/cedar trees dotting the slopes outside the walls.
scatterTrees({
  parent: worldGroup,
  noise,
  hash,
  seed,
  random: rng,
  groundAt: ground,
  attempts: 120,
  maxPerSpecies: 65,
  species: ['cedar'],
  scaleRange: [0.85, 0.6],
  sink: 0.15,
  sample: () => {
    const angle = rng() * Math.PI * 2;
    const dist = 128 + rng() * 140;
    const tx = Math.cos(angle) * dist;
    const tz = Math.sin(angle) * dist;
    return coastal && tz > 76 ? null : [tx, tz];
  },
});

createDaylightSky({
  scene,
  renderer,
  noise,
  sky: {
    zenith: [0.25, 0.48, 0.72],
    horizon: [0.86, 0.85, 0.79],
    sunGlow: [1.0, 0.86, 0.6],
    sunDir: [0.7, 0.34, -0.62],
  },
  sunPosition: [145, 78, -110],
  sunColor: 0xffe4bc,
  sunIntensity: 2.75,
  shadowRadius: 175,
  shadowFar: 460,
  normalBias: 0.08,
  staticShadows: !coastal,
  fogColor: 0xdad8cc,
  fogDensity: coastal ? 0.00145 : 0.00095,
});

const views = {
  ramparts: { eye: [164, 64, -154], target: [-4, 10, -2] },
  gatehouse: { eye: [42, 22, -138], target: [0, 12, -88] },
  citadel: { eye: [36, 20, -68], target: [0, 8, -22] },
  canal: { eye: [46, 16, 150], target: [-4, 6, 104] },
  mole: { eye: [-60, 40, 250], target: [50, 0, 150] },
  weathered: { eye: [86, 17, -124], target: [54, 8, -88] },
};

const rig = createOrbitCamera({
  camera,
  canvas,
  renderer,
  scene,
  views,
  initialView: views[params.get('view')] ? params.get('view') : 'ramparts',
  groundAt: ground,
  minClearance: 2.5,
  minDistance: 16,
  maxDistance: 460,
  far: 4800,
  onDraw: waterTick ? () => {} : null,
});

if (waterTick) {
  const timer = new THREE.Timer();
  function animate() {
    timer.update();
    waterTick.value = timer.getElapsed();
    rig.clampCamera();
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
}
