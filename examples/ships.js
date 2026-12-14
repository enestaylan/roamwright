import * as THREE from 'three';
import {
  createDaylightSky,
  createHouseKit,
  createHouseKitMaterials,
  createHouseKitMeshes,
  createOrbitCamera,
  createShipKit,
  createShipMeshes,
  createSimpleWater,
  GeometryBuilder,
  scatterTrees,
  SHIP_PRESETS,
} from 'roamwright';
import { sstep } from 'roamwright/math/scalar.js';
import { C, TRS } from 'roamwright/geometry/primitives.js';
import { oneOf } from 'roamwright/geometry/ship-kit.js';
import { YARD_STOWED } from 'roamwright/geometry/ship-rig.js';
import { createBoatSailing, openWaterCourse } from 'roamwright/motion/boat-sailing.js';
import { createProps } from 'roamwright/geometry/props.js';
import { createHeightfieldMesh } from 'roamwright/geometry/heightfield.js';
import { initExample } from './stage.js';

const { canvas, renderer, camera, scene, worldGroup, seed, random, noise, hash, shapes } = initExample({
  fallbackSeed: 42,
  fov: 40,
});
const kit = createShipKit({ hash });
const { buildShip } = createShipMeshes({ kit });

// Coastal headland behind the harbour quay (z > 24 rises above the water; bay lies toward -z).
function groundAt(x, z) {
  const cove = z - 24 + 10 * Math.sin(x * 0.018);
  if (cove < 0) return Math.max(-7, cove * 0.16);
  const apron = 1.6 * sstep(0, 8, cove);
  const hills = sstep(18, 120, cove) * (24 * noise.fbm(x * 0.009, z * 0.009, 4, 29) + 12 * noise.ridged(x * 0.006, z * 0.006, 3, 13));
  return apron + hills;
}

const grassCol = new THREE.Color(0x6d7d4d),
  rockCol = new THREE.Color(0x888175),
  sandCol = new THREE.Color(0xcab993),
  plazaCol = new THREE.Color(0xb2a58c);
const coast = createHeightfieldMesh({
  size: 1200,
  segs: 160,
  heightAt: groundAt,
  colorAt: (x, y, z, up, out) => {
    const g = noise.fbm(x * 0.025, z * 0.025, 3, 11);
    const onQuay = (1 - sstep(46, 62, Math.abs(x))) * sstep(18, 28, z) * (1 - sstep(42, 54, z));
    out.copy(grassCol).lerp(sandCol, 1 - sstep(0.5, 4.5, y));
    out.lerp(rockCol, (1 - sstep(0.65, 0.9, up)) * 0.85);
    out.lerp(plazaCol, onQuay * 0.85);
    out.multiplyScalar(0.86 + 0.22 * g);
  },
});
worldGroup.add(coast);

// Shimmering harbour water grading from turquoise coastal shallows to deep sea blue.
const { mesh: water, timeUniform: waterTime } = createSimpleWater({
  width: 1600,
  depth: 1600,
  segs: 128,
  level: 0,
  depthAt: (x, z) => Math.max(0, -groundAt(x, z)),
  shallowColor: 0x629f9d,
  deepColor: 0x1e5367,
  opacity: 0.92,
});
worldGroup.add(water);

// Dressed stone quay with timber rubbing strakes, mooring bollards and coastal rocks.
const masonry = new GeometryBuilder();
masonry.box(0, -1.6, 25.5, 116, 3.25, 11, C(0x9b9282, 0.04, random));
masonry.box(0, 1.62, 20.3, 116.4, 0.34, 0.9, C(0xb4aa97, 0.04, random));
for (let bx = -54; bx <= 54; bx += 7.2) {
  masonry.box(bx, -0.6, 19.9, 0.35, 2.3, 0.28, C(0x4c3a2a, 0.08, random));
  masonry.box(bx, 1.9, 21.1, 0.36, 0.55, 0.36, C(0x404244, 0.08, random));
}
for (let i = 0; i < 28; i++) {
  const side = i % 2 ? 1 : -1;
  const rx = side * (62 + random() * 65),
    rz = 14 + random() * 24;
  const s = 0.9 + random() * 2.2;
  masonry.add(shapes.rock, C(0x827d73, 0.16, random), TRS(rx, groundAt(rx, rz) - 0.15, rz, s * 1.4, s * 0.85, s, random() * Math.PI));
}
const quayMesh = masonry.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), worldGroup);
quayMesh.castShadow = quayMesh.receiveShadow = true;

// Waterfront warehouses, harbourmaster's tower and stacked cargo along the stone quay.
const styles = {
  port: {
    material: 'wall',
    storey: 3.1,
    timber: 0.3,
    shutters: 0.55,
    windowW: 0.85,
    windowH: 1.35,
    frame: 0x453526,
    door: 0x342419,
    trim: 0xc8bba2,
  },
};
const houseKit = createHouseKit({ shapes, styles });
const props = createProps({ houseKit, shapes, vnoise: noise.vnoise, hash, horse: () => {} });
const linear = hex => new THREE.Color(hex).toArray();
const quayHouses = [
  { x: -38, z: 36, w: 12, d: 9, h: 6.5, form: 'gable', rot: Math.PI, col: 0xdccbb0, rc: 0x894e38 },
  { x: -22, z: 37, w: 10, d: 8.5, h: 7.2, form: 'hip', rot: Math.PI, col: 0xd0be9e, rc: 0x6f4a3c },
  { x: -7, z: 38, w: 9, d: 8, h: 9.5, form: 'tower', rot: Math.PI, col: 0xe0d5be, rc: 0x7a4b39 },
  { x: 9, z: 37, w: 12, d: 9, h: 6.2, form: 'gable', rot: Math.PI, col: 0xcab694, rc: 0x8d573a },
  { x: 26, z: 36, w: 11, d: 9, h: 6.8, form: 'dome', rot: Math.PI, col: 0xdfd3bc, rc: 0x5c686a },
  { x: 42, z: 37, w: 10, d: 8, h: 6.0, form: 'flat', rot: Math.PI, col: 0xd5c4a3, rc: 0x76503c },
].map((h, i) => ({
  ...h,
  y: groundAt(h.x, h.z) - 0.4,
  n: 2,
  rise: 2.8,
  style: 'port',
  col: linear(h.col),
  rc: linear(h.rc),
  brick: linear(0xa07557),
  party: [0, 0, 0],
  seed: seed * 19 + i,
}));
const houseMats = createHouseKitMaterials({ doubleSide: true, roughness: 0.9 });
const { kitMeshes, kitStatic } = createHouseKitMeshes({ materials: houseMats });
const portGroup = new THREE.Group();
kitMeshes(houseKit.housesFromSpecs(quayHouses).kits, portGroup);
worldGroup.add(portGroup);
const propKit = houseKit.kitNew();
for (const [px, pz, ry, fn] of [
  [-28, 25, 0.2, props.propCrates],
  [-12, 24.5, -0.3, props.propCart],
  [4, 25, 0.1, props.propStall],
  [19, 25.5, -0.5, props.propCrates],
  [33, 25, 0.4, props.propWoodpile],
]) {
  houseKit.kitAt(propKit, px, 1.65, pz, ry, false, fn, random);
}
kitStatic(propKit, portGroup);

// Coastal pines and cedars along the headland behind the warehouses.
scatterTrees({
  parent: worldGroup,
  noise,
  hash,
  seed,
  random,
  groundAt,
  attempts: 120,
  maxPerSpecies: 45,
  species: ['cedar', 'conifer'],
  scaleRange: [1.0, 0.8],
  sink: 0.15,
  sample: () => [(random() - 0.5) * 260, 44 + random() * 95],
});

// All five presets moored stern-on to the stone quay.
let x = -46;
let longboatX = -28;
for (const [name, spec] of [
  ['rowingBoat', SHIP_PRESETS.rowingBoat],
  ['longboat', SHIP_PRESETS.longboat],
  ['cog', SHIP_PRESETS.cog],
  ['threeMaster', SHIP_PRESETS.threeMaster],
  ['galley', SHIP_PRESETS.galley],
]) {
  const ship = buildShip(oneOf({ ...spec, lateenYard: YARD_STOWED }, random), { riding: true });
  x += spec.beam * 2 + 3.6;
  if (name === 'longboat') longboatX = x;
  ship.group.position.set(x, 0, 2.5);
  if (ship.set && ship.furl) ship.set.visible = !(ship.furl.visible = true);
  ship.group.traverse(o => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  worldGroup.add(ship.group);
  x += spec.beam * 2 + 3.6;
}

// Two boats sailing a visible loop just offshore across the bay.
const sailing = createBoatSailing({
  isOut: () => true,
  wayOut: () => null,
  wayHome: () => null,
  wind: { x: 0.8, z: 0.6, speed: 6 },
  waterLevel: () => 0,
  hoursPerSecond: 0,
});
for (const [i, spec, top] of [
  [0, SHIP_PRESETS.cog, 2.6],
  [1, SHIP_PRESETS.rowingBoat, 2],
]) {
  const tinted = oneOf(spec, random),
    c = openWaterCourse(random, -15 + i * 38, -56 - i * 14, 48, 22, { afloat: (_px, pz) => pz < -24, middle: [4, -62] }),
    near = buildShip(tinted, { tacks: true, yardApart: !!spec.open }),
    far = buildShip(tinted, { far: true, yardApart: !!spec.open }),
    g = new THREE.Group();
  near.group.traverse(o => {
    if (o.isMesh) o.castShadow = true;
  });
  g.add(near.group, far.group);
  worldGroup.add(g);
  const boat = { g, near, far, c, i, s: random() * c.length, v: top, top, dir: 1, hold: 0, yaw: null, at: {}, trader: true };
  sailing.add(Object.assign(boat, sailing.keeping(null, c, top, random)));
}

createDaylightSky({
  scene,
  renderer,
  noise,
  sky: {
    zenith: [0.24, 0.48, 0.72],
    horizon: [0.85, 0.88, 0.86],
    sunDir: [-0.72, 0.34, -0.6],
  },
  sunPosition: [-75, 48, -62],
  shadowRadius: 85,
  shadowFar: 260,
  normalBias: 0.05,
  fogColor: 0xcfdcd9,
  fogDensity: 0.0014,
});

const views = {
  harbour: { eye: [-44, 15.5, -42], target: [4, 5.2, 8] },
  longboat: { eye: [longboatX - 14, 5.4, -14], target: [longboatX + 1.5, 2.4, 2.5] },
  quayside: { eye: [52, 8.5, 16], target: [-6, 5.5, 4] },
  sailing: { eye: [36, 12, -16], target: [-8, 4, -56] },
};
const requestedView = new URLSearchParams(location.search).get('view');

const rig = createOrbitCamera({
  camera,
  canvas,
  renderer,
  scene,
  views,
  initialView: Object.hasOwn(views, requestedView) ? requestedView : 'harbour',
  groundAt: (px, pz) => Math.max(0, groundAt(px, pz)),
  minClearance: 2,
  minDistance: 10,
  maxDistance: 240,
  onDraw: () => {},
});

const clock = new THREE.Timer();
// Step once so both sailing boats sit on their courses on frame 1.
sailing.update(0.05, 0.5, camera.position.x, camera.position.z, 1);

function draw() {
  clock.update();
  const dt = Math.min(clock.getDelta(), 0.1);
  const t = clock.getElapsed();
  waterTime.value = t;
  sailing.update(dt, t, camera.position.x, camera.position.z, 1);
  rig.clampCamera();
  renderer.render(scene, camera);
  requestAnimationFrame(draw);
}
draw();
