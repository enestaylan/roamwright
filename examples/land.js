import * as THREE from 'three';
import {
  createDaylightSky,
  createDitchedGround,
  createEarthworks,
  createLand,
  createLandBake,
  createLandMaterial,
  createLandWaters,
  createMoundFaces,
  createNoise,
  createOrbitCamera,
  createRaggedPatches,
  createRenderContext,
  createSimpleWater,
  createTownGround,
  landEdgeGrid,
  mountainGround,
  mulberry32,
} from 'roamwright';
import { erodeHeightfield } from 'roamwright/geometry/erosion.js';
import { createClearings, createRainRule } from 'roamwright/geometry/land-clearings.js';
import { createSandRidges } from 'roamwright/geometry/land-dunes.js';
import { landEdgeArrays } from 'roamwright/geometry/land-edge.js';
import { terrainChunks } from 'roamwright/geometry/terrain-chunks.js';
import { createPieceBatch } from 'roamwright/rendering/piece-batch.js';
import { townFrame, townMask } from 'roamwright/geometry/land-town-ground.js';
import { SRGB2LIN } from 'roamwright/math/color.js';
import { spacedCurve } from 'roamwright/math/curve.js';
import { createHash } from 'roamwright/math/random.js';
import { lerp, sstep } from 'roamwright/math/scalar.js';
import { nextFrame } from 'roamwright/runtime/frame-yield.js';
import { partsGeometry } from 'roamwright/geometry/foliage.js';
import { createPlantTints } from 'roamwright/geometry/plant-tints.js';
import { createTrees } from 'roamwright/geometry/plant-trees.js';
import { buildGorge } from './land-gorge.js';
import { buildLandFeatures } from './land-features.js';
import { leafCardCutout } from 'roamwright/rendering/leaf-card-texture.js';
import { readSeed } from './stage.js';

const seed = readSeed(7);
const noise = createNoise(seed);
const { fbm, ridged, vnoise } = noise;
const hash2 = createHash(seed);
const SEA = 0,
  SIZE = 1536,
  STRIDE = 257,
  SHORE_Z = 430;
const land = {
  mounds: [
    { kind: 'tel', x: 260, z: -170, r: 95, h: 17, cliff: 0.6 },
    { kind: 'barrow', x: -90, z: 150, r: 32, h: 7 },
  ],
  hollows: [{ x: -400, z: -330, rx: 115, rz: 95, floor: 4, benches: 3, bench: 6, inner: 0.4 }],
  roads: [
    {
      pts: [
        [-700, 40],
        [-300, 70],
        [150, 30],
        [700, 60],
      ],
      w: 7,
      bank: 1.7,
      ditch: 1.1,
      dyke: 0.9,
    },
  ],
  rivers: [
    {
      pts: [
        [90, -760],
        [40, -420],
        [120, -120],
        [80, 200],
        [130, 520],
      ],
      level: [34, SEA],
      width: 18,
      depth: 1.8,
    },
    // a river run deep in a chasm through the eastern hills to the sea, under the road's great arch
    {
      pts: [
        [690, -720],
        [615, -430],
        [580, -160],
        [560, 60],
        [590, 260],
        [565, 540],
      ],
      level: [16, SEA],
      width: 16,
      depth: 4,
      gorge: { rim: 20, walls: 7, shoulder: 220 },
    },
  ],
  lakes: [{ id: 'mere', x: -470, z: -40, rx: 110, rz: 80, level: 13, depth: 4 }],
  // the last of the winter's snow, lying late in the northern hills: drifts with ragged, melting edges
  snow: [
    { x: -180, z: -610, rx: 130, rz: 70 },
    { x: 330, z: -580, rx: 95, rz: 60 },
    { x: -40, z: -690, rx: 55, rz: 35 },
  ],
  ford: { x: 110, z: 33 },
  town: {
    id: 'port',
    x: -230,
    z: SHORE_Z - 8,
    plan: { yaw: 0, half: 110, depth: 150, quayHalf: 80, quay: 1.7, rise: 5, gates: [{ side: 'back', u: 0 }], keep: {} },
  },
};
const TONE = {
  grass: [112, 126, 74],
  dry: [158, 146, 102],
  rock: [124, 114, 100],
  sand: [210, 192, 146],
  bed: [88, 114, 108],
  paved: [150, 142, 128],
  turf: [122, 132, 82],
  debris: [172, 146, 112],
  quarry: [194, 186, 164],
  town: [176, 160, 132],
};

const site = {
  wet: 0,
  silt: 0,
  mud: 0,
  water: SEA,
  toSea: 0,
  riverWater: -Infinity,
  paved: 0,
  track: 0,
  yard: 0,
  chalk: 0,
  relief: 0,
  shore: 0,
  riverD: Infinity,
  sand: 0,
  town: 0,
};
const earthworks = createEarthworks({ fbm, vnoise }),
  ditched = createDitchedGround({ earthworks }),
  faces = createMoundFaces({ vnoise, hash2, earthworks }),
  waters = createLandWaters({ vnoise, site }),
  towns = createTownGround({ fbm, vnoise, site }),
  ridges = createSandRidges({ fbm }),
  rainWears = createRainRule({ clearings: createClearings() }),
  frames = [townFrame({ ...land.town, water: SEA })];

const plain = d => (d < 0 ? Math.max(d * 0.05, -14) : 1.6 * sstep(0, 40, d) + 11 * sstep(30, 480, d));
function natural(x, z) {
  const town = townMask(frames, x, z),
    d = SHORE_Z - z + (1 - town) * 70 * (fbm(x * 0.0021, z * 0.0021, 3, 1) - 0.5),
    settled = sstep(0, 280, Math.min(x + SIZE / 2, SIZE / 2 - x, z + SIZE / 2, SIZE / 2 - z)),
    hills =
      d > 0
        ? settled *
          (72 * sstep(360, 980, d) * ridged(x * 0.004, z * 0.004, 4, 2) + 10 * sstep(60, 500, d) * (fbm(x * 0.008, z * 0.008, 3, 3) - 0.4))
        : 0;
  site.shore = d;
  site.relief = hills;
  site.sand = sstep(-260, -520, x) * sstep(20, 200, d) * sstep(420, 260, d);
  site.town = town;
  return plain(d) + hills + ridges(x, z, site.sand) * 0.5;
}
function heightAt(x, z) {
  let h = earthworks.heightAt(x, z, natural(x, z));
  site.paved = site.track = site.yard = site.chalk = 0;
  h = waters.carve(x, z, h);
  site.riverD = waters.bankDistance(x, z, 300);
  for (const f of frames) h = towns.groundAt(f, x, z, h);
  return h;
}
const mix = (rgb, tone, t) => rgb.forEach((c, i) => (rgb[i] = lerp(c, tone[i], t)));
// Late snow on the land's drifts: no snow line on hills this low, only the drifts' own snow, thinning and dirty at their edges.
const lateSnow = createRaggedPatches({ patches: land.snow, noise: vnoise, seed: 17 }),
  LATE_SNOW = { snowStart: 1e6, snowFull: 1e6 + 100, snow: [228, 232, 234], ice: [222, 228, 232] },
  drift = { cover: 0, melt: 0 };
function bakePoint(s, k, x, z) {
  const h = (s.heights[k] = heightAt(x, z)),
    { work } = earthworks,
    rgb = [...TONE.grass],
    edge = Math.min(x - s.x0, s.x0 + SIZE - x, z - s.z0, s.z0 + SIZE - z);
  mix(rgb, TONE.dry, sstep(0.35, 0.7, fbm(x * 0.006, z * 0.006, 3, 4)) * 0.72);
  mix(rgb, TONE.sand, Math.max(site.sand, sstep(30, 4, Math.abs(site.shore))));
  mix(rgb, TONE.turf, work.turf);
  mix(rgb, TONE.debris, Math.max(work.tel * 0.6, work.bare * 0.8));
  mix(rgb, TONE.quarry, work.cut);
  mix(rgb, TONE.town, Math.max(sstep(0.5, 0.9, site.town), site.track * 0.7) * 0.8);
  mix(rgb, TONE.paved, Math.max(work.paved, site.paved));
  if (lateSnow(x, z, drift).cover > 0) mountainGround(rgb, LATE_SNOW, h, 0, vnoise(x * 0.05, z * 0.05, 9), drift.cover, drift.melt);
  mix(rgb, TONE.bed, sstep(site.water + 0.3, site.water - 1.5, h));
  const shade = 0.9 + 0.2 * vnoise(x * 0.11, z * 0.11, 5);
  for (let c = 0; c < 3; c++) s.colors[k * 3 + c] = rgb[c] * shade;
  const kept = Math.max(site.sand, site.town, site.wet, work.paved, work.turf, work.tel, work.cut, work.ditch);
  s.rain[k] = rainWears(x, z, h, site, edge, kept);
}

// The land's ground: its sheet baked from the shape above (bakePoint), once the earthworks and waters it is cut by are laid out,
// and bare rock where its finished slope is steep.
const ground = createLand({
  point: bakePoint,
  prepare: () => {
    earthworks.layOut(land, natural);
    waters.layOut({ rivers: land.rivers, lakes: land.lakes, sea: SEA, fordOf: () => land.ford });
  },
  slope: (s, k, dx, dz) => {
    const bare = sstep(0.45, 0.8, Math.hypot(dx, dz)) * (s.heights[k] > SEA ? 1 : 0);
    for (let c = 0; c < 3; c++) s.colors[k * 3 + c] = lerp(s.colors[k * 3 + c], TONE.rock[c], bare);
  },
});
const { sheet } = ground;
ground.layOut({
  frame: {
    x0: -SIZE / 2,
    z0: -SIZE / 2,
    spacing: SIZE / (STRIDE - 1),
    stride: STRIDE,
    cells: 32,
    channels: { colors: [Uint8Array, 3], rain: [Float32Array, 1] },
  },
  horizonAngles: false, // its ground is lit without the low sun's horizon shadows
});
// A page that is not shown (a tab opened in the background, a preview captured before it is displayed) draws no frames, and a
// wait on a frame alone holds the bake for ever: nextFrame also comes back on a timer, so the land is ready by its first frame.
const bake = createLandBake({ pool: { pooled: () => false }, yieldFrame: nextFrame });
await bake.rows('rows', {}, STRIDE, ground.rowArrays(sheet), (j0, j1) => ground.bakeRows(sheet, j0, j1));
await bake.stage('erode', {}, () =>
  erodeHeightfield(sheet.heights, STRIDE, sheet.rain, mulberry32(seed), {
    drops: 30000,
    lifetime: 40,
    inertia: 0.1,
    capacityFactor: 0.3,
    minCapacity: 0.006,
    erosionRate: 0.5,
    depositRate: 0.4,
    evaporation: 0.025,
    gravity: 0.6,
    radius: 1.8,
    maxChange: 6,
  }),
);
ground.bakeNormals();
ditched.layOver(sheet);
sheet.sunkAt = k => ditched.sunkAt(k); // the mesh is drawn lower under the finer ground beside the banked road
faces.adopt(faces.layFaces(faces.cliffMounds(), sheet));

const canvas = document.querySelector('canvas');
const { renderer, camera, scene, worldGroup } = createRenderContext(canvas, { fov: 40, far: 12000 });
function meshOf({ position, normal, color, index }, material, cast = true) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  if (normal) g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  if (color) g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.setIndex(Array.isArray(index) ? index : new THREE.BufferAttribute(index, 1));
  if (!normal) g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, material);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  worldGroup.add(mesh);
  return mesh;
}
// The ground in chunks of the sheet, every one at its finest level from wherever the orbit camera looks: a land this small is
// drawn whole at full resolution. Its material lays one layer of this land's own into the standard shader: the sea keeps the
// beach's foot dark and glossy, in a strip at the water's edge.
const groundMaterial = createLandMaterial({
  parameters: { vertexColors: true, roughness: 0.94 },
  uniforms: [{ uSea: { value: SEA } }],
  vertex: {
    common: '#include <common>\nvarying float vLandY;',
    begin_vertex: '#include <begin_vertex>\nvLandY = (modelMatrix * vec4(position, 1.0)).y;',
  },
  fragment: {
    common: '#include <common>\nvarying float vLandY;\nuniform float uSea;',
    color_fragment:
      '#include <color_fragment>\nfloat wetFoot = smoothstep(uSea - 1.5, uSea, vLandY) * (1.0 - smoothstep(uSea + 0.15, uSea + 0.9, vLandY));\ndiffuseColor.rgb *= 1.0 - 0.28 * wetFoot;',
    roughnessmap_fragment: '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.4, wetFoot);',
  },
  cacheKey: 'example-land-ground',
});
const PieceBatch = createPieceBatch({ renderer, camera });
const WHOLE = [Infinity, Infinity, Infinity]; // metres within which a chunk is drawn at its finest level: everywhere
terrainChunks(worldGroup, sheet, groundMaterial, {
  camera,
  createBatch: material => {
    const batch = new PieceBatch(material);
    batch.castShadow = batch.receiveShadow = true;
    return batch;
  },
  distances: WHOLE,
  initialPosition: { x: 0, y: 0, z: 0 },
});

const tint = tone =>
  new THREE.MeshStandardMaterial({
    color: new THREE.Color().setRGB(tone[0] / 255, tone[1] / 255, tone[2] / 255, THREE.SRGBColorSpace),
    roughness: 0.95,
  });
for (const { near } of ditched.strips()) meshOf(near, tint(TONE.turf), false);
for (const face of faces.faces) meshOf(face.arrays, tint(TONE.debris), true);

// Color the land extension from the same coastal/grass palette so the seam vanishes naturally.
const sampleSheet = (x, z) => {
  const i = Math.max(0, Math.min(STRIDE - 1, Math.round((x - sheet.x0) / sheet.spacing)));
  const j = Math.max(0, Math.min(STRIDE - 1, Math.round((z - sheet.z0) / sheet.spacing)));
  return sheet.heights[j * STRIDE + i];
};
const edge = landEdgeGrid({ sheet, heightAt: sampleSheet, sea: SEA }),
  inside = v => v >= edge.first && v < edge.last;
const extArrays = landEdgeArrays(
  edge,
  k => edge.height[k] || 0,
  (i, j) => !(inside(i) && inside(j)),
);
const extColor = new Float32Array(extArrays.position.length);
for (let i = 0; i < extArrays.position.length; i += 3) {
  const ex = extArrays.position[i],
    ey = extArrays.position[i + 1],
    ez = extArrays.position[i + 2];
  const rgb = [...TONE.grass];
  mix(rgb, TONE.dry, sstep(0.35, 0.7, fbm(ex * 0.006, ez * 0.006, 3, 4)) * 0.72);
  mix(rgb, TONE.sand, sstep(30, 4, Math.abs(SHORE_Z - ez)) * 0.9);
  mix(rgb, TONE.bed, sstep(SEA + 0.3, SEA - 1.5, ey));
  for (let c = 0; c < 3; c++) extColor[i + c] = SRGB2LIN[Math.round(Math.max(0, Math.min(255, rgb[c])))];
}
meshOf({ ...extArrays, color: extColor }, groundMaterial, false);

// Shimmering sea, upland lake, and river ribbon stopping cleanly at the sea mouth.
const { mesh: seaMesh, timeUniform: waterTime } = createSimpleWater({
  width: SIZE * 7,
  depth: SIZE * 7,
  segs: 120,
  level: SEA,
  depthAt: (x, z) => Math.max(0, SEA - sampleSheet(x, z)),
  shallowColor: 0x629b9a,
  deepColor: 0x225667,
  opacity: 0.9,
});
worldGroup.add(seaMesh);

const riverWaterMat = new THREE.MeshStandardMaterial({
  color: 0x357482,
  roughness: 0.22,
  metalness: 0.08,
  transparent: true,
  opacity: 0.88,
});
for (const lake of land.lakes) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(lake.rx * 2.5, lake.rz * 2.5).rotateX(-Math.PI / 2), riverWaterMat);
  m.position.set(lake.x, lake.level, lake.z);
  m.receiveShadow = true;
  worldGroup.add(m);
}
const blackWaterMat = new THREE.MeshStandardMaterial({
  color: 0x14191b,
  roughness: 0.12,
  metalness: 0.1,
  transparent: true,
  opacity: 0.94,
});
for (const river of waters.channels) {
  const position = [],
    index = [];
  const pts = river.line.filter(([, z]) => z <= SHORE_Z + 40);
  pts.forEach(([x, z], i) => {
    const [nx, nz] = pts[Math.min(i + 1, pts.length - 1)],
      [px, pz] = pts[Math.max(i - 1, 0)],
      length = Math.max(1e-4, Math.hypot(nx - px, nz - pz)),
      half = river.width * 0.52,
      y = Math.max(river.level(Math.min(1, i / Math.max(1, river.mouthT * (river.n - 1)))), SEA + 0.06) + 0.05;
    position.push(
      x - ((nz - pz) / length) * half,
      y,
      z + ((nx - px) / length) * half,
      x + ((nz - pz) / length) * half,
      y,
      z - ((nx - px) / length) * half,
    );
    if (i) index.push(2 * i - 2, 2 * i, 2 * i - 1, 2 * i - 1, 2 * i, 2 * i + 1);
  });
  meshOf({ position: Float32Array.from(position), index }, river.gorge ? blackWaterMat : riverWaterMat, false);
}

// Sparse groves of conifers on the inland slopes and along the riverbanks to convey the 1.5 km scale.
const tints = createPlantTints({ vnoise, hash: hash2 });
const treeKit = createTrees({ hash: hash2, ...tints, seed });
const treeGeo = partsGeometry(treeKit.conifer().near);
const treeMat = leafCardCutout(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide }));
const trees = new THREE.InstancedMesh(treeGeo, treeMat, 220);
trees.castShadow = trees.receiveShadow = true;
const dummy = new THREE.Object3D();
const rng = mulberry32(seed * 29);
let tc = 0;
for (let i = 0; i < 650 && tc < 220; i++) {
  const tx = (rng() - 0.5) * (SIZE - 180),
    tz = (rng() - 0.5) * (SIZE - 180);
  if (tz > SHORE_Z - 45) continue;
  const ty = sampleSheet(tx, tz);
  if (ty < 3 || ty > 42) continue;
  if (Math.hypot(tx - 260, tz + 170) < 105 || Math.hypot(tx + 400, tz + 330) < 120 || Math.hypot(tx + 470, tz + 40) < 115) continue;
  if (tx > 152 && tx < 236 && tz > 50 && tz < 130) continue; // keep the drystone field enclosure clear of trees
  if (Math.abs(tz - 50) < 28) continue;
  dummy.position.set(tx, ty - 0.2, tz);
  dummy.rotation.set(0, rng() * Math.PI * 2, 0);
  dummy.scale.setScalar(1.3 + rng() * 1.1);
  dummy.updateMatrix();
  trees.setMatrixAt(tc++, dummy.matrix);
}
trees.count = tc;
trees.instanceMatrix.needsUpdate = true;
worldGroup.add(trees);

// Exact triangle height on the baked heightfield so roads, stream stones and drystone walls sit flush on slopes.
const groundExact = (x, z) => {
  const gx = Math.max(0, Math.min(STRIDE - 1.001, (x - sheet.x0) / sheet.spacing));
  const gz = Math.max(0, Math.min(STRIDE - 1.001, (z - sheet.z0) / sheet.spacing));
  const i = Math.floor(gx),
    j = Math.floor(gz),
    fx = gx - i,
    fz = gz - j,
    k = j * STRIDE + i;
  const h00 = sheet.heights[k],
    h10 = sheet.heights[k + 1],
    h01 = sheet.heights[k + STRIDE],
    h11 = sheet.heights[k + STRIDE + 1];
  return fx + fz <= 1 ? h00 + (h10 - h00) * fx + (h01 - h00) * fz : h11 + (h01 - h11) * (1 - fx) + (h10 - h11) * (1 - fz);
};

const gorge = buildGorge({
  worldGroup,
  waters,
  channel: waters.channels[1],
  road: spacedCurve(land.roads[0].pts, 2),
  groundExact,
  seed,
});
const features = buildLandFeatures({
  worldGroup,
  camera,
  land,
  waters,
  groundExact,
  roadGround: gorge.roadGround,
  sea: SEA,
  shoreZ: SHORE_Z,
  tones: TONE,
  seed,
  fbm,
  vnoise,
});

createDaylightSky({
  scene,
  renderer,
  noise,
  sky: { sunDir: [-0.72, 0.28, 0.63] },
  sunPosition: [-460, 240, 360],
  shadowRadius: 680,
  shadowFar: 1850,
  normalBias: 0.45,
  staticShadows: true,
  fogColor: 0xd0dcd9,
  fogDensity: 0.00042,
});

const status = document.querySelector('#status');
status.textContent = `${STRIDE} × ${STRIDE} points (${sheet.spacing} m step): coast, eroded hills, river springhead and stoned banks, mere, draped earth road, drystone enclosure with haystacks and stone pile, cliff-faced tel, quarry, port pad, and an iced river deep in a gorge under a stone arch.`;

const views = {
  coast: { eye: [365, 138, 440], target: [35, 8, -35] },
  farmstead: { eye: [215, 17, 124], target: [190, 9, 88] },
  ford: { eye: [228, 36, 152], target: [148, 8, 56] },
  quarry: { eye: [-180, 125, -45], target: [-420, 14, -220] },
  port: { eye: [-55, 78, 560], target: [-230, 5, 360] },
  gorge: { eye: [612, 46, 128], target: [548, 14, 12] },
  square: { eye: [-1155, 72, -835], target: [-1280, 22, -980] },
};

const rig = createOrbitCamera({
  camera,
  canvas,
  renderer,
  scene,
  views,
  initialView: views[new URL(location.href).searchParams.get('view')] ? new URL(location.href).searchParams.get('view') : 'coast',
  groundAt: sampleSheet,
  minClearance: 6,
  minDistance: 35,
  maxDistance: 1500,
  far: 12000,
  onDraw: () => {},
});

const place = name => new URL(location.href).searchParams.get(name)?.split(',').map(Number);
if (place('eye')) camera.position.set(...place('eye'));
if (place('at')) rig.controls.target.set(...place('at'));
rig.controls.update();

const clock = new THREE.Timer();
const draw = () => {
  rig.clampCamera();
  renderer.render(scene, camera);
};
draw(); // the land is on its canvas before the first frame comes, as it is on the pages the orbit camera draws itself
renderer.setAnimationLoop(() => {
  clock.update();
  const elapsed = clock.getElapsed();
  waterTime.value = elapsed;
  features.update(elapsed);
  draw();
});
