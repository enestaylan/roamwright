import * as THREE from 'three';
import {
  createCityFortification,
  createCityGlow,
  createCityLamplight,
  createDaylightSky,
  createGardenPlants,
  createHarbourKit,
  createHouseKit,
  createHouseKitMaterials,
  createHouseKitMeshes,
  createOrbitCamera,
  createPlantList,
  createShipKit,
  createShipMeshes,
  createSimpleWater,
  createSkyPanorama,
  createStormWall,
  createStreetLampNight,
  createStreetLamps,
  createTownGarden,
  createTownHouses,
  createTownWorks,
  layTown,
  mulberry32,
  paintTown,
  sandDriftShape,
  sandStreets,
  SHIP_PRESETS,
  streetDrifts,
  townLots,
} from 'roamwright';
import { createHeightfieldMesh } from 'roamwright/geometry/heightfield.js';
import { createPlantTints } from 'roamwright/geometry/plant-tints.js';
import { createTrees } from 'roamwright/geometry/plant-trees.js';
import { partsGeometry } from 'roamwright/geometry/foliage.js';
import { C, TRS } from 'roamwright/geometry/primitives.js';
import { createProps } from 'roamwright/geometry/props.js';
import { oneOf } from 'roamwright/geometry/ship-kit.js';
import { YARD_STOWED } from 'roamwright/geometry/ship-rig.js';
import { townFrame } from 'roamwright/geometry/land-town-ground.js';
import { sstep, TAU } from 'roamwright/math/scalar.js';
import { initExample } from './stage.js';

const { canvas, renderer, camera, scene, worldGroup, seed, noise, hash, shapes } = initExample({
  fallbackSeed: 42,
  fov: 42,
});
const params = new URL(location.href).searchParams;
let night = params.has('night');

// Coastal desert plain rising gently inland (-z) from a sheltered bay (+z).
const QUAY_Y = 2.6;
function groundAt(x, z) {
  if (z > 2) return Math.max(-7, -0.14 * (z - 2) - 0.6);
  const inland = Math.max(0, -z);
  const shelf = 2.4 * sstep(4, -6, z);
  const dunes = sstep(90, 260, inland) * (16 * noise.fbm(x * 0.006, z * 0.006, 4, 17) + 6 * noise.ridged(x * 0.004, z * 0.004, 3, 29));
  return shelf + 0.006 * Math.min(inland, 120) + dunes;
}

const sandCol = new THREE.Color(0xcab68c);
const duneCol = new THREE.Color(0xb89662);
const stoneCol = new THREE.Color(0xb8ad96);
const groundMesh = createHeightfieldMesh({
  size: 1600,
  segs: 180,
  heightAt: groundAt,
  colorAt: (x, y, z, up, out) => {
    const grain = noise.fbm(x * 0.03, z * 0.03, 3, 7);
    const inTown = (1 - sstep(115, 145, Math.abs(x))) * sstep(6, -4, z) * (1 - sstep(95, 125, -z));
    out.copy(sandCol).lerp(duneCol, sstep(4, 18, y) * 0.75);
    out.lerp(stoneCol, inTown * 0.65);
    out.multiplyScalar(0.86 + 0.24 * grain);
  },
});
worldGroup.add(groundMesh);

const { mesh: seaMesh, timeUniform: waterTime } = createSimpleWater({
  width: 1800,
  depth: 1800,
  segs: 96,
  level: 0,
  depthAt: (x, z) => Math.max(0, -groundAt(x, z)),
  shallowColor: 0x4b9496,
  deepColor: 0x164a62,
  opacity: 0.94,
});
worldGroup.add(seaMesh);

// Shared builders: house kit, props, town works, town garden, garden plants, harbour kit and ship kit.
const houseKit = createHouseKit({ shapes, hash });
const props = createProps({ houseKit, shapes, vnoise: noise.vnoise, hash, horse: () => {} });
const townWorks = createTownWorks({
  shapes,
  color: C,
  transform: TRS,
  archOpening: houseKit.archOpening,
  facePut: houseKit.facePut,
  waterJar: houseKit.waterJar,
  kitAt: houseKit.kitAt,
  props: {
    bench: props.propBench,
    crates: props.propCrates,
    goods: props.propGoods,
    stall: props.propStall,
    trough: props.propTrough,
    well: props.propWell,
  },
});
const tints = createPlantTints({ fbm: noise.fbm, vnoise: noise.vnoise, hash });
const gardenPlants = createGardenPlants({ crownBlob: tints.crownBlob, crownTint: tints.crownTint });
const townGarden = createTownGarden({
  shapes,
  color: C,
  transform: TRS,
  archRing: houseKit.archRing,
  facePut: houseKit.facePut,
  kitPush: houseKit.kitPush,
  kitPop: houseKit.kitPop,
  kitAt: houseKit.kitAt,
  kitFrame: houseKit.kitFrame,
  levelFloor: townWorks.levelFloor,
  benchProp: props.propBench,
  createPlantList: () => createPlantList({ frame: houseKit.kitFrame, hash, colourDrift: tints.standColourDrift }),
});

const fort = createCityFortification({ ground: groundAt, shapes, color: C, transform: TRS, houseKit });
const frame = townFrame({
  x: 0,
  z: 0,
  plan: {
    yaw: 0,
    half: 130,
    depth: 140,
    quay: QUAY_Y,
    quayHalf: 118,
    wall: 0xd8cbaa,
    yard: { from: 20, to: 112 },
    seawall: { centre: 95, moles: [[195, 5.2, -0.18]] },
  },
  water: 0,
});
const sp = { id: 'harbour-town', decks: [], grid: new Map(), ground: groundAt };
const K = fort.cityKit(sp, frame);
K.town = { add: () => 0 };
K.quarter = { add: () => {} };

const townHouses = createTownHouses({
  styles: {
    harbour: { render: [0xdccfb4, 0xd1c1a0, 0xe4dac4], roof: [0x9f8d72], trim: [0x5c4734], door: [0x4c3726] },
    estates: { render: [0xeae2cf, 0xe1d6be, 0xefe8d8], roof: [0x8b7c65], trim: [0x5c4734], door: [0x4c3726] },
  },
  common: {
    dressed: [0xd9cfb4, 0xcfc4a8],
    fired: [0x9a6a4a, 0x8e5f42],
    domes: [0x2f6f80, 0x3a7a8a],
    timber: [0x5a4632, 0x4a3828],
    awning: [0xb04a32, 0x2f6a7a, 0xc9a24a],
    clay: [0xa0603c],
    brass: 0xb08b46,
    earth: 0xa8916c,
    water: 0x2a6f78,
  },
  form: 'courtyard',
  defaultDistrict: 'harbour',
  color: C,
  addBox: () => {},
});

const shipKit = createShipKit({ hash });
const { buildShip } = createShipMeshes({ kit: shipKit });
const mooredSpecs = [];
const harbourKit = createHarbourKit({
  shapes,
  color: C,
  transform: TRS,
  kitAt: houseKit.kitAt,
  placeHouse: (kitObj, rng, u, v, spec) => {
    const [x, z] = kitObj.f.world(u, v);
    const y = kitObj.Y(u, v);
    const col = C(0xded2b8, 0.05, rng);
    houseKit.genHouse(kitObj.kit, {
      x,
      y,
      z,
      w: spec.w,
      d: spec.d,
      h: (spec.n ?? 2) * 3.1 + 1.4,
      n: spec.n ?? 2,
      rot: kitObj.f.yaw,
      form: 'flat',
      style: 'adobe',
      col,
      rc: C(0x9a896e, 0.04, rng),
      seed: (rng() * 1e9) | 0,
      shop: spec.shop,
      awning: spec.awning,
      found: 1.5,
    });
    return townHouses;
  },
  quayGate: fort.quayGate,
  carvedLoad: townWorks.carvedChest,
  moor: (spec, x, sea, z, yaw, len, rng) => mooredSpecs.push({ spec, x, sea, z, yaw, len, seed: (rng() * 1e6) | 0 }),
  warship: SHIP_PRESETS.galley,
  props: {
    crane: props.propCrane,
    crates: props.propCrates,
    goods: props.propGoods,
    netRack: props.propNetRack,
    standard: props.propStandard,
    tollBooth: props.propTollBooth,
  },
  hash,
});

// Dressed stone quayside apron, timber pier and working harbour gear along the merchant waterfront.
const buildRng = mulberry32(seed * 17 + 5);
harbourKit.quayside(K.stone, buildRng, 118, QUAY_Y, 0xd6ccb4, -72);
harbourKit.pier(K.wood, buildRng, frame, -54, 34, QUAY_Y);
harbourKit.harbourGear(K.kit, buildRng, frame, -116, 12, QUAY_Y, 0, {
  half: 118,
  spare: x => Math.abs(x + 54) < 7,
  stairX: -72,
  anchorage: [42, 58],
});

const harbourPlan = {
  town: {
    kept: [
      { id: 'garden', u: -48, v: 64, w: 68, d: 30, garden: true },
      // A raised garden left to die: its beds on terraces stepped up from the walks, its water stopped, its trees bare.
      { id: 'deadGarden', u: 20, v: 66, w: 48, d: 34, garden: true, raised: true, dry: true },
    ],
    stores: [
      { u0: -112, u1: -28, v: 36, d: 12 },
      { u0: -22, u1: 2, v: 32, d: 11, house: { n: 3, shop: false, awning: 0 } },
    ],
    landing: {
      gate: [-6, 40],
      booth: [-14, 34],
      standards: [
        [-10, 26],
        [-2, 26],
      ],
      dryingNets: [[-88, 16]],
      stoneLoads: [[-56, 20]],
      palms: [
        [-30, 22],
        [4, 22],
      ],
    },
  },
};

const palms = [];
townGarden.townGardens(K, buildRng, harbourPlan, palms);
harbourKit.harbourStores(K, buildRng, harbourPlan);
harbourKit.harbourLanding(K, buildRng, harbourPlan, palms);
harbourKit.seawall(K, buildRng, 0);
harbourKit.navalYard(K, buildRng, 0);

// East along the shore a small walled quarter the desert has come into: sand laid into its ground map across every street's
// whole width, banked deeper against the walls (`sandStreets`), and drifts heaped along the wall feet and at the doorsteps,
// one shared unit shape placed at each (`streetDrifts`, `sandDriftShape`). Town frame: x = SAND.x + u, z = SAND.z - v.
const SAND = { x: 330, z: -8 };
const sandPlan = layTown(
  {
    half: 46,
    depth: 92,
    inland: true,
    town: {
      margin: 5,
      kept: [],
      squares: [{ id: 'well', u: 14, v: 50, w: 16, d: 14 }],
      streets: [
        {
          id: 'high',
          w: 7,
          pts: [
            [0, 5],
            [0, 87],
          ],
        },
        {
          id: 'cross',
          w: 5,
          pts: [
            [-41, 34],
            [41, 34],
          ],
        },
      ],
      districts: [{ id: 'quarter', u0: -41, u1: 41, v0: 5, v1: 87, lanes: 6, alleys: 4, lane: 3.5 }],
    },
  },
  mulberry32(seed + 21),
);
const sandHouses = townLots(sandPlan, mulberry32(seed + 22)).filter(lot => !lot.open);
const sandAtlas = paintTown(sandPlan, null, []).data;
sandStreets(sandPlan, sandAtlas);
const sandRandom = mulberry32(seed + 23);
const sandY = (u, v) => groundAt(SAND.x + u, SAND.z - v);
for (const lot of sandHouses) {
  const x = SAND.x + lot.u,
    z = SAND.z - lot.v,
    n = 1 + (sandRandom() < 0.45),
    y = Math.min(...[-1, 1].flatMap(a => [-1, 1].map(b => sandY(lot.u + (a * lot.w) / 2, lot.v + (b * lot.d) / 2))));
  houseKit.genHouse(K.kit, {
    x,
    y,
    z,
    w: lot.w,
    d: lot.d,
    h: n * 3,
    n,
    rot: Math.atan2(lot.du, -lot.dv),
    form: 'flat',
    style: 'adobe',
    col: C([0xdccfb4, 0xd1c1a0, 0xe4dac4][(sandRandom() * 3) | 0], 0.04, sandRandom),
    rc: C(0xb8a88a, 0.04, sandRandom),
    seed: (sandRandom() * 1e9) | 0,
    found: 0.4,
  });
}
const driftShape = sandDriftShape();
for (const d of streetDrifts(sandPlan, sandHouses, sandRandom)) {
  K.stone.add(
    driftShape,
    C(0xd4bb8e, 0.05, sandRandom),
    TRS(SAND.x + d.u, sandY(d.u, d.v), SAND.z - d.v, d.length, d.height, d.reach, Math.atan2(d.nu, -d.nv)),
  );
}
// the quarter's low wall, on its margin, with a gate where the high street comes in
for (const [u, v, w, d] of [
  [-25, 1.5, 42, 3],
  [25, 1.5, 42, 3],
  [0, 90.5, 92, 3],
  [-44.5, 46, 3, 92],
  [44.5, 46, 3, 92],
]) {
  K.stone.add(shapes.box, C(0xcdbd9b, 0.04, sandRandom), TRS(SAND.x + u, sandY(u, v) - 0.5, SAND.z - v, w, 3.6, d));
}
// The ground map drawn on a sheet over the land, four texels to the metre: paving, beaten earth, and the sand by its depth
// (one minus paving and earth), rippled across the wind.
const sheetTexels = 4,
  sw = sandPlan.nu * sheetTexels,
  sh = sandPlan.nv * sheetTexels,
  sheet = new Uint8Array(sw * sh * 4),
  pavingCol = [0xa8, 0x9c, 0x86],
  earthCol = [0x9a, 0x84, 0x66],
  sandColour = [0xd8, 0xbf, 0x93];
function atlasAt(x, y, c) {
  const i = Math.min(sandPlan.nu - 1, Math.max(0, x - 0.5)),
    j = Math.min(sandPlan.nv - 1, Math.max(0, y - 0.5)),
    i0 = Math.floor(i),
    j0 = Math.floor(j),
    i1 = Math.min(sandPlan.nu - 1, i0 + 1),
    j1 = Math.min(sandPlan.nv - 1, j0 + 1),
    a = i - i0,
    b = j - j0,
    at = (p, q) => sandAtlas[(q * sandPlan.nu + p) * 4 + c] / 255;
  return (at(i0, j0) * (1 - a) + at(i1, j0) * a) * (1 - b) + (at(i0, j1) * (1 - a) + at(i1, j1) * a) * b;
}
for (let y = 0; y < sh; y++) {
  for (let x = 0; x < sw; x++) {
    const u = (x + 0.5) / sheetTexels,
      v = (y + 0.5) / sheetTexels,
      paved = atlasAt(u, v, 0),
      earth = atlasAt(u, v, 1),
      sand = Math.max(0, 1 - paved - earth),
      ripple = 0.92 + 0.08 * Math.sin(TAU * (u * 0.62 + v * 0.38 + 0.35 * Math.sin(v * 0.21)) * 0.8),
      grain = 0.94 + 0.12 * noise.vnoise(u * 0.6, v * 0.6, 5),
      k = (y * sw + x) * 4;
    for (let c = 0; c < 3; c++) {
      sheet[k + c] = Math.min(255, (paved * pavingCol[c] + earth * earthCol[c] + sand * sandColour[c] * ripple) * grain);
    }
    sheet[k + 3] = 255;
  }
}
const sheetTexture = new THREE.DataTexture(sheet, sw, sh);
sheetTexture.colorSpace = THREE.SRGBColorSpace;
sheetTexture.magFilter = THREE.LinearFilter;
sheetTexture.minFilter = THREE.LinearMipmapLinearFilter;
sheetTexture.generateMipmaps = true;
sheetTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();
sheetTexture.needsUpdate = true;
const sheetGeo = new THREE.PlaneGeometry(sandPlan.nu, sandPlan.nv, sandPlan.nu / 2, sandPlan.nv / 2).rotateX(-Math.PI / 2);
const sheetPos = sheetGeo.attributes.position;
for (let i = 0; i < sheetPos.count; i++) {
  const u = sheetPos.getX(i),
    v = sandPlan.nv / 2 - sheetPos.getZ(i);
  sheetPos.setXYZ(i, SAND.x + u, sandY(u, v) + 0.04, SAND.z - v);
}
sheetGeo.computeVertexNormals();
const sandSheet = new THREE.Mesh(
  sheetGeo,
  new THREE.MeshStandardMaterial({ map: sheetTexture, roughness: 0.97, polygonOffset: true, polygonOffsetFactor: -2 }),
);
sandSheet.receiveShadow = true;
worldGroup.add(sandSheet);

// Upload masonry, timber, rock, house-kit props, water pools, garden plants, palms and ships.
const stoneMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
const woodMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 });
for (const [gb, mat] of [
  [K.stone, stoneMat],
  [K.wood, woodMat],
  [K.rock, rockMat],
]) {
  const m = gb.mesh(mat, worldGroup);
  if (m) m.castShadow = m.receiveShadow = true;
}
createHouseKitMeshes({ materials: createHouseKitMaterials({ doubleSide: true }) }).kitStatic(K.kit, worldGroup);

for (const order of K.orders) {
  if (order.glow) {
    const { size, hex, intensity, at, ry } = order.glow;
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(...size).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(intensity) }),
    );
    plane.position.set(...at);
    plane.rotation.y = ry;
    worldGroup.add(plane);
  } else if (order.plants) {
    worldGroup.add(gardenPlants.plantsMesh(order.plants));
  }
}

// Procedural courtyard shade trees placed at every palm mark returned by townGardens and harbourLanding.
const treeKit = createTrees({
  hash,
  barkTint: tints.barkTint,
  crownBlob: tints.crownBlob,
  crownTint: tints.crownTint,
  seed,
});
const treeGeo = partsGeometry(treeKit.acacia().near);
const treeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
const treeMesh = new THREE.InstancedMesh(treeGeo, treeMat, palms.length);
palms.forEach(([u, v, scale = 1, y], i) => {
  const [px, pz] = frame.world(u, v);
  const py = y ?? groundAt(px, pz);
  const s = 0.72 * scale;
  treeMesh.setMatrixAt(i, TRS(px, py - 0.1, pz, s, s * (0.9 + buildRng() * 0.25), s, buildRng() * TAU));
});
treeMesh.castShadow = treeMesh.receiveShadow = true;
treeMesh.matrixAutoUpdate = false;
treeMesh.computeBoundingSphere();
worldGroup.add(treeMesh);

for (const { spec, x, sea, z, yaw, len, seed: shipSeed } of mooredSpecs) {
  const ship = buildShip(oneOf({ ...spec, lateenYard: YARD_STOWED }, mulberry32(shipSeed)), { riding: true });
  const scale = len / (spec.len || 30);
  ship.group.scale.setScalar(scale);
  ship.group.position.set(x, sea, z);
  ship.group.rotation.y = yaw;
  if (ship.set && ship.furl) ship.set.visible = !(ship.furl.visible = true);
  ship.group.traverse(o => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  worldGroup.add(ship.group);
}

// Street lamps along the quay and garden road, distant city sky-glow, and per-city lamplight registry.
const lampUniforms = {
  night: { value: night ? 1 : 0 },
  litShare: { value: 0 },
  time: { value: 0 },
  sky: { value: new THREE.Color(0x223344) },
};
const lampSpots = [];
for (let x = -104; x <= 104; x += 26) lampSpots.push({ x, y: QUAY_Y + 3.5, z: -8 });
for (let x = -80; x <= -16; x += 16) lampSpots.push({ x, y: groundAt(x, -46) + 3.5, z: -46 });
const streetLamps = createStreetLamps({
  lamps: lampSpots,
  color: new THREE.Color(1, 0.72, 0.36),
  uniforms: lampUniforms,
  pointScale: { value: 600 },
  shapes,
  postMaterial: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }),
});
const cityGlow = createCityGlow({
  color: new THREE.Color(1, 0.72, 0.36),
  size: [260, 110],
  position: [-10, 42, -45],
});
worldGroup.add(streetLamps.posts, streetLamps.mantles, streetLamps.panes, streetLamps.points, cityGlow);

const lampState = { ...streetLamps, glow: cityGlow };
const updateNightLamps = createStreetLampNight({
  uniforms: lampUniforms,
  camera,
  center: { x: -10, z: -45 },
  lamps: lampState,
  glowFade: [90, 260],
  nearRange: 650,
});

const cityLights = createCityLamplight({
  camera,
  map: { value: null },
  rect: { value: new THREE.Vector4() },
  night: lampUniforms.night,
  land: () => 'harbour-town',
  pointScale: { value: 600 },
  pointColor: [0.95, 0.75, 0.42],
});
const flatLamps = [];
const distantPoints = [];
for (const l of lampSpots) {
  flatLamps.push(l.x, l.z);
  distantPoints.push(l.x, l.y, l.z);
}
cityLights.addCity({ id: 'harbour-town', group: worldGroup }, -10, -45, {
  lamps: flatLamps,
  lights: new Float32Array(distantPoints),
});

// Towering desert storm wall sweeping across the inland horizon behind the town.
const stormWall = createStormWall({
  parent: worldGroup,
  x: -240,
  z: -420,
  radius: 340,
  sweep: 0.65,
  width: 65,
  height: 165,
  wind: [0.86, 0.51],
  ground: groundAt,
  tfbm: noise.tfbm,
  camera,
  layers: 4,
  along: 90,
  up: 8,
  billow: 16,
});

// Daylight and night sky presets.
const {
  sky: daySky,
  sun,
  hemi,
} = createDaylightSky({
  scene,
  renderer,
  noise,
  sky: { sunDir: [-0.68, 0.34, 0.65] },
  sunPosition: [-120, 74, 105],
  shadowRadius: 170,
  shadowFar: 460,
  fogColor: 0xdccfb4,
  fogDensity: 0.0009,
});
const nightSky = createSkyPanorama(noise, {
  zenith: [0.03, 0.06, 0.14],
  horizon: [0.09, 0.13, 0.22],
  ground: [0.06, 0.07, 0.1],
  cloudColor: [0.15, 0.19, 0.28],
  sunGlow: [0.42, 0.52, 0.76],
  sunDir: [-0.48, 0.44, -0.76],
  cloudCover: 0.45,
  stars: 0.85,
});

const dayHorizon = new THREE.Color(0xdccfb4);
const nightHorizon = new THREE.Color(0x162038);
const hourBtn = document.querySelector('#hour');
function applyHour() {
  scene.background = night ? nightSky : daySky;
  scene.fog.color.setHex(night ? 0x101828 : 0xdccfb4);
  scene.fog.density = night ? 0.0014 : 0.0009;
  hemi.color.setHex(night ? 0x3b4d74 : 0xe8eff6);
  hemi.groundColor.setHex(night ? 0x1b1c22 : 0x9b8766);
  hemi.intensity = night ? 0.38 : 1.15;
  sun.color.setHex(night ? 0x8ea6dc : 0xffe4bc);
  sun.intensity = night ? 0.35 : 2.6;
  hourBtn.setAttribute('aria-pressed', String(night));
  hourBtn.textContent = night ? 'Day' : 'Night';
}
hourBtn.addEventListener('click', () => {
  night = !night;
  applyHour();
});
applyHour();

const views = {
  garden: { eye: [-92, 16, -92], target: [-36, 3.5, -52] },
  deadGarden: { eye: [24, 15, -94], target: [6, 1, -60] },
  harbour: { eye: [148, 36, 128], target: [-10, 4, -10] },
  storm: { eye: [-60, 26, -110], target: [80, 48, -380] },
  sand: { eye: [331, 6.5, -6], target: [329, 2, -50] },
};

createOrbitCamera({
  camera,
  canvas,
  renderer,
  scene,
  views,
  initialView: new URLSearchParams(location.search).get('view') ?? 'garden',
  groundAt,
  minClearance: 2,
  minDistance: 10,
  maxDistance: 520,
  far: 2400,
  onDraw: () => {},
});

function frameLoop(ms) {
  const t = ms / 1000;
  waterTime.value = t;
  updateNightLamps(night ? 1 : 0, 0, night ? 21 / 24 : 15 / 24, t, night ? nightHorizon : dayHorizon);
  cityLights.bindNearest();
  stormWall.update(t, night ? 0 : 1, 1);
  renderer.render(scene, camera);
  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);
