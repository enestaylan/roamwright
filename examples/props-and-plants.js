import { montaneTree } from 'roamwright/geometry/montane-woods.js';
import * as THREE from 'three';
import {
  buildTimberScaffold,
  createDaylightSky,
  createHouseKit,
  createHouseKitMaterials,
  createHouseKitMeshes,
  createNoise,
  createOrbitCamera,
  createRenderContext,
  createScaffoldFall,
  createSimpleWater,
  createUnitShapes,
  GeometryBuilder,
  mulberry32,
} from 'roamwright';
import { createHash } from 'roamwright/math/random.js';
import { sstep } from 'roamwright/math/scalar.js';
import { C, TRS } from 'roamwright/geometry/primitives.js';
import { partsGeometry } from 'roamwright/geometry/foliage.js';
import { createProps } from 'roamwright/geometry/props.js';
import { createPlantTints } from 'roamwright/geometry/plant-tints.js';
import { createShrubs } from 'roamwright/geometry/plant-shrub.js';
import { createTrees } from 'roamwright/geometry/plant-trees.js';
import { palmParts } from 'roamwright/geometry/plant-palm.js';
import { geometryOf } from 'roamwright/geometry/builder.js';
import { PLAIN_GRASS, tussockGeometry } from 'roamwright/geometry/plant-tussock.js';
import { createReeds } from 'roamwright/rendering/plant-reeds.js';
import { createHeightfieldMesh } from 'roamwright/geometry/heightfield.js';
import { leafCardCutout } from 'roamwright/rendering/leaf-card-texture.js';
import { readSeed } from './stage.js';
import { buildHandPropTable } from './props-and-plants-table.js';

const canvas = document.querySelector('canvas');
const { renderer, camera, scene, worldGroup } = createRenderContext(canvas, { fov: 40 });
const seed = readSeed(42);
const random = mulberry32(seed);
const noise = createNoise(seed);
const { fbm, vnoise } = noise;
const hash = createHash(seed);
const shapes = createUnitShapes(fbm);
const houseKit = createHouseKit({ shapes });

// Gently rolling meadow with a natural pond basin on the eastern side and low hills behind.
const POND = { x: 21, z: 4, r: 9.5 };
const WATER_Y = -0.35;
function ground(x, z) {
  const pondDist = Math.hypot((x - POND.x) * 0.9, (z - POND.z) * 1.15);
  const basin = (1 - sstep(POND.r * 0.45, POND.r * 1.45, pondDist)) * -1.45;
  const dist = Math.hypot(x * 0.8, z * 1.1);
  const hills = sstep(26, 105, dist) * (12 * fbm(x * 0.012, z * 0.012, 4, 17) + 4 * noise.ridged(x * 0.008, z * 0.008, 3, 7));
  const swell = 0.35 * Math.sin(x * 0.045) * Math.cos(z * 0.04) * sstep(14, 34, dist);
  return basin + hills + swell;
}

const grassCol = new THREE.Color(0x6d7d4a),
  meadowCol = new THREE.Color(0x88925b),
  pathCol = new THREE.Color(0xb1a07a),
  mudCol = new THREE.Color(0x6c654d);
const terrain = createHeightfieldMesh({
  size: 420,
  segs: 160,
  heightAt: ground,
  colorAt: (x, y, z, up, out) => {
    const g = fbm(x * 0.045, z * 0.045, 3, 11);
    const inCamp = 1 - sstep(11, 20, Math.hypot(x + 8, z - 3));
    const nearPond = 1 - sstep(POND.r * 0.75, POND.r * 1.3, Math.hypot((x - POND.x) * 0.9, (z - POND.z) * 1.15));
    out.copy(grassCol).lerp(meadowCol, g);
    out.lerp(pathCol, inCamp * 0.65);
    out.lerp(mudCol, nearPond * 0.75);
    out.multiplyScalar(0.86 + 0.24 * vnoise(x * 0.14, z * 0.14, 29));
  },
});
worldGroup.add(terrain);

// Shimmering pond filling the eastern basin.
const { mesh: pondMesh, timeUniform: waterTime } = createSimpleWater({
  width: 28,
  depth: 24,
  segs: 40,
  level: WATER_Y,
  depthAt: (x, z) => Math.max(0, WATER_Y - ground(x + POND.x, z + POND.z)),
  shallowColor: 0x6fa194,
  deepColor: 0x2c5c63,
  opacity: 0.9,
});
pondMesh.position.set(POND.x, WATER_Y, POND.z);
worldGroup.add(pondMesh);

// Rocks along the pond bank and hillsides.
const rocks = new GeometryBuilder();
for (let i = 0; i < 36; i++) {
  const a = (i / 36) * Math.PI * 2 + random() * 0.3;
  const r = POND.r * (0.85 + random() * 0.45);
  const rx = POND.x + Math.cos(a) * r,
    rz = POND.z + Math.sin(a) * r * 0.85;
  const s = 0.35 + random() * 0.75;
  rocks.add(shapes.rock, C(0x888479, 0.16, random), TRS(rx, ground(rx, rz) - 0.05, rz, s * 1.3, s * 0.8, s, random() * Math.PI));
}
const rockMesh = rocks.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, flatShading: true }), worldGroup);
rockMesh.castShadow = rockMesh.receiveShadow = true;

// Foreground camp and trade clearing props, grouped naturally instead of a bare line.
const horse = (B, x, y, z, yaw, colour) => B.wood.box(x, y + 1, z, 0.5, 1.3, 1.9, colour, yaw);
const props = createProps({ houseKit, shapes, vnoise, hash, horse });
const kit = houseKit.kitNew();
const placements = [
  [-15, -3, 0.35, (B, R) => props.propPavilion(B, R, 9)],
  [-21, 5, 0.7, (B, R) => props.propTent(B, R, C(0xb8ab8c, 0.1, R))],
  [-6.5, -2.5, 0.12, props.propStall],
  [-1.5, -0.5, -0.35, props.propCrates],
  [2.5, 4.5, 0.45, props.propCart],
  [-9.5, 6.5, -0.25, props.propWagon],
  [4.5, -2, 0.1, props.propWell],
  [-12, 2, 0.4, (B, R) => props.propWoodpile(B, R)],
  [-3.5, 3.5, 0.2, (B, R) => props.propBrazier(B, R)],
  [11.5, -8.5, -0.4, (B, R) => props.houseTomb(B, R, 0, 0, 0, 1, 0)],
];
for (const [x, z, yaw, build] of placements) {
  houseKit.kitAt(kit, x, ground(x, z), z, yaw, false, build, random);
}
const { kitStatic } = createHouseKitMeshes({ materials: createHouseKitMaterials({ doubleSide: true, roughness: 0.9 }) });
kitStatic(kit, worldGroup);

const TIP_SECONDS = 1.15;
const scaffoldX = 1.2,
  scaffoldZ = 9.5,
  scaffoldBuilder = new GeometryBuilder(),
  { toe, restAngle } = buildTimberScaffold(scaffoldBuilder, { random: mulberry32(seed + 13), shapes }),
  scaffoldPivot = new THREE.Group(),
  scaffold = new THREE.Mesh(scaffoldBuilder.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.91 })),
  tip = createScaffoldFall(restAngle, TIP_SECONDS);
scaffoldPivot.position.set(scaffoldX, ground(scaffoldX, scaffoldZ + toe), scaffoldZ + toe);
scaffold.position.z = -toe;
scaffold.castShadow = scaffold.receiveShadow = true;
scaffoldPivot.add(scaffold);
worldGroup.add(scaffoldPivot);

// Harvest sheaves and a haycock beside the wagon.
const straw = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
const stook = (draw, x, z) => {
  const builder = new GeometryBuilder();
  draw(builder);
  const mesh = builder.mesh(straw, worldGroup);
  mesh.position.set(x, ground(x, z), z);
};
for (let i = 0; i < 6; i++) {
  const sx = -16.5 + (i % 3) * 1.45,
    sz = 9.5 + Math.floor(i / 3) * 1.45;
  stook(
    builder => props.sheaf(builder, random, C(0xcdb97c, 0.12, random), C(0xc29a45, 0.13, random), random() * 6.28, random(), false),
    sx,
    sz,
  );
}
stook(builder => props.haycock(builder, false), -20.5, 11);
const propTable = buildHandPropTable({ worldGroup, ground, shapes });

const tints = createPlantTints({ vnoise, hash });
const trees = createTrees({ hash, ...tints, seed });
const { shrubParts } = createShrubs({ hash, ...tints });
const leafy = leafCardCutout(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, side: THREE.DoubleSide }));
const plant = (built, x, z, scale = 1) => {
  const mesh = new THREE.Mesh(partsGeometry(built.near), leafy);
  mesh.position.set(x, ground(x, z) - 0.08, z);
  mesh.scale.setScalar(scale);
  mesh.rotation.y = random() * Math.PI * 2;
  mesh.castShadow = mesh.receiveShadow = true;
  worldGroup.add(mesh);
};
// The plant kit's trees arcing behind the clearing and beside the pond, each kind in its variants (a second and a third tree of
// the kind, from its own seed and form), as a wood draws them.
const uplandTree = (kind, variant) => montaneTree(kind, variant, { ...tints, seed });
const grove = [
  [uplandTree('redwood', 1), -32, -39, 0.95],
  [uplandTree('birch', 0), -15, -12, 1.0],
  [trees.conifer(), -24, -14, 1.1],
  [trees.conifer(1), -31, -22, 1.0],
  [trees.conifer(2), -17, -25, 1.05],
  [trees.broadleaf(), -11, -15, 1.05],
  [trees.broadleaf(1), -4, -27, 1.0],
  [trees.broadleaf(2), -22, -31, 0.95],
  [trees.cedar(0), 2, -16, 0.88],
  [trees.cedar(1), -28, -30, 0.92],
  [trees.cedar(2), 9, -27, 0.9],
  [trees.acacia(), 16, -13, 1.0],
  [trees.acacia(1), 8, -10, 0.96],
  [trees.acacia(2), 37, 23, 1.02],
  [trees.thornTree(), 27, -6, 1.0],
  [trees.thornTree(1), 36, -4, 1.0],
  [trees.thornTree(2), 23, -12, 0.98],
  [trees.burntTree(), 29, 12, 1.05],
  [trees.burntTree(1), 36, 15, 1.05],
  [trees.burntTree(2), 31, 22, 1.0],
  [trees.broadleaf(), 13, 16, 0.92],
  [trees.conifer(), -4, -22, 1.2],
  [trees.cedar(0), -20, -21, 0.95],
];
for (const [parts, x, z, scale] of grove) plant(parts, x, z, scale);

// Date palms on the pond's western bank, each grown from its own stream: a lean, a head of fronds and a cluster of dates its own.
const PALMS = [
  [8.2, 6.5, 1.0],
  [8.8, 1.0, 0.86],
  [10.2, -4.0, 0.95],
  [12.8, -6.4, 0.8],
  [7.0, 11.2, 0.9],
];
PALMS.forEach(([x, z, scale], i) => {
  const palm = new THREE.Mesh(geometryOf(palmParts(mulberry32(seed * 29 + i))), leafy);
  palm.position.set(x, ground(x, z) - 0.05, z);
  palm.scale.setScalar(scale);
  palm.rotation.y = random() * Math.PI * 2;
  palm.castShadow = palm.receiveShadow = true;
  worldGroup.add(palm);
});

// Shrubs and grass tussocks across the meadow and pond banks.
const shrub = {
  stems: 6,
  lengths: [0.42, 0.72],
  leans: [0.6, 1.15],
  root: 0.04,
  wood: 3,
  leaf: 0.13,
  leaves: 5,
  splay: 0.95,
  cluster: 2,
  crown: 9,
  heart: 2,
  bark: 0x7b6d59,
  greens: [0x6e7a4a, 0x5f6a42, 0x7a8256],
  dead: 0,
  stalks: 0,
  far: 5,
};
for (let i = 0; i < 20; i++) {
  const sx = (random() - 0.5) * 66,
    sz = -20 + random() * 38;
  if (Math.hypot(sx + 6, sz - 2) < 9 || Math.hypot(sx - POND.x, sz - POND.z) < POND.r * 0.8) continue;
  plant(shrubParts(shrub, mulberry32(seed + i)), sx, sz, 1.2 + random() * 0.9);
}

const tuftGeo = tussockGeometry(mulberry32(seed * 7), false, PLAIN_GRASS);
const tufts = new THREE.InstancedMesh(tuftGeo, leafy, 110);
const dummy = new THREE.Object3D();
let tc = 0;
for (let i = 0; i < 160 && tc < 110; i++) {
  const tx = (random() - 0.5) * 76,
    tz = -22 + random() * 44;
  if (Math.hypot(tx - POND.x, tz - POND.z) < POND.r * 0.85) continue;
  dummy.position.set(tx, ground(tx, tz), tz);
  dummy.rotation.set(0, random() * Math.PI * 2, 0);
  dummy.scale.setScalar(0.85 + random() * 0.6);
  dummy.updateMatrix();
  tufts.setMatrixAt(tc++, dummy.matrix);
}
tufts.count = tc;
tufts.instanceMatrix.needsUpdate = true;
worldGroup.add(tufts);

// Animated wind-swaying reed beds ringing the shallow pond margin.
const uTime = new THREE.Uniform(0);
const uWind = new THREE.Uniform(new THREE.Vector3(1.1, 0, 0.5));
const { reedModels, meshReedBeds } = createReeds({ uTime, uWind });
const bed = [];
for (let i = 0; i < 65; i++) {
  const a = (i / 65) * Math.PI * 2 + random() * 0.25;
  const r = POND.r * (0.72 + random() * 0.28);
  const rx = POND.x + Math.cos(a) * r,
    rz = POND.z + Math.sin(a) * r * 0.86;
  bed.push([rx, Math.max(WATER_Y - 0.25, ground(rx, rz)), rz, 0.85 + random() * 0.55, random() * 6.28, 0.8 + random() * 0.2]);
}
meshReedBeds(worldGroup, [bed], reedModels(mulberry32(seed)));

createDaylightSky({
  scene,
  renderer,
  noise,
  sky: { sunDir: [-0.72, 0.34, 0.6] },
  sunPosition: [-52, 34, 44],
  shadowRadius: 48,
  shadowFar: 170,
  staticShadows: true,
  fogColor: 0xd3ddd7,
  fogDensity: 0.0024,
});

const scaffoldClose = { eye: [5.3, 2.35, 13.5], target: [scaffoldX, 0.95, scaffoldZ + 0.55] },
  scaffoldWide = { eye: [4, 2.8, 17.8], target: [scaffoldX, 0.95, scaffoldZ + 1.6] };
const views = {
  clearing: { eye: [-2, 13, 37], target: [-1, 2.5, -2.5] },
  camp: { eye: [-18, 6.2, 16], target: [-8, 2.0, -1] },
  grove: { eye: [24, 10, 28], target: [18, 2.4, -1] },
  palms: { eye: [-4.5, 2.4, 9.5], target: [9.5, 5.0, 1.5] },
  scaffold: scaffoldClose,
  props: propTable.view,
};

const initialView = new URLSearchParams(location.search).get('view');
const rig = createOrbitCamera({
  camera,
  canvas,
  renderer,
  scene,
  views,
  initialView: Object.hasOwn(views, initialView) ? initialView : 'clearing',
  groundAt: ground,
  minClearance: 1.2,
  minDistance: 3.5,
  maxDistance: 130,
  onDraw: () => {},
});

const clock = new THREE.Timer();
const tipButton = document.querySelector('#tip-scaffold');
let tippedAt = null,
  tipped = false;
tipButton.addEventListener('click', () => {
  // The same view button follows the scaffold, with room ahead of the ladder for the whole fall.
  views.scaffold = tipped ? scaffoldClose : scaffoldWide;
  rig.selectView('scaffold');
  if (tipped) {
    scaffoldPivot.rotation.x = 0;
    renderer.shadowMap.needsUpdate = true;
    tipButton.textContent = 'Tip scaffold';
  } else {
    tippedAt = clock.getElapsed();
    tipButton.disabled = true;
  }
  tipped = !tipped;
});

function animate() {
  clock.update();
  const t = clock.getElapsed();
  if (tippedAt !== null) {
    scaffoldPivot.rotation.x = tip(t - tippedAt);
    renderer.shadowMap.needsUpdate = true;
    if (t - tippedAt >= TIP_SECONDS) {
      tippedAt = null;
      tipButton.disabled = false;
      tipButton.textContent = 'Reset scaffold';
    }
  }
  uTime.value = t;
  waterTime.value = t;
  rig.clampCamera();
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
animate();
