import * as THREE from 'three';
import {
  buildCleftHarbour,
  buildShoreCliff,
  createCleft,
  createDaylightSky,
  createOrbitCamera,
  createSimpleWater,
  GeometryBuilder,
  keepCleft,
  layTown,
  townLots,
} from 'roamwright';
import { sstep } from 'roamwright/math/scalar.js';
import { C, TRS } from 'roamwright/geometry/primitives.js';
import { createHeightfieldMesh } from 'roamwright/geometry/heightfield.js';
import { initExample } from './stage.js';

const { renderer, camera, scene, worldGroup, seed, random, noise, shapes } = initExample({ fallbackSeed: 42, fov: 40 });
const { fbm, vnoise } = noise;

// The town's frame is the world's: u along the cliff's front (x), v inland (-z). The sea lies south, off the cliff.
const WATER = 0,
  CLIFF = 22, // the town's ground over the water at its front
  cleft = createCleft({
    pts: [
      [0, -70],
      [4, 10],
      [-26, 90],
      [-14, 170],
      [-34, 236],
    ],
    width: 36,
  });

// The headland: the sea bed off the cliff, the cliff, the town's ground rising gently inland, and the cleft dug through it
// to its bed, a little past its rims where the works stand.
const reach = { along: 0, across: 0, half: 0, rim: 0, outside: 0 };
function land(u, v) {
  // the cliff's front, and the headland's sides falling back from it
  const front = Math.min(
      v - 6 * (fbm(u * 0.012, 3.1, 3, 5) - 0.5) - 4 * Math.sin(u * 0.009),
      300 + v * 0.3 + 40 * (fbm(v * 0.01, u > 0 ? 7 : 9, 3, 3) - 0.5) - Math.abs(u),
    ),
    top = CLIFF + v * 0.035 + (fbm(u * 0.02, v * 0.02, 4, 11) - 0.5) * 3;
  return lerp(-14 + front * 0.05, top, sstep(-6, 2, front));
}
function height(x, z) {
  const u = x,
    v = -z,
    g = land(u, v);
  cleft.measure(u, v, reach);
  return lerp(g, WATER - cleft.depth, sstep(10, 4, reach.outside));
}
function lerp(a, b, t) {
  return a + (b - a) * t;
}

const rockCol = new THREE.Color(0x4f4d48),
  turfCol = new THREE.Color(0x5f6a47),
  pavedCol = new THREE.Color(0x6d6a62),
  sandCol = new THREE.Color(0x77705f);
const ground = createHeightfieldMesh({
  size: 1500,
  segs: 600,
  heightAt: height,
  colorAt: (x, y, z, up, out) => {
    const town = sstep(-200, -150, x) * sstep(210, 160, x) * sstep(300, 260, -z) * sstep(8, 18, -z);
    out.copy(turfCol).lerp(pavedCol, town * 0.85);
    out.lerp(sandCol, sstep(1, -2, y) * 0.6);
    out.lerp(rockCol, 1 - sstep(0.55, 0.85, up));
    out.multiplyScalar(0.82 + 0.3 * vnoise(x * 0.3, z * 0.3, 17));
  },
});
ground.receiveShadow = ground.castShadow = true;
worldGroup.add(ground);

// The cleft's works.
const stone = new GeometryBuilder(),
  face = new GeometryBuilder(),
  wood = new GeometryBuilder(),
  { decks, huts } = buildCleftHarbour({ face, stone, wood }, cleft, {
    ground: (u, v) => height(u, -v),
    water: WATER,
    look: { huts: { count: 14, seed }, lines: 10 },
  });
// The sea cliff along the front, out past the slope the ground makes there, walked west so the sea lies on its left; left out at
// the cleft's mouth, whose own faces stand there.
const shore = [];
for (let u = 250; u >= -250; u -= 10) shore.push([u, -(6 * (fbm(u * 0.012, 3.1, 3, 5) - 0.5) + 4 * Math.sin(u * 0.009) - 7)]);
buildShoreCliff(face, shore, {
  top: height,
  water: WATER,
  look: { lip: 12, read: 14, seed },
  skip: (x, z) => cleft.measure(x, -z, reach).outside < 3,
});
const matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
face.mesh(matte, worldGroup);
stone.mesh(matte, worldGroup);
wood.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }), worldGroup);

// The town round it: its plan's lots, kept clear of the cut, raised as tall houses of dark stone under slate.
const half = 200,
  depth = 300,
  town = {
    margin: 4,
    kept: [],
    squares: [],
    streets: [
      {
        id: 'front',
        pts: [
          [-190, 30],
          [190, 30],
        ],
        w: 8,
      },
      {
        id: 'up',
        pts: [
          [60, 30],
          [70, 280],
        ],
        w: 8,
      },
    ],
    districts: [{ id: 'all', u0: -half, u1: half, v0: 16, v1: depth - 10, lanes: 10, alleys: 10, lane: 4 }],
  },
  plan = layTown({ half, depth, inland: true, town }, random);
keepCleft(plan, cleft);
const houses = new GeometryBuilder(),
  walls = [0x45433e, 0x504d47, 0x3d3c39, 0x57544d],
  slate = [0x34363a, 0x2c2e31, 0x3b3a38];
for (const lot of townLots(plan, random)) {
  const { u, v } = lot,
    y = height(u, -v);
  if (u < -190 || u > 190 || v < 20 || cleft.measure(u, v).outside < cleft.keep) continue;
  const { w, d } = lot,
    h = 7 + Math.floor(random() * 3) * 3.2,
    yaw = Math.atan2(lot.du, -lot.dv); // the box's width along the lot's frontage
  houses.add(shapes.box, C(walls[Math.floor(random() * walls.length)], 0.08, random), TRS(u, y - 2, -v, w, h + 2, d, yaw));
  houses.add(shapes.prism, C(slate[Math.floor(random() * slate.length)], 0.06, random), TRS(u, y + h, -v, w + 0.6, 2.6, d + 0.6, yaw));
}
houses.mesh(matte, worldGroup);

const { mesh: water, timeUniform: waterTime } = createSimpleWater({
  width: 2400,
  depth: 2400,
  segs: 120,
  level: WATER,
  depthAt: (x, z) => Math.max(0, WATER - height(x, z)),
  shallowColor: 0x3e7a78,
  deepColor: 0x163f4c,
  opacity: 0.94,
});
worldGroup.add(water);

createDaylightSky({
  scene,
  renderer,
  noise,
  sky: { zenith: [0.24, 0.42, 0.66], horizon: [0.8, 0.84, 0.86], sunDir: [-0.55, 0.5, 0.67] },
  sunPosition: [-180, 160, 220],
  shadowRadius: 260,
  shadowFar: 700,
  normalBias: 0.05,
  staticShadows: true,
  fogColor: 0xc4d2d8,
  fogDensity: 0.0011,
});

const deck = decks[decks.length >> 2];
const views = {
  overview: { eye: [210, 190, 260], target: [-10, 10, -110] },
  cut: { eye: [6, 4.2, 30], target: [-22, 8, -110] },
  cliff: { eye: [150, 12, 110], target: [40, 12, 0] },
  nets: { eye: [deck.u + 6, deck.y + 7, -deck.v + 4], target: [-20, deck.y - 6, -170] },
};
createOrbitCamera({
  camera,
  canvas: renderer.domElement,
  renderer,
  scene,
  views,
  initialView: new URL(location.href).searchParams.get('view') ?? 'overview',
  groundAt: (x, z) => Math.max(WATER, height(x, z)),
  minClearance: 1.5,
  minDistance: 10,
  maxDistance: 900,
  onDraw: () => {},
});
document.querySelector('canvas').dataset.huts = String(huts);

const clock = new THREE.Timer();
function animate() {
  clock.update();
  waterTime.value = clock.getElapsed();
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
animate();
