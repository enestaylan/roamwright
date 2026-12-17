import * as THREE from 'three';
import {
  createCloudBank,
  createDaylightSky,
  createNoise,
  createOrbitCamera,
  createRenderContext,
  createSimpleWater,
  createUnitShapes,
  scatterInstances,
  scatterTrees,
  mulberry32,
} from 'roamwright';
import { createHash } from 'roamwright/math/random.js';
import { sstep } from 'roamwright/math/scalar.js';
import { C } from 'roamwright/geometry/primitives.js';
import { createHeightfieldMesh } from 'roamwright/geometry/heightfield.js';
import { readSeed } from './stage.js';

const canvas = document.querySelector('canvas');
const { renderer, camera, scene, worldGroup } = createRenderContext(canvas, { fov: 40 });
const seed = readSeed(42);
const noise = createNoise(seed);
const { fbm, ridged, vnoise } = noise;
const hash = createHash(seed);
const random = mulberry32(seed);
const shapes = createUnitShapes(fbm);

function height(x, z) {
  const radius = Math.hypot(x * 0.94, z * 1.1) / 48;
  const cone = (1 - radius) * 20;
  const crags = Math.max(0, 1 - radius * 1.15) * ridged(x * 0.055, z * 0.055, 4, 19) * 8;
  return cone + (fbm(x * 0.072, z * 0.072, 5, 7) - 0.5) * 12 + crags - 3.6;
}

const sandCol = new THREE.Color(0xd9c79b),
  grassCol = new THREE.Color(0x6b8250),
  forestCol = new THREE.Color(0x526b44),
  rockCol = new THREE.Color(0x7c7a72),
  peakCol = new THREE.Color(0x9a958b);
const island = createHeightfieldMesh({
  size: 130,
  segs: 180,
  heightAt: height,
  colorAt: (x, y, z, up, out) => {
    const g = fbm(x * 0.14, z * 0.14, 3, 29);
    out.copy(sandCol).lerp(grassCol, sstep(0.9, 2.6, y + g * 0.8));
    out.lerp(forestCol, sstep(4.5, 11, y) * 0.7);
    out.lerp(rockCol, Math.max(1 - sstep(0.62, 0.86, up), sstep(12, 18, y + g * 2)));
    out.lerp(peakCol, sstep(17, 23, y) * 0.65);
    out.multiplyScalar(0.84 + 0.28 * vnoise(x * 0.35, z * 0.35, 17));
  },
});
island.castShadow = true;
worldGroup.add(island);

// Sculpted weathered boulders along the rocky headland and coves, each tinted its own way.
scatterInstances({
  geometries: [shapes.rock.clone().scale(1.35, 0.82, 1)],
  parent: worldGroup,
  material: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, flatShading: true }),
  attempts: 140,
  maxPerBucket: 140,
  random,
  sample: () => {
    const x = (random() - 0.5) * 82,
      z = (random() - 0.5) * 82,
      y = height(x, z);
    return y < -0.3 || y > 18 ? null : [x, z];
  },
  groundAt: height,
  sink: 0.25,
  scaleRange: [0.45, 1.65],
  colorAt: color => color.fromArray(C(0x838076, 0.18, random)),
});

// Coastal pines and cedars clustered on the sheltered green slopes.
scatterTrees({
  parent: worldGroup,
  seed,
  noise: { fbm, vnoise },
  hash,
  random,
  groundAt: height,
  attempts: 240,
  maxPerSpecies: 60,
  species: ['conifer', 'cedar'],
  sample: () => {
    const x = (random() - 0.5) * 76,
      z = (random() - 0.5) * 76,
      y = height(x, z);
    return y < 2.2 || y > 13.5 ? null : [x, z];
  },
  scaleRange: [0.32, 0.32],
  sink: 0.2,
});

// Shimmering ocean water with shallow turquoise shoals grading into deep sea blue.
const { mesh: water, timeUniform: waterTime } = createSimpleWater({
  width: 1100,
  depth: 1100,
  segs: 140,
  level: 0,
  depthAt: (x, z) => Math.max(0, -height(x, z)),
  shallowColor: 0x69b0a6,
  deepColor: 0x1e5c70,
  opacity: 0.92,
});
worldGroup.add(water);

createDaylightSky({
  scene,
  renderer,
  noise,
  sky: {
    zenith: [0.22, 0.48, 0.74],
    horizon: [0.84, 0.89, 0.88],
    sunDir: [-0.7, 0.34, 0.62],
  },
  sunPosition: [-64, 38, 52],
  shadowRadius: 56,
  shadowFar: 185,
  normalBias: 0.05,
  staticShadows: true,
  fogColor: 0xcbdce0,
  fogDensity: 0.0022,
});

// A cap cloud heaped over the summit, as an island's peak holds one on a sunny day: soft billows turned to the eye, their
// undersides in shade.
const capCloud = createCloudBank({
  parent: worldGroup,
  x: -4,
  z: 2,
  radius: 26,
  base: 21,
  depth: 10,
  count: 40,
  size: 15,
  seed,
  colors: { shade: [0.58, 0.61, 0.66], lit: [0.96, 0.96, 0.97], haze: [0.84, 0.88, 0.9], sun: [1, 0.98, 0.95] },
});

const views = {
  overview: { eye: [64, 34, 68], target: [0, 4, 0] },
  cove: { eye: [-34, 6.2, 42], target: [-4, 5.5, 2] },
  summit: { eye: [24, 34, -32], target: [0, 7, 4] },
  'cap cloud': { eye: [-58, 14, 46], target: [-4, 30, 2] },
};

const rig = createOrbitCamera({
  camera,
  canvas,
  renderer,
  scene,
  views,
  initialView: 'overview',
  groundAt: (px, pz) => Math.max(0, height(px, pz)),
  minClearance: 1.5,
  minDistance: 12,
  maxDistance: 140,
  onDraw: () => {},
});

const clock = new THREE.Timer();
function animate() {
  clock.update();
  waterTime.value = clock.getElapsed();
  capCloud.update(clock.getElapsed(), 1);
  rig.clampCamera();
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
animate();
