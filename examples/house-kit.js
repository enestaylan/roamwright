import * as THREE from 'three';
import {
  createDaylightSky,
  createHouseKit,
  createHouseKitMaterials,
  createHouseKitMeshes,
  createOrbitCamera,
  scatterTrees,
} from 'roamwright';
import { sstep } from 'roamwright/math/scalar.js';
import { createProps } from 'roamwright/geometry/props.js';
import { createHeightfieldMesh } from 'roamwright/geometry/heightfield.js';
import { initExample } from './stage.js';

const { canvas, renderer, camera, scene, worldGroup, seed, random, noise, hash, shapes } = initExample({
  fallbackSeed: 42,
  fov: 40,
});

const styles = {
  town: {
    material: 'wall',
    storey: 3,
    timber: 0.65,
    jetty: 0.5,
    shutters: 0.65,
    shops: 0.5,
    balconies: 0.25,
    windowW: 0.9,
    windowH: 1.4,
    frame: 0x4a3524,
    door: 0x35241a,
    trim: 0xb9ae98,
  },
  stone: {
    material: 'stone',
    storey: 3.3,
    timber: 0,
    jetty: 0,
    shutters: 0.4,
    shops: 0,
    balconies: 0.5,
    windowW: 1,
    windowH: 1.8,
    frame: 0xd9d2c0,
    door: 0x3a2618,
    trim: 0xcfc6b0,
    rich: true,
  },
};
const houseKit = createHouseKit({ shapes, styles });

// Flat cobbled plaza at the centre, rising smoothly into green hills behind the street.
function ground(x, z) {
  const d = Math.hypot(x * 0.7, z * 1.15);
  const rim = sstep(34, 115, d);
  return rim * (14 * noise.fbm(x * 0.012, z * 0.012, 4, 21) + 5 * noise.ridged(x * 0.008, z * 0.008, 3, 7));
}

const grassCol = new THREE.Color(0x6f7f4e),
  meadowCol = new THREE.Color(0x88935c),
  cobbleCol = new THREE.Color(0xb7aa91),
  laneEdge = new THREE.Color(0x9a8f74);
const terrain = createHeightfieldMesh({
  size: 460,
  segs: 140,
  heightAt: ground,
  colorAt: (x, y, z, up, out) => {
    const g = noise.fbm(x * 0.045, z * 0.045, 3, 5);
    const inSquare = (1 - sstep(28, 38, Math.abs(x))) * (1 - sstep(12, 22, Math.abs(z - 2)));
    const cobbleGrain = 0.9 + 0.2 * noise.vnoise(x * 1.1, z * 1.1, 33);
    out.copy(grassCol).lerp(meadowCol, g);
    out.lerp(laneEdge, inSquare * 0.5);
    out.lerp(cobbleCol, (1 - sstep(22, 31, Math.abs(x))) * (1 - sstep(7, 14, Math.abs(z - 2))) * 0.92);
    out.multiplyScalar(inSquare > 0.4 ? cobbleGrain : 0.86 + 0.22 * noise.vnoise(x * 0.14, z * 0.14, 19));
  },
});
worldGroup.add(terrain);

// Arrange the forms (and the low round house under its dome and its cone) around a gentle crescent plaza so every facade catches the low sun and nothing is clipped.
const linear = hex => new THREE.Color(hex).toArray();
const walls = [0xdac9a8, 0xc9b38e, 0xe4d9c0, 0xbfa682],
  roofs = [0x824a38, 0x5d4b40, 0x945d3c, 0x6b4738];
const layout = [
  { form: 'gable', x: -24, z: -8, rot: 0.22, style: 'town', extra: 'butt' },
  { form: 'gable', x: -12.5, z: -10.5, rot: 0.08, style: 'town' },
  { form: 'hip', x: -1, z: -11.5, rot: 0, style: 'stone', extra: 'belvedere' },
  { form: 'flat', x: 10.5, z: -10.5, rot: -0.1, style: 'town' },
  { form: 'tower', x: 21.5, z: -7.5, rot: -0.25, style: 'stone' },
  { form: 'round', x: 25, z: 5, rot: -0.65, style: 'town' },
  { form: 'roundhouse', x: 25.5, z: 16.5, rot: -2.2, style: 'stone', cap: 'dome' },
  { form: 'roundhouse', x: 32, z: -3, rot: -1.5, style: 'town', cap: 'cone' },
  { form: 'dome', x: 14, z: 12.5, rot: -2.6, style: 'stone' },
  { form: 'courtyard', x: -3.5, z: 13.5, rot: Math.PI, style: 'town', variant: 1 },
  { form: 'courtyard', x: -21, z: 9, rot: 2.55, style: 'stone', variant: 2 },
  { form: 'roundhouse', x: -29, z: 4.5, rot: 1.1, style: 'town', cap: 'turf' },
  { form: 'keep', x: 0, z: -38, rot: 0, style: 'stone' }, // the old keep on the rise behind the square, its door toward it
];
const specs = layout.map((item, i) => {
  const courtyard = item.form === 'courtyard';
  return {
    x: item.x,
    y: ground(item.x, item.z) - 0.2,
    z: item.z,
    w: courtyard ? 11.5 : 8.6,
    d: courtyard ? 10.5 : 7.8,
    h: courtyard ? 6.4 : 5.8 + random() * 2.6,
    n: 2,
    rot: item.rot,
    rise: 3.1,
    form: item.form,
    style: item.style,
    col: linear(walls[(i + Math.abs(seed)) % walls.length]),
    rc: linear(roofs[(i + Math.abs(seed)) % roofs.length]),
    brick: linear(0xa37658),
    party: [0, 0, 0],
    seed: seed * 31 + i,
    streetLit: true,
    extra: item.extra,
    ...(item.cap ? { cap: item.cap, r: 3.4, h: 5.4 } : {}),
    ...(item.cap === 'turf' ? { h: 2.8, rise: 2.3, col: linear(0x806748), rc: linear(0x77805b) } : {}),
    ...(item.form === 'keep' ? { w: 17, d: 15, h: 14, found: 2, col: linear(0x8a8478), rc: linear(0x5f6466) } : {}),
    ...(item.variant === 1 ? { court: [4.8, 3.8], wind: [-3.2, 3.2, 0], windH: 3 } : {}),
    ...(item.variant === 2 ? { up: [-2.4, -2, 4, 3.4, 2.5], dome: [2.8, 1.9, 1.5, 0.2], rc: linear(0x3f7a8a), shop: true } : {}),
  };
});
// Washing line strung between the two gable cottages on the north-west side.
specs.push({ x: -18, y: 0, z: -6, seed, build: 'washing', ax: -21, ay: 5.2, az: -4.2, bx: -14, by: 5.3, bz: -6.4 });

const materials = createHouseKitMaterials({ roughness: 0.9 });
materials.glass = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, emissive: 0x3b2612 });
const { kitMeshes, kitStatic } = createHouseKitMeshes({ materials });
const houses = new THREE.Group();
kitMeshes(houseKit.housesFromSpecs(specs).kits, houses);
worldGroup.add(houses);

// Small town-square props (well, crates, cart) to anchor the plaza scale.
const props = createProps({ houseKit, shapes, vnoise: noise.vnoise, hash, horse: () => {} });
const propKit = houseKit.kitNew();
houseKit.kitAt(propKit, 0.5, ground(0.5, 1.5), 1.5, 0.3, false, props.propWell, random);
houseKit.kitAt(propKit, -8.5, ground(-8.5, -2.5), -2.5, 0.4, false, props.propCrates, random);
houseKit.kitAt(propKit, 11.5, ground(11.5, -2.5), -2.5, -0.5, false, props.propCart, random);
kitStatic(propKit, houses);

// Trees framing the green hills behind the square.
scatterTrees({
  parent: worldGroup,
  noise,
  hash,
  seed,
  random,
  groundAt: ground,
  attempts: 120,
  maxPerSpecies: 36,
  scaleRange: [0.85, 0.65],
  sink: 0.15,
  sample: () => {
    const angle = random() * Math.PI * 2;
    const dist = 42 + random() * 82;
    const tx = Math.cos(angle) * dist;
    const tz = Math.sin(angle) * dist;
    const onKeep = Math.abs(tx) < 16 && tz > -52 && tz < -24;
    return (tz > 18 && Math.abs(tx) < 36) || onKeep ? null : [tx, tz];
  },
});

createDaylightSky({
  scene,
  renderer,
  noise,
  sky: { sunDir: [-0.74, 0.32, 0.58] },
  sunPosition: [-58, 36, 46],
  shadowRadius: 56,
  shadowFar: 190,
  staticShadows: true,
  fogColor: 0xd4ded9,
  fogDensity: 0.0022,
});

const views = {
  street: { eye: [-28, 22, 46], target: [1, 3.8, 1] },
  courtyards: { eye: [-26, 13, 30], target: [-10, 3.5, 11] },
  towers: { eye: [36, 13, 24], target: [18, 4.5, -1] },
  round: { eye: [20, 11, 40], target: [29, 3, 5] },
  keep: { eye: [15, 13, -17], target: [0, 7, -38] },
};

createOrbitCamera({
  camera,
  canvas,
  renderer,
  scene,
  views,
  initialView: 'street',
  groundAt: ground,
  minClearance: 1.5,
  minDistance: 8,
  maxDistance: 150,
});
